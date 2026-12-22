// app/api/students/certificate/route.ts
// Certificate PDF for the logged-in student, only once all 3 groups are complete.
import { NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import path from 'path';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getRequiredHours, requiredHoursFor } from '@/lib/requirements';

const THAI_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const GREEN = rgb(0.1, 0.3, 0.2);

export async function GET() {
  console.log('[Certificate][GET] START');
  const session = await getSession();
  if (!session || session.user.role !== 'STUDENT') return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 });

  try {
    const student = await prisma.student.findFirst({ where: { stdCode: (await prisma.user.findUnique({ where: { id: session.user.id }, select: { stdCode: true } }))?.stdCode ?? '' } });
    if (!student) return NextResponse.json({ error: 'ไม่พบข้อมูลนักศึกษา' }, { status: 404 });
    const req = requiredHoursFor(await getRequiredHours(), student.levelGroup);
    if (student.centralHours < req.group1 || student.facultyHours < req.group2 || student.freeHours < req.group3) {
      return NextResponse.json({ error: 'ยังสะสมชั่วโมงกิจกรรมไม่ครบตามเกณฑ์' }, { status: 403 });
    }

    const pub = path.join(process.cwd(), 'public');
    const pdf = await PDFDocument.load(await readFile(path.join(pub, 'certificate-prototype.pdf')));
    pdf.registerFontkit(fontkit);
    const thai = await pdf.embedFont(await readFile(path.join(pub, 'fonts/sarabun-thai-600.ttf')));
    const latin = await pdf.embedFont(await readFile(path.join(pub, 'fonts/sarabun-latin-600.ttf'))); // digits
    const page = pdf.getPage(0);
    const { width, height } = page.getSize();

    // Text centred on x, baseline at y measured from the top of the page (A4 landscape 842x595)
    const put = (text: string, cx: number, yTop: number, size: number) => {
      const font = /^[0-9 ]+$/.test(text) ? latin : thai;
      page.drawText(text, { x: cx - font.widthOfTextAtSize(text, size) / 2, y: height - yTop, size, font, color: GREEN });
    };

    put(`${student.title ?? ''}${student.name}`.trim(), width / 2, 302, 26);

    // Today in Thailand, Buddhist era
    const [d, m, y] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'numeric', year: 'numeric' })
      .format(new Date()).split('/').map(Number);
    put(String(d), 351, 408, 14);
    put(THAI_MONTHS[m - 1], 462, 408, 14);
    put(String(y + 543), 564, 408, 14);

    const bytes = await pdf.save();
    console.log('[Certificate][GET] END', { stdCode: student.stdCode, bytes: bytes.length });
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="certificate-${student.stdCode}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('[Certificate][GET] ERROR', { error });
    return NextResponse.json({ error: 'ไม่สามารถสร้างเกียรติบัตรได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
