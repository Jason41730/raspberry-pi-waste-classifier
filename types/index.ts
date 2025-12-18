export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
}

export interface AccountRecord {
  id: string;
  userId: string;
  type: "income" | "expense";  // 收入或支出
  amount: number;
  category: string;
  description: string;
  source: "web" | "line" | "ocr";
  imageUrl?: string;
  date: Date;
  createdAt: Date;
  goalId?: string; // 可選：如果收入存入目標基金
}

export interface FinancialGoal {
  id: string;
  userId: string;
  goalName: string;
  targetAmount: number;
  currentSavedAmount: number;
  targetDate: Date;
  createdAt: Date;
}

export interface LLMPlan {
  id: string;
  userId: string;
  planSummary: string;
  planDetail: string;
  assumptions: {
    weeklySpending?: number;
    savingsRate?: number;
    behaviorAdjustments?: Array<{
      behavior: string;
      reduction: number;
      daysSaved: number;
    }>;
    predictionData?: {
      goalId: string;
      goalName: string;
      currentWay: Array<{ date: string; amount: number }>; // 現有方式預測
      optimizedWay: Array<{ date: string; amount: number }>; // LLM 規劃方式預測
      targetAmount: number; // 目標金額
      targetDate: string; // 目標日期
    }[];
  };
  achievedGoals?: Array<{
    id: string;
    goalName: string;
    currentSavedAmount: number;
    targetAmount: number;
  }>; // 已達成的目標（如果有的話）
  createdAt: Date;
}

/**
 * 總儲蓄池摘要
 */
export interface SavingsSummary {
  totalSavings: number;        // 總儲蓄（收入 - 支出）
  allocatedSavings: number;     // 已分配給目標的儲蓄
  unallocatedSavings: number;   // 未分配的儲蓄
  goals: Array<{
    id: string;
    goalName: string;
    allocatedAmount: number;    // 已分配給該目標的金額
    targetAmount: number;
    progress: number;            // 進度百分比
  }>;
}

