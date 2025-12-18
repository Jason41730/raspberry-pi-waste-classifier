"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Layout from "@/components/layout/Layout";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import type { LLMPlan } from "@/types";
import { TrendingUp, Loader2, Lightbulb, AlertCircle } from "lucide-react";

export default function PlanningPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [plan, setPlan] = useState<LLMPlan | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Session 檢查由 layout.tsx 處理
    if (session?.user?.id) {
      loadLatestPlan();
    }
  }, [router, session]);

  const loadLatestPlan = async () => {
    if (!session?.user?.id) return;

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

        {/* Plan Display */}
        {plan ? (
          <div className="space-y-6">
            {/* Summary Card */}
            <Card title="規劃摘要">
              <div className="flex items-start space-x-3">
                <Lightbulb className="w-6 h-6 text-yellow-500 mt-1 flex-shrink-0" />
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">{plan.planSummary}</p>
              </div>
            </Card>

            {/* Detailed Plan */}
            <Card title="詳細規劃報告">
              <div className="prose max-w-none">
                <div className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
                  {plan.planDetail}
                </div>
              </div>
            </Card>

            {/* Behavior Adjustments */}
            {plan.assumptions.behaviorAdjustments && (
              <Card title="行為調整建議">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {plan.assumptions.behaviorAdjustments.map((adjustment, index) => (
                    <div
                      key={index}
                      className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800"
                    >
                      <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">
                        {adjustment.behavior}
                      </h4>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                        每週減少: NT$ {adjustment.reduction.toLocaleString()}
                      </p>
                      <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
                        可提前 {adjustment.daysSaved} 天達成目標
                      </p>
                    </div>
                  ))}
                </div>
              </Card>
            )}

          </div>
        ) : (
          <Card>
            <div className="text-center py-12">
              <TrendingUp className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <p className="text-gray-500 dark:text-gray-400 text-lg mb-2">尚未生成財務規劃</p>
              <p className="text-gray-400 dark:text-gray-500 text-sm mb-4">
                點擊上方按鈕開始生成您的個人化財務規劃建議
              </p>
            </div>
          </Card>
        )}
      </div>
    </Layout>
  );
}

