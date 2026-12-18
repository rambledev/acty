// Self-check: npx tsx lib/qr-token.test.ts
import assert from 'node:assert';
import { currentToken, checkQrToken, splitScanCode } from './qr-token';

const qr = { code: 'abc123', rotateSec: 30 };
const t0 = 1_000_000_040_000; // 1_000_000_020 s starts a 30 s slot, so this is 20 s in
const { token, nextInSec } = currentToken(qr.code, 30, t0);
assert.strictEqual(nextInSec, 10);
assert.strictEqual(checkQrToken(qr, token, t0), null, 'current token passes');
assert.strictEqual(checkQrToken(qr, token, t0 + 30_000), null, 'previous slot still passes');
assert.ok(checkQrToken(qr, token, t0 + 60_000), 'two slots later fails');
assert.ok(checkQrToken(qr, '', t0), 'missing token fails');
assert.ok(checkQrToken(qr, token, t0 - 60_000), 'future token fails');
assert.ok(checkQrToken({ code: 'other', rotateSec: 30 }, token, t0), 'token is bound to the code');
assert.strictEqual(checkQrToken({ code: 'abc123', rotateSec: null }, '', t0), null, 'fixed QR needs no token');
assert.deepStrictEqual(splitScanCode(` abc123.${token} `), { code: 'abc123', token });
assert.deepStrictEqual(splitScanCode('abc123'), { code: 'abc123', token: '' });
console.log('qr-token self-check passed');
