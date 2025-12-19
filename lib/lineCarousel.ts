/**
 * LINE Bot Carousel 訊息生成工具
 * 
 * 將記帳記錄和財務目標轉換為 LINE Carousel 模板訊息格式
 */

import type { AccountRecord } from './accountDb';
import type { FinancialGoal, LLMPlan } from '@/types';
import { getRecordImageUrl, getGoalImageUrl } from './lineCarouselImages';

/**
 * 取得網頁版基礎 URL
 */
function getBaseUrl(): string {
  // 優先使用環境變數
  if (process.env.NEXT_PUBLIC_BASE_URL) {
    return process.env.NEXT_PUBLIC_BASE_URL;
  }
  
  // Vercel 環境下使用 VERCEL_URL
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  
  // 開發環境 fallback
  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:3000';
  }
  
  // 最終 fallback（不應該到達這裡）
  return 'https://planova-smart-financial-planner.vercel.app';
}

/**
 * 格式化金額顯示
 */
function formatAmount(amount: number): string {
  return `NT$ ${amount.toLocaleString()}`;
}

/**
 * 格式化日期顯示
 */
function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('zh-TW', { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  });
}

/**
 * 建立記帳記錄的 Carousel 訊息
 * 
 * @param records - 記帳記錄陣列（最多 10 筆）
 * @param userId - 使用者 ID（用於生成 URI）
 * @returns LINE Carousel 模板訊息
 */
export function createRecordsCarousel(
  records: AccountRecord[],
  userId: string
): any {
  // LINE Carousel 最多支援 10 張卡片
  const limitedRecords = records.slice(0, 10);
  const baseUrl = getBaseUrl();

  const columns = limitedRecords.map((record) => {
    const recordId = record.id || record._id?.toString() || '';
    const typeLabel = record.type === 'expense' ? '支出' : '收入';
    const amountText = formatAmount(record.amount);
    const categoryText = record.category || '未分類';
    const dateText = formatDate(record.date);

    // 標題：類型 + 金額（最多 40 字元）
    const title = `${typeLabel} ${amountText}`.slice(0, 40);

    // 文字：類別 | 日期（最多 120 字元）
    const text = `${categoryText} | ${dateText}`.slice(0, 120);

    // 圖片：使用記錄的圖片或根據類別/類型生成 Emoji 圖片
    const thumbnailImageUrl = getRecordImageUrl({
      type: record.type,
      category: record.category || undefined,
      imageUrl: record.imageUrl || undefined,
    });

    // 按鈕動作（只保留查看詳情，刪除功能在 LIFF 頁面中）
    const actions = [
      {
        type: 'uri' as const,
        label: '查看詳情',
        uri: `https://liff.line.me/2008670030-uMRMPqNb/records/${recordId}`,
      },
    ];

    return {
      thumbnailImageUrl,
      title,
      text,
      actions,
    };
  });

  return {
    type: 'template',
    altText: `您的記帳記錄（共 ${records.length} 筆）`,
    template: {
      type: 'carousel',
      columns,
    },
  };
}

/**
 * 建立財務目標的 Carousel 訊息
 * 
 * @param goals - 財務目標陣列（最多 10 個）
 * @param userId - 使用者 ID（用於生成 URI）
 * @returns LINE Carousel 模板訊息
 */
export function createGoalsCarousel(
  goals: FinancialGoal[],
  userId: string
): any {
  // LINE Carousel 最多支援 10 張卡片
  const limitedGoals = goals.slice(0, 10);
  const baseUrl = getBaseUrl();

  const columns = limitedGoals.map((goal) => {
    const goalId = goal.id || '';
    const progress = goal.targetAmount > 0 
      ? Math.round((goal.currentSavedAmount / goal.targetAmount) * 100) 
      : 0;
    const progressText = `${progress}%`;
    const targetAmountText = formatAmount(goal.targetAmount);
    const currentAmountText = formatAmount(goal.currentSavedAmount);

    // 標題：目標名稱（最多 40 字元）
    const title = goal.goalName.slice(0, 40);

    // 文字：進度 | 目前/目標金額 | 完成日期（最多 120 字元）
    const targetDateText = formatDate(goal.targetDate);
    const text = `${progressText} | ${currentAmountText}/${targetAmountText} | ${targetDateText}`.slice(0, 120);
    
    // 根據進度生成合適的圖片
    const thumbnailImageUrl = getGoalImageUrl({
      progress,
      goalName: goal.goalName,
    });

    // 按鈕動作（使用 LIFF URL，導向儲蓄分配頁面顯示目標詳情）
    const actions = [
      {
        type: 'uri' as const,
        label: '查看詳情',
        uri: `https://liff.line.me/2008670030-uMRMPqNb/savings?goalId=${goalId}`,
      },
    ];

    return {
      thumbnailImageUrl,
      title,
      text,
      actions,
    };
  });

  return {
    type: 'template',
    altText: `您的財務目標（共 ${goals.length} 個）`,
    template: {
      type: 'carousel',
      columns: columns,
    },
  };
}

/**
 * 建立儲蓄分配的 Carousel 訊息
 * 
 * @param summary - 儲蓄摘要
 * @param userId - 使用者 ID（用於生成 URI）
 * @returns LINE Carousel 模板訊息
 */
