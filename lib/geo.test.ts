// Self-check: npx tsx lib/geo.test.ts
import assert from 'node:assert/strict';
import { distanceM, checkScanArea, parsePosition } from './geo';

// RMU main campus to a point ~1 km north (0.009° latitude ≈ 1,000 m)
const center = { lat: 16.2, lng: 103.27 };
const d = distanceM(center, { lat: 16.209, lng: 103.27 });
assert.ok(Math.abs(d - 1000) < 5, `distance ${d}`);

const qr = { centerLat: center.lat, centerLng: center.lng, radiusM: 500 };
assert.equal(checkScanArea({ ...qr, radiusM: null }, undefined), null, 'no radius = anywhere');
assert.equal(checkScanArea(qr, undefined)?.status, 428, 'missing location asks for it');
assert.equal(checkScanArea(qr, { lat: 'x', lng: 1 })?.status, 428, 'bad location asks for it');
assert.equal(checkScanArea(qr, { lat: 16.2018, lng: 103.27 }), null, '~200 m inside');
assert.equal(checkScanArea(qr, { lat: 16.209, lng: 103.27 })?.status, 403, '1 km outside');
// 550 m away with 80 m accuracy is forgiven; with 2 km accuracy only 100 m is forgiven
assert.equal(checkScanArea(qr, { lat: 16.20495, lng: 103.27, accuracy: 80 }), null);
assert.equal(checkScanArea(qr, { lat: 16.2055, lng: 103.27, accuracy: 2000 })?.status, 403);
assert.equal(parsePosition({ lat: 91, lng: 0 }), null);
console.log('geo self-check passed');
