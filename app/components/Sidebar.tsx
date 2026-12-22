'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Plus, History, LayoutDashboard, Menu, X, ScanQrCode, Users, BarChart3, BookOpen, UserSearch } from 'lucide-react';
import { useState } from 'react';
import LogoutButton from './LogoutButton';

interface SidebarProps {
  role: 'admin' | 'employee' | 'student' | 'executive';
}

export default function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const employeeMenuItems = [
    { icon: Plus, label: 'กิจกรรม', href: '/emp/activity' },
    { icon: History, label: 'ประวัติการสร้าง', href: '/emp/history' },
    { icon: UserSearch, label: 'ตรวจสอบข้อมูลนักศึกษา', href: '/emp/students' },
  ];

  const studentMenuItems = [
    { icon: LayoutDashboard, label: 'Dashboard', href: '/student/dashboard' },
    { icon: History, label: 'ประวัติกิจกรรม', href: '/student/history' },
    { icon: ScanQrCode, label: 'Scan สะสมกิจกรรม', href: '/student/scan' },
  ];

  const adminMenuItems = [
    { icon: LayoutDashboard, label: 'Dashboard', href: '/admin/dashboard' },
    { icon: Plus, label: 'กิจกรรม', href: '/admin/activity' },
    { icon: Users, label: 'ผู้ใช้งาน', href: '/admin/users' },
    { icon: BarChart3, label: 'รายงาน', href: '/admin/reports' },
  ];

  const executiveMenuItems = [
    { icon: LayoutDashboard, label: 'Dashboard', href: '/exec/dashboard' },
    { icon: UserSearch, label: 'ตรวจสอบข้อมูลนักศึกษา', href: '/exec/students' },
  ];

  const base = { admin: '/admin', employee: '/emp', student: '/student', executive: '/exec' }[role];
  const menuItems = [
    ...{ admin: adminMenuItems, employee: employeeMenuItems, student: studentMenuItems, executive: executiveMenuItems }[role],
    { icon: BookOpen, label: 'คู่มือการใช้งาน', href: `${base}/manual` },
  ];

  return (
    <>
      {/* Mobile Menu Button */}
      <button 
        onClick={() => setShowMobileMenu(!showMobileMenu)}
        aria-label={showMobileMenu ? 'ปิดเมนู' : 'เปิดเมนู'}
        aria-expanded={showMobileMenu}
        className="lg:hidden fixed top-4 right-4 z-50 p-3 bg-white rounded-xl shadow-md border border-green-200"
      >
        {showMobileMenu ? (
          <X className="w-6 h-6 text-green-600" />
        ) : (
          <Menu className="w-6 h-6 text-green-600" />
        )}
      </button>

      {/* Overlay for mobile */}
      {showMobileMenu && (
        <div 
          className="lg:hidden fixed inset-0 bg-black bg-opacity-30 z-30"
          onClick={() => setShowMobileMenu(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`${
        showMobileMenu ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0 fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white flex flex-col transition-transform duration-300 shadow-lg`}>
        
        {/* Header */}
        <div className="p-6 border-b border-green-100 bg-white">
          <div className="flex items-center gap-3">
            <Image src="/acty-logo.png" alt="โลโก้ ACTY RMU" width={48} height={48} className="rounded-full" priority />
            <div>
              <h1 className="text-xl font-bold text-gray-800">ACTY</h1>
              <p className="text-xs text-green-600 font-medium">
                {{ admin: 'ผู้ดูแลระบบ', employee: 'เจ้าหน้าที่', student: 'นักศึกษา', executive: 'ผู้บริหาร' }[role]}
              </p>
            </div>
          </div>
        </div>
        
        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
            
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setShowMobileMenu(false)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all font-medium ${
                  isActive 
                    ? 'bg-green-500 text-white shadow-sm' 
                    : 'text-gray-700 hover:bg-green-50 hover:text-green-700 border border-transparent hover:border-green-100'
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
          <LogoutButton className="w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all font-medium text-red-600 hover:bg-red-50 border border-transparent hover:border-red-100 disabled:opacity-50" />
        </nav>
        
      </div>
    </>
  );
}