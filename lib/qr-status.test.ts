// Self-check: npx tsx lib/qr-status.test.ts
import assert from 'node:assert';
import { scanBlockReason } from './qr-status';

const ok = { isActive: true, expiredAt: null, currentUses: 0, maxUses: 10, activityStatus: 'ACTIVE' };
const now = new Date('2026-12-21T10:00:00Z');
assert.strictEqual(scanBlockReason(ok, now), null);
assert.strictEqual(scanBlockReason({ ...ok, isActive: null }, now), null, 'legacy null isActive counts as on');
assert.match(scanBlockReason({ ...ok, isActive: false }, now)!, /ปิดใช้งาน/);
assert.match(scanBlockReason({ ...ok, activityStatus: 'INACTIVE' }, now)!, /กิจกรรม/);
assert.match(scanBlockReason({ ...ok, expiredAt: '2026-12-21T09:59:59Z' }, now)!, /หมดอายุ/);
assert.strictEqual(scanBlockReason({ ...ok, expiredAt: '2026-12-21T10:00:01Z' }, now), null);
assert.match(scanBlockReason({ ...ok, currentUses: 10 }, now)!, /ครบจำนวน/);
assert.strictEqual(scanBlockReason({ ...ok, currentUses: 9 }, now), null);
console.log('qr-status self-check passed');
