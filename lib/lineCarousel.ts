/**
 * LINE Bot Carousel 訊息生成工具
 * 
 * 將記帳記錄和財務目標轉換為 LINE Carousel 模板訊息格式
 */

import type { AccountRecord } from './accountDb';
import type { FinancialGoal } from '@/types';
import { getRecordImageUrl, getGoalImageUrl } from './lineCarouselImages';

/**
 * 取得網頁版基礎 URL
 */
function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_BASE_URL || 'https://your-domain.com';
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

    // 按鈕動作
    const actions = [
      {
        type: 'uri' as const,
        label: '查看詳情',
        uri: `${baseUrl}/records/${recordId}`,
      },
      {
        type: 'postback' as const,
        label: '刪除',
        data: `action=delete&type=record&id=${recordId}`,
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

    // 按鈕動作
    const actions = [
      {
        type: 'uri' as const,
        label: '查看詳情',
        uri: `${baseUrl}/goals/${goalId}`,
      },
      {
        type: 'uri' as const,
        label: '編輯目標',
        uri: `${baseUrl}/goals?edit=${goalId}`,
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


