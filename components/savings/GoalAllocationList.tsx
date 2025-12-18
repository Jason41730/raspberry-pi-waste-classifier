/**
 * 目標分配列表組件
 * 
 * 顯示所有目標及其已分配金額
 */

"use client";

import React from "react";
import Card from "@/components/ui/Card";
import { Target, TrendingUp, Calendar } from "lucide-react";
import { format } from "date-fns";

interface GoalAllocation {
  id: string;
  goalName: string;
  allocatedAmount: number;
  targetAmount: number;
  progress: number;
}

interface GoalAllocationListProps {
  goals: GoalAllocation[];
  isLoading?: boolean;
  onReallocate?: (goalId: string) => void; // 重新分配按鈕點擊
}

export default function GoalAllocationList({
  goals,
  isLoading = false,
  onReallocate,
}: GoalAllocationListProps) {
  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-gray-200 dark:bg-slate-700 rounded"></div>
          ))}
        </div>
      </Card>
    );
  }

  if (goals.length === 0) {
    return (
      <Card className="p-6">
        <div className="text-center py-8">
          <Target className="w-12 h-12 text-gray-400 dark:text-gray-500 mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">
            尚未設定任何財務目標
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="flex items-center space-x-3 mb-6">
        <div className="p-2 bg-purple-100 dark:bg-purple-900/40 rounded-lg">
          <Target className="w-5 h-5 text-purple-600 dark:text-purple-400" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
          目標分配狀況
        </h2>
      </div>

      <div className="space-y-4">
        {goals.map((goal) => {
          const remaining = goal.targetAmount - goal.allocatedAmount;
          const isCompleted = goal.progress >= 100;

          return (
            <div
              key={goal.id}
              className={`p-4 rounded-lg border-2 transition-all ${
                isCompleted
                  ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800"
                  : "bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 hover:border-purple-300 dark:hover:border-purple-700"
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">
                    {goal.goalName}
                    {isCompleted && (
                      <span className="ml-2 text-xs font-normal text-green-600 dark:text-green-400">
                        ✓ 已完成
                      </span>
                    )}
                  </h3>
                  <div className="flex items-center space-x-4 text-sm text-gray-600 dark:text-gray-400">
                    <span>
                      目標: <strong className="text-gray-900 dark:text-gray-100">NT$ {goal.targetAmount.toLocaleString()}</strong>
                    </span>
                    <span>
                      已分配: <strong className="text-purple-600 dark:text-purple-400">NT$ {goal.allocatedAmount.toLocaleString()}</strong>
                    </span>
                    {!isCompleted && (
                      <span>
                        還需: <strong className="text-amber-600 dark:text-amber-400">NT$ {remaining.toLocaleString()}</strong>
                      </span>
                    )}
                  </div>
                </div>
                {onReallocate && !isCompleted && (
                  <button
                    onClick={() => onReallocate(goal.id)}
                    className="ml-4 px-3 py-1.5 text-xs font-medium text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg transition-colors"
                  >
                    重新分配
                  </button>
                )}
              </div>

              {/* 進度條 */}
              <div className="mt-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    進度
                  </span>
                  <span className="text-xs font-semibold text-gray-900 dark:text-gray-100">
                    {goal.progress.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      isCompleted
                        ? "bg-gradient-to-r from-green-500 to-emerald-500"
                        : "bg-gradient-to-r from-purple-500 to-pink-500"
                    }`}
                    style={{ width: `${Math.min(goal.progress, 100)}%` }}
                  ></div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

