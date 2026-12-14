import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const TOKEN_TTL_SECONDS = 8 * 60 * 60;
const PASSWORD_KEY_LENGTH = 64;

const sign = (value, secret) => createHmac('sha256', secret).update(value).digest('base64url');
const derivePasswordKey = (password, salt) => new Promise((resolve, reject) => {
    scrypt(password, salt, PASSWORD_KEY_LENGTH, { N: 16384, r: 8, p: 1 }, (error, key) => {
        if (error) reject(error);
        else resolve(key);
    });
});

export const safeStringEqual = (value, expected) => {
    const valueBuffer = Buffer.from(String(value ?? ''));
    const expectedBuffer = Buffer.from(String(expected ?? ''));
    return valueBuffer.length === expectedBuffer.length && timingSafeEqual(valueBuffer, expectedBuffer);
};

export const normalizeAdminUsername = (value) => {
    if (typeof value !== 'string') return null;
    const username = value.trim().toLowerCase();
    return /^[a-z0-9][a-z0-9._@+-]{2,63}$/.test(username) ? username : null;
};

export const getAdminManagerUsername = () => (
    normalizeAdminUsername(process.env.ADMIN_MANAGER_USERNAME || 'siagadmin')
);

export const isAdminManager = (admin) => (
    admin?.role === 'super_admin' && admin.username === getAdminManagerUsername()
);

export const isValidAdminPassword = (value) => (
    typeof value === 'string' && value.length >= 12 && value.length <= 128
);

export const hashAdminPassword = async (password) => {
    if (typeof password !== 'string') throw new TypeError('Password must be a string.');
    const salt = randomBytes(16);
    const key = await derivePasswordKey(password, salt);
    return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;
};

export const verifyAdminPassword = async (password, encodedHash) => {
    if (typeof password !== 'string' || typeof encodedHash !== 'string') return false;
    const [algorithm, saltValue, keyValue, ...extra] = encodedHash.split('$');
    if (algorithm !== 'scrypt' || !saltValue || !keyValue || extra.length > 0) return false;

    const salt = Buffer.from(saltValue, 'base64url');
    const expectedKey = Buffer.from(keyValue, 'base64url');
    if (salt.length !== 16 || expectedKey.length !== PASSWORD_KEY_LENGTH) return false;

    const actualKey = await derivePasswordKey(password, salt);
    return timingSafeEqual(actualKey, expectedKey);
};

export const createAdminToken = (secret, admin, now = Date.now()) => {
    const payload = Buffer.from(JSON.stringify({
        sub: admin.admin_id,
        exp: Math.floor(now / 1000) + TOKEN_TTL_SECONDS,
    })).toString('base64url');

    return `${payload}.${sign(payload, secret)}`;
};

export const getAdminTokenClaims = (token, secret, now = Date.now()) => {
    if (typeof token !== 'string' || !secret) return null;

    const parts = token.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

    const [payload, signature] = parts;
    if (!safeStringEqual(signature, sign(payload, secret))) return null;

    try {
        const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (!Number.isSafeInteger(claims.sub) || claims.sub < 1) return null;
        if (!Number.isSafeInteger(claims.exp) || claims.exp <= Math.floor(now / 1000)) return null;
        return claims;
    } catch {
        return null;
    }
};

export const verifyAdminToken = (token, secret, now = Date.now()) => (
    getAdminTokenClaims(token, secret, now) !== null
);
