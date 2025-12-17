"use client";

import { useEffect, useState } from "react";
import { LogOut, User, Settings, Moon, Sun } from "lucide-react";
import { useSession, signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Button from "../ui/Button";

export default function Header() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogout = async () => {
    await signOut({
      redirect: false,
      callbackUrl: "/login",
    });
    router.push("/login");
  };

  const isLoading = status === "loading";
  const isDark = theme === "dark";

  return (
    <header className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700 px-6 py-4 sticky top-0 z-50 transition-colors shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          {isLoading ? (
            <div className="h-5 w-20 bg-gray-200 dark:bg-neutral-700 rounded animate-pulse"></div>
          ) : session?.user ? (
            <div className="flex items-center space-x-2">
              <User className="w-5 h-5 text-gray-500 dark:text-gray-300" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-100">
                {session.user.name || session.user.email}
              </span>
            </div>
          ) : null}
        </div>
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
            <>
              <Link href="/settings">
                <Button variant="ghost" size="sm">
                  <Settings className="w-4 h-4 mr-2" />
                  設定
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="w-4 h-4 mr-2" />
                登出
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

