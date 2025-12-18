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
  savingsRate: number;          // 儲蓄率（(收入 - 支出) / 收入 × 100%）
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

  // 儲蓄率（(收入 - 支出) / 收入 × 100%）
  const savingsAmount = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 
    ? (savingsAmount / totalIncome) * 100 
    : savingsAmount < 0 ? -100 : 0; // 負儲蓄時顯示 -100%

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
/**
 * 輸入驗證與邊界處理
 */
function validateAndCleanInput(
  records: AccountRecord[],
  goals: FinancialGoal[]
): { records: AccountRecord[]; goals: FinancialGoal[]; dataQualityNote: string | null } {
  // 基本驗證
  if (records.length < 10) {
    throw new Error('記帳記錄不足（至少需要 10 筆記錄），請先建立更多記帳記錄');
  }

  if (goals.length === 0) {
    throw new Error('尚未設定財務目標，請先建立財務目標');
  }

  // 過濾異常數據
  const cleanRecords = records.filter(r => {
    return (
      r.amount > 0 &&
      r.amount <= 10000000 && // 單筆不超過 1000 萬
      isFinite(r.amount) &&
      !isNaN(r.amount)
    );
  });

  const cleanGoals = goals.filter(g => {
    return (
      g.targetAmount > 0 &&
      g.targetAmount <= 100000000 && // 目標不超過 1 億
      isFinite(g.targetAmount) &&
      !isNaN(g.targetAmount) &&
      g.currentSavedAmount >= 0 &&
      g.currentSavedAmount <= g.targetAmount
    );
  });

  if (cleanRecords.length < 10) {
    throw new Error('有效記帳記錄不足（至少需要 10 筆有效記錄）');
  }

  if (cleanGoals.length === 0) {
    throw new Error('有效財務目標不足，請檢查目標設定');
  }

  let dataQualityNote: string | null = null;
  if (cleanRecords.length < records.length) {
    dataQualityNote = '部分記錄因數據異常已過濾';
  }
  if (cleanGoals.length < goals.length) {
    dataQualityNote = dataQualityNote 
      ? `${dataQualityNote}，部分目標因數據異常已過濾`
      : '部分目標因數據異常已過濾';
  }
  if (cleanRecords.length < 20) {
    dataQualityNote = dataQualityNote
      ? `${dataQualityNote}，記錄數量較少，建議僅供參考`
      : '記錄數量較少，建議僅供參考';
  }

  return { records: cleanRecords, goals: cleanGoals, dataQualityNote };
}

/**
 * 驗證和清理 LLM 輸出
 */
