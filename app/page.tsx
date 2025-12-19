"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import WelcomeScreen from "@/components/intro/WelcomeScreen";

const WELCOME_COMPLETE_KEY = 'planovaWelcomeComplete';

export default function Home() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [showWelcome, setShowWelcome] = useState<boolean | null>(null);
  const [welcomeError, setWelcomeError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // 檢查是否已經完成 welcome
    const welcomeComplete = window.sessionStorage.getItem(WELCOME_COMPLETE_KEY) === 'true';
    
    // 如果 session 還在載入中，等待
    if (status === 'loading') {
      return;
    }

    // 如果已經完成 welcome 且已登入，直接進入 dashboard
    if (welcomeComplete && session?.user) {
      router.replace("/dashboard");
      return;
    }

    // 如果已經完成 welcome 但未登入，進入登入頁面
    if (welcomeComplete && !session?.user) {
      router.replace("/login");
      return;
    }

    // 否則顯示 welcome 頁面
    setShowWelcome(true);
  }, [session, status, router]);

  const handleWelcomeStart = useCallback(() => {
    if (typeof window === 'undefined') return;

    // 設置 welcome 完成標記
    window.sessionStorage.setItem(WELCOME_COMPLETE_KEY, 'true');

    // 根據登入狀態重定向
    if (session?.user) {
      router.replace("/dashboard");
    } else {
      router.replace("/login");
    }
  }, [session, router]);

  // 如果還在載入 session，顯示空白（避免閃爍）
  if (status === 'loading' || showWelcome === null) {
    return null;
  }

  // 如果已經完成 welcome，不顯示任何內容（會重定向）
  if (typeof window !== 'undefined' && window.sessionStorage.getItem(WELCOME_COMPLETE_KEY) === 'true') {
    return null;
  }

  // 顯示 welcome 頁面
  if (showWelcome) {
    return <WelcomeScreen onStart={handleWelcomeStart} error={welcomeError} />;
  }

  return null;
}

