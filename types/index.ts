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
  };
  createdAt: Date;
}

