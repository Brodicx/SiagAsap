import { createHmac, timingSafeEqual } from 'node:crypto';

const TOKEN_TTL_SECONDS = 8 * 60 * 60;

const sign = (value, secret) => createHmac('sha256', secret).update(value).digest('base64url');

export const safeStringEqual = (value, expected) => {
    const valueBuffer = Buffer.from(String(value ?? ''));
    const expectedBuffer = Buffer.from(String(expected ?? ''));
    return valueBuffer.length === expectedBuffer.length && timingSafeEqual(valueBuffer, expectedBuffer);
};

export const createAdminToken = (secret, now = Date.now()) => {
    const payload = Buffer.from(JSON.stringify({
        sub: 'admin',
        exp: Math.floor(now / 1000) + TOKEN_TTL_SECONDS,
    })).toString('base64url');

    return `${payload}.${sign(payload, secret)}`;
};

export const verifyAdminToken = (token, secret, now = Date.now()) => {
    if (typeof token !== 'string' || !secret) return false;

    const parts = token.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) return false;

    const [payload, signature] = parts;
    if (!safeStringEqual(signature, sign(payload, secret))) return false;

    try {
        const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        return claims.sub === 'admin' && Number.isSafeInteger(claims.exp) && claims.exp > Math.floor(now / 1000);
    } catch {
        return false;
    }
};
