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

export interface SavingsSummary {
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
}

// OCR 圖像識別結果（參考 JayLin 的 ImageGuess 設計）
export type OCRKind = 'receipt' | 'item' | 'unknown';

export interface ImageGuess {
  kind: OCRKind;
  itemName?: string;
  category?: string;
  amount?: number;
  currency?: string;
  note?: string;
  confidence: number;
  date?: string;
}

// Pending Expense（等待使用者補金額的圖片識別結果）
export interface PendingExpense {
  userId: string;
  category?: string;
  note?: string;
  imageUrl?: string;
  createdAt: Date;
}
