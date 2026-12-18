import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ACTY - ระบบสะสมชั่วโมงกิจกรรม มรม.",
  description: "ระบบสะสมชั่วโมงกิจกรรม มหาวิทยาลัยราชภัฏมหาสารคาม",
  icons: { icon: "/acty-icon.png", apple: "/acty-icon.png" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th">
      <body className={inter.className}>{children}</body>
    </html>
  );
}