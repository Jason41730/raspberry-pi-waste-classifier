/**
 * LINE Bot Carousel 功能測試
 * 
 * 測試 Carousel 訊息生成功能
 */

import { describe, it, expect } from 'vitest';
import { createRecordsCarousel, createGoalsCarousel, createSavingsAllocationCarousel } from '@/lib/lineCarousel';
import type { AccountRecord } from '@/lib/accountDb';
import type { FinancialGoal } from '@/types';

describe('LINE Bot Carousel', () => {
  describe('createRecordsCarousel', () => {
    it('應該正確建立記帳記錄的 Carousel', () => {
      const mockRecords: AccountRecord[] = [
        {
          id: '1',
          userId: 'user123',
          type: 'expense',
          amount: 150,
          category: '飲食',
          description: '午餐',
          date: '2025-12-19',
          ts: '2025-12-19T12:00',
          source: 'web',
          createdAt: new Date(),
        },
        {
          id: '2',
          userId: 'user123',
          type: 'income',
          amount: 5000,
          category: '薪資',
          description: '月薪',
          date: '2025-12-18',
          ts: '2025-12-18T12:00',
          source: 'web',
          createdAt: new Date(),
        },
      ];

      const carousel = createRecordsCarousel(mockRecords, 'user123');

      expect(carousel.type).toBe('template');
      expect(carousel.template.type).toBe('carousel');
      expect(carousel.template.columns).toHaveLength(2);
      expect(carousel.template.columns[0].title).toContain('支出');
      expect(carousel.template.columns[0].title).toContain('150');
      expect(carousel.template.columns[1].title).toContain('收入');
      expect(carousel.template.columns[1].title).toContain('5,000');
    });

    it('應該限制最多 10 張卡片', () => {
      const mockRecords: AccountRecord[] = Array.from({ length: 15 }, (_, i) => ({
        id: `${i}`,
        userId: 'user123',
        type: 'expense' as const,
        amount: 100 + i,
        category: '飲食',
        description: `記錄 ${i}`,
        date: '2025-12-19',
        ts: '2025-12-19T12:00',
        source: 'web' as const,
        createdAt: new Date(),
      }));

      const carousel = createRecordsCarousel(mockRecords, 'user123');

      expect(carousel.template.columns).toHaveLength(10);
    });

    it('應該包含正確的按鈕動作', () => {
      const mockRecords: AccountRecord[] = [
        {
          id: '1',
          userId: 'user123',
          type: 'expense',
          amount: 150,
          category: '飲食',
          description: '午餐',
          date: '2025-12-19',
          ts: '2025-12-19T12:00',
          source: 'web',
          createdAt: new Date(),
        },
      ];

      const carousel = createRecordsCarousel(mockRecords, 'user123');

      expect(carousel.template.columns[0].actions).toHaveLength(2);
      expect(carousel.template.columns[0].actions[0].type).toBe('uri');
      expect(carousel.template.columns[0].actions[0].label).toBe('查看詳情');
      expect(carousel.template.columns[0].actions[1].type).toBe('postback');
      expect(carousel.template.columns[0].actions[1].label).toBe('刪除');
      expect(carousel.template.columns[0].actions[1].data).toContain('action=delete');
    });

    it('應該使用預設圖片當記錄沒有圖片', () => {
      const mockRecords: AccountRecord[] = [
        {
          id: '1',
          userId: 'user123',
          type: 'expense',
          amount: 150,
          category: '飲食',
          description: '午餐',
          date: '2025-12-19',
          ts: '2025-12-19T12:00',
          source: 'web',
          createdAt: new Date(),
        },
      ];

      const carousel = createRecordsCarousel(mockRecords, 'user123');

      expect(carousel.template.columns[0].thumbnailImageUrl).toBeDefined();
    });
  });

  describe('createGoalsCarousel', () => {
    it('應該正確建立財務目標的 Carousel', () => {
      const mockGoals: FinancialGoal[] = [
        {
          id: '1',
          userId: 'user123',
          goalName: '買筆電',
          targetAmount: 50000,
          currentSavedAmount: 25000,
          targetDate: new Date('2025-06-30'),
          createdAt: new Date(),
        },
        {
          id: '2',
          userId: 'user123',
          goalName: '旅遊基金',
          targetAmount: 30000,
          currentSavedAmount: 10000,
          targetDate: new Date('2025-12-31'),
          createdAt: new Date(),
        },
      ];

      const carousel = createGoalsCarousel(mockGoals, 'user123');

      expect(carousel.type).toBe('template');
      expect(carousel.template.type).toBe('carousel');
      expect(carousel.template.columns).toHaveLength(2);
      expect(carousel.template.columns[0].title).toBe('買筆電');
      expect(carousel.template.columns[0].text).toContain('50%');
      expect(carousel.template.columns[0].text).toContain('25,000');
    });

    it('應該限制最多 10 張卡片', () => {
      const mockGoals: FinancialGoal[] = Array.from({ length: 15 }, (_, i) => ({
        id: `${i}`,
        userId: 'user123',
        goalName: `目標 ${i}`,
        targetAmount: 10000,
        currentSavedAmount: 5000,
        targetDate: new Date('2025-12-31'),
        createdAt: new Date(),
      }));

      const carousel = createGoalsCarousel(mockGoals, 'user123');

      expect(carousel.template.columns).toHaveLength(10);
    });

    it('應該包含正確的按鈕動作', () => {
      const mockGoals: FinancialGoal[] = [
        {
          id: '1',
          userId: 'user123',
          goalName: '買筆電',
          targetAmount: 50000,
          currentSavedAmount: 25000,
          targetDate: new Date('2025-06-30'),
          createdAt: new Date(),
        },
      ];

      const carousel = createGoalsCarousel(mockGoals, 'user123');

      expect(carousel.template.columns[0].actions).toHaveLength(2);
      expect(carousel.template.columns[0].actions[0].type).toBe('uri');
      expect(carousel.template.columns[0].actions[0].label).toBe('查看詳情');
      expect(carousel.template.columns[0].actions[1].type).toBe('uri');
      expect(carousel.template.columns[0].actions[1].label).toBe('編輯目標');
    });

    it('應該正確計算進度百分比', () => {
      const mockGoals: FinancialGoal[] = [
        {
          id: '1',
          userId: 'user123',
          goalName: '測試目標',
          targetAmount: 10000,
          currentSavedAmount: 7500,
          targetDate: new Date('2025-12-31'),
          createdAt: new Date(),
        },
      ];

      const carousel = createGoalsCarousel(mockGoals, 'user123');

      expect(carousel.template.columns[0].text).toContain('75%');
    });
  });

  describe('createSavingsAllocationCarousel', () => {
    it('應該正確建立儲蓄分配的 Carousel', () => {
      const mockSummary = {
        totalSavings: 50000,
        allocatedSavings: 30000,
        unallocatedSavings: 20000,
        goals: [
          {
            id: '1',
            goalName: '買筆電',
            allocatedAmount: 20000,
            targetAmount: 50000,
            progress: 40,
          },
          {
            id: '2',
            goalName: '旅遊基金',
            allocatedAmount: 10000,
            targetAmount: 30000,
            progress: 33,
          },
        ],
      };

      const carousel = createSavingsAllocationCarousel(mockSummary, 'user123');

      expect(carousel.type).toBe('template');
      expect(carousel.template.type).toBe('carousel');
      expect(carousel.template.columns.length).toBeGreaterThan(0);
      
      // 第一張卡片應該是總儲蓄池
      expect(carousel.template.columns[0].title).toContain('總儲蓄池');
      expect(carousel.template.columns[0].text).toContain('50,000');
      expect(carousel.template.columns[0].text).toContain('30,000');
      expect(carousel.template.columns[0].text).toContain('20,000');
    });

    it('應該包含總儲蓄池卡片和目標卡片', () => {
      const mockSummary = {
        totalSavings: 100000,
        allocatedSavings: 50000,
        unallocatedSavings: 50000,
        goals: [
          {
            id: '1',
            goalName: '買筆電',
            allocatedAmount: 50000,
            targetAmount: 100000,
            progress: 50,
          },
        ],
      };

      const carousel = createSavingsAllocationCarousel(mockSummary, 'user123');

      // 應該有 1 張總儲蓄池卡片 + 1 張目標卡片 = 2 張
      expect(carousel.template.columns).toHaveLength(2);
      
      // 總儲蓄池卡片應該有「編輯分配」按鈕
      const poolCard = carousel.template.columns[0];
      expect(poolCard.actions).toHaveLength(2);
      expect(poolCard.actions[1].type).toBe('uri');
      expect(poolCard.actions[1].label).toBe('編輯分配');
      expect(poolCard.actions[1].uri).toContain('liff.line.me');
      
      // 目標卡片應該有「編輯分配」按鈕
      const goalCard = carousel.template.columns[1];
      expect(goalCard.actions).toHaveLength(2);
      expect(goalCard.actions[1].type).toBe('uri');
      expect(goalCard.actions[1].label).toBe('編輯分配');
      expect(goalCard.actions[1].uri).toContain('liff.line.me');
      expect(goalCard.actions[1].uri).toContain('goalId=1');
    });

    it('應該限制最多 10 張卡片（1 張總儲蓄池 + 9 張目標）', () => {
      const mockSummary = {
        totalSavings: 100000,
        allocatedSavings: 50000,
        unallocatedSavings: 50000,
        goals: Array.from({ length: 15 }, (_, i) => ({
          id: `${i}`,
          goalName: `目標 ${i}`,
          allocatedAmount: 1000,
          targetAmount: 10000,
          progress: 10,
        })),
      };

      const carousel = createSavingsAllocationCarousel(mockSummary, 'user123');

      // 應該限制為 10 張（1 張總儲蓄池 + 9 張目標）
      expect(carousel.template.columns).toHaveLength(10);
    });

    it('應該正確計算分配率', () => {
      const mockSummary = {
        totalSavings: 100000,
        allocatedSavings: 60000,
        unallocatedSavings: 40000,
        goals: [],
      };

      const carousel = createSavingsAllocationCarousel(mockSummary, 'user123');

      // 分配率應該是 60%
      expect(carousel.template.columns[0].text).toContain('60%');
    });
  });
});
