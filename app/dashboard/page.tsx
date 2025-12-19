"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { fetchRecords } from "@/lib/apiClient";
import { formatCurrency, formatDate } from "@/lib/utils";
import { format, subDays } from "date-fns";
import Layout from "@/components/layout/Layout";
import Card from "@/components/ui/Card";
import LineChart from "@/components/charts/LineChart";
import PieChart from "@/components/charts/PieChart";
import type { AccountRecord, FinancialGoal } from "@/types";
import { TrendingUp, TrendingDown, DollarSign, Target } from "lucide-react";
import { Skeleton, SkeletonCard } from "@/components/ui/Skeleton";
import ErrorAlert from "@/components/ui/ErrorAlert";

export default function DashboardPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [records, setRecords] = useState<AccountRecord[]>([]);
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    // 使用 NextAuth session
    if (!session?.user?.id) {
      // Session 檢查由 layout 處理，這裡只是防禦性檢查
      return;
    }

    setIsLoading(true);
    setError(null); // 清除之前的錯誤
    try {
      // 從 API 載入記錄（包含 LINE Bot 記錄）
      const userRecords = await fetchRecords();
      setRecords(userRecords);

      // 從 API 載入財務目標
      const goalsResponse = await fetch("/api/goals", {
        credentials: "include",
      });
      if (goalsResponse.ok) {
        const userGoals = await goalsResponse.json();
        setGoals(userGoals);
      } else {
        console.error("Failed to load goals:", goalsResponse.status);
        setGoals([]);
        if (goalsResponse.status !== 401) {
          setError('載入財務目標時發生錯誤，請稍後再試');
        }
      }
    } catch (error) {
      console.error('Failed to load data:', error);
      // 如果 API 失敗，顯示錯誤訊息
      if (error instanceof Error && error.message === 'Unauthorized') {
        router.push('/login');
      } else {
        setError('載入數據時發生錯誤，請稍後再試');
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    // 當頁面從隱藏變為可見時自動刷新數據（例如用戶從 LINE Bot 返回）
    let lastRefreshTime = Date.now();
    const MIN_REFRESH_INTERVAL = 5000; // 最少 5 秒間隔，避免頻繁刷新

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const now = Date.now();
        // 只有在距離上次刷新超過 5 秒時才刷新
        if (now - lastRefreshTime >= MIN_REFRESH_INTERVAL) {
          lastRefreshTime = now;
          loadData();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  // 使用 useMemo 實時計算統計數據（當 records 變化時自動更新）
  const stats = useMemo(() => {
    const totalExpense = records
      .filter((r) => !r.type || r.type === "expense") // 沒有 type 的舊記錄視為支出
      .reduce((sum, r) => sum + r.amount, 0);
    const totalIncome = records
      .filter((r) => r.type === "income")
      .reduce((sum, r) => sum + r.amount, 0);
    return {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
    };
  }, [records]);

  // Prepare chart data
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = subDays(new Date(), 6 - i);
    return format(date, "MM/dd");
  });

  const lineChartData = last7Days.map((dateStr) => {
    const dayRecords = records.filter(
      (r) => format(new Date(r.date), "MM/dd") === dateStr
    );
    return {
      date: dateStr,
      income: dayRecords
        .filter((r) => r.type === "income")
        .reduce((sum, r) => sum + r.amount, 0),
      expense: dayRecords
        .filter((r) => !r.type || r.type === "expense") // 兼容舊記錄
        .reduce((sum, r) => sum + r.amount, 0),
    };
  });

  const categoryData = records
    .filter((r) => !r.type || r.type === "expense") // 兼容舊記錄
    .reduce((acc, record) => {
      acc[record.category] = (acc[record.category] || 0) + record.amount;
      return acc;
    }, {} as Record<string, number>);

  const pieChartData = Object.entries(categoryData).map(([name, value]) => ({
    name,
    value,
  }));

  const recentRecords = records.slice(0, 5);

  return (
    <Layout>
      <div className="space-y-4 md:space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-gray-100">儀表板</h1>
          <p className="text-sm md:text-base text-gray-600 dark:text-gray-400 mt-1">查看您的財務概況</p>
        </div>

        {/* Error Message */}
        {error && (
          <Card>
            <ErrorAlert message={error} onDismiss={() => setError(null)} />
          </Card>
        )}

        {/* Loading State */}
        {isLoading ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          </div>
        ) : (
          <>
        {/* Stats Cards - 手機版單欄，桌面版三欄 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">總收入</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-1">
                  {formatCurrency(stats.totalIncome)}
                </p>
              </div>
              <div className="p-3 bg-planova-coral/20 dark:bg-planova-coral/30 rounded-full">
                <TrendingUp className="w-6 h-6 text-planova-coral dark:text-planova-coralLight" />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">總支出</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-1">
                  {formatCurrency(stats.totalExpense)}
                </p>
              </div>
              <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-full">
                <TrendingDown className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">餘額</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-1">
                  {formatCurrency(stats.balance)}
                </p>
              </div>
              <div className="p-3 bg-planova-cadetBlue rounded-full">
                <DollarSign className="w-6 h-6 text-white" />
              </div>
            </div>
          </Card>
        </div>

        {/* Charts - 手機版單欄，桌面版兩欄 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
          <Card title="收支趨勢">
            <LineChart data={lineChartData} />
          </Card>

          <Card title="支出類別">
            <PieChart data={pieChartData} />
          </Card>
        </div>

        {/* Goals and Recent Records - 手機版單欄，桌面版兩欄 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
          <Card title="財務目標">
            <div className="space-y-4">
              {goals.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400 text-center py-4">尚無目標</p>
              ) : (
                goals.map((goal) => {
                  const progress = (goal.currentSavedAmount / goal.targetAmount) * 100;
                  return (
                    <div key={goal.id} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium text-gray-900 dark:text-gray-100">{goal.goalName}</h4>
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                          {formatCurrency(goal.currentSavedAmount)} / {formatCurrency(goal.targetAmount)}
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-2">
                        <div
                          className="bg-planova-cadetBlue h-2 rounded-full transition-all"
                          style={{ width: `${Math.min(progress, 100)}%` }}
                        />
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        進度: {progress.toFixed(1)}%
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </Card>

          <Card title="最新記帳記錄">
            <div className="space-y-3">
              {recentRecords.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400 text-center py-4">尚無記錄</p>
              ) : (
                recentRecords.map((record) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-700/50 rounded-lg"
                  >
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">{record.description}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {record.category} • {formatDate(record.date)}
                      </p>
                    </div>
                    <p
                      className={`text-lg font-semibold ${
                        record.type === "income" ? "text-planova-coral dark:text-planova-coralLight" : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {record.type === "income" ? "+" : "-"}
                      {formatCurrency(record.amount)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
          </>
        )}
      </div>
    </Layout>
  );
}

