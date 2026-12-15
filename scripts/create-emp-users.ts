// Create one EMPLOYEE account per unit: emp-01, emp-02, ... with a random 6-char password.
// Usage: npx tsx scripts/create-emp-users.ts <output.csv>
// Existing empCodes are skipped (their passwords are not reset).
// The CSV holds plain passwords: hand it out, then delete it. Never commit it.
import { randomInt } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const UNITS: [group: string, units: string[]][] = [
  ['คณะที่เปิดสอน', [
    'คณะวิทยาศาสตร์และเทคโนโลยี', 'คณะครุศาสตร์', 'คณะวิทยาการจัดการ',
    'คณะมนุษยศาสตร์และสังคมศาสตร์', 'คณะเทคโนโลยีการเกษตร', 'คณะรัฐศาสตร์และรัฐประศาสนศาสตร์',
    'คณะนิติศาสตร์', 'คณะวิศวกรรมศาสตร์', 'คณะพยาบาลศาสตร์', 'บัณฑิตวิทยาลัย',
  ]],
  ['สำนักงานอธิการบดี', [
    'สำนักงานอธิการบดี', 'กองกลาง', 'กองคลัง', 'กองนโยบายและแผน', 'กองบริหารงานบุคคล',
    'กองพัฒนานักศึกษา', 'ศูนย์สหกิจศึกษาและพัฒนาอาชีพ', 'ศูนย์เทคโนโลยีดิจิทัลและนวัตกรรม',
  ]],
  ['สำนัก', [
    'สถาบันวิจัยและพัฒนา', 'สำนักวิทยบริการและเทคโนโลยีสารสนเทศ',
    'สำนักศิลปะและวัฒนธรรม', 'สำนักส่งเสริมวิชาการและงานทะเบียน',
  ]],
  ['หน่วยงานอื่นๆ', [
    'งานประชาสัมพันธ์มหาวิทยาลัยราชภัฏมหาสารคาม', 'สภาวิชาการ', 'สภามหาวิทยาลัยราชภัฏมหาสารคาม',
    'หน่วยตรวจสอบภายใน', 'โรงเรียนสาธิตมหาวิทยาลัยราชภัฏมหาสารคาม', 'หน่วยบ่มเพาะวิสาหกิจ',
    'สภาคณาจารย์และข้าราชการ',
  ]],
];

// No look-alike characters (0/O, 1/l/I) so passwords can be read off paper
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const genPassword = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

async function main() {
  const out = process.argv[2];
  assert(out, 'usage: tsx scripts/create-emp-users.ts <output.csv>');
  console.log('[CreateEmpUsers][main] START', { out });

  const rows = UNITS.flatMap(([group, units]) => units.map((unit) => ({ group, unit })));
  assert.equal(rows.length, 29);
  assert.match(genPassword(), /^[a-zA-Z2-9]{6}$/);

  const prisma = new PrismaClient();
  const lines = ['username,password,unit,group'];
  try {
    for (const [i, { group, unit }] of rows.entries()) {
      const empCode = `emp-${String(i + 1).padStart(2, '0')}`;
      if (await prisma.user.findFirst({ where: { empCode } })) {
        console.log('[CreateEmpUsers][main] skip existing', { empCode });
        continue;
      }
      const password = genPassword();
      await prisma.user.create({
        data: {
          email: `${empCode}@acty.local`, // placeholder: email is required and unique
          name: `เจ้าหน้าที่ ${unit}`,
          role: 'EMPLOYEE',
          empCode,
          password: await bcrypt.hash(password, 10),
          faculty: unit,
          department: group,
        },
      });
      lines.push(`${empCode},${password},${unit},${group}`);
    }
  } finally {
    await prisma.$disconnect();
  }

  writeFileSync(out, lines.join('\n') + '\n', { mode: 0o600 });
  console.log('[CreateEmpUsers][main] END', { created: lines.length - 1 });
}

main().catch((error) => {
  console.error('[CreateEmpUsers][main] ERROR', { error });
  process.exit(1);
});
