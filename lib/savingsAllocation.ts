/**
 * 總儲蓄池與分配邏輯
 * 
 * 核心概念：
 * - 總儲蓄 = 總收入 - 總支出
 * - 已分配儲蓄 = 所有目標的 currentSavedAmount 總和
 * - 未分配儲蓄 = 總儲蓄 - 已分配儲蓄
 */

import { getAccountRecords } from './accountDb';
import { getFinancialGoals } from './goalsDb';
import type { FinancialGoal, SavingsSummary } from '@/types';

/**
 * 計算總儲蓄池摘要
 * 
 * @param userId - 使用者 ID
 * @returns 總儲蓄池摘要
 */
export async function calculateSavingsSummary(userId: string): Promise<SavingsSummary> {
  // 1. 取得所有記帳記錄
  const records = await getAccountRecords(userId, {});
  
  // 2. 計算總收入與總支出
  const totalIncome = records
    .filter(r => r.type === 'income')
    .reduce((sum, r) => sum + r.amount, 0);
  
  const totalExpense = records
    .filter(r => r.type === 'expense')
    .reduce((sum, r) => sum + r.amount, 0);
  
  const totalSavings = totalIncome - totalExpense;
  
  // 3. 取得所有目標並計算已分配儲蓄
  const goals = await getFinancialGoals(userId);
  const allocatedSavings = goals.reduce((sum, goal) => sum + goal.currentSavedAmount, 0);
  const unallocatedSavings = Math.max(0, totalSavings - allocatedSavings);
  
  // 4. 構建目標資訊
  const goalsInfo = goals.map(goal => ({
    id: goal.id,
    goalName: goal.goalName,
    allocatedAmount: goal.currentSavedAmount,
    targetAmount: goal.targetAmount,
    progress: goal.targetAmount > 0 
      ? (goal.currentSavedAmount / goal.targetAmount) * 100 
      : 0,
  }));
  
  return {
    totalSavings,
    allocatedSavings,
    unallocatedSavings,
    goals: goalsInfo,
  };
}

/**
 * 分配儲蓄給目標
 * 
 * @param userId - 使用者 ID
 * @param allocations - 分配清單 [{ goalId, amount }]
 * @returns 更新後的目標列表
 */
export interface Allocation {
  goalId: string;
  amount: number;
}

export async function allocateSavings(
  userId: string,
  allocations: Allocation[]
): Promise<{ success: boolean; error?: string; goals?: FinancialGoal[] }> {
  // 1. 驗證分配金額
  const totalAllocation = allocations.reduce((sum, a) => sum + a.amount, 0);
  if (totalAllocation <= 0) {
    return { success: false, error: '分配金額必須大於 0' };
  }
  
  // 2. 檢查未分配儲蓄是否足夠
  const summary = await calculateSavingsSummary(userId);
  if (totalAllocation > summary.unallocatedSavings) {
    return { 
      success: false, 
      error: `分配金額 (NT$ ${totalAllocation.toLocaleString()}) 超過未分配儲蓄 (NT$ ${summary.unallocatedSavings.toLocaleString()})` 
    };
  }
  
  // 3. 取得所有目標
  const goals = await getFinancialGoals(userId);
  const goalMap = new Map(goals.map(g => [g.id, g]));
  
  // 4. 驗證目標是否存在且分配後不超過目標金額
  for (const allocation of allocations) {
    const goal = goalMap.get(allocation.goalId);
    if (!goal) {
      return { success: false, error: `目標不存在: ${allocation.goalId}` };
    }
    
    if (allocation.amount <= 0) {
      return { success: false, error: `分配金額必須大於 0: ${allocation.goalId}` };
    }
    
    const newAmount = goal.currentSavedAmount + allocation.amount;
    if (newAmount > goal.targetAmount) {
      return { 
        success: false, 
        error: `分配後金額 (NT$ ${newAmount.toLocaleString()}) 超過目標金額 (NT$ ${goal.targetAmount.toLocaleString()}): ${goal.goalName}` 
      };
    }
  }
  
  // 5. 更新目標的 currentSavedAmount
  const { updateFinancialGoal } = await import('./goalsDb');
  const updatedGoals: FinancialGoal[] = [];
  
  for (const allocation of allocations) {
    const goal = goalMap.get(allocation.goalId)!;
    const newAmount = goal.currentSavedAmount + allocation.amount;
    
    const updated = await updateFinancialGoal(allocation.goalId, userId, {
      currentSavedAmount: newAmount,
    });
    
    if (updated) {
      updatedGoals.push(updated);
    }
  }
  
  return { success: true, goals: updatedGoals };
}

/**
 * 重新分配儲蓄（從一個目標移到另一個）
 * 
 * @param userId - 使用者 ID
 * @param fromGoalId - 來源目標 ID
 * @param toGoalId - 目標目標 ID
 * @param amount - 移動金額
 */
