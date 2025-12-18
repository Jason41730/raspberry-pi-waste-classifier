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
import PredictionChart from "@/components/charts/PredictionChart";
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
  PieChart as PieChartIcon,
  Minus,
  X,
  Maximize2
} from "lucide-react";
import { format, subDays } from "date-fns";

interface EnhancedNotionReportProps {
  plan: LLMPlan;
}

/**
 * 驗證財務規劃數據的合理性
 */
function validatePlanData(plan: LLMPlan): { isValid: boolean; warnings: string[] } {
  const warnings: string[] = [];
  
  // 驗證儲蓄率範圍：0-100%
  const savingsRate = plan.assumptions?.savingsRate ?? 0;
  if (savingsRate < 0 || savingsRate > 100) {
    warnings.push(`儲蓄率異常：${savingsRate.toFixed(1)}%（應在 0-100% 之間）`);
  }
  
  // 驗證每週支出必須為正數
  const weeklySpending = plan.assumptions?.weeklySpending ?? 0;
  if (weeklySpending < 0) {
    warnings.push(`每週支出異常：NT$ ${weeklySpending.toLocaleString()}（應為正數）`);
  }
  
  // 驗證行為調整建議
  const adjustments = plan.assumptions?.behaviorAdjustments || [];
  adjustments.forEach((adj, index) => {
    if (adj.reduction < 0) {
      warnings.push(`建議 ${index + 1} 的減少金額異常：NT$ ${adj.reduction.toLocaleString()}（應為正數）`);
    }
    if (adj.daysSaved < 0) {
      warnings.push(`建議 ${index + 1} 的提前天數異常：${adj.daysSaved} 天（應為正數）`);
    }
  });
  
  // 驗證日期（如果有的話）
  if (plan.createdAt) {
    const createdAt = new Date(plan.createdAt);
    if (isNaN(createdAt.getTime())) {
      warnings.push('創建日期無效');
    }
  }
  
  return {
    isValid: warnings.length === 0,
    warnings,
  };
}

