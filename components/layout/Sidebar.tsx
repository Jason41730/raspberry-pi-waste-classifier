"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Receipt, Target, TrendingUp, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "儀表板", href: "/dashboard", icon: LayoutDashboard },
  { name: "記帳", href: "/records", icon: Receipt },
  { name: "目標", href: "/goals", icon: Target },
  { name: "財務規劃", href: "/planning", icon: TrendingUp },
  { name: "設定", href: "/settings", icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-slate-700 min-h-screen transition-colors">
      <div className="p-6 bg-planova-gradient">
        <h1 className="text-2xl font-bold text-white">Planova</h1>
        <p className="text-sm text-indigo-100 mt-1">
          智能理財規劃
        </p>
      </div>
      <nav className="px-4 space-y-1 mt-4">
        {navigation.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-all duration-200",
                isActive
                  ? "bg-planova-gradient text-white shadow-lg shadow-indigo-500/30"
                  : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-planova-primary dark:hover:text-planova-primaryLight"
              )}
            >
              <Icon className="w-5 h-5 mr-3" />
              {item.name}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