export function createSavingsAllocationCarousel(
  summary: {
    totalSavings: number;
    allocatedSavings: number;
    unallocatedSavings: number;
    goals: Array<{
      id: string;
      goalName: string;
      allocatedAmount: number;
      targetAmount: number;
      progress: number;
    }>;
  },
  userId: string
): any {
  const baseUrl = getBaseUrl();
  const columns = [];
  
  // 第一張卡片：總儲蓄池
  const allocationRate = summary.totalSavings > 0 
    ? Math.round((summary.allocatedSavings / summary.totalSavings) * 100) 
    : 0;
  
  columns.push({
    thumbnailImageUrl: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=800&h=600&fit=crop',
    title: '💰 總儲蓄池',
    text: `總儲蓄：NT$ ${summary.totalSavings.toLocaleString()}\n已分配：NT$ ${summary.allocatedSavings.toLocaleString()} (${allocationRate}%)\n未分配：NT$ ${summary.unallocatedSavings.toLocaleString()}`,
    actions: [
      {
        type: 'uri' as const,
        label: '查看詳情',
        uri: `https://liff.line.me/2008670030-uMRMPqNb/savings`,
      },
    ],
  });
  
  // 每個目標一張卡片（最多 9 張，因為第一張是總儲蓄池）
  const limitedGoals = summary.goals.slice(0, 9);
  limitedGoals.forEach(goal => {
    const progress = Math.round(goal.progress);
    columns.push({
      thumbnailImageUrl: getGoalImageUrl({ progress, goalName: goal.goalName }),
      title: goal.goalName,
      text: `進度：${progress}%\n已分配：NT$ ${goal.allocatedAmount.toLocaleString()}\n目標：NT$ ${goal.targetAmount.toLocaleString()}`,
      actions: [
        {
          type: 'uri' as const,
          label: '查看詳情',
          uri: `https://liff.line.me/2008670030-uMRMPqNb/savings?goalId=${goal.id}`,
        },
      ],
    });
  });
  
  return {
    type: 'template',
    altText: `儲蓄分配狀況（共 ${summary.goals.length} 個目標）`,
    template: {
      type: 'carousel',
      columns: columns,
    },
  };
}

/**
 * 建立財務規劃報告的 Carousel 訊息
 * 
 * @param plan - 財務規劃報告
 * @param planId - 規劃報告 ID（用於生成 LIFF URL）
 * @returns LINE Carousel 模板訊息
 */
export function createPlanningCarousel(
  plan: LLMPlan,
  planId: string
): any {
  const liffUrl = `https://liff.line.me/2008670030-uMRMPqNb/planning?planId=${planId}`;
  const columns = [];
  
  const assumptions = plan.assumptions || {};
  const weeklySpending = assumptions.weeklySpending || 0;
  const savingsRate = assumptions.savingsRate || 0;
  const behaviorAdjustments = assumptions.behaviorAdjustments || [];
  
  // 第一張卡片：總覽摘要
  columns.push({
    thumbnailImageUrl: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=800&h=600&fit=crop',
    title: '📊 財務總覽',
    text: `每週支出：NT$ ${Math.round(weeklySpending).toLocaleString()}\n儲蓄率：${savingsRate.toFixed(1)}%\n\n點擊查看完整報告`,
    actions: [
      {
        type: 'uri' as const,
        label: '查看完整報告',
        uri: liffUrl,
      },
    ],
  });
  
  // 第二張卡片：已達成目標（如果有）
  if (plan.achievedGoals && plan.achievedGoals.length > 0) {
    const achievedText = plan.achievedGoals
      .slice(0, 3)
      .map(g => `✅ ${g.goalName}`)
      .join('\n');
    
    columns.push({
      thumbnailImageUrl: 'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=800&h=600&fit=crop',
      title: '🎯 已達成目標',
      text: achievedText + (plan.achievedGoals.length > 3 ? `\n...還有 ${plan.achievedGoals.length - 3} 個` : ''),
      actions: [
        {
          type: 'uri' as const,
          label: '查看完整報告',
          uri: liffUrl,
        },
      ],
    });
  }
  
  // 第三張卡片：行為調整建議（如果有）
  if (behaviorAdjustments.length > 0) {
    const topAdjustment = behaviorAdjustments[0];
    const adjustmentText = `💡 ${topAdjustment.behavior}\n每週可節省：NT$ ${Math.round(topAdjustment.reduction).toLocaleString()}\n可提前：${Math.round(topAdjustment.daysSaved)} 天`;
    
    columns.push({
      thumbnailImageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&h=600&fit=crop',
      title: '💡 調整建議',
      text: adjustmentText + (behaviorAdjustments.length > 1 ? `\n\n還有 ${behaviorAdjustments.length - 1} 個建議` : ''),
      actions: [
        {
          type: 'uri' as const,
          label: '查看完整報告',
          uri: liffUrl,
        },
      ],
    });
  }
  
  // 第四張卡片：摘要文字（從 planSummary 提取關鍵資訊）
  // 提取前 120 字元作為摘要
  const summaryText = plan.planSummary.slice(0, 120);
  const truncatedSummary = summaryText.length < plan.planSummary.length 
    ? summaryText + '...' 
    : summaryText;
  
  columns.push({
    thumbnailImageUrl: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800&h=600&fit=crop',
    title: '📝 規劃摘要',
    text: truncatedSummary,
    actions: [
      {
        type: 'uri' as const,
        label: '查看完整報告',
        uri: liffUrl,
      },
    ],
  });
  
  // 確保不超過 10 張卡片（LINE Carousel 限制）
  const limitedColumns = columns.slice(0, 10);
  
  return {
    type: 'template',
    altText: '財務規劃報告',
    template: {
      type: 'carousel',
      columns: limitedColumns,
    },
  };
}


