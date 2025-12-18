/**
 * Notion 風格的財務規劃報告組件
 * 
 * 特色：
 * - 豐富的視覺層次（標題、引用、列表、卡片）
 * - 漸進式資訊呈現（不一次顯示所有內容）
 * - 互動式元素（hover、動畫）
 * - 保持專業感，不過度花哨
 */

"use client";

import React, { useState } from "react";
import type { LLMPlan } from "@/types";
import { 
  TrendingUp, 
  TrendingDown, 
  Target, 
  Calendar, 
  DollarSign,
  Lightbulb,
  CheckCircle2,
  ArrowRight,
  Sparkles
} from "lucide-react";

interface NotionStyleReportProps {
  plan: LLMPlan;
}

export default function NotionStyleReport({ plan }: NotionStyleReportProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['summary']));

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  // 解析 Markdown 內容（改進版本，支援更多格式）
  const parseMarkdown = (text: string) => {
    const lines = text.split('\n');
    const elements: React.ReactElement[] = [];
    let currentList: string[] = [];
    let inList = false;
    let currentParagraph: string[] = [];

    const flushList = () => {
      if (currentList.length > 0) {
        elements.push(
          <ul key={`list-${elements.length}`} className="space-y-2 mb-4 ml-4">
            {currentList.map((item, i) => (
              <li key={i} className="flex items-start space-x-2">
                <span className="text-planova-cadetBlue mt-1.5 flex-shrink-0">•</span>
                <span className="text-gray-700 dark:text-gray-300 leading-relaxed">{item.trim()}</span>
              </li>
            ))}
          </ul>
        );
        currentList = [];
        inList = false;
      }
    };

    const flushParagraph = () => {
      if (currentParagraph.length > 0) {
        const paragraphText = currentParagraph.join(' ');
        // 處理粗體
        const parts = paragraphText.split(/(\*\*.*?\*\*)/g);
        elements.push(
          <p key={`p-${elements.length}`} className="text-gray-700 dark:text-gray-300 mb-3 leading-relaxed">
            {parts.map((part, i) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return (
                  <strong key={i} className="font-semibold text-gray-900 dark:text-gray-100">
                    {part.slice(2, -2)}
                  </strong>
                );
              }
              return <span key={i}>{part}</span>;
            })}
          </p>
        );
        currentParagraph = [];
      }
    };

    lines.forEach((line, index) => {
      const trimmedLine = line.trim();

      // 標題
      if (trimmedLine.startsWith('## ')) {
        flushList();
        flushParagraph();
        const title = trimmedLine.replace('## ', '');
        elements.push(
          <h2 key={`h2-${index}`} className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-8 mb-4 flex items-center space-x-2">
            <Sparkles className="w-6 h-6 text-planova-cadetBlue flex-shrink-0" />
            <span>{title}</span>
          </h2>
        );
      }
      // 列表項
      else if (trimmedLine.startsWith('- ')) {
        flushParagraph();
        inList = true;
        currentList.push(trimmedLine.replace('- ', ''));
      }
      // 空行
      else if (!trimmedLine) {
        flushList();
        flushParagraph();
      }
      // 普通段落
      else {
        flushList();
        currentParagraph.push(trimmedLine);
      }
    });

    // 處理最後的內容
    flushList();
    flushParagraph();

    return elements;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* 摘要卡片 - Notion 風格 */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl p-6 border border-blue-200 dark:border-blue-800/50 shadow-sm">
        <div className="flex items-start space-x-3">
          <div className="p-2 bg-blue-100 dark:bg-blue-900/40 rounded-lg">
            <Lightbulb className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-2 uppercase tracking-wide">
              規劃摘要
            </h3>
            <p className="text-gray-800 dark:text-gray-200 leading-relaxed text-base">
              {plan.planSummary}
            </p>
          </div>
        </div>
      </div>

      {/* 行為調整建議 - 卡片網格 */}
      {plan.assumptions.behaviorAdjustments && plan.assumptions.behaviorAdjustments.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 flex items-center space-x-2">
            <Target className="w-5 h-5 text-planova-cadetBlue" />
            <span>行為調整建議</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plan.assumptions.behaviorAdjustments.map((adjustment, index) => (
              <div
                key={index}
                className="group relative bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 p-5 hover:shadow-lg hover:border-planova-cadetBlue dark:hover:border-planova-cadetBlue transition-all duration-200"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <div className="p-1.5 bg-green-100 dark:bg-green-900/30 rounded">
                      <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />
                    </div>
                    <h3 className="font-semibold text-gray-900 dark:text-gray-100">
                      {adjustment.behavior}
                    </h3>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                    <DollarSign className="w-4 h-4" />
                    <span>每週減少: <strong className="text-gray-900 dark:text-gray-100">NT$ {adjustment.reduction.toLocaleString()}</strong></span>
                  </div>
                  <div className="flex items-center space-x-2 text-sm">
                    <Calendar className="w-4 h-4 text-planova-cadetBlue" />
                    <span className="text-planova-cadetBlue font-medium">
                      可提前 {adjustment.daysSaved} 天達成目標
                    </span>
                  </div>
                </div>
                <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <ArrowRight className="w-4 h-4 text-gray-400" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 詳細報告 - Notion 風格 */}
      <div className="bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 flex items-center space-x-2">
            <Sparkles className="w-5 h-5 text-planova-cadetBlue" />
            <span>詳細規劃報告</span>
          </h2>
        </div>
        <div className="prose prose-slate dark:prose-invert max-w-none">
          <div className="text-gray-700 dark:text-gray-300 leading-relaxed">
            {parseMarkdown(plan.planDetail)}
          </div>
        </div>
      </div>

      {/* 統計資訊卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 p-4">
          <div className="flex items-center space-x-2 mb-2">
            <TrendingUp className="w-4 h-4 text-green-600 dark:text-green-400" />
            <span className="text-sm text-gray-600 dark:text-gray-400">每週支出</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            NT$ {(plan.assumptions?.weeklySpending ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Target className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-sm text-gray-600 dark:text-gray-400">儲蓄率</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {(plan.assumptions?.savingsRate ?? 0).toFixed(1)}%
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 p-4">
          <div className="flex items-center space-x-2 mb-2">
            <CheckCircle2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <span className="text-sm text-gray-600 dark:text-gray-400">建議數量</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {plan.assumptions.behaviorAdjustments?.length || 0}
          </p>
        </div>
      </div>
    </div>
  );
}

