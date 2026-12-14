import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminToken, safeStringEqual, verifyAdminToken } from '../utils/adminAuth.mjs';

const secret = 'test-secret-with-more-than-thirty-two-characters';

test('accepts a signed admin token before its expiry', () => {
    const now = 1_000_000;
    const token = createAdminToken(secret, now);

    assert.equal(verifyAdminToken(token, secret, now), true);
    assert.equal(verifyAdminToken(token, 'another-test-secret-that-is-long-enough'), false);
});

test('rejects malformed and expired admin tokens', () => {
    const now = 1_000_000;
    const token = createAdminToken(secret, now);

    assert.equal(verifyAdminToken('not-a-token', secret, now), false);
    assert.equal(verifyAdminToken(token, secret, now + 8 * 60 * 60 * 1000), false);
});

test('compares credentials safely without accepting different lengths', () => {
    assert.equal(safeStringEqual('petugas', 'petugas'), true);
    assert.equal(safeStringEqual('petugas', 'petugas '), false);
});
