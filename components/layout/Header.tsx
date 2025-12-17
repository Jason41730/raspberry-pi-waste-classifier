"use client";

import { LogOut, User, Settings } from "lucide-react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Button from "../ui/Button";

export default function Header() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const handleLogout = async () => {
    await signOut({ 
      redirect: false,
      callbackUrl: "/login" 
    });
    router.push("/login");
  };

  const isLoading = status === "loading";

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-50">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          {isLoading ? (
            <div className="h-5 w-20 bg-gray-200 rounded animate-pulse"></div>
          ) : session?.user ? (
            <div className="flex items-center space-x-2">
              <User className="w-5 h-5 text-gray-500" />
              <span className="text-sm font-medium text-gray-700">
                {session.user.name || session.user.email}
              </span>
            </div>
          ) : null}
        </div>
        <div className="flex items-center space-x-3">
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

