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
import type { LLMPlan } from "@/types";
import { TrendingUp, Loader2, AlertCircle } from "lucide-react";

export default function PlanningPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [plan, setPlan] = useState<LLMPlan | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Session 檢查由 layout.tsx 處理
    if (session?.user?.id) {
      loadLatestPlan();
    }
  }, [router, session]);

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

    try {
      const response = await fetch("/api/llm/plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      });

      console.log('[Financial Planning] Response status:', response.status, response.statusText);

      if (response.ok) {
        const data = await response.json();
        console.log('[Financial Planning] Plan generated successfully:', data);
        setPlan(data);
        setError(null);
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

        {/* Error Message */}
        {error && (
          <Card>
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-start space-x-3">
                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm text-red-800 font-medium">錯誤</p>
                  <p className="text-sm text-red-700 mt-1">{error}</p>
                </div>
              </div>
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
                基於您的記帳記錄和財務目標，AI 將為您生成個人化的財務規劃建議
              </p>
            </div>
            <Button
              onClick={handleGeneratePlan}
              disabled={isLoading}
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

