/**
 * LINE Bot Carousel 功能測試
 * 
 * 測試 Carousel 訊息生成功能
 */

import { describe, it, expect } from 'vitest';
import { createRecordsCarousel, createGoalsCarousel } from '@/lib/lineCarousel';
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
});