export async function reallocateSavings(
  userId: string,
  fromGoalId: string,
  toGoalId: string,
  amount: number
): Promise<{ success: boolean; error?: string; goals?: FinancialGoal[] }> {
  if (amount <= 0) {
    return { success: false, error: '移動金額必須大於 0' };
  }
  
  if (fromGoalId === toGoalId) {
    return { success: false, error: '來源目標和目標目標不能相同' };
  }
  
  // 取得目標
  const goals = await getFinancialGoals(userId);
  const fromGoal = goals.find(g => g.id === fromGoalId);
  const toGoal = goals.find(g => g.id === toGoalId);
  
  if (!fromGoal) {
    return { success: false, error: `來源目標不存在: ${fromGoalId}` };
  }
  
  if (!toGoal) {
    return { success: false, error: `目標目標不存在: ${toGoalId}` };
  }
  
  // 驗證來源目標有足夠金額
  if (fromGoal.currentSavedAmount < amount) {
    return { 
      success: false, 
      error: `來源目標金額不足: ${fromGoal.goalName} (目前: NT$ ${fromGoal.currentSavedAmount.toLocaleString()}, 需要: NT$ ${amount.toLocaleString()})` 
    };
  }
  
  // 驗證目標目標不會超過目標金額
  const newToAmount = toGoal.currentSavedAmount + amount;
  if (newToAmount > toGoal.targetAmount) {
    return { 
      success: false, 
      error: `目標目標會超過目標金額: ${toGoal.goalName} (目標: NT$ ${toGoal.targetAmount.toLocaleString()}, 分配後: NT$ ${newToAmount.toLocaleString()})` 
    };
  }
  
  // 執行重新分配
  const { updateFinancialGoal } = await import('./goalsDb');
  
  const updatedFrom = await updateFinancialGoal(fromGoalId, userId, {
    currentSavedAmount: fromGoal.currentSavedAmount - amount,
  });
  
  const updatedTo = await updateFinancialGoal(toGoalId, userId, {
    currentSavedAmount: toGoal.currentSavedAmount + amount,
  });
  
  if (!updatedFrom || !updatedTo) {
    return { success: false, error: '更新失敗' };
  }
  
  return { success: true, goals: [updatedFrom, updatedTo] };
}

/**
 * 調整目標的分配金額（直接設定新金額）
 * 
 * @param userId - 使用者 ID
 * @param goalId - 目標 ID
 * @param newAmount - 新的分配金額
 */
export async function adjustAllocation(
  userId: string,
  goalId: string,
  newAmount: number
): Promise<{ success: boolean; error?: string; goal?: FinancialGoal }> {
  if (newAmount < 0) {
    return { success: false, error: '分配金額不能為負數' };
  }

  // 取得目標
  const goals = await getFinancialGoals(userId);
  const goal = goals.find(g => g.id === goalId);

  if (!goal) {
    return { success: false, error: `目標不存在: ${goalId}` };
  }

  // 驗證新金額不超過目標金額
  if (newAmount > goal.targetAmount) {
    return {
      success: false,
      error: `分配金額 (NT$ ${newAmount.toLocaleString()}) 超過目標金額 (NT$ ${goal.targetAmount.toLocaleString()}): ${goal.goalName}`,
    };
  }

  // 計算需要調整的差值
  const currentAmount = goal.currentSavedAmount;
  const difference = newAmount - currentAmount;

  // 如果增加分配，檢查未分配儲蓄是否足夠
  if (difference > 0) {
    const summary = await calculateSavingsSummary(userId);
    if (difference > summary.unallocatedSavings) {
      return {
        success: false,
        error: `需要增加 NT$ ${difference.toLocaleString()}，但未分配儲蓄只有 NT$ ${summary.unallocatedSavings.toLocaleString()}`,
      };
    }
  }

  // 更新目標的 currentSavedAmount
  const { updateFinancialGoal } = await import('./goalsDb');
  const updated = await updateFinancialGoal(goalId, userId, {
    currentSavedAmount: newAmount,
  });

  if (!updated) {
    return { success: false, error: '更新失敗' };
  }

  return { success: true, goal: updated };
}

/**
 * 取消分配（將已分配金額移回總儲蓄池）
 * 
 * @param userId - 使用者 ID
 * @param goalId - 目標 ID
 * @param amount - 取消分配的金額（如果未指定，則取消全部）
 */
export async function unallocateSavings(
  userId: string,
  goalId: string,
  amount?: number
): Promise<{ success: boolean; error?: string; goal?: FinancialGoal }> {
  const goals = await getFinancialGoals(userId);
  const goal = goals.find(g => g.id === goalId);
  
  if (!goal) {
    return { success: false, error: `目標不存在: ${goalId}` };
  }
  
  const unallocateAmount = amount !== undefined 
    ? Math.min(amount, goal.currentSavedAmount)
    : goal.currentSavedAmount;
  
  if (unallocateAmount <= 0) {
    return { success: false, error: '沒有可取消分配的金額' };
  }
  
  const { updateFinancialGoal } = await import('./goalsDb');
  const updated = await updateFinancialGoal(goalId, userId, {
    currentSavedAmount: goal.currentSavedAmount - unallocateAmount,
  });
  
  if (!updated) {
    return { success: false, error: '更新失敗' };
  }
  
  return { success: true, goal: updated };
}
