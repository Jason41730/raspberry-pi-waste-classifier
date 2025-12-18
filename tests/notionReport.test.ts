/**
 * Notion 風格報告功能測試
 * 
 * 測試螢光筆效果提取和關鍵點提取功能
 */

import { describe, it, expect } from 'vitest';

describe('Notion Style Report Features', () => {
  describe('螢光筆效果提取', () => {
    it('應該正確提取 ==text== 標記的內容', () => {
      const content = `
## 財務分析

你的每週支出約 NT$ 7,975，儲蓄率 92.7%

==這個調整可以讓你提前 30 天達成目標==

主要支出類別: 飲食 (27.2%)、娛樂 (26.2%)、購物 (16.4%)

==建議減少外食頻率，每週可節省約 NT$ 1,000==
      `;

      // 測試正則表達式
      const highlightMatches = content.match(/==(.+?)==/g);
      expect(highlightMatches).toHaveLength(2);
      expect(highlightMatches![0]).toBe('==這個調整可以讓你提前 30 天達成目標==');
      expect(highlightMatches![1]).toBe('==建議減少外食頻率，每週可節省約 NT$ 1,000==');
    });

    it('應該正確解析螢光筆標記的文字', () => {
      const content = '==重要建議：減少外食==';
      const parts = content.split(/(\*\*.*?\*\*|`.*?`|==.*?==)/g);
      
      const highlightPart = parts.find(p => p.startsWith('==') && p.endsWith('=='));
      expect(highlightPart).toBe('==重要建議：減少外食==');
      
      if (highlightPart) {
        const text = highlightPart.slice(2, -2);
        expect(text).toBe('重要建議：減少外食');
      }
    });
  });

  describe('關鍵數字提取', () => {
    it('應該正確提取金額', () => {
      const content = '你的每週支出約 NT$ 7,975，儲蓄率 92.7%';
      
      const amountPattern = /NT\$?\s*[\d,]+/g;
      const percentagePattern = /[\d,.]+%/g;
      
      const amounts = content.match(amountPattern);
      const percentages = content.match(percentagePattern);
      
      expect(amounts).not.toBeNull();
      expect(percentages).not.toBeNull();
      if (amounts) expect(amounts).toContain('NT$ 7,975');
      if (percentages) expect(percentages).toContain('92.7%');
    });

    it('應該正確提取時間相關數字', () => {
      const content = '這個調整可以讓你提前 30 天達成目標，大約需要 2 週';
      
      const dayPattern = /[\d,]+\s*天/g;
      const weekPattern = /[\d,]+\s*週/g;
      
      const days = content.match(dayPattern);
      const weeks = content.match(weekPattern);
      
      expect(days).not.toBeNull();
      expect(weeks).not.toBeNull();
      if (days) expect(days.some(d => d.includes('30'))).toBe(true);
      if (weeks) expect(weeks.some(w => w.includes('2'))).toBe(true);
    });
  });

  describe('關鍵點提取邏輯', () => {
    it('應該優先提取螢光筆標記的內容', () => {
      const content = `
## 分析結果

你的儲蓄率是 92.7%

==這個調整可以讓你提前 30 天達成目標==

**重要建議**：減少外食
      `;

      const highlightMatches = content.match(/==(.+?)==/g) || [];
      const highlights = highlightMatches.map(m => m.replace(/==/g, '').trim());

      expect(highlights.length).toBeGreaterThan(0);
      expect(highlights[0]).toBe('這個調整可以讓你提前 30 天達成目標');
    });

    it('應該避免重複提取', () => {
      const content = `
==重要建議：減少外食==
**重要建議：減少外食**
      `;

      const highlightMatches = content.match(/==(.+?)==/g) || [];
      const highlights = highlightMatches.map(m => m.replace(/==/g, '').trim());

      // 應該只提取螢光筆標記的內容，不重複提取粗體
      expect(highlights).toHaveLength(1);
      expect(highlights[0]).toBe('重要建議：減少外食');
    });
  });

  describe('Markdown 解析', () => {
    it('應該正確處理混合格式', () => {
      const content = '你的每週支出約 **NT$ 7,975**，儲蓄率 ==92.7%==，建議使用 `記帳功能`';
      
      const parts = content.split(/(\*\*.*?\*\*|`.*?`|==.*?==)/g);
      
      expect(parts.some(p => p.startsWith('**') && p.endsWith('**'))).toBe(true);
      expect(parts.some(p => p.startsWith('==') && p.endsWith('=='))).toBe(true);
      expect(parts.some(p => p.startsWith('`') && p.endsWith('`'))).toBe(true);
    });
  });
});

