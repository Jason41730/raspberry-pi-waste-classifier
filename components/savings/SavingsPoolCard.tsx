/**
 * 總儲蓄池卡片組件
 * 
 * 顯示總儲蓄、已分配、未分配金額
 */

"use client";

import React from "react";
import { DollarSign, TrendingUp, Target, Wallet } from "lucide-react";
import Card from "@/components/ui/Card";

interface SavingsPoolCardProps {
  totalSavings: number;
  allocatedSavings: number;
  unallocatedSavings: number;
  isLoading?: boolean;
}

export default function SavingsPoolCard({
  totalSavings,
  allocatedSavings,
  unallocatedSavings,
  isLoading = false,
}: SavingsPoolCardProps) {
  const allocationRate = totalSavings > 0 ? (allocatedSavings / totalSavings) * 100 : 0;

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 dark:bg-slate-700 rounded w-1/3"></div>
          <div className="h-12 bg-gray-200 dark:bg-slate-700 rounded"></div>
          <div className="h-4 bg-gray-200 dark:bg-slate-700 rounded"></div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-800">
      <div className="flex items-center space-x-3 mb-4">
        <div className="p-2 bg-blue-100 dark:bg-blue-900/40 rounded-lg">
          <Wallet className="w-5 h-5 text-blue-600 dark:text-blue-400" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
          總儲蓄池
        </h2>
      </div>

      {/* 總儲蓄金額 */}
      <div className="mb-6">
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">總儲蓄</p>
        <p className="text-4xl font-bold text-gray-900 dark:text-gray-100">
          NT$ {totalSavings.toLocaleString()}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          總收入 - 總支出
        </p>
      </div>

      {/* 分配進度條 */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            已分配
          </span>
          <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">
            {allocationRate.toFixed(1)}%
          </span>
        </div>
        <div className="w-full h-3 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
            style={{ width: `${allocationRate}%` }}
          ></div>
        </div>
      </div>

      {/* 已分配 / 未分配 */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-3 border border-blue-200 dark:border-blue-800">
          <div className="flex items-center space-x-2 mb-1">
            <Target className="w-4 h-4 text-green-600 dark:text-green-400" />
            <span className="text-xs text-gray-600 dark:text-gray-400">已分配</span>
          </div>
          <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
            NT$ {allocatedSavings.toLocaleString()}
          </p>
        </div>
        <div className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-3 border border-blue-200 dark:border-blue-800">
          <div className="flex items-center space-x-2 mb-1">
            <TrendingUp className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span className="text-xs text-gray-600 dark:text-gray-400">未分配</span>
          </div>
          <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
            NT$ {unallocatedSavings.toLocaleString()}
          </p>
        </div>
      </div>
    </Card>
  );
}

