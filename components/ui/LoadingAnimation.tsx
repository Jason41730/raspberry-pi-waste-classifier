/**
 * 可愛的載入動畫組件
 * 用於財務規劃生成時的等待動畫
 */

"use client";

import { Sparkles, TrendingUp, Calculator, Lightbulb } from "lucide-react";

interface LoadingAnimationProps {
  message?: string;
}

export default function LoadingAnimation({ message = "AI 正在分析您的財務狀況..." }: LoadingAnimationProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      {/* 主要動畫 */}
      <div className="relative mb-8 w-40 h-40 mx-auto">
        {/* 外圈旋轉的圖標 */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative w-32 h-32">
            <div className="absolute inset-0 border-4 border-blue-200 dark:border-blue-800 rounded-full animate-spin" style={{ animationDuration: '2s' }} />
            <div className="absolute inset-0 border-4 border-transparent border-t-blue-500 dark:border-t-blue-400 rounded-full animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
          </div>
        </div>
        
        {/* 中心圖標 */}
        <div className="relative z-10 flex items-center justify-center w-32 h-32">
          <div className="p-6 bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-900/40 dark:to-indigo-900/40 rounded-full shadow-lg">
            <Sparkles className="w-12 h-12 text-blue-600 dark:text-blue-400 animate-pulse" />
          </div>
        </div>

        {/* 浮動的小圖標 */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-bounce" style={{ animationDuration: '2s', animationDelay: '0s' }}>
          <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-full shadow-md">
            <TrendingUp className="w-5 h-5 text-green-600 dark:text-green-400" />
          </div>
        </div>
        <div className="absolute bottom-0 left-0 -translate-x-1/2 translate-y-1/2 animate-bounce" style={{ animationDuration: '2.5s', animationDelay: '0.5s' }}>
          <div className="p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-full shadow-md">
            <Calculator className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
          </div>
        </div>
        <div className="absolute bottom-0 right-0 translate-x-1/2 translate-y-1/2 animate-bounce" style={{ animationDuration: '2.2s', animationDelay: '1s' }}>
          <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-full shadow-md">
            <Lightbulb className="w-5 h-5 text-purple-600 dark:text-purple-400" />
          </div>
        </div>
      </div>

      {/* 文字提示 */}
      <div className="text-center space-y-2">
        <p className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          {message}
        </p>
        <div className="flex items-center justify-center space-x-1">
          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-4">
          這可能需要 10-30 秒，請稍候...
        </p>
      </div>
    </div>
  );
}

