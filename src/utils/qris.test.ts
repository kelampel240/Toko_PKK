import assert from 'node:assert/strict';
import { buatQrisDinamis, crc16Ccitt, parseEmvTags, validasiPayloadQris } from './qris.ts';

// Contoh payload QRIS statis EMVCo yang valid (Merchant: TOKO PKK AMPEL, Kota: SURABAYA)
const bodyStatis =
  '000201' +
  '010211' +
  '26610014ID.CO.QRIS.WWW0118936009140000000001021000000000010303UMI' +
  '52045499' +
  '5303360' +
  '5802ID' +
  '5914TOKO PKK AMPEL' +
  '6008SURABAYA' +
  '610560151';

const payloadStatis = `${bodyStatis}6304${crc16Ccitt(`${bodyStatis}6304`)}`;

// Test 1: Validasi payload statis
const checkStatis = validasiPayloadQris(payloadStatis);
assert.equal(checkStatis.valid, true, 'Payload statis harus valid');
assert.equal(checkStatis.crcValid, true, 'CRC statis harus cocok');
assert.equal(checkStatis.merchantName, 'TOKO PKK AMPEL');
assert.equal(checkStatis.merchantCity, 'SURABAYA');

// Test 2: Konversi ke QRIS dinamis nominal Rp25.000
const dinamis25k = buatQrisDinamis(payloadStatis, 25000);
assert.ok(dinamis25k.includes('010212'), 'Point of Initiation Method harus berubah ke 010212 (dinamis)');
assert.ok(!dinamis25k.includes('010211'), 'Tidak boleh masih mengandung 010211');
assert.ok(dinamis25k.includes('5405250005802ID'), 'Tag 54 (540525000) harus disisipkan tepat sebelum 5802ID');

const checkDinamis = validasiPayloadQris(dinamis25k);
assert.equal(checkDinamis.valid, true, 'Payload dinamis harus memiliki CRC16-CCITT yang valid');

// Test 3: Tag parsing memastikan nominal dan merchant terbaca benar
const tags = parseEmvTags(dinamis25k);
const tag54 = tags.find((t) => t.tag === '54');
assert.equal(tag54?.value, '25000');

// Test 4: CRC16-CCITT standar vektor "123456789" === "29B1"
assert.equal(crc16Ccitt('123456789'), '29B1', 'Vektor standar CRC16-CCITT harus 29B1');

console.log('Semua unit test QRIS dinamis & CRC16-CCITT lolos!');
