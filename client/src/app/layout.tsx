import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ระบบจัดการร้าน | BuriThaiTeam",
  description: "ระบบจัดการร้าน BuriThaiTeam สำหรับผู้ดูแล",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="h-full antialiased m-0 p-0">
        {children}
      </body>
    </html>
  );
}
