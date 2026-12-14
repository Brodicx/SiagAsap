import test from 'node:test';
import assert from 'node:assert/strict';
import db from '../config/db.mjs';
import { createAdminAccount, loginAdmin } from '../controllers/authController.mjs';
import { getAdminTokenClaims, hashAdminPassword } from '../utils/adminAuth.mjs';

const secret = 'admin-login-test-secret-with-at-least-32-characters';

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

const withAuthEnvironment = async (values, operation) => {
    const previous = {
        ADMIN_USERNAME: process.env.ADMIN_USERNAME,
        ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
        ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
        ADMIN_MANAGER_USERNAME: process.env.ADMIN_MANAGER_USERNAME,
    };
    Object.assign(process.env, values);
    try {
        await operation();
    } finally {
        for (const [key, value] of Object.entries(previous)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    }
};

test('logs in an active database admin and signs its account ID into the token', async () => {
    const originalQuery = db.query;
    const passwordHash = await hashAdminPassword('password-admin-yang-aman');
    db.query = async () => ({
        rows: [{
            admin_id: 22,
            username: 'petugas',
            password_hash: passwordHash,
            role: 'admin',
            is_active: true,
        }],
    });

    try {
        await withAuthEnvironment({
            ADMIN_SESSION_SECRET: secret,
            ADMIN_MANAGER_USERNAME: 'siagadmin',
        }, async () => {
            const response = createResponse();
            await loginAdmin({ body: { username: 'Petugas', password: 'password-admin-yang-aman' } }, response);
            assert.equal(response.statusCode, 200);
            assert.deepEqual(response.body.admin, {
                id: 22,
                username: 'petugas',
                role: 'admin',
                can_delete_admins: false,
            });
            assert.equal(getAdminTokenClaims(response.body.token, secret).sub, 22);
        });
    } finally {
        db.query = originalQuery;
    }
});

test('creates the first environment-configured account as Super Admin only when the table is empty', async () => {
    const originalQuery = db.query;
    let selectCount = 0;
    let insertedAccount;
    db.query = async (statement, values = []) => {
        if (statement.includes('INSERT INTO admin_accounts')) {
            insertedAccount = values;
            return { rows: [] };
        }
        selectCount += 1;
        if (selectCount === 1) return { rows: [] };
        return {
            rows: [{
                admin_id: 1,
                username: values[0],
                password_hash: insertedAccount[1],
                role: 'super_admin',
                is_active: true,
            }],
        };
    };

    try {
        await withAuthEnvironment({
            ADMIN_USERNAME: 'InitialAdmin',
            ADMIN_PASSWORD: 'initial-bootstrap-password',
            ADMIN_SESSION_SECRET: secret,
            ADMIN_MANAGER_USERNAME: 'initialadmin',
        }, async () => {
            const response = createResponse();
            await loginAdmin(
                { body: { username: 'initialadmin', password: 'initial-bootstrap-password' } },
                response
            );
            assert.equal(response.statusCode, 200);
            assert.match(insertedAccount[1], /^scrypt\$/);
            assert.equal(response.body.admin.role, 'super_admin');
            assert.equal(response.body.admin.can_delete_admins, true);
        });
    } finally {
        db.query = originalQuery;
    }
});

test('stores a normalized username and a password hash when creating an admin account', async () => {
    const originalQuery = db.query;
    let insertedValues;
    db.query = async (_statement, values) => {
        insertedValues = values;
        return {
            rows: [{
                admin_id: 31,
                username: values[0],
                role: values[2],
                is_active: true,
                created_at: new Date('2026-01-01T00:00:00Z'),
            }],
        };
    };

    try {
        const response = createResponse();
        await createAdminAccount({
            body: { username: 'New.Petugas', password: 'password-admin-yang-aman', role: 'admin' },
            admin: { admin_id: 22 },
        }, response);
        assert.equal(response.statusCode, 201);
        assert.equal(insertedValues[0], 'new.petugas');
        assert.match(insertedValues[1], /^scrypt\$/);
        assert.notEqual(insertedValues[1], 'password-admin-yang-aman');
        assert.equal(insertedValues[3], 22);
    } finally {
        db.query = originalQuery;
    }
});
