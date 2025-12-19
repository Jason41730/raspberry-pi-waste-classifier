/**
 * 儲蓄分配頁面
 * 
 * 功能：
 * - 顯示總儲蓄池
 * - 分配儲蓄給目標
 * - 查看目標分配狀況
 */

"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import Layout from "@/components/layout/Layout";
import SavingsPoolCard from "@/components/savings/SavingsPoolCard";
import AllocationForm from "@/components/savings/AllocationForm";
import GoalAllocationList from "@/components/savings/GoalAllocationList";
import ErrorAlert from "@/components/ui/ErrorAlert";
import type { SavingsSummary, FinancialGoal } from "@/types";

function SavingsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  
  // 檢測是否在 LIFF 環境中
  useEffect(() => {
    // 檢查 URL 是否包含 liff.line.me 或 referrer
    const isLIFF = typeof window !== 'undefined' && (
      window.location.href.includes('liff.line.me') ||
      document.referrer.includes('liff.line.me')
    );
    
    if (isLIFF) {
      // 如果是 LIFF，重定向到 LIFF 專用頁面
      router.replace('/liff/savings' + window.location.search);
    }
  }, [router]);
  const [summary, setSummary] = useState<SavingsSummary | null>(null);
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAllocating, setIsAllocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 從 URL 參數取得預選目標（從目標頁面跳轉過來）
  const preselectedGoalId = searchParams.get("goalId");

  useEffect(() => {
    if (session?.user?.id) {
      loadData();
    }
  }, [session]);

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

      // 載入目標列表（用於分配表單）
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

      // 清除 URL 參數（如果有的話）
      if (preselectedGoalId) {
        router.replace("/savings");
      }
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
      throw err; // 讓組件處理錯誤顯示
    } finally {
      setIsAllocating(false);
    }
  };

  const handleUnallocate = async (goalId: string) => {
    const goal = goals.find(g => g.id === goalId);
    if (!goal) return;

    const goalName = summary?.goals.find(g => g.id === goalId)?.goalName || goal.goalName;
    const allocatedAmount = summary?.goals.find(g => g.id === goalId)?.allocatedAmount || 0;

    if (!confirm(`確定要將「${goalName}」的已分配金額 (NT$ ${allocatedAmount.toLocaleString()}) 移回未分配池嗎？\n\n取消分配後，您可以在上方重新分配給其他目標。`)) {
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

  return (
    <Layout>
      <div className="space-y-4 md:space-y-6">
        {/* 頁面標題 */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-gray-100">
              儲蓄分配
            </h1>
            <p className="text-sm md:text-base text-gray-600 dark:text-gray-400 mt-1">
              管理您的總儲蓄池並分配給不同目標
            </p>
          </div>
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
    </Layout>
  );
}

export default function SavingsPage() {
  return (
    <Suspense fallback={
      <Layout>
        <div className="space-y-6">
          <div className="h-8 bg-gray-200 dark:bg-slate-700 rounded w-1/3 animate-pulse"></div>
          <div className="h-64 bg-gray-200 dark:bg-slate-700 rounded animate-pulse"></div>
        </div>
      </Layout>
    }>
      <SavingsPageContent />
    </Suspense>
  );
}
