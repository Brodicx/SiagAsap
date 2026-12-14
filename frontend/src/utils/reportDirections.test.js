import test from 'node:test';
import assert from 'node:assert/strict';
import { getReportDirectionsUrl } from './reportDirections.js';

test('uses valid report coordinates for directions', () => {
    assert.equal(
        getReportDirectionsUrl({ latitude: '-6.2', longitude: '106.8', lokasi_deskripsi: 'Jakarta' }),
        'https://www.google.com/maps/dir/?api=1&destination=-6.2%2C106.8'
    );
});

test('falls back to the encoded report address without valid coordinates', () => {
    assert.equal(
        getReportDirectionsUrl({ latitude: null, longitude: null, lokasi_deskripsi: 'Jalan Mawar & Melati' }),
        'https://www.google.com/maps/dir/?api=1&destination=Jalan%20Mawar%20%26%20Melati'
    );
});
