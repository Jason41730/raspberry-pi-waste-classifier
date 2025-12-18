/**
 * 可愛的載入動畫組件
 * 用於財務規劃生成時的等待動畫
 */

"use client";

import { Sparkles, TrendingUp, Calculator, Lightbulb } from "lucide-react";
import { useMemo } from "react";

interface LoadingAnimationProps {
  message?: string;
}

// 有趣的主訊息選項
const mainMessages = [
  "正在為您調配財務魔法...",
  "AI 大廚正在為您準備理財大餐...",
  "數字正在鍋子裡翻滾中...",
  "正在為您的錢包把脈...",
  "財務規劃正在烤箱裡加熱中...",
  "AI 正在為您精心調製理財配方...",
  "正在為您計算最完美的財務藍圖...",
  "您的財務報告正在路上...",
  "正在為您整理財務拼圖...",
  "AI 正在為您打造專屬理財方案...",
];

// 有趣的副標題選項
const subMessages = [
  "再等一下下就好～",
  "馬上就出爐了！",
  "正在最後調味中...",
  "快好了，別急～",
  "再給 AI 一點時間施展魔法...",
  "正在為您精心準備中...",
  "就快完成了！",
  "正在為您打包最棒的建議...",
];

export default function LoadingAnimation({ message }: LoadingAnimationProps) {
  // 隨機選擇訊息（使用 useMemo 確保每次組件載入時只選擇一次）
  const randomMainMessage = useMemo(() => {
    return message || mainMessages[Math.floor(Math.random() * mainMessages.length)];
  }, [message]);

  const randomSubMessage = useMemo(() => {
    return subMessages[Math.floor(Math.random() * subMessages.length)];
  }, []);
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      {/* 主要動畫 */}
      <div className="relative mb-8 w-40 h-40 mx-auto">
        {/* 中心圖標 */}
        <div className="relative z-10 flex items-center justify-center w-32 h-32 mx-auto">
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
          {randomMainMessage}
        </p>
        <div className="flex items-center justify-center space-x-1">
          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
          <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-4">
          {randomSubMessage}
        </p>
      </div>
    </div>
  );
}

