"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Receipt, Target, TrendingUp, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "儀表板", href: "/dashboard", icon: LayoutDashboard },
  { name: "記帳", href: "/records", icon: Receipt },
  { name: "目標", href: "/goals", icon: Target },
  { name: "儲蓄分配", href: "/savings", icon: Wallet },
  { name: "財務規劃", href: "/planning", icon: TrendingUp },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-20 w-64 h-[calc(100vh-5rem)] bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-slate-700 transition-colors overflow-y-auto z-40">
      <nav className="px-4 space-y-1 pt-6">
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
                  ? "bg-planova-cadetBlue text-white shadow-lg shadow-planova-cadetBlue/30"
                  : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-planova-cadetBlue dark:hover:text-planova-cadetBlueLight"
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

