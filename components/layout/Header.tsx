"use client";

import { useEffect, useState, useRef } from "react";
import { LogOut, User, Settings, Moon, Sun, ChevronDown, Menu, Shield } from "lucide-react";
import { useSession, signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Button from "../ui/Button";
import { cn } from "@/lib/utils";
import { useMobileMenu } from "./MobileMenuContext";

export default function Header() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { setIsOpen: setMobileMenuOpen } = useMobileMenu();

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

  const handlePlanovaClick = () => {
    // 清除 welcome 完成標記，讓 intro 頁面重新顯示
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('planovaWelcomeComplete');
    }
    // 重定向到首頁，會觸發 intro 頁面
    router.push('/');
  };

  const isLoading = status === "loading";
  const isDark = theme === "dark";

  return (
    <header className="fixed top-0 left-0 right-0 h-20 bg-planova-cadetBlue z-50 transition-colors shadow-lg">
      <div className="px-6 h-full flex items-center justify-between w-full">
        {/* Planova 標誌 - 左側 */}
        <button
          onClick={handlePlanovaClick}
          className="flex flex-col hover:opacity-80 transition-opacity cursor-pointer"
          title="點擊查看 intro 頁面"
        >
          <h1 className="text-3xl font-bold text-white leading-tight">Planova</h1>
          <p className="text-xs text-white/80 font-normal mt-0.5">智能理財規劃</p>
        </button>

        {/* 右側：手機版 Menu 按鈕 + 主題切換 + 用戶下拉選單 */}
        <div className="flex items-center space-x-3">
          {/* 手機版 Menu 按鈕 */}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="md:hidden p-2 rounded-lg hover:bg-white/20 transition-colors text-white"
            title="開啟選單"
          >
            <Menu className="w-6 h-6" />
          </button>
          
          {mounted && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              className="p-2 hover:bg-white/20"
              title={isDark ? "切換到日間模式" : "切換到深夜模式"}
            >
              {isDark ? (
                <Sun className="w-5 h-5 text-white" />
              ) : (
                <Moon className="w-5 h-5 text-white" />
              )}
            </Button>
          )}
          {session?.user && (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-white/20 transition-colors"
              >
                <User className="w-5 h-5 text-white" />
                <span className="text-sm font-medium text-white">
                  {session.user.name || session.user.email}
                </span>
                <ChevronDown className={cn(
                  "w-5 h-5 text-white transition-transform",
                  isDropdownOpen && "rotate-180"
                )} />
              </button>

              {/* 下拉選單 */}
              {isDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-800 rounded-lg shadow-lg border border-gray-200 dark:border-slate-700 overflow-hidden">
                  <Link
                    href="/settings"
                    onClick={() => setIsDropdownOpen(false)}
                    className="flex items-center px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-planova-cadetBlue/10 hover:text-planova-cadetBlue dark:hover:text-planova-cadetBlueLight transition-colors"
                  >
                    <Settings className="w-4 h-4 mr-3" />
                    設定
                  </Link>
                  <Link
                    href="/privacy"
                    onClick={() => setIsDropdownOpen(false)}
                    className="flex items-center px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-planova-cadetBlue/10 hover:text-planova-cadetBlue dark:hover:text-planova-cadetBlueLight transition-colors"
                  >
                    <Shield className="w-4 h-4 mr-3" />
                    隱私權政策
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center px-4 py-3 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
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

