/**
 * 統一的錯誤提示組件
 * 用於在所有頁面中顯示一致的錯誤訊息
 */

"use client";

import { AlertCircle, X } from "lucide-react";
import { useState } from "react";

interface ErrorAlertProps {
  message: string;
  onDismiss?: () => void;
  className?: string;
}

export default function ErrorAlert({ message, onDismiss, className = "" }: ErrorAlertProps) {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) return null;

  const handleDismiss = () => {
    setIsVisible(false);
    if (onDismiss) {
      onDismiss();
    }
  };

  return (
    <div className={`bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 ${className}`}>
      <div className="flex items-start space-x-3">
        <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
        <div className="flex-1">
          <p className="text-sm text-red-800 dark:text-red-200 font-medium">錯誤</p>
          <p className="text-sm text-red-700 dark:text-red-300 mt-1">{message}</p>
        </div>
        {onDismiss && (
          <button
            onClick={handleDismiss}
            className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200 transition-colors"
            aria-label="關閉錯誤訊息"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}


