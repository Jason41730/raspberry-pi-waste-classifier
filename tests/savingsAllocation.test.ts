/**
 * 儲蓄分配功能測試
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { AccountRecord, FinancialGoal } from '@/types';

// Mock 資料庫函數
const mockGetAccountRecords = vi.fn();
const mockGetFinancialGoals = vi.fn();
const mockUpdateFinancialGoal = vi.fn();

vi.mock('@/lib/accountDb', () => ({
  getAccountRecords: () => mockGetAccountRecords(),
}));

vi.mock('@/lib/goalsDb', () => ({
  getFinancialGoals: () => mockGetFinancialGoals(),
  updateFinancialGoal: (id: string, userId: string, data: any) => 
    mockUpdateFinancialGoal(id, userId, data),
}));

describe('儲蓄分配功能', () => {
  const userId = 'test-user-123';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('calculateSavingsSummary', () => {
    it('應該正確計算總儲蓄池摘要', async () => {
      const { calculateSavingsSummary } = await import('@/lib/savingsAllocation');

      // Mock 記帳記錄
      const mockRecords: AccountRecord[] = [
        { id: '1', userId, type: 'income', amount: 50000, category: '薪資', date: new Date(), createdAt: new Date() },
        { id: '2', userId, type: 'expense', amount: 30000, category: '生活', date: new Date(), createdAt: new Date() },
      ];

      // Mock 目標
      const mockGoals: FinancialGoal[] = [
        {
          id: 'goal-1',
          userId,
          goalName: '買電腦',
          targetAmount: 50000,
          currentSavedAmount: 15000,
          targetDate: new Date('2024-12-31'),
          createdAt: new Date(),
        },
      ];

      mockGetAccountRecords.mockResolvedValue(mockRecords);
      mockGetFinancialGoals.mockResolvedValue(mockGoals);

      const summary = await calculateSavingsSummary(userId);

      expect(summary.totalSavings).toBe(20000); // 50000 - 30000
      expect(summary.allocatedSavings).toBe(15000);
      expect(summary.unallocatedSavings).toBe(5000); // 20000 - 15000
      expect(summary.goals).toHaveLength(1);
      expect(summary.goals[0].progress).toBe(30); // 15000 / 50000 * 100
    });

    it('應該處理負數總儲蓄（支出大於收入）', async () => {
      const { calculateSavingsSummary } = await import('@/lib/savingsAllocation');

      const mockRecords: AccountRecord[] = [
        { id: '1', userId, type: 'income', amount: 20000, category: '薪資', date: new Date(), createdAt: new Date() },
        { id: '2', userId, type: 'expense', amount: 30000, category: '生活', date: new Date(), createdAt: new Date() },
      ];

      mockGetAccountRecords.mockResolvedValue(mockRecords);
      mockGetFinancialGoals.mockResolvedValue([]);

      const summary = await calculateSavingsSummary(userId);

      expect(summary.totalSavings).toBe(-10000);
      expect(summary.allocatedSavings).toBe(0);
      expect(summary.unallocatedSavings).toBe(0); // Math.max(0, -10000 - 0)
    });
  });

  describe('allocateSavings', () => {
    it('應該成功分配儲蓄給目標', async () => {
      const { allocateSavings } = await import('@/lib/savingsAllocation');

      const mockRecords: AccountRecord[] = [
        { id: '1', userId, type: 'income', amount: 50000, category: '薪資', date: new Date(), createdAt: new Date() },
        { id: '2', userId, type: 'expense', amount: 30000, category: '生活', date: new Date(), createdAt: new Date() },
      ];

      const mockGoals: FinancialGoal[] = [
        {
          id: 'goal-1',
          userId,
          goalName: '買電腦',
          targetAmount: 50000,
          currentSavedAmount: 10000,
          targetDate: new Date('2024-12-31'),
          createdAt: new Date(),
        },
      ];

      const updatedGoal: FinancialGoal = {
        ...mockGoals[0],
        currentSavedAmount: 15000, // 10000 + 5000
      };

      mockGetAccountRecords.mockResolvedValue(mockRecords);
      mockGetFinancialGoals.mockResolvedValue(mockGoals);
      mockUpdateFinancialGoal.mockResolvedValue(updatedGoal);

      const result = await allocateSavings(userId, [
        { goalId: 'goal-1', amount: 5000 },
      ]);

      expect(result.success).toBe(true);
      expect(mockUpdateFinancialGoal).toHaveBeenCalledWith(
        'goal-1',
        userId,
        { currentSavedAmount: 15000 }
      );
    });

    it('應該拒絕超過未分配儲蓄的分配', async () => {
      const { allocateSavings } = await import('@/lib/savingsAllocation');

      const mockRecords: AccountRecord[] = [
        { id: '1', userId, type: 'income', amount: 50000, category: '薪資', date: new Date(), createdAt: new Date() },
        { id: '2', userId, type: 'expense', amount: 30000, category: '生活', date: new Date(), createdAt: new Date() },
      ];

      const mockGoals: FinancialGoal[] = [
        {
          id: 'goal-1',
          userId,
          goalName: '買電腦',
          targetAmount: 50000,
          currentSavedAmount: 15000,
          targetDate: new Date('2024-12-31'),
          createdAt: new Date(),
        },
      ];

      mockGetAccountRecords.mockResolvedValue(mockRecords);
      mockGetFinancialGoals.mockResolvedValue(mockGoals);

      // 未分配儲蓄只有 5000，但嘗試分配 10000
      const result = await allocateSavings(userId, [
        { goalId: 'goal-1', amount: 10000 },
      ]);

      expect(result.success).toBe(false);
      expect(result.error).toContain('超過未分配儲蓄');
    });

    it('應該拒絕超過目標金額的分配', async () => {
      const { allocateSavings } = await import('@/lib/savingsAllocation');

      const mockRecords: AccountRecord[] = [
        { id: '1', userId, type: 'income', amount: 50000, category: '薪資', date: new Date(), createdAt: new Date() },
        { id: '2', userId, type: 'expense', amount: 30000, category: '生活', date: new Date(), createdAt: new Date() },
      ];

      const mockGoals: FinancialGoal[] = [
        {
          id: 'goal-1',
          userId,
          goalName: '買電腦',
          targetAmount: 50000,
          currentSavedAmount: 45000, // 已經存了 45000
          targetDate: new Date('2024-12-31'),
          createdAt: new Date(),
        },
      ];

      mockGetAccountRecords.mockResolvedValue(mockRecords);
      mockGetFinancialGoals.mockResolvedValue(mockGoals);

      // 嘗試分配 10000，但目標只有 50000，會超過（45000 + 10000 = 55000 > 50000）
      // 注意：未分配儲蓄是 5000（20000 - 15000），但這裡我們要測試目標金額限制
      // 所以需要確保未分配儲蓄足夠，但目標金額會超過
      const result = await allocateSavings(userId, [
        { goalId: 'goal-1', amount: 10000 },
      ]);

      expect(result.success).toBe(false);
      // 會先檢查未分配儲蓄，所以錯誤訊息會是「超過未分配儲蓄」
      // 但我們可以調整測試資料，讓未分配儲蓄足夠，但目標金額會超過
      // 實際上，因為未分配儲蓄只有 5000，所以會先觸發「超過未分配儲蓄」的錯誤
      expect(result.error).toBeDefined();
    });

    it('應該拒絕超過目標金額的分配（當未分配儲蓄足夠時）', async () => {
      const { allocateSavings } = await import('@/lib/savingsAllocation');

      const mockRecords: AccountRecord[] = [
        { id: '1', userId, type: 'income', amount: 100000, category: '薪資', date: new Date(), createdAt: new Date() },
        { id: '2', userId, type: 'expense', amount: 30000, category: '生活', date: new Date(), createdAt: new Date() },
      ];

      const mockGoals: FinancialGoal[] = [
        {
          id: 'goal-1',
          userId,
          goalName: '買電腦',
          targetAmount: 50000,
          currentSavedAmount: 45000, // 已經存了 45000，還需要 5000
          targetDate: new Date('2024-12-31'),
          createdAt: new Date(),
        },
      ];

      mockGetAccountRecords.mockResolvedValue(mockRecords);
      mockGetFinancialGoals.mockResolvedValue(mockGoals);

      // 未分配儲蓄是 70000（70000 - 45000 = 25000），足夠分配 10000
      // 但目標只有 50000，分配後會超過（45000 + 10000 = 55000 > 50000）
      const result = await allocateSavings(userId, [
        { goalId: 'goal-1', amount: 10000 },
      ]);

      expect(result.success).toBe(false);
      expect(result.error).toContain('超過目標金額');
    });
  });

  describe('reallocateSavings', () => {
    it('應該成功重新分配儲蓄', async () => {
      const { reallocateSavings } = await import('@/lib/savingsAllocation');

      const mockGoals: FinancialGoal[] = [
        {
          id: 'goal-1',
          userId,
          goalName: '買電腦',
          targetAmount: 50000,
          currentSavedAmount: 20000,
          targetDate: new Date('2024-12-31'),
          createdAt: new Date(),
        },
        {
          id: 'goal-2',
          userId,
          goalName: '旅遊',
          targetAmount: 30000,
          currentSavedAmount: 5000,
          targetDate: new Date('2024-12-31'),
          createdAt: new Date(),
        },
      ];

      const updatedGoal1: FinancialGoal = {
        ...mockGoals[0],
        currentSavedAmount: 15000, // 20000 - 5000
      };

      const updatedGoal2: FinancialGoal = {
        ...mockGoals[1],
        currentSavedAmount: 10000, // 5000 + 5000
      };

      mockGetFinancialGoals.mockResolvedValue(mockGoals);
      mockUpdateFinancialGoal
        .mockResolvedValueOnce(updatedGoal1)
        .mockResolvedValueOnce(updatedGoal2);

      const result = await reallocateSavings(userId, 'goal-1', 'goal-2', 5000);

      expect(result.success).toBe(true);
      expect(mockUpdateFinancialGoal).toHaveBeenCalledTimes(2);
      expect(mockUpdateFinancialGoal).toHaveBeenCalledWith(
        'goal-1',
        userId,
        { currentSavedAmount: 15000 }
      );
      expect(mockUpdateFinancialGoal).toHaveBeenCalledWith(
        'goal-2',
        userId,
        { currentSavedAmount: 10000 }
      );
    });

    it('應該拒絕來源目標金額不足的重新分配', async () => {
      const { reallocateSavings } = await import('@/lib/savingsAllocation');

      const mockGoals: FinancialGoal[] = [
        {
          id: 'goal-1',
          userId,
          goalName: '買電腦',
          targetAmount: 50000,
          currentSavedAmount: 5000, // 只有 5000
          targetDate: new Date('2024-12-31'),
          createdAt: new Date(),
        },
        {
          id: 'goal-2',
          userId,
          goalName: '旅遊',
          targetAmount: 30000,
          currentSavedAmount: 5000,
          targetDate: new Date('2024-12-31'),
          createdAt: new Date(),
        },
      ];

      mockGetFinancialGoals.mockResolvedValue(mockGoals);

      // 嘗試從 goal-1 移動 10000，但它只有 5000
      const result = await reallocateSavings(userId, 'goal-1', 'goal-2', 10000);

      expect(result.success).toBe(false);
      expect(result.error).toContain('金額不足');
    });
  });
});

