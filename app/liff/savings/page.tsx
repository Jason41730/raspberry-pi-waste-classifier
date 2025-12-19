/**
 * 儲蓄分配 LIFF 頁面
 * 
 * 在 LINE 內顯示儲蓄分配介面
 * URL: https://liff.line.me/2008670030-uMRMPqNb/savings?goalId=xxx
 */

"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import SavingsPoolCard from "@/components/savings/SavingsPoolCard";
import AllocationForm from "@/components/savings/AllocationForm";
import GoalAllocationList from "@/components/savings/GoalAllocationList";
import ErrorAlert from "@/components/ui/ErrorAlert";
import LoadingAnimation from "@/components/ui/LoadingAnimation";
import type { SavingsSummary, FinancialGoal } from "@/types";

function SavingsContent() {
  const searchParams = useSearchParams();
  const [summary, setSummary] = useState<SavingsSummary | null>(null);
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAllocating, setIsAllocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liffInitialized, setLiffInitialized] = useState(false);

  // 從 URL 參數取得預選目標
  const preselectedGoalId = searchParams.get("goalId");

  useEffect(() => {
    // 初始化 LIFF
    const initLIFF = async () => {
      try {
        // 動態載入 @line/liff
        const liffModule = await import('@line/liff');
        const liff = liffModule.default;

        await liff.init({ liffId: '2008670030-uMRMPqNb' });
        
        if (!liff.isLoggedIn()) {
          // 在外部瀏覽器開啟時，需要登入
          // 設定 redirectUri 為 /liff 中轉頁面，並將當前路徑放在 liff.state 中
          const currentPath = window.location.pathname + window.location.search;
          const redirectUri = `${window.location.origin}/liff?liff.state=${encodeURIComponent(currentPath)}`;
          console.log('Logging in, redirecting to:', redirectUri);
          liff.login({ redirectUri });
          return;
        }

        // 已登入，直接載入資料
        setLiffInitialized(true);
        loadData();
      } catch (error) {
        console.error('LIFF initialization error:', error);
        setError('無法初始化 LINE 應用程式，請稍後再試');
        setIsLoading(false);
      }
    };

    initLIFF();
  }, []);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // 載入總儲蓄池摘要
      const summaryResponse = await fetch("/api/savings/summary", {
        credentials: "include",
      });
      if (!summaryResponse.ok) {
        throw new Error("載入總儲蓄池資訊失敗");
      }
      const summaryData = await summaryResponse.json();
      setSummary(summaryData);

      // 載入目標列表
      const goalsResponse = await fetch("/api/goals", {
        credentials: "include",
      });
      if (!goalsResponse.ok) {
        throw new Error("載入目標列表失敗");
      }
      const goalsData = await goalsResponse.json();
      setGoals(goalsData);
    } catch (err) {
      console.error("Error loading savings data:", err);
      setError(err instanceof Error ? err.message : "載入資料失敗");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAllocate = async (allocations: Array<{ goalId: string; amount: number }>) => {
    try {
      setIsAllocating(true);
      setError(null);

      const response = await fetch("/api/savings/allocate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ allocations }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "分配失敗");
      }

      // 重新載入資料
      await loadData();
    } catch (err) {
      console.error("Error allocating savings:", err);
      setError(err instanceof Error ? err.message : "分配失敗");
    } finally {
      setIsAllocating(false);
    }
  };

  const handleAdjust = async (goalId: string, newAmount: number) => {
    try {
      setIsAllocating(true);
      setError(null);

      const response = await fetch("/api/savings/adjust", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ goalId, newAmount }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "調整失敗");
      }

      // 重新載入資料
      await loadData();
    } catch (err) {
      console.error("Error adjusting allocation:", err);
      throw err;
    } finally {
      setIsAllocating(false);
    }
  };

  const handleUnallocate = async (goalId: string) => {
    const goal = goals.find(g => g.id === goalId);
    if (!goal) return;

    const goalName = summary?.goals.find(g => g.id === goalId)?.goalName || goal.goalName;
    const allocatedAmount = summary?.goals.find(g => g.id === goalId)?.allocatedAmount || 0;

    if (!confirm(`確定要將「${goalName}」的已分配金額 (NT$ ${allocatedAmount.toLocaleString()}) 移回未分配池嗎？`)) {
      return;
    }

    try {
      setIsAllocating(true);
      setError(null);

      const response = await fetch("/api/savings/unallocate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ goalId }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "取消分配失敗");
      }

      // 重新載入資料
      await loadData();
    } catch (err) {
      console.error("Error unallocating savings:", err);
      setError(err instanceof Error ? err.message : "取消分配失敗");
    } finally {
      setIsAllocating(false);
    }
  };

  if (!liffInitialized) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <LoadingAnimation message="正在初始化..." />
      </div>
    );
  }

  if (isLoading && !summary) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
        <LoadingAnimation message="正在載入儲蓄分配資訊..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* 頁面標題 */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            儲蓄分配
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            管理您的總儲蓄池並分配給不同目標
          </p>
        </div>

        {/* 錯誤提示 */}
        {error && (
          <ErrorAlert
            message={error}
            onDismiss={() => setError(null)}
          />
        )}

        {/* 總儲蓄池卡片 */}
        {summary && (
          <SavingsPoolCard
            totalSavings={summary.totalSavings}
            allocatedSavings={summary.allocatedSavings}
            unallocatedSavings={summary.unallocatedSavings}
            isLoading={isLoading}
          />
        )}

        {/* 分配表單 */}
        {summary && goals.length > 0 && (
          <AllocationForm
            goals={goals}
            unallocatedSavings={summary.unallocatedSavings}
            onAllocate={handleAllocate}
            isLoading={isAllocating}
            preselectedGoalId={preselectedGoalId || undefined}
          />
        )}

        {/* 目標分配列表 */}
        {summary && (
          <GoalAllocationList
            goals={summary.goals}
            isLoading={isLoading}
            onUnallocate={handleUnallocate}
            onAdjust={handleAdjust}
            maxAllocatable={summary.unallocatedSavings + summary.allocatedSavings}
          />
        )}
      </div>
    </div>
  );
}

export default function LIFFSavingsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <LoadingAnimation message="正在載入..." />
      </div>
    }>
      <SavingsContent />
    </Suspense>
  );
}

