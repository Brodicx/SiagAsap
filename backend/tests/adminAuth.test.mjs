import test from 'node:test';
import assert from 'node:assert/strict';
import {
    createAdminToken,
    getAdminTokenClaims,
    hashAdminPassword,
    isValidAdminPassword,
    normalizeAdminUsername,
    safeStringEqual,
    verifyAdminPassword,
    verifyAdminToken,
} from '../utils/adminAuth.mjs';

const secret = 'test-secret-with-more-than-thirty-two-characters';

test('accepts a signed admin token before its expiry', () => {
    const now = 1_000_000;
    const token = createAdminToken(secret, { admin_id: 7 }, now);

    assert.equal(verifyAdminToken(token, secret, now), true);
    assert.equal(verifyAdminToken(token, 'another-test-secret-that-is-long-enough'), false);
    assert.equal(getAdminTokenClaims(token, secret, now).sub, 7);
});

test('rejects malformed and expired admin tokens', () => {
    const now = 1_000_000;
    const token = createAdminToken(secret, { admin_id: 7 }, now);

    assert.equal(verifyAdminToken('not-a-token', secret, now), false);
    assert.equal(verifyAdminToken(token, secret, now + 8 * 60 * 60 * 1000), false);
    assert.equal(getAdminTokenClaims(token, secret, now + 8 * 60 * 60 * 1000), null);
});

test('compares credentials safely without accepting different lengths', () => {
    assert.equal(safeStringEqual('petugas', 'petugas'), true);
    assert.equal(safeStringEqual('petugas', 'petugas '), false);
});

test('normalizes admin usernames and validates new account passwords', () => {
    assert.equal(normalizeAdminUsername('  Petugas.BPBD  '), 'petugas.bpbd');
    assert.equal(normalizeAdminUsername('x'), null);
    assert.equal(normalizeAdminUsername('nama pengguna'), null);
    assert.equal(isValidAdminPassword('sandi-panjang-aman'), true);
    assert.equal(isValidAdminPassword('pendek'), false);
});

test('hashes admin passwords with unique salts and verifies them safely', async () => {
    const hashOne = await hashAdminPassword('password-aman-pertama');
    const hashTwo = await hashAdminPassword('password-aman-pertama');

    assert.notEqual(hashOne, hashTwo);
    assert.equal(await verifyAdminPassword('password-aman-pertama', hashOne), true);
    assert.equal(await verifyAdminPassword('password-berbeda', hashOne), false);
    assert.equal(await verifyAdminPassword('password-aman-pertama', 'invalid'), false);
});