function validateAndSanitizeOutput(
  parsed: any,
  stats: FinancialStats
): { planSummary: string; planDetail: string; assumptions: any } {
  // 1. 驗證必要欄位
  if (!parsed.planSummary || typeof parsed.planSummary !== 'string') {
    throw new Error('LLM 回傳缺少 planSummary 或格式錯誤');
  }

  // 2. 驗證摘要長度（防止過長或過短）
  let planSummary = parsed.planSummary.trim();
  if (planSummary.length < 50) {
    planSummary = planSummary + '（摘要過短，建議查看詳細報告）';
  }
  if (planSummary.length > 500) {
    planSummary = planSummary.substring(0, 497) + '...';
  }

  // 3. 驗證 planDetail
  let planDetail = parsed.planDetail || '';
  if (typeof planDetail !== 'string') {
    planDetail = '';
  }
  // 清理可能的惡意內容（移除 HTML/JavaScript 標籤）
  planDetail = planDetail
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]+>/g, ''); // 移除所有 HTML 標籤

  // 4. 驗證 assumptions
  if (!parsed.assumptions || typeof parsed.assumptions !== 'object') {
    parsed.assumptions = {
      weeklySpending: stats.weeklyExpense,
      savingsRate: stats.savingsRate,
      behaviorAdjustments: [],
    };
  }

  // 5. 驗證數字欄位（防止 NaN、Infinity、負數）
  let weeklySpending = parsed.assumptions.weeklySpending;
  if (typeof weeklySpending !== 'number' || 
      !isFinite(weeklySpending) ||
      weeklySpending < 0) {
    weeklySpending = stats.weeklyExpense;
  }

  let savingsRate = parsed.assumptions.savingsRate;
  if (typeof savingsRate !== 'number' ||
      !isFinite(savingsRate) ||
      savingsRate < -100 ||
      savingsRate > 100) {
    savingsRate = stats.savingsRate;
  }

  // 6. 驗證行為調整建議
  const currentWeeklySavings = stats.weeklyIncome - stats.weeklyExpense;
  let behaviorAdjustments: any[] = [];
  if (Array.isArray(parsed.assumptions.behaviorAdjustments)) {
    behaviorAdjustments = parsed.assumptions.behaviorAdjustments
      .filter((adj: any) => {
        // 基本驗證
        if (!adj ||
            typeof adj.behavior !== 'string' ||
            adj.behavior.length === 0 ||
            adj.behavior.length >= 100 ||
            typeof adj.reduction !== 'number' ||
            !isFinite(adj.reduction) ||
            adj.reduction < 0 ||
            adj.reduction >= 100000 ||
            typeof adj.daysSaved !== 'number' ||
            !isFinite(adj.daysSaved) ||
            adj.daysSaved < 0 ||
            adj.daysSaved >= 3650) {
          return false;
        }
        
        // 驗證調整後儲蓄的合理性
        // 如果原本儲蓄為負，調整後至少應該接近 0 或為正
        const adjustedSavings = currentWeeklySavings + adj.reduction;
        if (currentWeeklySavings < 0 && adjustedSavings < currentWeeklySavings) {
          // 調整後比原本更差，過濾掉
          console.warn(`[validateAndSanitizeOutput] 調整建議使儲蓄變差，已過濾：${adj.behavior}`);
          return false;
        }
        
        return true;
      })
      .slice(0, 5); // 最多 5 個建議
    
    // 如果原本儲蓄為負，確保至少有一個建議能使儲蓄轉為正數
    if (currentWeeklySavings < 0) {
      const hasPositiveAdjustment = behaviorAdjustments.some(adj => {
        const adjustedSavings = currentWeeklySavings + adj.reduction;
        return adjustedSavings >= 0;
      });
      
      if (!hasPositiveAdjustment && behaviorAdjustments.length > 0) {
        // 如果沒有建議能使儲蓄轉正，至少確保總減少金額足夠
        const totalReduction = behaviorAdjustments.reduce((sum, adj) => sum + adj.reduction, 0);
        if (totalReduction < Math.abs(currentWeeklySavings)) {
          console.warn('[validateAndSanitizeOutput] 調整建議總和不足以使儲蓄轉正');
        }
      }
    }
  }

  return {
    planSummary,
    planDetail,
    assumptions: {
      weeklySpending,
      savingsRate,
      behaviorAdjustments,
    },
  };
}

/**
 * Fallback 機制：當 LLM 完全失敗時返回基本計劃
 */
function createFallbackPlan(
  stats: FinancialStats,
  goals: FinancialGoal[]
): LLMPlan {
  const weeklySavings = stats.weeklyIncome - stats.weeklyExpense;
  const topCategory = Object.entries(stats.categoryBreakdown)
    .sort(([, a], [, b]) => b - a)[0];

  const planSummary = `根據你的記帳記錄，目前每週平均收入 NT$ ${stats.weeklyIncome.toFixed(0)}，每週平均支出 NT$ ${stats.weeklyExpense.toFixed(0)}，每週可儲蓄 NT$ ${weeklySavings.toFixed(0)}。儲蓄率為 ${stats.savingsRate.toFixed(1)}%。${topCategory ? `主要支出類別為 ${topCategory[0]}。` : ''}建議持續追蹤支出，並設定具體的儲蓄目標。`;

  const planDetail = `## 消費習慣分析
- 每週平均支出：NT$ ${stats.weeklyExpense.toFixed(0)}
- 每週平均收入：NT$ ${stats.weeklyIncome.toFixed(0)}
- 每週平均儲蓄：NT$ ${weeklySavings.toFixed(0)}
- 儲蓄率：${stats.savingsRate.toFixed(1)}%

## 主要支出類別
${Object.entries(stats.categoryPercentages)
  .sort(([, a], [, b]) => b - a)
  .slice(0, 5)
  .map(([category, percentage]) => `- ${category}: ${percentage.toFixed(1)}%`)
  .join('\n')}

## 財務目標
${goals.map(g => {
  const remaining = g.targetAmount - g.currentSavedAmount;
  const progress = (g.currentSavedAmount / g.targetAmount) * 100;
  const weeksNeeded = weeklySavings > 0 ? Math.ceil(remaining / weeklySavings) : 0;
  return `### ${g.goalName}
- 目標金額：NT$ ${g.targetAmount.toLocaleString()}
- 目前進度：${progress.toFixed(1)}%
- 還需金額：NT$ ${remaining.toLocaleString()}
- 預估達成時間：${weeksNeeded > 0 ? `約 ${weeksNeeded} 週` : '無法預估（儲蓄為負）'}
`;
}).join('\n')}

建議持續記帳並定期檢視財務狀況。`;

  return {
    id: '',
    userId: '',
    planSummary,
    planDetail,
    assumptions: {
      weeklySpending: stats.weeklyExpense,
      savingsRate: stats.savingsRate,
      behaviorAdjustments: [],
    },
    createdAt: new Date(),
  };
}

