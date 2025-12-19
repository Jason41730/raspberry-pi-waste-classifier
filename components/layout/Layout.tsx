"use client";

import { ReactNode } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { MobileMenuProvider } from "./MobileMenuContext";

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  return (
    <MobileMenuProvider>
      <div className="min-h-screen bg-background text-foreground transition-colors">
        <Header />
        <div className="flex pt-20">
          {/* 桌面版顯示 Sidebar，手機版隱藏 */}
          <Sidebar />
          {/* 手機版：全寬，桌面版：左側留出 Sidebar 空間 */}
          <main className="flex-1 md:ml-64 p-4 md:p-6 w-full">{children}</main>
        </div>
      </div>
    </MobileMenuProvider>
  );
}