export default function EnhancedNotionReport({ plan }: EnhancedNotionReportProps) {
  // 驗證數據
  const validation = validatePlanData(plan);
  
  // 如果數據異常，使用安全的預設值
  const safePlan: LLMPlan = {
    ...plan,
    assumptions: {
      ...plan.assumptions,
      savingsRate: Math.max(0, Math.min(100, plan.assumptions?.savingsRate ?? 0)),
      weeklySpending: Math.max(0, plan.assumptions?.weeklySpending ?? 0),
      behaviorAdjustments: (plan.assumptions?.behaviorAdjustments || []).map(adj => ({
        ...adj,
        reduction: Math.max(0, adj.reduction),
        daysSaved: Math.max(0, adj.daysSaved),
      })),
    },
  };

  // Notion Divider 組件 - 更柔和的樣式
  const NotionDivider = () => (
    <div className="my-8 flex items-center">
      <div className="flex-1 border-t border-gray-200/60 dark:border-slate-700/60"></div>
      <div className="px-4">
        <div className="w-8 h-0.5 bg-gradient-to-r from-transparent via-planova-cadetBlue/30 to-transparent dark:via-planova-cadetBlueLight/30"></div>
      </div>
      <div className="flex-1 border-t border-gray-200/60 dark:border-slate-700/60"></div>
    </div>
  );
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['summary', 'charts']));
  const [records, setRecords] = useState<AccountRecord[]>([]);
  const [isLoadingCharts, setIsLoadingCharts] = useState(true);
  const [expandedDetailSections, setExpandedDetailSections] = useState<Set<string>>(new Set());
  const [expandedChart, setExpandedChart] = useState<{ type: 'line' | 'pie'; data: any } | null>(null);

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

  const toggleDetailSection = (section: string) => {
    const newExpanded = new Set(expandedDetailSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedDetailSections(newExpanded);
  };

  // 提取關鍵信息（數字、重點建議）
  const extractKeyPoints = (content: string): { numbers: string[]; highlights: string[]; summary: string } => {
    const numbers: string[] = [];
    const highlights: string[] = [];
    const lines = content.split('\n');
    
    // 優先提取螢光筆標記（==text==）的內容 - 提取完整句子
    lines.forEach(line => {
      const trimmed = line.trim();
      const highlightMatches = trimmed.match(/==(.+?)==/g);
      if (highlightMatches) {
        highlightMatches.forEach(match => {
          const text = match.replace(/==/g, '').trim();
          // 提取包含螢光筆標記的完整句子，而不只是標記的部分
          if (text && text.length > 0 && text.length < 100) {
            // 如果標記的內容本身就是完整句子，直接使用
            if (text.length > 20 && (text.includes('。') || text.includes('，') || text.includes('：'))) {
              highlights.push(text);
            } else {
              // 否則提取包含標記的完整句子
              const sentenceMatch = trimmed.match(/(.+?==.+?==.+?)/);
              if (sentenceMatch && sentenceMatch[1].length < 100) {
                const fullSentence = sentenceMatch[1].replace(/==/g, '').trim();
                if (fullSentence && !highlights.some(h => h.includes(fullSentence) || fullSentence.includes(h))) {
                  highlights.push(fullSentence);
                }
              } else {
                highlights.push(text);
              }
            }
          }
        });
      }
    });
    
    // 提取數字（NT$、%、天數等）- 只提取有意義的關鍵數字
    const numberPatterns = [
      /NT\$?\s*[\d,]+/g,
      /[\d,.]+%/g,
      /[\d,]+\s*天/g,
      /[\d,]+\s*週/g,
      /[\d,]+\s*個月/g,
    ];
    
    const allNumbers: string[] = [];
    numberPatterns.forEach(pattern => {
      const matches = content.match(pattern);
      if (matches) {
        allNumbers.push(...matches);
      }
    });
    
    // 只保留前5個不重複的關鍵數字
    numbers.push(...[...new Set(allNumbers)].slice(0, 5));
    
    // 如果還沒有足夠的 highlights，補充其他重點
    if (highlights.length < 2) {
      lines.forEach(line => {
        const trimmed = line.trim();
        // 粗體文字（但跳過已經在螢光筆中的）
        const boldMatches = trimmed.match(/\*\*(.+?)\*\*/g);
        if (boldMatches && highlights.length < 2) {
          boldMatches.forEach(m => {
            const text = m.replace(/\*\*/g, '').trim();
            // 檢查是否已經在 highlights 中（避免重複）
            if (text && text.length > 10 && !highlights.some(h => h.includes(text) || text.includes(h))) {
              highlights.push(text);
            }
          });
        }
        // 包含"建議"、"可以"、"應該"、"觀察"的句子（但跳過已經在螢光筆中的）
        if ((trimmed.includes('建議') || trimmed.includes('可以') || trimmed.includes('應該') || trimmed.includes('觀察')) && highlights.length < 2) {
          const sentence = trimmed.substring(0, 90);
          if (sentence.length > 15 && !highlights.some(h => h.includes(sentence) || sentence.includes(h))) {
            highlights.push(sentence);
          }
        }
      });
    }
    
    // 生成一句話摘要（優先使用第一個 highlight，或取前兩行非標題內容）
    let summary = '';
    if (highlights.length > 0) {
      summary = highlights[0].substring(0, 100) + (highlights[0].length > 100 ? '...' : '');
    } else {
      const summaryLines = lines
        .filter(l => l.trim() && !l.trim().startsWith('#') && !l.trim().startsWith('-') && !l.trim().startsWith('>'))
        .slice(0, 2);
      summary = summaryLines.join(' ').substring(0, 100) + (summaryLines.join(' ').length > 100 ? '...' : '');
    }
    
    return { 
      numbers: numbers, 
      highlights: highlights.slice(0, 2), // 最多顯示 2 個重點
      summary: summary || content.substring(0, 100) + '...'
    };
  };

  // 解析詳細報告，按 H2 標題分區塊
  const parseDetailReport = (text: string): Array<{ title: string; content: string; index: number; keyPoints: { numbers: string[]; highlights: string[]; summary: string }; itemCount: number }> => {
    const lines = text.split('\n');
    const sections: Array<{ title: string; content: string; index: number; keyPoints: { numbers: string[]; highlights: string[]; summary: string }; itemCount: number }> = [];
    type SectionBuilder = { title: string; content: string[] };
    let currentSection: SectionBuilder | null = null;

    lines.forEach((line, index) => {
      const trimmedLine = line.trim();
      
      // H2 標題（##）
      if (trimmedLine.startsWith('## ')) {
        // 保存前一個區塊
        if (currentSection) {
          const content = (currentSection as SectionBuilder).content.join('\n');
          // 計算項目數量（列表項、建議等）
          const listItems = content.match(/^-\s/gm) || [];
          const itemCount = listItems.length;
          const section = {
            title: (currentSection as SectionBuilder).title,
            content: content,
            index: sections.length,
            keyPoints: extractKeyPoints(content),
            itemCount: itemCount,
          };
          sections.push(section);
        }
        // 開始新區塊
        currentSection = {
          title: trimmedLine.replace('## ', ''),
          content: [],
        };
      } else if (currentSection) {
        // 添加到當前區塊
        currentSection.content.push(line);
      } else {
        // 如果還沒有區塊，創建第一個區塊
        currentSection = {
          title: '詳細分析',
          content: [line],
        };
      }
    });

    // 保存最後一個區塊
    if (currentSection) {
      const content = (currentSection as SectionBuilder).content.join('\n');
      // 計算項目數量（列表項、建議等）
      const listItems = content.match(/^-\s/gm) || [];
      const itemCount = listItems.length;
      const section = {
        title: (currentSection as SectionBuilder).title,
        content: content,
        index: sections.length,
        keyPoints: extractKeyPoints(content),
        itemCount: itemCount,
      };
      sections.push(section);
    }

    // 如果沒有找到 H2 標題，將整個內容作為一個區塊
    if (sections.length === 0) {
      const listItems = text.match(/^-\s/gm) || [];
      const itemCount = listItems.length;
      sections.push({
        title: '詳細分析',
        content: text,
        index: 0,
        keyPoints: extractKeyPoints(text),
        itemCount: itemCount,
      });
    } else {
      // 為每個區塊提取關鍵信息
      sections.forEach((section, idx) => {
        sections[idx] = {
          ...section,
          keyPoints: extractKeyPoints(section.content),
        };
      });
    }

    return sections;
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
  const parseMarkdown = (text: string, cardColorScheme?: { bg: string; border: string; icon: string; accent: string }) => {
    // 從 colorScheme 提取顏色用於螢光筆
    const getHighlightColor = () => {
      if (!cardColorScheme) {
        // 預設黃色（Notion 風格）
        return 'bg-yellow-300/80 dark:bg-yellow-800/60';
      }
      
      // 根據卡片顏色選擇對應的淡色背景
      if (cardColorScheme.bg.includes('blue')) {
        return 'bg-blue-200/70 dark:bg-blue-800/50';
      } else if (cardColorScheme.bg.includes('purple')) {
        return 'bg-purple-200/70 dark:bg-purple-800/50';
      } else if (cardColorScheme.bg.includes('emerald')) {
        return 'bg-emerald-200/70 dark:bg-emerald-800/50';
      } else if (cardColorScheme.bg.includes('amber')) {
        return 'bg-amber-200/70 dark:bg-amber-800/50';
      } else if (cardColorScheme.bg.includes('indigo')) {
        return 'bg-indigo-200/70 dark:bg-indigo-800/50';
      }
      
      // 預設黃色
      return 'bg-yellow-300/80 dark:bg-yellow-800/60';
    };
    
    const highlightBg = getHighlightColor();
    const lines = text.split('\n');
    const elements: React.ReactElement[] = [];
    let currentList: string[] = [];
    let inList = false;
    let currentParagraph: string[] = [];
    let inCallout = false;
    let calloutType: 'info' | 'warning' | 'tip' = 'info';
    let calloutContent: string[] = [];

    // 不再自動標記數字（避免過度標記）
    // 讓 LLM 自己決定什麼值得標記（建議和洞察，而非數字）
    const autoHighlightKeywords = (text: string): string => {
      // 如果已經有螢光筆標記，就不自動標記（避免重複）
      if (text.includes('==')) return text;
      
      // 不再自動標記數字，因為：
      // 1. 數字本身不值得標記
      // 2. LLM 應該標記的是「可執行的建議」和「有洞察的結論」
      // 3. 自動標記數字會導致過度標記，降低標記的價值
      
      return text;
    };

    const flushList = (cardColorScheme?: { bg: string; border: string; icon: string; accent: string }) => {
      if (currentList.length > 0) {
        // 使用卡片顏色或預設藍色
        const triangleColor = cardColorScheme?.icon || 'text-planova-cadetBlue dark:text-planova-cadetBlueLight';
        // 卡片化列表 - 增加層次感
        elements.push(
          <div
            key={`list-card-${elements.length}`}
            className="bg-gray-50/80 dark:bg-slate-900/50 rounded-lg p-4 border-l-3 border-blue-300 dark:border-blue-600 mb-4 shadow-sm hover:shadow-md transition-all duration-200"
          >
            <ul
              className="space-y-3 ml-4 list-none"
            >
            {currentList.map((item, i) => {
              let itemText = item.trim();
              // 自動標記關鍵詞（作為 LLM 標記的補充）
              itemText = autoHighlightKeywords(itemText);
              const parts = itemText.split(/(\*\*.*?\*\*|`.*?`|==.*?==)/g);
              // 使用卡片顏色或預設藍色
              const triangleColor = cardColorScheme?.icon || 'text-planova-cadetBlue dark:text-planova-cadetBlueLight';
              return (
                <li key={i} className="flex items-start space-x-3 text-gray-700 dark:text-gray-300 leading-relaxed text-[15px] group">
                  <span className={`${triangleColor} mt-1.5 flex-shrink-0 font-bold text-lg group-hover:scale-125 group-hover:translate-x-0.5 transition-transform`}>▸</span>
                  <span className="flex-1">
                    {parts.map((part, j) => {
                      if (part.startsWith('**') && part.endsWith('**')) {
                        return (
                          <strong key={j} className="font-semibold text-gray-900 dark:text-gray-100 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/30 dark:to-indigo-900/20 px-2 py-1 rounded-md shadow-sm">
                            {part.slice(2, -2)}
                          </strong>
                        );
                      }
                      if (part.startsWith('`') && part.endsWith('`')) {
                        return (
                          <code key={j} className="bg-gray-100 dark:bg-slate-700/50 px-2 py-1 rounded-md text-sm font-mono text-gray-900 dark:text-gray-100 border border-gray-200 dark:border-slate-600 shadow-sm">
                            {part.slice(1, -1)}
                          </code>
                        );
                      }
                      // 螢光筆標記（==文字==）- 使用卡片顏色或預設黃色
                      if (part.startsWith('==') && part.endsWith('==')) {
                        return (
                          <mark key={j} className={`${highlightBg} text-gray-900 dark:text-gray-100 px-1.5 py-0.5 rounded font-medium not-italic shadow-sm`}>
                            {part.slice(2, -2)}
                          </mark>
                        );
                      }
                      return <span key={j}>{part}</span>;
                    })}
                  </span>
                </li>
              );
            })}
            </ul>
          </div>
        );
        currentList = [];
        inList = false;
      }
    };

    const flushParagraph = () => {
      if (currentParagraph.length > 0) {
        let paragraphText = currentParagraph.join(' ');
        
        // 自動標記關鍵詞（作為 LLM 標記的補充）
        paragraphText = autoHighlightKeywords(paragraphText);
        
        // 支持：**粗體**、`代碼`、==螢光筆標記==
        const parts = paragraphText.split(/(\*\*.*?\*\*|`.*?`|==.*?==)/g);
        
        // 卡片化段落 - 增加層次感
        elements.push(
          <div
            key={`p-card-${elements.length}`}
            className="bg-gray-50/80 dark:bg-slate-900/50 rounded-lg p-4 border-l-3 border-gray-300 dark:border-slate-600 hover:bg-gray-100/80 dark:hover:bg-slate-900/70 transition-all duration-200 mb-4 shadow-sm hover:shadow-md"
          >
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed text-[15px]">
            {parts.map((part, i) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return (
                  <strong key={i} className="font-semibold text-gray-900 dark:text-gray-100 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/30 dark:to-indigo-900/20 px-2 py-1 rounded-md shadow-sm">
                    {part.slice(2, -2)}
                  </strong>
                );
              }
              if (part.startsWith('`') && part.endsWith('`')) {
                return (
                  <code key={i} className="bg-gray-100 dark:bg-slate-700/50 px-2 py-1 rounded-md text-sm font-mono text-gray-900 dark:text-gray-100 border border-gray-200 dark:border-slate-600 shadow-sm">
                    {part.slice(1, -1)}
                  </code>
                );
              }
              // 螢光筆標記（==文字==）- 使用卡片顏色或預設黃色
              if (part.startsWith('==') && part.endsWith('==')) {
                return (
                  <mark key={i} className={`${highlightBg} text-gray-900 dark:text-gray-100 px-1.5 py-0.5 rounded font-medium not-italic shadow-sm`}>
                    {part.slice(2, -2)}
                  </mark>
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
          info: 'bg-blue-50/80 dark:bg-blue-900/20 border-blue-200/50 dark:border-blue-800/50',
          warning: 'bg-yellow-50/80 dark:bg-yellow-900/20 border-yellow-200/50 dark:border-yellow-800/50',
          tip: 'bg-green-50/80 dark:bg-green-900/20 border-green-200/50 dark:border-green-800/50',
        };
        const iconColors = {
          info: 'text-blue-600 dark:text-blue-400',
          warning: 'text-yellow-600 dark:text-yellow-400',
          tip: 'text-green-600 dark:text-green-400',
        };
        const Icon = calloutType === 'warning' ? AlertTriangle : calloutType === 'tip' ? Lightbulb : Info;

        elements.push(
          <div key={`callout-${elements.length}`} className={`${bgColors[calloutType]} border-l-4 rounded-r-lg p-5 mb-6 shadow-sm hover:shadow-md transition-all hover:scale-[1.01]`}>
            <div className="flex items-start space-x-3">
              <div className="p-2 bg-white/60 dark:bg-slate-800/60 rounded-lg shadow-sm">
                <Icon className={`w-5 h-5 ${iconColors[calloutType]} flex-shrink-0`} />
              </div>
              <p className="text-gray-800 dark:text-gray-200 leading-relaxed text-[15px] flex-1">{content}</p>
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
        flushList(cardColorScheme);
        flushParagraph();
        if (!inCallout) {
          inCallout = true;
          calloutType = 'info';
        }
        calloutContent.push(trimmedLine.replace('> ', ''));
      }
      // H2 標題（##）
      else if (trimmedLine.startsWith('## ')) {
        flushList(cardColorScheme);
        flushParagraph();
        flushCallout();
        const title = trimmedLine.replace('## ', '');
        elements.push(
          <div key={`h2-wrapper-${index}`} className="mt-12 mb-7">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center space-x-3 pb-3 border-b-2 border-planova-cadetBlue/30 dark:border-planova-cadetBlueLight/30 relative">
              <div className="p-2 bg-gradient-to-br from-planova-cadetBlue/15 to-indigo-100/80 dark:from-planova-cadetBlue/25 dark:to-indigo-900/30 rounded-lg shadow-sm">
                <Sparkles className="w-5 h-5 text-planova-cadetBlue dark:text-planova-cadetBlueLight flex-shrink-0" />
              </div>
              <span>{title}</span>
            </h2>
          </div>
        );
      }
      // H3 標題（###）
      else if (trimmedLine.startsWith('### ')) {
        flushList(cardColorScheme);
        flushParagraph();
        flushCallout();
        const title = trimmedLine.replace('### ', '');
        elements.push(
          <h3 key={`h3-${index}`} className="text-xl font-semibold text-gray-900 dark:text-gray-100 mt-8 mb-5 flex items-center space-x-3 group">
            <span className="w-1.5 h-6 bg-gradient-to-b from-planova-cadetBlue to-indigo-400 dark:from-planova-cadetBlueLight dark:to-indigo-500 rounded-full group-hover:w-2 transition-all"></span>
            <span>{title}</span>
          </h3>
        );
      }
      // 分隔線（---）
      else if (trimmedLine === '---' || trimmedLine === '***') {
        flushList(cardColorScheme);
        flushParagraph();
        flushCallout();
        elements.push(<NotionDivider key={`divider-${index}`} />);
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
        flushList(cardColorScheme);
        flushParagraph();
        flushCallout();
      }
      // 普通段落
      else {
        flushList(cardColorScheme);
        flushCallout();
        currentParagraph.push(trimmedLine);
      }
    });

    flushList(cardColorScheme);
    flushParagraph();
    flushCallout();

    return elements;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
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
              {safePlan.planSummary}
            </p>
          </div>
        </div>
      </div>

      {/* 統計資訊卡片 - 移到上方 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-lg border border-green-200 dark:border-green-800 p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center space-x-2 mb-3">
            <div className="p-2 bg-green-100 dark:bg-green-900/40 rounded-lg">
              <TrendingUp className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">每週支出</span>
          </div>
          <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            NT$ {(safePlan.assumptions?.weeklySpending ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg border border-blue-200 dark:border-blue-800 p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center space-x-2 mb-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/40 rounded-lg">
              <Target className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">儲蓄率</span>
          </div>
          <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            {(safePlan.assumptions?.savingsRate ?? 0).toFixed(1)}%
          </p>
        </div>
        {/* 第三個卡片：每週儲蓄金額 */}
        {(() => {
          const weeklySpending = safePlan.assumptions?.weeklySpending ?? 0;
          const savingsRate = safePlan.assumptions?.savingsRate ?? 0;
          
          let weeklySavings = 0;
          let displayLabel = '每週儲蓄';
          let displaySubtext = '預估金額';
          
          if (savingsRate > 0 && savingsRate < 100 && weeklySpending > 0) {
            const weeklyIncome = weeklySpending / (1 - savingsRate / 100);
            weeklySavings = weeklyIncome - weeklySpending;
            
            if (weeklySavings > weeklyIncome * 0.99) {
              const adjustments = safePlan.assumptions.behaviorAdjustments || [];
              const totalWeeklyReduction = adjustments.reduce((sum, adj) => sum + adj.reduction, 0);
              
              if (totalWeeklyReduction > 0) {
                weeklySavings = totalWeeklyReduction;
                displayLabel = '每週總節省';
                displaySubtext = '所有建議加總';
              } else {
                displayLabel = '建議數量';
                displaySubtext = '調整建議數';
                weeklySavings = adjustments.length;
              }
            } else {
              displaySubtext = '收入 - 支出';
            }
          } else {
            const adjustments = safePlan.assumptions.behaviorAdjustments || [];
            const totalWeeklyReduction = adjustments.reduce((sum, adj) => sum + adj.reduction, 0);
            
            if (totalWeeklyReduction > 0) {
              weeklySavings = totalWeeklyReduction;
              displayLabel = '每週總節省';
              displaySubtext = '所有建議加總';
            } else {
              displayLabel = '建議數量';
              displaySubtext = '調整建議數';
              weeklySavings = adjustments.length;
            }
          }
          
          return (
            <div className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-lg border border-purple-200 dark:border-purple-800 p-5 shadow-sm hover:shadow-md transition-shadow">
              <div className="flex items-center space-x-2 mb-3">
                <div className="p-2 bg-purple-100 dark:bg-purple-900/40 rounded-lg">
                  <DollarSign className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300 block">{displayLabel}</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">{displaySubtext}</span>
                </div>
              </div>
              <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                {displayLabel === '建議數量' 
                  ? weeklySavings.toLocaleString()
                  : `NT$ ${Math.round(weeklySavings).toLocaleString()}`
                }
              </p>
            </div>
          );
        })()}
      </div>

      {/* 已達成目標區塊 */}
      {safePlan.achievedGoals && safePlan.achievedGoals.length > 0 && (
        <>
          <div className="bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 dark:from-green-900/20 dark:via-emerald-900/20 dark:to-teal-900/20 rounded-xl p-6 border-l-4 border-green-500 dark:border-green-400 shadow-sm">
            <div className="flex items-start space-x-4">
              <div className="p-3 bg-green-100 dark:bg-green-900/40 rounded-lg flex-shrink-0">
                <CheckCircle2 className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-3">
                  <h3 className="text-lg font-semibold text-green-900 dark:text-green-100">
                    已達成目標 🎉
                  </h3>
                </div>
                <div className="space-y-3">
                  {safePlan.achievedGoals.map((goal, index) => {
                    const progress = (goal.currentSavedAmount / goal.targetAmount) * 100;
                    return (
                      <div
                        key={goal.id || index}
                        className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-green-200 dark:border-green-800"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="font-semibold text-gray-900 dark:text-gray-100">
                            {goal.goalName}
                          </h4>
                          <span className="text-sm font-medium text-green-600 dark:text-green-400">
                            進度 {progress.toFixed(1)}%
                          </span>
                        </div>
                        <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
                          <div className="flex justify-between">
                            <span>目標金額：</span>
                            <span className="font-medium">NT$ {goal.targetAmount.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>目前儲蓄：</span>
                            <span className="font-medium text-green-600 dark:text-green-400">
                              NT$ {goal.currentSavedAmount.toLocaleString()}
                            </span>
                          </div>
                          <div className="mt-2 pt-2 border-t border-green-200 dark:border-green-800">
                            <p className="text-green-700 dark:text-green-300 font-medium">
                              ✅ 恭喜！此目標已達成！
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-4 italic">
                  以下將針對尚未達成的目標進行規劃分析。
                </p>
              </div>
            </div>
          </div>

          {/* Notion Divider */}
          <NotionDivider />
        </>
      )}

      {/* 可展開的圖表區塊 - Notion Toggle 風格 */}
      <div className="bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
        <button
          onClick={() => toggleSection('charts')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors"
        >
          <div className="flex items-center space-x-3">
            {expandedSections.has('charts') ? (
              <ChevronDown className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            ) : (
              <ChevronRight className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            )}
            <BarChart3 className="w-5 h-5 text-planova-cadetBlue" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              財務數據視覺化
            </h2>
          </div>
        </button>
          {expandedSections.has('charts') && (
            <div className="px-4 pb-4 space-y-6 animate-in slide-in-from-top-2 duration-300">
              {isLoadingCharts ? (
                <div className="h-64 flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-planova-cadetBlue"></div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 rounded-xl p-5 border border-blue-200 dark:border-blue-800 shadow-sm hover:shadow-md transition-all cursor-pointer group relative overflow-hidden" onClick={() => setExpandedChart({ type: 'line', data: lineChartData })}>
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <div className="p-2 bg-white/90 dark:bg-slate-800/90 rounded-lg shadow-lg">
                        <Maximize2 className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 mb-4">
                      <div className="p-1.5 bg-blue-100 dark:bg-blue-900/40 rounded-lg">
                        <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      </div>
                      <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                        最近 7 天收支趨勢
                      </h3>
                    </div>
                    <div className="bg-white dark:bg-slate-800 rounded-lg p-3">
                      <LineChart data={lineChartData} />
                    </div>
                    <div className="absolute inset-0 bg-blue-500/0 group-hover:bg-blue-500/5 transition-colors rounded-xl pointer-events-none"></div>
                  </div>
                  {pieChartData.length > 0 && (
                    <div className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-xl p-5 border border-purple-200 dark:border-purple-800 shadow-sm hover:shadow-md transition-all cursor-pointer group relative overflow-hidden" onClick={() => setExpandedChart({ type: 'pie', data: pieChartData })}>
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                        <div className="p-2 bg-white/90 dark:bg-slate-800/90 rounded-lg shadow-lg">
                          <Maximize2 className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 mb-4">
                        <div className="p-1.5 bg-purple-100 dark:bg-purple-900/40 rounded-lg">
                          <PieChartIcon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        </div>
                        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                          支出類別分布（前 5 名）
                        </h3>
                      </div>
                      <div className="bg-white dark:bg-slate-800 rounded-lg p-3">
                        <PieChart data={pieChartData} />
                      </div>
                      <div className="absolute inset-0 bg-purple-500/0 group-hover:bg-purple-500/5 transition-colors rounded-xl pointer-events-none"></div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
      </div>

      {/* Notion Divider */}
      <NotionDivider />

      {/* 行為調整建議 - 改進的卡片設計 */}
      {safePlan.assumptions.behaviorAdjustments && safePlan.assumptions.behaviorAdjustments.length > 0 && (
        <div className="space-y-5">
          <div className="flex items-center space-x-3 pb-2 border-b border-gray-200 dark:border-slate-700">
            <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
              <Target className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              行為調整建議
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {safePlan.assumptions.behaviorAdjustments.map((adjustment, index) => (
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

      {/* Notion Divider */}
      <NotionDivider />

      {/* 預測圖表 - 顯示到目標日的儲蓄預測 */}
      {safePlan.assumptions.predictionData && safePlan.assumptions.predictionData.length > 0 && (
        <div className="space-y-5">
          <div className="flex items-center space-x-3 pb-2 border-b border-gray-200 dark:border-slate-700">
            <div className="p-2 bg-gradient-to-br from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30 rounded-lg shadow-sm">
              <TrendingUp className="w-5 h-5 text-purple-600 dark:text-purple-400 animate-pulse" style={{ animationDuration: '2s' }} />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 bg-gradient-to-r from-gray-900 to-purple-700 dark:from-gray-100 dark:to-purple-400 bg-clip-text text-transparent">
              儲蓄預測圖表
            </h2>
          </div>
          <div className="space-y-6">
            {safePlan.assumptions.predictionData.map((prediction, index) => (
              <div
                key={prediction.goalId || index}
                className="bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 p-6 shadow-sm hover:shadow-md transition-all duration-300 hover:border-purple-200 dark:hover:border-purple-800/50"
              >
                <div className="mb-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2 flex items-center">
                    <Target className="w-5 h-5 mr-2 text-purple-600 dark:text-purple-400" />
                    {prediction.goalName}
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    目標金額：NT$ {prediction.targetAmount.toLocaleString()} | 
                    目標日期：{new Date(prediction.targetDate).toLocaleDateString('zh-TW')}
                  </p>
                </div>
                <PredictionChart
                  goalName={prediction.goalName}
                  currentWay={prediction.currentWay}
                  optimizedWay={prediction.optimizedWay}
                  targetAmount={prediction.targetAmount}
                  targetDate={prediction.targetDate}
                />
                <div className="mt-4 p-3 bg-gray-50 dark:bg-slate-900/50 rounded-lg">
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    <strong className="text-gray-900 dark:text-gray-100">說明：</strong>
                    灰色線表示依照現有儲蓄方式的預測，綠色線表示依照 LLM 規劃建議調整後的預測。
                    黃色虛線表示目標金額。
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notion Divider */}
      {safePlan.assumptions.predictionData && safePlan.assumptions.predictionData.length > 0 && <NotionDivider />}

      {/* 詳細報告 - 動態分區塊設計 */}
      <div className="space-y-6">
        <div className="flex items-center space-x-3 pb-3 border-b-2 border-gray-200 dark:border-slate-700">
          <div className="p-2 bg-gradient-to-br from-indigo-100 to-purple-100 dark:from-indigo-900/30 dark:to-purple-900/30 rounded-lg shadow-sm">
            <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 bg-gradient-to-r from-gray-900 to-indigo-700 dark:from-gray-100 dark:to-indigo-400 bg-clip-text text-transparent">
            詳細規劃報告
          </h2>
        </div>
        
        {/* 按 H2 標題分區塊，每個區塊可展開/收合 */}
        {(() => {
          const sections = parseDetailReport(safePlan.planDetail);
          const sectionColors = [
            { bg: 'from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20', border: 'border-blue-200 dark:border-blue-800', icon: 'text-blue-600 dark:text-blue-400', accent: 'bg-blue-100 dark:bg-blue-900/40' },
            { bg: 'from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20', border: 'border-purple-200 dark:border-purple-800', icon: 'text-purple-600 dark:text-purple-400', accent: 'bg-purple-100 dark:bg-purple-900/40' },
            { bg: 'from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20', border: 'border-emerald-200 dark:border-emerald-800', icon: 'text-emerald-600 dark:text-emerald-400', accent: 'bg-emerald-100 dark:bg-emerald-900/40' },
            { bg: 'from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20', border: 'border-amber-200 dark:border-amber-800', icon: 'text-amber-600 dark:text-amber-400', accent: 'bg-amber-100 dark:bg-amber-900/40' },
            { bg: 'from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20', border: 'border-indigo-200 dark:border-indigo-800', icon: 'text-indigo-600 dark:text-indigo-400', accent: 'bg-indigo-100 dark:bg-indigo-900/40' },
          ];

          return (
            <div className="space-y-4">
              {sections.map((section, idx: number) => {
                const sectionId = `detail-section-${idx}`;
                const isExpanded = expandedDetailSections.has(sectionId);
                const colorScheme = sectionColors[idx % sectionColors.length];
                const isEven = idx % 2 === 0;

                return (
                  <div
                    key={sectionId}
                    className={`group relative overflow-hidden rounded-xl border-2 ${colorScheme.border} bg-gradient-to-br ${colorScheme.bg} transition-all duration-300 hover:shadow-lg ${
                      isExpanded ? 'shadow-md' : 'shadow-sm'
                    }`}
                    style={{
                      animation: `fadeInUp 0.5s ease-out ${idx * 0.1}s both`,
                    }}
                  >
                    {/* 標題列 - 可點擊展開/收合 */}
                    <button
                      onClick={() => toggleDetailSection(sectionId)}
                      className={`w-full flex items-center justify-between p-5 transition-all duration-200 ${
                        isExpanded 
                          ? 'bg-white/40 dark:bg-slate-800/40' 
                          : 'hover:bg-white/30 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <div className="flex items-center space-x-4 flex-1 text-left">
                        <div className={`p-2.5 ${colorScheme.accent} rounded-lg shadow-sm transition-transform ${isExpanded ? 'rotate-12' : ''}`}>
                          <Sparkles className={`w-5 h-5 ${colorScheme.icon}`} />
                        </div>
                        <div className="flex-1">
                          <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center space-x-2 mb-2">
                            <span>{section.title}</span>
                            {!isExpanded && (
                              <span className="text-xs font-normal text-gray-500 dark:text-gray-400 ml-2">
                                （點擊展開）
                              </span>
                            )}
                          </h3>
                          {!isExpanded && (
                            <div className="space-y-3 mt-3">
                              {/* 重點摘要（優先顯示螢光筆標記的內容，這些是最重要的洞察） */}
                              {section.keyPoints.highlights.length > 0 ? (
                                <div className="space-y-2.5">
                                  {section.keyPoints.highlights.slice(0, 2).map((highlight: string, i: number) => {
                                    // 檢查是否包含螢光筆標記
                                    const hasHighlight = highlight.includes('==');
                                    const cleanHighlight = highlight.replace(/==/g, '');
                                    
                                    return (
                                      <div key={i} className="flex items-start space-x-2">
                                        <div className={`mt-1 p-1 ${colorScheme.accent} rounded-full flex-shrink-0`}>
                                          <div className={`w-1.5 h-1.5 ${colorScheme.icon.replace('text-', 'bg-')} rounded-full`}></div>
                                        </div>
                                        <p className="text-sm text-gray-700 dark:text-gray-300 flex-1 leading-relaxed">
                                          {hasHighlight ? (
                                            <span className="bg-yellow-200/70 dark:bg-yellow-900/50 px-2 py-1 rounded font-medium">
                                              {cleanHighlight}
                                            </span>
                                          ) : (
                                            <span>{highlight}</span>
                                          )}
                                        </p>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : section.keyPoints.summary ? (
                                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                                  {section.keyPoints.summary}
                                </p>
                              ) : null}
                              
                              {/* 行動呼籲和視覺化元素 */}
                              <div className="flex items-center justify-between pt-2 border-t border-white/30 dark:border-slate-700/30">
                                {/* 項目數量提示 */}
                                {section.itemCount > 0 && (
                                  <div className="flex items-center space-x-2">
                                    <div className={`p-1.5 ${colorScheme.accent} rounded-lg`}>
                                      <Sparkles className={`w-3.5 h-3.5 ${colorScheme.icon}`} />
                                    </div>
                                    <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
                                      {section.itemCount} 個項目
                                    </span>
                                  </div>
                                )}
                                
                                {/* 進度條視覺化（根據章節類型顯示不同進度） */}
                                {(() => {
                                  // 根據章節標題判斷進度類型
                                  const isGoalSection = section.title.includes('目標');
                                  const isSuggestionSection = section.title.includes('建議') || section.title.includes('調整');
                                  
                                  if (isGoalSection && section.keyPoints.numbers.length > 0) {
                                    // 目標進度：提取百分比
                                    const percentageMatch = section.keyPoints.numbers.find(n => n.includes('%'));
                                    if (percentageMatch) {
                                      const percentage = parseFloat(percentageMatch.replace('%', ''));
                                      return (
                                        <div className="flex items-center space-x-2 flex-1 ml-4">
                                          <div className="flex-1 h-2 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                            <div 
                                              className={`h-full ${colorScheme.icon.replace('text-', 'bg-')} rounded-full transition-all duration-500`}
                                              style={{ width: `${Math.min(percentage, 100)}%` }}
                                            ></div>
                                          </div>
                                          <span className="text-xs font-semibold text-gray-600 dark:text-gray-400 min-w-[3rem] text-right">
                                            {percentageMatch}
                                          </span>
                                        </div>
                                      );
                                    }
                                  }
                                  
                                  if (isSuggestionSection && section.itemCount > 0) {
                                    // 建議數量：顯示進度點
                                    const maxSuggestions = 5;
                                    const progress = Math.min((section.itemCount / maxSuggestions) * 100, 100);
                                    return (
                                      <div className="flex items-center space-x-2 flex-1 ml-4">
                                        <div className="flex-1 h-2 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                          <div 
                                            className={`h-full ${colorScheme.icon.replace('text-', 'bg-')} rounded-full transition-all duration-500`}
                                            style={{ width: `${progress}%` }}
                                          ></div>
                                        </div>
                                        <span className="text-xs font-semibold text-gray-600 dark:text-gray-400 min-w-[2rem] text-right">
                                          {section.itemCount}
                                        </span>
                                      </div>
                                    );
                                  }
                                  
                                  return null;
                                })()}
                                
                                {/* 行動呼籲 */}
                                <div className="flex items-center space-x-1 ml-auto">
                                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                                    查看詳情
                                  </span>
                                  <ChevronRight className={`w-3.5 h-3.5 ${colorScheme.icon} transition-transform group-hover:translate-x-0.5`} />
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="ml-4 flex-shrink-0">
                        {isExpanded ? (
                          <ChevronDown className={`w-5 h-5 ${colorScheme.icon} transition-transform duration-200`} />
                        ) : (
                          <ChevronRight className={`w-5 h-5 ${colorScheme.icon} transition-transform duration-200`} />
                        )}
                      </div>
                    </button>

                    {/* 內容區 - 可展開/收合 */}
                    {isExpanded && (
                      <div 
                        className={`px-5 pb-6 animate-in slide-in-from-top-2 duration-300 ${
                          isEven ? 'pr-8' : 'pl-8'
                        }`}
                      >
                        <div className="mt-4 pt-6 border-t border-white/50 dark:border-slate-700/50">
                          <div className="prose prose-slate dark:prose-invert max-w-none">
                            <div className="text-gray-700 dark:text-gray-300 leading-relaxed space-y-1">
                              {parseMarkdown(section.content, colorScheme)}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* Notion Divider */}
      <NotionDivider />

      {/* 圖表放大 Modal */}
      {expandedChart && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setExpandedChart(null)}
        >
          <div 
            className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-auto p-6 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">
                {expandedChart.type === 'line' ? '最近 7 天收支趨勢' : '支出類別分布（前 5 名）'}
              </h3>
              <button
                onClick={() => setExpandedChart(null)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                aria-label="關閉"
              >
                <X className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
            </div>
            <div className="bg-gray-50 dark:bg-slate-900/50 rounded-lg p-6">
              {expandedChart.type === 'line' ? (
                <LineChart data={expandedChart.data} />
              ) : (
                <PieChart data={expandedChart.data} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

