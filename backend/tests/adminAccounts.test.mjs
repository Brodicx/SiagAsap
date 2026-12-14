import test from 'node:test';
import assert from 'node:assert/strict';
import db from '../config/db.mjs';
import { deleteAdminAccount, updateAdminAccountStatus } from '../controllers/authController.mjs';
import { requireAdmin, requireAdminManager, requireSuperAdmin } from '../middleware/requireAdmin.mjs';
import { createAdminToken } from '../utils/adminAuth.mjs';

const secret = 'admin-account-test-secret-with-at-least-32-characters';

const createResponse = () => ({
    statusCode: 200,
    body: null,
    status(code) {
        this.statusCode = code;
        return this;
    },
    json(body) {
        this.body = body;
        return this;
    },
});

test('rejects admin tokens when their account is inactive', async () => {
    const originalQuery = db.query;
    db.query = async () => ({
        rows: [{ admin_id: 12, username: 'petugas', role: 'admin', is_active: false }],
    });
    const response = createResponse();
    const request = { get: () => `Bearer ${createAdminToken(secret, { admin_id: 12 })}` };
    let nextCalled = false;

    try {
        await requireAdmin(request, response, () => { nextCalled = true; });
    } finally {
        db.query = originalQuery;
    }

    assert.equal(response.statusCode, 401);
    assert.equal(nextCalled, false);
});

test('allows every Super Admin to manage accounts but limits deletion to the designated manager', () => {
    const previousManager = process.env.ADMIN_MANAGER_USERNAME;
    process.env.ADMIN_MANAGER_USERNAME = 'siagadmin';
    try {
        const response = createResponse();
        let nextCalled = false;
        requireSuperAdmin({ admin: { role: 'super_admin', username: 'admin' } }, response, () => { nextCalled = true; });
        assert.equal(nextCalled, true);

        nextCalled = false;
        requireSuperAdmin({ admin: { role: 'admin', username: 'petugas' } }, response, () => { nextCalled = true; });
        assert.equal(response.statusCode, 403);
        assert.equal(nextCalled, false);

        nextCalled = false;
        requireAdminManager({ admin: { role: 'super_admin', username: 'admin' } }, response, () => { nextCalled = true; });
        assert.equal(response.statusCode, 403);
        assert.equal(nextCalled, false);

        requireAdminManager({ admin: { role: 'super_admin', username: 'siagadmin' } }, response, () => { nextCalled = true; });
        assert.equal(nextCalled, true);
    } finally {
        if (previousManager === undefined) delete process.env.ADMIN_MANAGER_USERNAME;
        else process.env.ADMIN_MANAGER_USERNAME = previousManager;
    }
});

test('prevents an admin from disabling their own account', async () => {
    const originalConnect = db.connect;
    let connectCalled = false;
    db.connect = async () => {
        connectCalled = true;
        throw new Error('Database should not be reached.');
    };
    const response = createResponse();

    try {
        await updateAdminAccountStatus(
            { params: { adminId: '12' }, body: { is_active: false }, admin: { admin_id: 12 } },
            response
        );
    } finally {
        db.connect = originalConnect;
    }

    assert.equal(response.statusCode, 400);
    assert.equal(connectCalled, false);
});

test('allows the designated manager to delete another Super Admin account', async () => {
    const originalConnect = db.connect;
    const statements = [];
    let released = false;
    const client = {
        async query(statement) {
            statements.push(statement);
            if (statement.includes('SELECT admin_id, username, role')) {
                return { rows: [{ admin_id: 44, username: 'admin-lama', role: 'super_admin' }] };
            }
            if (statement.includes('DELETE FROM admin_accounts')) {
                return { rows: [{ admin_id: 44, username: 'admin-lama', role: 'super_admin' }] };
            }
            return { rows: [] };
        },
        release() { released = true; },
    };
    db.connect = async () => client;
    const previousManager = process.env.ADMIN_MANAGER_USERNAME;
    process.env.ADMIN_MANAGER_USERNAME = 'siagadmin';
    const response = createResponse();

    try {
        await deleteAdminAccount(
            { params: { adminId: '44' }, admin: { admin_id: 7, username: 'siagadmin', role: 'super_admin' } },
            response
        );
    } finally {
        db.connect = originalConnect;
        if (previousManager === undefined) delete process.env.ADMIN_MANAGER_USERNAME;
        else process.env.ADMIN_MANAGER_USERNAME = previousManager;
    }

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body.data, { admin_id: 44, username: 'admin-lama', role: 'super_admin' });
    assert.ok(statements.includes('COMMIT'));
    assert.equal(released, true);
});

test('prevents the designated manager from deleting their own account', async () => {
    const originalConnect = db.connect;
    let connectCalled = false;
    db.connect = async () => {
        connectCalled = true;
        throw new Error('Database should not be reached.');
    };
    const response = createResponse();

    try {
        await deleteAdminAccount(
            { params: { adminId: '12' }, admin: { admin_id: 12, username: 'siagadmin', role: 'super_admin' } },
            response
        );
    } finally {
        db.connect = originalConnect;
    }

    assert.equal(response.statusCode, 400);
    assert.equal(connectCalled, false);
});

test('prevents disabling the last active Super Admin in a transaction', async () => {
    const originalConnect = db.connect;
    const statements = [];
    let released = false;
    const client = {
        async query(statement) {
            statements.push(statement);
            if (statement.includes('SELECT admin_id, role, is_active')) {
                return { rows: [{ admin_id: 12, role: 'super_admin', is_active: true }] };
            }
            if (statement.includes("WHERE role = 'super_admin'")) {
                return { rows: [{ admin_id: 12 }] };
            }
            return { rows: [] };
        },
        release() { released = true; },
    };
    db.connect = async () => client;
    const response = createResponse();

    try {
        await updateAdminAccountStatus(
            { params: { adminId: '12' }, body: { is_active: false }, admin: { admin_id: 3 } },
            response
        );
    } finally {
        db.connect = originalConnect;
    }

    assert.equal(response.statusCode, 409);
    assert.ok(statements.includes('ROLLBACK'));
    assert.equal(statements.some((statement) => statement.includes('UPDATE admin_accounts')), false);
    assert.equal(released, true);
});
