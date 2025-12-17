/**
 * 財務規劃核心邏輯
 * 
 * 此模組負責：
 * 1. 資料預處理（計算統計數據）
 * 2. LLM Prompt 設計
 * 3. 結果解析與驗證
 */

import OpenAI from 'openai';
import type { FinancialGoal, LLMPlan } from '@/types';
import type { AccountRecord } from './accountDb';
import { getAccountRecords, getTotalByDateRange } from './accountDb';

if (!process.env.OPENAI_API_KEY) {
  throw new Error('請設定環境變數 OPENAI_API_KEY');
}

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * 統計數據結構
 */
export interface FinancialStats {
  weeklyExpense: number;        // 每週平均支出
  weeklyIncome: number;         // 每週平均收入
  categoryBreakdown: Record<string, number>; // 類別分布（金額）
  categoryPercentages: Record<string, number>; // 類別分布（百分比）
  savingsRate: number;          // 儲蓄率（收入 / (收入 + 支出)）
  totalExpense: number;         // 總支出
  totalIncome: number;          // 總收入
  recordCount: number;          // 記錄筆數
}

/**
 * 計算財務統計數據
 * 
 * @param records - 記帳記錄陣列
 * @param days - 分析天數（預設 30 天）
 * @returns 統計數據
 */
export function calculateFinancialStats(
  records: AccountRecord[],
  days: number = 30
): FinancialStats {
  const expenses = records.filter(r => r.type === 'expense');
  const incomes = records.filter(r => r.type === 'income');

  const totalExpense = expenses.reduce((sum, r) => sum + r.amount, 0);
  const totalIncome = incomes.reduce((sum, r) => sum + r.amount, 0);

  // 每週平均（30 天約為 4.3 週）
  const weeks = days / 7;
  const weeklyExpense = totalExpense / weeks;
  const weeklyIncome = totalIncome / weeks;

  // 類別分布
  const categoryBreakdown: Record<string, number> = {};
  expenses.forEach(record => {
    const category = record.category || '其他';
    categoryBreakdown[category] = (categoryBreakdown[category] || 0) + record.amount;
  });

  // 類別百分比
  const categoryPercentages: Record<string, number> = {};
  if (totalExpense > 0) {
    Object.keys(categoryBreakdown).forEach(category => {
      categoryPercentages[category] = (categoryBreakdown[category] / totalExpense) * 100;
    });
  }

  // 儲蓄率（收入 / (收入 + 支出)）
  const totalFlow = totalIncome + totalExpense;
  const savingsRate = totalFlow > 0 ? (totalIncome / totalFlow) * 100 : 0;

  return {
    weeklyExpense,
    weeklyIncome,
    categoryBreakdown,
    categoryPercentages,
    savingsRate,
    totalExpense,
    totalIncome,
    recordCount: records.length,
  };
}

/**
 * 格式化記帳記錄摘要（用於 LLM Prompt）
 */
function formatRecordsSummary(records: AccountRecord[], limit: number = 20): string {
  const recentRecords = records
    .sort((a, b) => {
      // date 是 YYYY-MM-DD 字串，可以直接比較
      const dateA = a.date || a.ts?.split('T')[0] || '';
      const dateB = b.date || b.ts?.split('T')[0] || '';
      return dateB.localeCompare(dateA); // 最新的在前
    })
    .slice(0, limit);

  if (recentRecords.length === 0) {
    return '尚無記帳記錄';
  }

  const lines = recentRecords.map((record, index) => {
    const typeLabel = record.type === 'income' ? '收入' : '支出';
    const category = record.category || '未分類';
    const description = record.description || '';
    return `${index + 1}. ${record.date} ${typeLabel} NT$ ${record.amount.toLocaleString()} - ${category}${description ? ` (${description})` : ''}`;
  });

  return lines.join('\n');
}

/**
 * 格式化財務目標（用於 LLM Prompt）
 */
function formatGoals(goals: FinancialGoal[]): string {
  if (goals.length === 0) {
    return '尚無財務目標';
  }

  const lines = goals.map((goal, index) => {
    const remaining = goal.targetAmount - goal.currentSavedAmount;
    const progress = (goal.currentSavedAmount / goal.targetAmount) * 100;
    const targetDateStr = new Date(goal.targetDate).toISOString().split('T')[0];
    
    return `${index + 1}. 【${goal.goalName}】
   - 目標金額：NT$ ${goal.targetAmount.toLocaleString()}
   - 目前儲蓄：NT$ ${goal.currentSavedAmount.toLocaleString()} (進度 ${progress.toFixed(1)}%)
   - 還需金額：NT$ ${remaining.toLocaleString()}
   - 目標日期：${targetDateStr}`;
  });

  return lines.join('\n\n');
}

/**
 * 生成財務規劃建議
 * 
 * @param userId - 使用者 ID
 * @param records - 記帳記錄（最近 30-90 天）
 * @param goals - 財務目標
 * @returns LLM 生成的規劃結果
 */
