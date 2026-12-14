import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateDistance } from './helpers.js';

test('calculates an unrounded numeric distance for facility sorting', () => {
    const distance = calculateDistance(-7.12345, 107.76543, -7.12346, 107.76543);

    assert.equal(typeof distance, 'number');
    assert.ok(distance > 0 && distance < 0.002);
});

test('accepts zero coordinates and rejects missing or out-of-range points', () => {
    assert.ok(calculateDistance(0, 0, 0, 1) > 111);
    assert.equal(calculateDistance(null, 107, -7, 107), null);
    assert.equal(calculateDistance(91, 107, -7, 107), null);
});
