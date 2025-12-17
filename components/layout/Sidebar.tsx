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
    <aside className="w-64 bg-white dark:bg-neutral-900 border-r border-gray-200 dark:border-neutral-800 min-h-screen transition-colors">
      <div className="p-6">
        <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">智選理財家</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Smart Finance Planner
        </p>
      </div>
      <nav className="px-4 space-y-1">
        {navigation.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors",
                isActive
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-neutral-800"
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

