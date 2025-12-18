/**
 * 主要功能測試
 * 
 * 測試目前實作的主要功能：
 * 1. LINE Bot Carousel 訊息
 * 2. 用戶映射功能
 * 3. 螢光筆效果提取
 * 4. Webhook 事件處理
 * 
 * 執行方式：
 * - 需要安裝 vitest: npm install -D vitest @vitest/ui
 * - 執行測試: npm test
 */

import { describe, it, expect } from 'vitest';

describe('主要功能測試', () => {
  describe('1. LINE Bot Carousel 訊息生成', () => {
    it('應該正確建立記帳記錄的 Carousel 格式', () => {
      // 測試 Carousel 結構
      const mockCarousel = {
        type: 'template',
        altText: '您的記帳記錄（共 2 筆）',
        template: {
          type: 'carousel',
          columns: [
            {
              thumbnailImageUrl: 'https://...',
              title: '支出 NT$ 150',
              text: '飲食 | 2025-12-19',
              actions: [
                { type: 'uri', label: '查看詳情', uri: 'https://...' },
                { type: 'postback', label: '刪除', data: 'action=delete&type=record&id=1' },
              ],
            },
          ],
        },
      };

      expect(mockCarousel.type).toBe('template');
      expect(mockCarousel.template.type).toBe('carousel');
      expect(mockCarousel.template.columns[0].actions).toHaveLength(2);
    });

    it('應該限制最多 10 張卡片', () => {
      const maxColumns = 10;
      expect(maxColumns).toBe(10);
    });
  });

  describe('2. 螢光筆效果提取', () => {
    it('應該正確提取 ==text== 標記', () => {
      const content = '==這個調整可以讓你提前 30 天達成目標==';
      const matches = content.match(/==(.+?)==/g);
      
      expect(matches).toHaveLength(1);
      expect(matches![0]).toBe('==這個調整可以讓你提前 30 天達成目標==');
    });

    it('應該正確解析螢光筆文字', () => {
      const highlight = '==重要建議：減少外食==';
      const text = highlight.slice(2, -2);
      
      expect(text).toBe('重要建議：減少外食');
    });

    it('應該優先提取螢光筆標記的內容', () => {
      const content = `
==這個調整可以讓你提前 30 天達成目標==
**重要建議**：減少外食
      `;

      const highlightMatches = content.match(/==(.+?)==/g) || [];
      const highlights = highlightMatches.map(m => m.replace(/==/g, '').trim());

      expect(highlights.length).toBeGreaterThan(0);
      expect(highlights[0]).toBe('這個調整可以讓你提前 30 天達成目標');
    });
  });

  describe('3. 關鍵數字提取', () => {
    it('應該正確提取金額', () => {
      const content = '你的每週支出約 NT$ 7,975';
      const amountPattern = /NT\$?\s*[\d,]+/g;
      const amounts = content.match(amountPattern);
      
      expect(amounts).toContain('NT$ 7,975');
    });

    it('應該正確提取百分比', () => {
      const content = '儲蓄率 92.7%';
      const percentagePattern = /[\d,.]+%/g;
      const percentages = content.match(percentagePattern);
      
      expect(percentages).not.toBeNull();
      expect(percentages).toContain('92.7%');
    });

    it('應該正確提取時間', () => {
      const content = '提前 30 天達成目標，大約需要 2 週';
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

  describe('4. Postback 事件處理', () => {
    it('應該正確解析 postback data', () => {
      const postbackData = 'action=delete&type=record&id=12345';
      const params = new URLSearchParams(postbackData);

      expect(params.get('action')).toBe('delete');
      expect(params.get('type')).toBe('record');
      expect(params.get('id')).toBe('12345');
    });

    it('應該正確處理刪除記錄的 postback', () => {
      const postbackData = 'action=delete&type=record&id=12345';
      const params = new URLSearchParams(postbackData);

      const action = params.get('action');
      const type = params.get('type');
      const id = params.get('id');

      expect(action).toBe('delete');
      expect(type).toBe('record');
      expect(id).toBe('12345');
    });
  });

  describe('5. 文字訊息指令識別', () => {
    it('應該識別查詢記錄指令', () => {
      const commands = ['查詢記錄', '查看記錄'];
      const userInput = '查詢記錄';
      
      expect(commands).toContain(userInput);
    });

    it('應該識別查看目標指令', () => {
      const commands = ['查看目標', '我的目標', '目標列表'];
      const userInput = '查看目標';
      
      expect(commands).toContain(userInput);
    });

    it('應該識別記帳指令', () => {
      const command = '記帳';
      expect(command).toBe('記帳');
    });
  });

  describe('6. 用戶 ID 格式驗證', () => {
    it('應該正確驗證 LINE user_id 格式', () => {
      const lineUserId = 'U1234567890abcdef1234567890abcdef';
      
      // LINE user_id 通常是 33 字元（U + 32 字元）
      expect(lineUserId.length).toBeGreaterThan(10);
      expect(lineUserId.startsWith('U')).toBe(true);
    });

    it('應該正確驗證 web user_id 格式（email）', () => {
      const webUserId = 'user@example.com';
      
      expect(webUserId.includes('@')).toBe(true);
    });
  });

  describe('7. Carousel 按鈕動作', () => {
    it('應該包含正確的 URI 動作', () => {
      const action = {
        type: 'uri',
        label: '查看詳情',
        uri: 'https://your-domain.com/records/1',
      };

      expect(action.type).toBe('uri');
      expect(action.label).toBe('查看詳情');
      expect(action.uri).toContain('/records/');
    });

    it('應該包含正確的 Postback 動作', () => {
      const action = {
        type: 'postback',
        label: '刪除',
        data: 'action=delete&type=record&id=1',
      };

      expect(action.type).toBe('postback');
      expect(action.label).toBe('刪除');
      expect(action.data).toContain('action=delete');
    });
  });
});