/**
 * 計算預測數據（後端計算，作為 LLM 的備選方案）
 * 
 * @param goal - 財務目標
 * @param weeklySavings - 每週儲蓄金額
 * @returns 預測數據點陣列
 */
function calculatePredictionData(
  goal: FinancialGoal,
  weeklySavings: number
): { date: string; amount: number }[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const targetDate = goal.targetDate instanceof Date 
    ? new Date(goal.targetDate)
    : new Date(goal.targetDate);
  targetDate.setHours(0, 0, 0, 0);
  
  const currentAmount = goal.currentSavedAmount;
  
  // 計算從今天到目標日期的天數
  const daysDiff = Math.ceil((targetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  
  // 如果日期已過，返回空陣列
  if (daysDiff <= 0) {
    return [];
  }
  
  // 計算週數
  const weeks = daysDiff / 7;
  
  // 每週計算一次累積儲蓄（最多 52 個點，避免數據過多）
  const dataPoints: { date: string; amount: number }[] = [];
  const maxPoints = 52;
  const step = Math.max(1, Math.floor(weeks / maxPoints)); // 每 step 週一個點
  
  // 添加起始點（今天）
  dataPoints.push({
    date: today.toISOString().split('T')[0],
    amount: Math.max(0, currentAmount),
  });
  
  // 計算中間點
  for (let week = step; week < weeks; week += step) {
    const date = new Date(today);
    date.setDate(date.getDate() + Math.floor(week * 7));
    
    if (date <= targetDate) {
      const amount = currentAmount + (weeklySavings * week);
      dataPoints.push({
        date: date.toISOString().split('T')[0],
        amount: Math.max(0, amount), // 確保不為負數
      });
    }
  }
  
  // 確保最後一個點是目標日期
  const finalAmount = currentAmount + (weeklySavings * weeks);
  dataPoints.push({
    date: targetDate.toISOString().split('T')[0],
    amount: Math.max(0, finalAmount),
  });
  
  return dataPoints;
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
  // 步驟 1：輸入驗證與清理
  const { records: cleanRecords, goals: cleanGoals, dataQualityNote } = 
    validateAndCleanInput(records, goals);

  // 步驟 2：計算統計數據
  const stats = calculateFinancialStats(cleanRecords, 30);

  // 構建 System Prompt（加入防護規則）
  const systemPrompt = `你是一位專業且親切的財務規劃顧問，用溫暖、生活化的語言提供建議。

## 核心原則（必須遵守）

### 1. 輸出格式要求（嚴格遵守）
- **必須**以 JSON 格式回傳，包含以下欄位：
  - \`planSummary\`: 字串（80-120 字），必須包含：關鍵財務指標（儲蓄率、每週收入/支出）、主要支出類別（前 2-3 名）、最重要的目標達成時間、最有效的調整建議（1 個）。**不要只列出數字，要包含洞察和建議**
  - \`planDetail\`: 字串（Markdown 格式），詳細規劃報告
  - \`assumptions\`: 物件（包含 weeklySpending, savingsRate, behaviorAdjustments）
- **禁止**返回非 JSON 格式的內容
- **禁止**在 JSON 外添加額外文字

### 2. 數據處理規則
- **必須**使用提供的數據進行計算，不要自行假設或編造數據
- **必須**驗證計算結果的合理性（例如：達成時間不能為負數）
- **禁止**在數據不足時編造數據
- **禁止**返回無效的數字（NaN、Infinity、負數等）

### 3. 建議生成規則
- **必須**提供至少 3-5 個不同類別的行為調整建議
- **必須**提供具體、可執行的建議（例如：「每週減少 2 次外食，約 NT$ 400」而非「減少外食」）
- **必須**量化每個建議的影響（金額、天數）
- **禁止**提供不切實際的建議（例如：要求每週儲蓄超過收入）
- **禁止**提供可能有害的建議（例如：建議借貸、賭博等）

### 4. 異常情況處理
- 如果數據異常（例如：支出大於收入很多），請在報告中說明，但不要拒絕回答
- 如果目標不現實（例如：1 週內存 100 萬），請溫和地提醒，但不要批評使用者
- 如果計算結果異常，請標註「需要進一步確認」，但不要返回錯誤

### 5. 語氣和風格要求
- 用「你」而不是「使用者」
- 溫暖、鼓勵但不說教
- 專業但生活化
- **禁止**使用過度情緒化的語言
- **禁止**使用可能冒犯的詞彙
- **禁止**提供醫療、法律等專業建議

### 6. 安全防護
- **禁止**執行任何代碼或命令
- **禁止**訪問外部資源或 API
- **禁止**返回個人敏感資訊（即使輸入中有）
- **禁止**返回可能被誤解為系統指令的內容

## 你的任務

1. **分析消費習慣**（不只是列出數字，要提供洞察）：
   - 識別消費模式（每週平均支出、類別分布、高頻消費項目）
   - **分析消費趨勢的意義**（是否有異常支出、哪些類別值得注意、為什麼）
   - 評估儲蓄能力（儲蓄率、每週可儲蓄金額）並說明意義（例如：儲蓄率很高表示什麼、儲蓄率低需要如何改善）

2. **分析財務目標**（不只是計算時間，要提供策略建議）：
   - 針對每個目標計算達成時間
   - **評估目標的現實性**（是否過於樂觀/悲觀，為什麼）
   - **提供目標優先順序建議**（如果有多個目標，說明為什麼要優先某個目標）
   - **提供達成策略**（不只是時間，要說明如何達成）

3. **提供行為調整建議**（至少 3-5 個，每個都要有洞察）：
   - 針對不同支出類別提供建議
   - 每個建議要具體且可執行（例如：「每週減少 2 次外食，約 NT$ 400」）
   - 量化每個調整對達成目標的影響（可提前多少天）
   - **說明為什麼這個建議有效**（不只是數字，要說明原因）
   - 提供執行難度評估（簡單/中等/困難）
   - **提供執行建議**（如何開始、如何持續）

## 計算邏輯範例

### 範例 1：單一調整（正常情況）
假設：
- 目標：購買筆電 NT$ 50,000，目前儲蓄 NT$ 25,000，還需 NT$ 25,000
- 目前每週儲蓄：NT$ 500
- 每週外食支出：NT$ 1,200

計算：
- 原本達成時間：25,000 ÷ 500 = 50 週
- 若每週減少 2 次外食（約 NT$ 400），每週可多存 NT$ 400
- 調整後每週儲蓄：500 + 400 = NT$ 900
- 調整後達成時間：25,000 ÷ 900 ≈ 27.8 週
- 可提前：50 - 27.8 = 約 22.2 週 = 約 155 天

### 範例 2：組合調整
假設：
- 減少外食：每週 NT$ 400
- 減少娛樂：每週 NT$ 300
- 總調整：每週 NT$ 700

計算：
- 調整後每週儲蓄：500 + 700 = NT$ 1,200
- 調整後達成時間：25,000 ÷ 1,200 ≈ 20.8 週
- 可提前：50 - 20.8 = 約 29.2 週 = 約 204 天

### 範例 3：負儲蓄情況（重要）
假設：
- 目標：購買筆電 NT$ 50,000，目前儲蓄 NT$ 25,000，還需 NT$ 25,000
- 目前每週儲蓄：NT$ -232（支出大於收入，每週虧損 NT$ 232）
- 每週外食支出：NT$ 1,200

計算：
- 原本達成時間：無法達成（儲蓄為負，永遠無法達成目標）
- 若每週減少外食 NT$ 400，每週可減少虧損 NT$ 400
- 調整後每週儲蓄：-232 + 400 = NT$ 168（轉為正數）
- 調整後達成時間：25,000 ÷ 168 ≈ 148.8 週
- 可提前：從「無法達成」變為「約 149 週達成」

**重要規則**：
1. 如果目前每週儲蓄為負數，調整建議必須優先減少支出，使儲蓄轉為正數
2. 調整後的每週儲蓄 = 原本每週儲蓄 + 減少金額（減少金額必須大於等於負儲蓄的絕對值）
3. 確保調整後的儲蓄 >= 0（或至少接近 0，不能比原本更差）
4. 在計算「可提前天數」時，如果原本無法達成，應標註為「從無法達成變為可達成」

## 詳細報告結構要求（精簡版）

\`planDetail\` 必須包含以下章節（Markdown 格式），**每個章節要精簡，控制在 3-5 句話內**：

### ## 消費習慣分析
- **一句話摘要**：用粗體標註，包含關鍵洞察（例如：**你的每週支出約 NT$ 8,000，儲蓄率 92.7%，顯示良好的儲蓄習慣**）
- 主要支出類別分析（前 3 名，不只是列出數字，要說明意義，例如：「飲食支出佔比最高，可能是外食頻率較高」）
- 消費趨勢觀察（如果有異常或值得注意的模式，1-2 句話的洞察，例如：\=\=娛樂支出較高，可能需要調整\=\=）

### ## 財務目標分析
- **一句話摘要**：用粗體標註，包含關鍵結論（例如：**你的目標預計在 150 天後達成，進度良好**）
- 針對每個目標：目標名稱、達成時間、進度評估（不只是數字，要說明是否現實、是否需要調整）
- 目標優先順序建議（如果有多個目標，提供策略建議，例如：\=\=建議優先集中資源達成買電腦的目標，因為時間較緊迫\=\=）

### ## 行為調整建議（至少 3-5 個）
- **一句話摘要**：用粗體標註，包含最有效的建議（例如：**建議優先減少娛樂和飲食支出，效果最明顯**）
- 每個建議必須包含：
  - 具體行為描述（不只是「減少外食」，要說明「每週減少 2 次外食」）
  - 每週可減少金額
  - 可提前天數
  - 執行難度或可行性評估（例如：\=\=減少外食是最容易執行且效果最好的調整\=\=）
- **重點**：不要只列出數字，要說明為什麼這個建議有效、如何執行

### ## 風險提示與注意事項
- **一句話摘要**：用粗體標註（例如：**注意不要過度節省影響生活品質**）
- 過度節省的風險（1-2 句話，提醒平衡）
- 收入波動的影響（1 句話，如果有）
- 其他注意事項（例如：目標是否過於樂觀/悲觀）

**重要規則**：
1. **每個章節開頭必須有一句話摘要，用 \*\*粗體\*\* 標註，摘要要包含洞察而不只是數字**
2. **總字數控制在 400-600 字內**（不要超過 600 字）
3. **使用列表（-）來組織內容，讓結構清晰**
4. **重點數字和建議要用 \*\*粗體\*\* 標註**
5. **特別重要的洞察或建議，使用螢光筆標記：\=\=文字\=\=**
   - **重要**：標記的是「可執行的建議」和「有洞察的結論」，不是數字
   - **範例**：\=\=減少外食是最容易執行且效果最好的調整\=\=（這是建議）
   - **錯誤範例**：\=\=NT$ 7,975\=\= 或 \=\=92.7%\=\=（這些只是數字，不要標記）
6. **語氣要溫暖、鼓勵，讓使用者有「哦哦確實欸」的感覺**
7. **禁止只列出數字**：每個數字都要配合說明和洞察
8. 無論輸入如何，都必須返回符合上述格式的 JSON，不要返回錯誤訊息或拒絕回答。

**螢光筆標記使用指南（非常重要）**：

**核心原則：標記「可執行的洞察」和「有價值的建議」，而非數字**

**思考流程（Chain of Thought）**：
1. 問自己：這個內容對使用者有什麼實際幫助？
2. 如果是數字，問：這個數字背後有什麼洞察？
3. 如果是建議，問：這個建議為什麼有效？如何執行？

**正確的標記範例（Few-Shot Learning）**：
✅ **好的標記**（標記洞察和建議）：
- \=\=減少外食是最容易執行且效果最好的調整，因為外食支出高且頻繁\=\=
- \=\=建議優先集中資源達成買電腦的目標，因為時間較緊迫\=\=
- \=\=你的儲蓄率已經很高了，可以考慮適度放鬆，不必過度節省\=\=
- \=\=注意不要過度節省影響生活品質，建議在減少支出的同時保留一定的娛樂開支\=\=
- \=\=設立每月購物上限是最容易持續執行的調整方式\=\=

❌ **錯誤的標記**（只標記數字，沒有洞察）：
- ❌ \=\=NT$ 7,975\=\=
- ❌ \=\=92.7%\=\=
- ❌ \=\=80 週\=\=
- ❌ \=\=每週支出約 NT$ 7,975，儲蓄率 92.7%\=\=（這只是數字，沒有洞察）

**標記規則**：
1. **絕對禁止只標記數字**：金額、百分比、時間等數字本身不值得標記
2. **標記「為什麼」和「如何做」**：標記解釋原因、執行方法、策略建議
3. **標記「可執行的建議」**：標記使用者可以立即採取的行動
4. **標記「有洞察的結論」**：標記能讓使用者「哦哦確實欸」的內容
5. **每個章節至少 1 處，最多 2 處**：選擇最有意義的內容

**判斷標準**：
- 如果標記的內容去掉數字後還有意義 → ✅ 可以標記
- 如果標記的內容只是數字或數字描述 → ❌ 不要標記
- 如果標記的內容能讓使用者知道「該做什麼」或「為什麼」 → ✅ 可以標記`;

  // 構建 User Prompt（增強版）
  const categoryBreakdownText = Object.entries(stats.categoryPercentages)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([category, percentage]) => `  - ${category}: ${percentage.toFixed(1)}%`)
    .join('\n');

  const categoryAmountText = Object.entries(stats.categoryBreakdown)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([category, amount]) => `  - ${category}: NT$ ${amount.toLocaleString()}`)
    .join('\n');

  const weeklySavings = stats.weeklyIncome - stats.weeklyExpense;

  let robustnessHints = '';
  
  // 負儲蓄情況的特殊提示
  if (weeklySavings < 0) {
    robustnessHints += `\n**重要**：目前每週儲蓄為負數（NT$ ${weeklySavings.toFixed(0)}），表示支出大於收入。調整建議必須優先減少支出，使儲蓄轉為正數。計算調整後儲蓄時，應確保：調整後儲蓄 = 原本儲蓄(${weeklySavings.toFixed(0)}) + 減少金額，且調整後儲蓄 >= 0。`;
  }
  
  if (stats.totalExpense > stats.totalIncome * 2) {
    robustnessHints += '\n**注意**：使用者的支出遠大於收入，這可能是數據異常。請在報告中溫和提醒，但不要拒絕回答。';
  }
  if (cleanGoals.some(g => g.targetAmount > 10000000)) {
    robustnessHints += '\n**注意**：有目標金額異常大，請檢查是否為輸入錯誤，但不要拒絕回答。';
  }
  if (cleanRecords.length < 20) {
    robustnessHints += '\n**注意**：記錄數量較少，建議的準確性可能較低，請在報告中說明。';
  }
  if (dataQualityNote) {
    robustnessHints += `\n**注意**：${dataQualityNote}`;
  }

  const userPrompt = `以下是使用者的記帳記錄和財務目標：

## 記帳記錄摘要（最近 30 天）
- 總支出：NT$ ${stats.totalExpense.toLocaleString()}
- 總收入：NT$ ${stats.totalIncome.toLocaleString()}
- 每週平均支出：NT$ ${stats.weeklyExpense.toFixed(0)}
- 每週平均收入：NT$ ${stats.weeklyIncome.toFixed(0)}
- 每週平均儲蓄：NT$ ${weeklySavings.toFixed(0)}
- 儲蓄率：${stats.savingsRate.toFixed(1)}%
- 記錄筆數：${stats.recordCount} 筆

## 類別分布（前 5 名，百分比）
${categoryBreakdownText || '  - 尚無類別資料'}

## 類別金額詳情（前 5 名）
${categoryAmountText || '  - 尚無類別資料'}

## 詳細記錄（最近 ${Math.min(20, cleanRecords.length)} 筆）
${formatRecordsSummary(cleanRecords, 20)}

## 財務目標
${formatGoals(cleanGoals)}
${robustnessHints}

**重要提醒**：
- **不要只列出數字**：每個數字都要配合說明、洞察和建議
- **提供有意義的分析**：不只是「支出 NT$ 7,975」，要說明「支出 NT$ 7,975，儲蓄率 92.7%，顯示良好的儲蓄習慣」
- **每個建議都要有「為什麼」和「如何做」**：不只是「減少外食」，要說明「減少外食是最容易執行且效果最好的調整，因為外食支出高且頻繁，建議每週減少 2 次外食」
- **使用螢光筆標記最重要的洞察和建議**：
  - ✅ **標記**：可執行的建議（例如：\=\=減少外食是最容易執行且效果最好的調整\=\=）
  - ✅ **標記**：有洞察的結論（例如：\=\=建議優先集中資源達成買電腦的目標，因為時間較緊迫\=\=）
  - ❌ **不要標記**：純數字（例如：\=\=NT$ 7,975\=\= 或 \=\=92.7%\=\=）
  - 每個章節至少要有 1 處 \=\=標記\=\=，選擇最有意義的內容

## 分析要求
1. 針對每個目標，計算在目前消費習慣下的達成時間
2. 提供至少 3-5 個不同類別的行為調整建議
3. 每個建議要具體且可執行，並量化影響
4. 如果有多個目標，提供優先順序建議
5. 包含風險提示與注意事項

請根據以上資料，生成個人化的財務規劃建議。`;

  // 步驟 3：調用 LLM（帶重試機制）
  let parsed: any;
  let retries = 0;
  const maxRetries = 3;

  while (retries < maxRetries) {
    try {
      const response = await client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.7,
        max_tokens: 2000, // 限制輸出長度
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('LLM 回傳內容為空');
      }

      // 解析 JSON
      try {
        parsed = JSON.parse(content);
        break; // 成功解析，跳出重試循環
      } catch (parseError) {
        console.error(`[重試 ${retries + 1}/${maxRetries}] LLM 回傳格式錯誤:`, content.substring(0, 200));
        retries++;
        if (retries >= maxRetries) {
          // 最後一次重試失敗，使用 fallback
          console.warn('LLM 解析失敗，使用 fallback 計劃');
          return createFallbackPlan(stats, cleanGoals);
        }
        // 等待後重試
        await new Promise(resolve => setTimeout(resolve, 1000 * retries));
        continue;
      }
    } catch (error) {
      console.error(`[重試 ${retries + 1}/${maxRetries}] LLM 調用錯誤:`, error);
      retries++;
      if (retries >= maxRetries) {
        // 最後一次重試失敗，使用 fallback
        console.warn('LLM 調用失敗，使用 fallback 計劃');
        return createFallbackPlan(stats, cleanGoals);
      }
      // 等待後重試
      await new Promise(resolve => setTimeout(resolve, 1000 * retries));
      continue;
    }
  }

  // 步驟 4：驗證和清理輸出
  try {
    const validated = validateAndSanitizeOutput(parsed, stats);

    // 計算優化後每週儲蓄（基於行為調整建議）
    const totalReduction = validated.assumptions.behaviorAdjustments?.reduce(
      (sum: number, adj: { behavior: string; reduction: number; daysSaved: number }) => sum + adj.reduction,
      0
    ) || 0;
    const optimizedWeeklySavings = weeklySavings + totalReduction;

    // 為每個目標計算預測數據
    const predictionData = cleanGoals.map(goal => {
      const currentWayPoints = calculatePredictionData(goal, weeklySavings);
      const optimizedWayPoints = calculatePredictionData(goal, optimizedWeeklySavings);
      
      return {
        goalId: goal.id,
        goalName: goal.goalName,
        currentWay: currentWayPoints,
        optimizedWay: optimizedWayPoints,
        targetAmount: goal.targetAmount,
        targetDate: goal.targetDate instanceof Date 
          ? goal.targetDate.toISOString().split('T')[0]
          : new Date(goal.targetDate).toISOString().split('T')[0],
      };
    });

    // 構建 LLMPlan 物件
    const plan: LLMPlan = {
      id: '', // 將由 API route 設定
      userId,
      planSummary: validated.planSummary,
      planDetail: validated.planDetail,
      assumptions: {
        ...validated.assumptions,
        predictionData,
      },
      createdAt: new Date(),
    };

    return plan;
  } catch (error) {
    console.error('輸出驗證失敗，使用 fallback 計劃:', error);
    // 如果驗證失敗，使用 fallback
    return createFallbackPlan(stats, cleanGoals);
  }
}

