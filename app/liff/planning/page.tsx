/**
 * 財務規劃 LIFF 頁面
 * 
 * 在 LINE 內顯示完整的財務規劃報告
 * URL: https://liff.line.me/2008670030-uMRMPqNb/planning?planId=xxx
 */

"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import EnhancedNotionReport from "@/components/planning/EnhancedNotionReport";
import LoadingAnimation from "@/components/ui/LoadingAnimation";
import ErrorAlert from "@/components/ui/ErrorAlert";
import type { LLMPlan } from "@/types";

function PlanningContent() {
  const searchParams = useSearchParams();
  const [plan, setPlan] = useState<LLMPlan | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liffInitialized, setLiffInitialized] = useState(false);

  useEffect(() => {
    // 初始化 LIFF
    const initLIFF = async () => {
      try {
        // 動態載入 @line/liff
        const liffModule = await import('@line/liff');
        const liff = liffModule.default;

        await liff.init({ liffId: '2008670030-uMRMPqNb' });
        
        if (liff.isLoggedIn()) {
          setLiffInitialized(true);
          loadPlan();
        } else {
          // 如果未登入，導向登入
          liff.login();
        }
      } catch (error) {
        console.error('LIFF initialization error:', error);
        setError('無法初始化 LINE 應用程式，請稍後再試');
        setIsLoading(false);
      }
    };

    initLIFF();
  }, []);

  const loadPlan = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const planId = searchParams.get('planId');
      
      let response;
      if (planId) {
        // 使用 planId 取得特定規劃
        response = await fetch(`/api/llm/plan/${planId}`, {
          credentials: 'include',
        });
      } else {
        // 沒有 planId，取得最新規劃
        response = await fetch('/api/llm/plan', {
          credentials: 'include',
        });
      }

      if (response.ok) {
        const data = await response.json();
        setPlan(data);
      } else if (response.status === 404) {
        setError('找不到財務規劃報告，請先在 LINE Bot 中生成報告');
      } else {
        const data = await response.json().catch(() => ({ error: '載入規劃時發生錯誤' }));
        setError(data.error || '載入規劃時發生錯誤');
      }
    } catch (err) {
      console.error('Error loading plan:', err);
      setError('載入規劃時發生錯誤，請稍後再試');
    } finally {
      setIsLoading(false);
    }
  };

  if (!liffInitialized) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <LoadingAnimation message="正在初始化..." />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
        <LoadingAnimation message="正在載入財務規劃報告..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
        <div className="max-w-4xl mx-auto">
          <ErrorAlert message={error} />
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 text-center">
            <p className="text-gray-500 dark:text-gray-400">尚未生成財務規劃報告</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
      <div className="max-w-4xl mx-auto">
        <EnhancedNotionReport plan={plan} />
      </div>
    </div>
  );
}

export default function LIFFPlanningPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <LoadingAnimation message="正在載入..." />
      </div>
    }>
      <PlanningContent />
    </Suspense>
  );
}