export async function generateFinancialPlan(
  userId: string,
  records: AccountRecord[],
  goals: FinancialGoal[]
): Promise<LLMPlan> {
  // 驗證資料
  if (records.length < 10) {
    throw new Error('記帳記錄不足（至少需要 10 筆記錄），請先建立更多記帳記錄');
  }

  if (goals.length === 0) {
    throw new Error('尚未設定財務目標，請先建立財務目標');
  }

  // 計算統計數據
  const stats = calculateFinancialStats(records, 30);

  // 構建 System Prompt
  const systemPrompt = `你是一個專業的財務規劃顧問，擅長分析消費習慣並提供具體可行的財務建議。

## 你的任務
1. **分析消費習慣**：識別使用者的消費模式（每週平均支出、類別分布、高頻消費項目）
2. **計算目標達成時間**：針對每個財務目標，計算在目前消費習慣下達成目標所需的時間
3. **提供行為調整建議**：識別可調整的消費行為（例如：減少外食、減少手搖飲、減少娛樂支出等），並量化每個調整對達成目標的影響（可提前多少天）

## 輸出格式要求
你必須以 JSON 格式回傳，包含以下欄位：
- \`planSummary\`: 一段簡潔的摘要（50-100 字），用自然語言總結整體財務狀況和建議
- \`planDetail\`: 詳細的規劃報告（Markdown 格式），包含：
  - 消費習慣分析
  - 各目標的達成時間預估
  - 具體的行為調整建議
  - 每個建議的量化影響
- \`assumptions\`: 結構化的假設數據（JSON 物件），包含：
  - \`weeklySpending\`: 每週平均支出（數字）
  - \`savingsRate\`: 儲蓄率（百分比，0-100）
  - \`behaviorAdjustments\`: 行為調整建議陣列，每個項目包含：
    - \`behavior\`: 行為描述（字串，例如：「減少外食」）
    - \`reduction\`: 每週可減少金額（數字，NT$）
    - \`daysSaved\`: 可提前達成目標的天數（數字）

## 計算邏輯範例
假設：
- 使用者每週外食支出 NT$ 1,200
- 目標：購買筆電 NT$ 50,000，目前儲蓄 NT$ 25,000，還需 NT$ 25,000
- 目前每週儲蓄：NT$ 500

計算：
- 若每週減少 2 次外食（約 NT$ 400），每月可多存 NT$ 1,600
- 原本達成時間：25,000 / 500 / 4.3 = 約 11.6 週
- 調整後達成時間：25,000 / (500 + 400) / 4.3 = 約 6.5 週
- 可提前：11.6 - 6.5 = 約 5.1 週 = 約 36 天

## 注意事項
- 建議要具體且可執行（例如：「每週減少 2 次外食」而非「減少外食」）
- 計算要準確，確保數字合理
- 語氣親切但專業，讓使用者感受到你的專業建議`;

  // 構建 User Prompt
  const categoryBreakdownText = Object.entries(stats.categoryPercentages)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([category, percentage]) => `  - ${category}: ${percentage.toFixed(1)}%`)
    .join('\n');

  const userPrompt = `以下是使用者的記帳記錄和財務目標：

## 記帳記錄摘要（最近 30 天）
- 總支出：NT$ ${stats.totalExpense.toLocaleString()}
- 總收入：NT$ ${stats.totalIncome.toLocaleString()}
- 每週平均支出：NT$ ${stats.weeklyExpense.toFixed(0)}
- 每週平均收入：NT$ ${stats.weeklyIncome.toFixed(0)}
- 儲蓄率：${stats.savingsRate.toFixed(1)}%
- 記錄筆數：${stats.recordCount} 筆

## 類別分布（前 5 名）
${categoryBreakdownText || '  - 尚無類別資料'}

## 詳細記錄（最近 ${Math.min(20, records.length)} 筆）
${formatRecordsSummary(records, 20)}

## 財務目標
${formatGoals(goals)}

請根據以上資料，生成個人化的財務規劃建議。`;

  // 呼叫 LLM
  try {
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.7,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('LLM 回傳內容為空');
    }

    // 解析 JSON
    let parsed: any;
    try {
      parsed = JSON.parse(content);
    } catch (error) {
      console.error('LLM 回傳格式錯誤:', content);
      throw new Error('LLM 回傳格式錯誤，無法解析 JSON');
    }

    // 驗證必要欄位
    if (!parsed.planSummary || !parsed.planDetail || !parsed.assumptions) {
      throw new Error('LLM 回傳缺少必要欄位');
    }

    // 驗證 assumptions
    if (typeof parsed.assumptions.weeklySpending !== 'number') {
      parsed.assumptions.weeklySpending = stats.weeklyExpense;
    }
    if (typeof parsed.assumptions.savingsRate !== 'number') {
      parsed.assumptions.savingsRate = stats.savingsRate;
    }
    if (!Array.isArray(parsed.assumptions.behaviorAdjustments)) {
      parsed.assumptions.behaviorAdjustments = [];
    }

    // 驗證 behaviorAdjustments 的格式
    parsed.assumptions.behaviorAdjustments = parsed.assumptions.behaviorAdjustments
      .filter((adj: any) => 
        adj && 
        typeof adj.behavior === 'string' &&
        typeof adj.reduction === 'number' &&
        typeof adj.daysSaved === 'number'
      )
      .slice(0, 5); // 最多 5 個建議

    // 構建 LLMPlan 物件
    const plan: LLMPlan = {
      id: '', // 將由 API route 設定
      userId,
      planSummary: parsed.planSummary,
      planDetail: parsed.planDetail,
      assumptions: {
        weeklySpending: parsed.assumptions.weeklySpending,
        savingsRate: parsed.assumptions.savingsRate,
        behaviorAdjustments: parsed.assumptions.behaviorAdjustments,
      },
      createdAt: new Date(),
    };

    return plan;
  } catch (error) {
    console.error('生成財務規劃時發生錯誤:', error);
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('生成財務規劃時發生未知錯誤');
  }
}

