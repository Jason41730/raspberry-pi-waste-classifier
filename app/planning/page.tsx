"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Layout from "@/components/layout/Layout";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { Skeleton, SkeletonCard, SkeletonText } from "@/components/ui/Skeleton";
import EnhancedNotionReport from "@/components/planning/EnhancedNotionReport";
import LoadingAnimation from "@/components/ui/LoadingAnimation";
import ErrorAlert from "@/components/ui/ErrorAlert";
import type { LLMPlan, FinancialGoal } from "@/types";
import { TrendingUp, Loader2, Target, Check, CheckCircle2, X } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function PlanningPage() {
  const router = useRouter();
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
      router.replace('/liff/planning' + window.location.search);
    }
  }, [router]);
  const [plan, setPlan] = useState<LLMPlan | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [selectedGoalIds, setSelectedGoalIds] = useState<Set<string>>(new Set());
  const [isLoadingGoals, setIsLoadingGoals] = useState(true);

  useEffect(() => {
    // Session 檢查由 layout.tsx 處理
    if (session?.user?.id) {
      loadLatestPlan();
      loadGoals();
    }
  }, [router, session]);

  const loadGoals = async () => {
    if (!session?.user?.id) return;
    
    setIsLoadingGoals(true);
    try {
      const response = await fetch("/api/goals", {
        credentials: "include",
      });
      
      if (response.ok) {
        const data = await response.json();
        setGoals(data);
        // 預設選中所有目標
        setSelectedGoalIds(new Set(data.map((g: FinancialGoal) => g.id)));
      } else {
        console.error("Failed to load goals");
      }
    } catch (err) {
      console.error("Error loading goals:", err);
    } finally {
      setIsLoadingGoals(false);
    }
  };

  const toggleGoalSelection = (goalId: string) => {
    const newSelected = new Set(selectedGoalIds);
    if (newSelected.has(goalId)) {
      newSelected.delete(goalId);
    } else {
      newSelected.add(goalId);
    }
    setSelectedGoalIds(newSelected);
  };

  const loadLatestPlan = async () => {
    if (!session?.user?.id) return;

    setIsInitialLoading(true);
    try {
      const response = await fetch("/api/llm/plan", {
        credentials: "include",
      });
      if (response.ok) {
        const data = await response.json();
        setPlan(data);
        setError(null);
      } else if (response.status === 404) {
        // 沒有規劃是正常的，不需要顯示錯誤
        setPlan(null);
        setError(null);
      } else {
        const data = await response.json().catch(() => ({ error: "載入規劃時發生錯誤" }));
        setError(data.error || "載入規劃時發生錯誤");
      }
    } catch (err) {
      // 網絡錯誤或其他錯誤
      console.error("Error loading plan:", err);
      // 只有在非 404 的情況下才設置錯誤
      if (!(err instanceof TypeError && err.message.includes('404'))) {
        setError("載入規劃時發生錯誤");
      }
    } finally {
      setIsInitialLoading(false);
    }
  };

  const handleGeneratePlan = async () => {
    if (!session?.user?.id) {
      console.error('[Financial Planning] No user ID in session');
      return;
    }

    console.log('[Financial Planning] Starting plan generation, userId:', session.user.id);
    setIsLoading(true);
    setError(null);

    // 檢查是否有選定的目標
    if (selectedGoalIds.size === 0) {
      setError("請至少選擇一個財務目標");
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/llm/plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          goalIds: Array.from(selectedGoalIds),
        }),
      });

      console.log('[Financial Planning] Response status:', response.status, response.statusText);

      if (response.ok) {
        const data = await response.json();
        console.log('[Financial Planning] Plan generated successfully:', data);
        
        // 檢查是否是已達成目標的響應
        if (data.error && data.achievedGoals) {
          // 這是已達成目標的友好訊息，顯示為成功訊息而不是錯誤
          setError(null);
          // 可以選擇顯示一個成功提示，或者直接顯示訊息
          // 這裡我們將它作為錯誤訊息顯示，但使用友好的樣式
          setError(data.error);
        } else {
          setPlan(data);
          setError(null);
        }
      } else {
        const text = await response.text();
        console.error('=== [Financial Planning] API Error Response ===');
        console.error('Status:', response.status, response.statusText);
        console.error('Response Text:', text);
        
        let data;
        try {
          data = JSON.parse(text);
          console.error('Parsed Response:', data);
        } catch (e) {
          console.error('Failed to parse JSON:', e);
          data = { error: text || "生成規劃時發生錯誤" };
        }
        
        console.error('=== [Financial Planning] Error Details ===');
        console.error('Error Message:', data.error);
        console.error('Full Response Object:', JSON.stringify(data, null, 2));
        
        setError(data.error || "生成規劃時發生錯誤");
        
        // 如果有調試信息，詳細顯示
        if (data.debug) {
          console.error('=== [Financial Planning] Debug Information ===');
          console.error('UserId:', data.debug.userId);
          console.error('Related UserIds:', data.debug.relatedUserIds);
          console.error('Total Goals Found:', data.debug.allGoalsCount);
          console.error('Direct Goals Count:', data.debug.directGoalsCount);
          console.error('Records Count:', data.debug.recordsCount);
          console.error('Query Errors:', data.debug.queryErrors);
          console.error('Suggestion:', data.debug.suggestion);
          console.error('Full Debug Object:', JSON.stringify(data.debug, null, 2));
        } else {
          console.warn('No debug information in response');
        }
      }
    } catch (err) {
      console.error("[Financial Planning] Network/Parse Error:", err);
      setError("生成規劃時發生錯誤，請稍後再試");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">財務規劃</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">獲得個人化的財務建議</p>
        </div>

        {/* Error Message or Success Message */}
        {error && (
          <Card>
            {error.includes("已達成目標") ? (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                <div className="flex items-start space-x-3">
                  <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm text-green-800 dark:text-green-200 font-medium">恭喜！</p>
                    <p className="text-sm text-green-700 dark:text-green-300 mt-1">{error}</p>
                  </div>
                  <button
                    onClick={() => setError(null)}
                    className="text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-200 transition-colors"
                    aria-label="關閉訊息"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <ErrorAlert message={error} onDismiss={() => setError(null)} />
            )}
          </Card>
        )}

        {/* Goal Selection */}
        {!isLoadingGoals && goals.length > 0 && (
          <Card>
            <div className="mb-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2 flex items-center">
                <Target className="w-5 h-5 mr-2" />
                選擇要規劃的財務目標
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                選擇一個或多個目標，AI 將針對這些目標生成個人化的財務規劃建議
              </p>
            </div>
            <div className="space-y-3">
              {goals.map((goal) => {
                const isSelected = selectedGoalIds.has(goal.id);
                const progress = (goal.currentSavedAmount / goal.targetAmount) * 100;
                const remaining = goal.targetAmount - goal.currentSavedAmount;
                
                return (
                  <label
                    key={goal.id}
                    className={`flex items-start p-4 border-2 rounded-lg cursor-pointer transition-all ${
                      isSelected
                        ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-400"
                        : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleGoalSelection(goal.id)}
                      className="mt-1 w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <div className="ml-3 flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-semibold text-gray-900 dark:text-gray-100">
                          {goal.goalName}
                        </h4>
                        <span className="text-sm text-gray-500 dark:text-gray-400">
                          {formatDate(goal.targetDate)}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600 dark:text-gray-400">
                            目標金額：{formatCurrency(goal.targetAmount)}
                          </span>
                          <span className="text-gray-600 dark:text-gray-400">
                            進度：{progress.toFixed(1)}%
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                          <div
                            className="bg-blue-600 h-2 rounded-full transition-all"
                            style={{ width: `${Math.min(progress, 100)}%` }}
                          />
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          目前儲蓄：{formatCurrency(goal.currentSavedAmount)} / 
                          還需：{formatCurrency(remaining)}
                        </div>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </Card>
        )}

        {/* Generate Plan Button */}
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">
                生成財務規劃建議
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                基於您的記帳記錄和選定的財務目標，AI 將為您生成個人化的財務規劃建議
                {selectedGoalIds.size > 0 && (
                  <span className="ml-2 text-blue-600 dark:text-blue-400">
                    （已選擇 {selectedGoalIds.size} 個目標）
                  </span>
                )}
              </p>
            </div>
            <Button
              onClick={handleGeneratePlan}
              disabled={isLoading || selectedGoalIds.size === 0}
              className="min-w-[150px]"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  分析中...
                </>
              ) : (
                <>
                  <TrendingUp className="w-5 h-5 mr-2" />
                  開始分析
                </>
              )}
            </Button>
          </div>
        </Card>

        {/* Loading Animation (生成中) */}
        {isLoading && (
          <Card>
            <LoadingAnimation message="AI 正在分析您的財務狀況..." />
          </Card>
        )}

        {/* Initial Loading State */}
        {!isLoading && isInitialLoading ? (
          <div className="space-y-6">
            <SkeletonCard />
            <SkeletonCard />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          </div>
        ) : !isLoading && plan ? (
          <EnhancedNotionReport plan={plan} />
        ) : !isLoading ? (
          <Card>
            <div className="text-center py-12">
              <TrendingUp className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <p className="text-gray-500 dark:text-gray-400 text-lg mb-2">尚未生成財務規劃</p>
              <p className="text-gray-400 dark:text-gray-500 text-sm mb-4">
                點擊上方按鈕開始生成您的個人化財務規劃建議
              </p>
            </div>
          </Card>
        ) : null}
      </div>
    </Layout>
  );
}

