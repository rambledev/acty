// app/api/students/[stdCode]/hours/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { getRequiredHours, requiredHoursFor } from '@/lib/requirements';
import { getSession } from '@/lib/auth';

const prisma = new PrismaClient();


export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ stdCode: string }> }
) {
  try {
    const { stdCode } = await params;
    // A student sees only their own hours; ADMIN looks students up on /admin/reports
    const session = await getSession();
    const own = session?.user.role === 'STUDENT'
      ? (await prisma.user.findUnique({ where: { id: session.user.id }, select: { stdCode: true } }))?.stdCode
      : null;
    const allowed = session && (session.user.role === 'ADMIN' || (own != null && own === stdCode));
    if (!allowed) {
      console.error('[StudentHours][GET] ERROR forbidden', { stdCode, role: session?.user.role });
      return NextResponse.json({ error: 'ไม่มีสิทธิ์ดูข้อมูลนี้' }, { status: session ? 403 : 401 });
    }

    // ดึงข้อมูลนักศึกษา
    const student = await prisma.student.findUnique({
      where: { stdCode },
      include: {
        histories: {
          include: {
            activity: true, // ดึงข้อมูลกิจกรรมมาด้วย
          },
          orderBy: {
            scannedAt: 'desc', // เรียงจากใหม่ไปเก่า
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json(
        { error: 'ไม่พบข้อมูลนักศึกษา' },
        { status: 404 }
      );
    }

    // คำนวณชั่วโมงแยกตามกลุ่ม
    const hoursByGroup = {
      group1: 0,
      group2: 0,
      group3: 0,
    };

    const activities: any[] = [];

    student.histories.forEach((history) => {
      const activity = history.activity;
      // Legacy records may differ from activity.hours, so count what was actually earned
      const hours = history.hoursEarned;

      // รวมชั่วโมงตามกลุ่ม
      if (activity.group === 'CENTRAL') {
        hoursByGroup.group1 += hours;
      } else if (activity.group === 'FACULTY') {
        hoursByGroup.group2 += hours;
      } else if (activity.group === 'FREE') {
        hoursByGroup.group3 += hours;
      }

      // เก็บข้อมูลกิจกรรม
      activities.push({
        id: activity.id,
        name: activity.name,
        group: activity.group,
        groupName:
          activity.group === 'CENTRAL' ? 'ส่วนกลาง' :
          activity.group === 'FACULTY' ? 'คณะ' : 'เสรี',
        hours: hours,
        date: history.scannedAt.toISOString().split('T')[0],
        scannedAt: history.scannedAt.toISOString(),
      });
    });

    // คำนวณชั่วโมงรวม
    const totalHours = hoursByGroup.group1 + hoursByGroup.group2 + hoursByGroup.group3;

    // ตรวจสอบสถานะการผ่าน
    const REQUIRED_HOURS = requiredHoursFor(await getRequiredHours(), student.levelGroup);
    const isGroup1Passed = hoursByGroup.group1 >= REQUIRED_HOURS.group1;
    const isGroup2Passed = hoursByGroup.group2 >= REQUIRED_HOURS.group2;
    const isGroup3Passed = hoursByGroup.group3 >= REQUIRED_HOURS.group3;
    const isAllPassed = isGroup1Passed && isGroup2Passed && isGroup3Passed;

    return NextResponse.json({
      student: {
        id: student.id,
        stdCode: student.stdCode,
        name: student.name,
        faculty: student.faculty,
        program: student.program,
      },
      hours: {
        group1: hoursByGroup.group1,
        group2: hoursByGroup.group2,
        group3: hoursByGroup.group3,
        total: totalHours,
      },
      required: REQUIRED_HOURS,
      status: {
        group1Passed: isGroup1Passed,
        group2Passed: isGroup2Passed,
        group3Passed: isGroup3Passed,
        allPassed: isAllPassed,
      },
      recentActivities: activities.slice(0, 10), // แสดง 10 กิจกรรมล่าสุด
    });
  } catch (error) {
    console.error('Error fetching student hours:', error);
    return NextResponse.json(
      { 
        error: 'เกิดข้อผิดพลาดในการดึงข้อมูล',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  } finally {
    await prisma.$disconnect();
  }
}
