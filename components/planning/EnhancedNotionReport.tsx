/**
 * 增強版 Notion 風格財務規劃報告
 * 
 * 特色：
 * - 更多元的排版（引用、callout、toggle、圖表）
 * - 整合儀表板圖表（支出趨勢、類別分布）
 * - 更豐富的視覺層次
 * - 保持專業感，不過度花哨
 */

"use client";

import React, { useState, useEffect } from "react";
import type { LLMPlan, AccountRecord } from "@/types";
import LineChart from "@/components/charts/LineChart";
import PieChart from "@/components/charts/PieChart";
import { 
  TrendingUp, 
  TrendingDown, 
  Target, 
  Calendar, 
  DollarSign,
  Lightbulb,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Quote,
  AlertTriangle,
  Info,
  ChevronDown,
  ChevronRight,
  BarChart3,
  PieChart as PieChartIcon
} from "lucide-react";
import { format, subDays } from "date-fns";

interface EnhancedNotionReportProps {
  plan: LLMPlan;
}

export default function EnhancedNotionReport({ plan }: EnhancedNotionReportProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['summary', 'charts']));
  const [records, setRecords] = useState<AccountRecord[]>([]);
  const [isLoadingCharts, setIsLoadingCharts] = useState(true);

  // 載入記帳記錄用於圖表
  useEffect(() => {
    const loadRecords = async () => {
      try {
        const response = await fetch("/api/records", {
          credentials: "include",
        });
        if (response.ok) {
          const data = await response.json();
          setRecords(data);
        }
      } catch (error) {
        console.error("Error loading records for charts:", error);
      } finally {
        setIsLoadingCharts(false);
      }
    };
    loadRecords();
  }, []);

  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  // 準備圖表數據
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
        .filter((r) => r.type === "expense")
        .reduce((sum, r) => sum + r.amount, 0),
    };
  });

  const categoryData = records
    .filter((r) => r.type === "expense")
    .reduce((acc, record) => {
      acc[record.category] = (acc[record.category] || 0) + record.amount;
      return acc;
    }, {} as Record<string, number>);

  const pieChartData = Object.entries(categoryData)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([name, value]) => ({
      name,
      value,
    }));

  // 解析 Markdown 並支援更多格式
  const parseMarkdown = (text: string) => {
    const lines = text.split('\n');
    const elements: React.ReactElement[] = [];
    let currentList: string[] = [];
    let inList = false;
    let currentParagraph: string[] = [];
    let inCallout = false;
    let calloutType: 'info' | 'warning' | 'tip' = 'info';
    let calloutContent: string[] = [];

    const flushList = () => {
      if (currentList.length > 0) {
        // 卡片化列表
        elements.push(
          <div
            key={`list-card-${elements.length}`}
            className="bg-gray-50 dark:bg-slate-900/50 rounded-lg p-4 border-l-3 border-blue-300 dark:border-blue-600 mb-4"
          >
            <ul className="space-y-2 ml-4 list-disc">
              {currentList.map((item, i) => (
                <li key={i} className="text-gray-700 dark:text-gray-300 leading-relaxed">
                  {item.trim()}
                </li>
              ))}
            </ul>
          </div>
        );
        currentList = [];
        inList = false;
      }
    };

    const flushParagraph = () => {
      if (currentParagraph.length > 0) {
        const paragraphText = currentParagraph.join(' ');
        const parts = paragraphText.split(/(\*\*.*?\*\*)/g);
        // 卡片化段落
        elements.push(
          <div
            key={`p-card-${elements.length}`}
            className="bg-gray-50 dark:bg-slate-900/50 rounded-lg p-4 border-l-3 border-gray-300 dark:border-slate-600 hover:bg-gray-100 dark:hover:bg-slate-900 transition-colors mb-3"
          >
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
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
          </div>
        );
        currentParagraph = [];
      }
    };

    const flushCallout = () => {
      if (calloutContent.length > 0) {
        const content = calloutContent.join(' ');
        const bgColors = {
          info: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800',
          warning: 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800',
          tip: 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800',
        };
        const iconColors = {
          info: 'text-blue-600 dark:text-blue-400',
          warning: 'text-yellow-600 dark:text-yellow-400',
          tip: 'text-green-600 dark:text-green-400',
        };
        const Icon = calloutType === 'warning' ? AlertTriangle : calloutType === 'tip' ? Lightbulb : Info;

        elements.push(
          <div key={`callout-${elements.length}`} className={`${bgColors[calloutType]} border-l-4 rounded-r-lg p-4 mb-4`}>
            <div className="flex items-start space-x-3">
              <Icon className={`w-5 h-5 ${iconColors[calloutType]} mt-0.5 flex-shrink-0`} />
              <p className="text-gray-800 dark:text-gray-200 leading-relaxed">{content}</p>
            </div>
          </div>
        );
        calloutContent = [];
        inCallout = false;
      }
    };

    lines.forEach((line, index) => {
      const trimmedLine = line.trim();

      // Callout（引用框）
      if (trimmedLine.startsWith('> ')) {
        flushList();
        flushParagraph();
        if (!inCallout) {
          inCallout = true;
          calloutType = 'info';
        }
        calloutContent.push(trimmedLine.replace('> ', ''));
      }
      // 標題
      else if (trimmedLine.startsWith('## ')) {
        flushList();
        flushParagraph();
        flushCallout();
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
        flushCallout();
        inList = true;
        currentList.push(trimmedLine.replace('- ', ''));
      }
      // 空行
      else if (!trimmedLine) {
        flushList();
        flushParagraph();
        flushCallout();
      }
      // 普通段落
      else {
        flushList();
        flushCallout();
        currentParagraph.push(trimmedLine);
      }
    });

    flushList();
    flushParagraph();
    flushCallout();

    return elements;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* 摘要卡片 - Notion Callout 風格 */}
      <div className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-blue-900/20 dark:via-indigo-900/20 dark:to-purple-900/20 rounded-xl p-6 border-l-4 border-blue-500 dark:border-blue-400 shadow-sm">
        <div className="flex items-start space-x-4">
          <div className="p-3 bg-blue-100 dark:bg-blue-900/40 rounded-lg flex-shrink-0">
            <Lightbulb className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex-1">
            <div className="flex items-center space-x-2 mb-2">
              <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-100 uppercase tracking-wide">
                規劃摘要
              </h3>
              <Quote className="w-4 h-4 text-blue-400" />
            </div>
            <p className="text-gray-800 dark:text-gray-200 leading-relaxed text-base font-medium">
              {plan.planSummary}
            </p>
          </div>
        </div>
      </div>

      {/* 可展開的圖表區塊 */}
      <div className="bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 overflow-hidden">
        <button
          onClick={() => toggleSection('charts')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors"
        >
          <div className="flex items-center space-x-3">
            {expandedSections.has('charts') ? (
              <ChevronDown className="w-5 h-5 text-gray-400" />
            ) : (
              <ChevronRight className="w-5 h-5 text-gray-400" />
            )}
            <BarChart3 className="w-5 h-5 text-planova-cadetBlue" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              財務數據視覺化
            </h2>
          </div>
        </button>
        {expandedSections.has('charts') && (
          <div className="px-4 pb-4 space-y-4 animate-in slide-in-from-top-2 duration-300">
            {isLoadingCharts ? (
              <div className="h-64 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-planova-cadetBlue"></div>
              </div>
            ) : (
              <>
                <div className="bg-gray-50 dark:bg-slate-900/50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 flex items-center space-x-2">
                    <TrendingUp className="w-4 h-4" />
                    <span>最近 7 天收支趨勢</span>
                  </h3>
                  <LineChart data={lineChartData} />
                </div>
                {pieChartData.length > 0 && (
                  <div className="bg-gray-50 dark:bg-slate-900/50 rounded-lg p-4">
                    <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 flex items-center space-x-2">
                      <PieChartIcon className="w-4 h-4" />
                      <span>支出類別分布（前 5 名）</span>
                    </h3>
                    <PieChart data={pieChartData} />
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* 行為調整建議 - 改進的卡片設計 */}
      {plan.assumptions.behaviorAdjustments && plan.assumptions.behaviorAdjustments.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
              <Target className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
              行為調整建議
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plan.assumptions.behaviorAdjustments.map((adjustment, index) => (
              <div
                key={index}
                className="group relative bg-white dark:bg-slate-800 rounded-lg border-2 border-gray-200 dark:border-slate-700 p-5 hover:shadow-xl hover:border-planova-cadetBlue dark:hover:border-planova-cadetBlue transition-all duration-300 hover:-translate-y-1"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center space-x-2 flex-1">
                    <div className="p-2 bg-gradient-to-br from-green-100 to-emerald-100 dark:from-green-900/30 dark:to-emerald-900/30 rounded-lg">
                      <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" />
                    </div>
                    <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-base">
                      {adjustment.behavior}
                    </h3>
                  </div>
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <ArrowRight className="w-4 h-4 text-gray-400" />
                  </div>
                </div>
                <div className="space-y-3 pt-3 border-t border-gray-100 dark:border-slate-700">
                  <div className="flex items-center space-x-2 text-sm">
                    <div className="p-1.5 bg-blue-50 dark:bg-blue-900/20 rounded">
                      <DollarSign className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <span className="text-gray-600 dark:text-gray-400">
                      每週減少: <strong className="text-gray-900 dark:text-gray-100 font-semibold">NT$ {adjustment.reduction.toLocaleString()}</strong>
                    </span>
                  </div>
                  <div className="flex items-center space-x-2 text-sm">
                    <div className="p-1.5 bg-purple-50 dark:bg-purple-900/20 rounded">
                      <Calendar className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    </div>
                    <span className="text-planova-cadetBlue font-semibold">
                      可提前 {adjustment.daysSaved} 天達成目標
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 詳細報告 - 卡片化設計 */}
      <div className="space-y-4">
        <div className="flex items-center space-x-3 mb-4">
          <div className="p-2 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg">
            <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
            詳細規劃報告
          </h2>
        </div>
        
        {/* 將詳細報告內容卡片化 */}
        <div className="bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 p-6">
          <div className="prose prose-slate dark:prose-invert max-w-none">
            <div className="text-gray-700 dark:text-gray-300 leading-relaxed space-y-2">
              {parseMarkdown(plan.planDetail)}
            </div>
          </div>
        </div>
      </div>

      {/* 統計資訊卡片 - 改進設計 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-lg border border-green-200 dark:border-green-800 p-5">
          <div className="flex items-center space-x-2 mb-3">
            <div className="p-2 bg-green-100 dark:bg-green-900/40 rounded-lg">
              <TrendingUp className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">每週支出</span>
          </div>
          <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            NT$ {(plan.assumptions?.weeklySpending ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg border border-blue-200 dark:border-blue-800 p-5">
          <div className="flex items-center space-x-2 mb-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/40 rounded-lg">
              <Target className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">儲蓄率</span>
          </div>
          <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            {(plan.assumptions?.savingsRate ?? 0).toFixed(1)}%
          </p>
        </div>
        {/* 第三個卡片：改為更有意義的指標 */}
        {(() => {
          const adjustments = plan.assumptions.behaviorAdjustments || [];
          // 計算總節省金額（所有建議的每週減少金額加總）
          const totalWeeklyReduction = adjustments.reduce((sum, adj) => sum + adj.reduction, 0);
          // 計算最快達成時間（最小的 daysSaved）
          const fastestDaysSaved = adjustments.length > 0 
            ? Math.min(...adjustments.map(adj => adj.daysSaved))
            : null;
          
          // 如果有建議，顯示總節省金額；否則顯示最快達成時間或預設值
          const displayValue = totalWeeklyReduction > 0 
            ? `NT$ ${totalWeeklyReduction.toLocaleString()}`
            : fastestDaysSaved !== null
            ? `${fastestDaysSaved} 天`
            : '0';
          
          const displayLabel = totalWeeklyReduction > 0
            ? '每週總節省'
            : fastestDaysSaved !== null
            ? '最快達成'
            : '建議數量';
          
          const displaySubtext = totalWeeklyReduction > 0
            ? '所有建議加總'
            : fastestDaysSaved !== null
            ? '最快可提前天數'
            : '調整建議數';
          
          return (
            <div className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-lg border border-purple-200 dark:border-purple-800 p-5">
              <div className="flex items-center space-x-2 mb-3">
                <div className="p-2 bg-purple-100 dark:bg-purple-900/40 rounded-lg">
                  {totalWeeklyReduction > 0 ? (
                    <DollarSign className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  ) : fastestDaysSaved !== null ? (
                    <Calendar className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  )}
                </div>
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300 block">{displayLabel}</span>
                  {displaySubtext && (
                    <span className="text-xs text-gray-500 dark:text-gray-400">{displaySubtext}</span>
                  )}
                </div>
              </div>
              <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                {displayValue}
              </p>
            </div>
          );
        })()}
      </div>
    </div>
  );
}

