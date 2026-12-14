import test from 'node:test';
import assert from 'node:assert/strict';
import { getNewsCategory, isRelevantNews } from '../utils/newsFilter.mjs';

test('categorizes seasonal forecasts and hotspot coverage', () => {
    assert.equal(getNewsCategory({ title: 'BMKG memprakirakan musim kemarau lebih panjang' }), 'peringatan-cuaca');
    assert.equal(getNewsCategory({ title: 'Sebaran titik panas terpantau di Kalimantan' }), 'peringatan-cuaca');
});

test('categorizes smoke health, field response, and public guidance', () => {
    assert.equal(getNewsCategory({ title: 'Kabut asap, warga diimbau memakai masker' }), 'asap-kesehatan');
    assert.equal(getNewsCategory({ title: 'BPBD patroli dan padamkan karhutla' }), 'penanganan-lapangan');
    assert.equal(getNewsCategory({ title: 'Sanksi hukum pembakaran lahan diperberat' }), 'edukasi-regulasi');
});

test('matches additional response, health, and legal wording while excluding general alerts', () => {
    assert.equal(getNewsCategory({ title: 'Petugas gabungan padamkan kebakaran hutan di Riau' }), 'penanganan-lapangan');
    assert.equal(getNewsCategory({ title: 'ISPA meningkat akibat asap karhutla, warga diminta waspada' }), 'asap-kesehatan');
    assert.equal(getNewsCategory({ title: 'Pelaku pembakaran lahan terancam pidana' }), 'edukasi-regulasi');
    assert.equal(getNewsCategory({ title: 'Komitmen memulihkan gambut dan mangrove diperkuat' }), 'edukasi-regulasi');
    assert.equal(isRelevantNews({ title: 'BNPB tetapkan status siaga menghadapi libur Nataru' }), false);
});

test('does not include unrelated agency or structural-fire stories', () => {
    assert.equal(isRelevantNews({ title: 'Kebakaran pabrik di Cikande' }), false);
    assert.equal(isRelevantNews({ title: 'Kebakaran gedung dan permukiman' }), false);
    assert.equal(isRelevantNews({ title: 'BPBD membagikan bantuan banjir' }), false);
    assert.equal(isRelevantNews({ title: 'BMKG memprakirakan cuaca cerah' }), false);
});

test('keeps wildfire stories that also mention nearby settlements', () => {
    assert.equal(isRelevantNews({ title: 'Karhutla mengancam permukiman warga' }), true);
});
