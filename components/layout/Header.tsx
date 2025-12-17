"use client";

import { useEffect, useState, useRef } from "react";
import { LogOut, User, Settings, Moon, Sun, ChevronDown } from "lucide-react";
import { useSession, signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Button from "../ui/Button";
import { cn } from "@/lib/utils";

export default function Header() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    if (isDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isDropdownOpen]);

  const handleLogout = async () => {
    await signOut({
      redirect: false,
      callbackUrl: "/login",
    });
    router.push("/login");
    setIsDropdownOpen(false);
  };

  const isLoading = status === "loading";
  const isDark = theme === "dark";

  return (
    <header className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700 px-6 py-4 sticky top-0 z-50 transition-colors shadow-sm">
      <div className="flex items-center justify-between">
        {/* Planova 標誌 - 左側 */}
        <div className="bg-planova-gradient px-6 py-2 rounded-lg">
          <h1 className="text-xl font-bold text-white">Planova</h1>
        </div>

        {/* 右側：主題切換 + 用戶下拉選單 */}
        <div className="flex items-center space-x-3">
          {mounted && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              className="p-2"
              title={isDark ? "切換到日間模式" : "切換到深夜模式"}
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-yellow-500" />
              ) : (
                <Moon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
              )}
            </Button>
          )}
          {session?.user && (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
              >
                <User className="w-4 h-4 text-gray-500 dark:text-gray-300" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-100">
                  {session.user.name || session.user.email}
                </span>
                <ChevronDown className={cn(
                  "w-4 h-4 text-gray-500 dark:text-gray-300 transition-transform",
                  isDropdownOpen && "rotate-180"
                )} />
              </button>

              {/* 下拉選單 */}
              {isDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-800 rounded-lg shadow-lg border border-gray-200 dark:border-slate-700 overflow-hidden">
                  <Link
                    href="/settings"
                    onClick={() => setIsDropdownOpen(false)}
                    className="flex items-center px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Settings className="w-4 h-4 mr-3" />
                    設定
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center px-4 py-3 text-sm text-red-600 dark:text-red-400 hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <LogOut className="w-4 h-4 mr-3" />
                    登出
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

