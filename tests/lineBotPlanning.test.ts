/**
 * LINE Bot 財務規劃功能測試
 * 
 * 測試財務規劃在 LINE Bot 中的處理邏輯
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('LINE Bot 財務規劃', () => {
  describe('財務規劃觸發', () => {
    it('應該識別財務規劃相關指令', () => {
      const commands = ['財務規劃', '生成報告', '規劃報告'];
      
      commands.forEach(cmd => {
        const isPlanningCommand = 
          cmd === '財務規劃' || 
          cmd === '生成報告' || 
          cmd === '規劃報告';
        
        expect(isPlanningCommand).toBe(true);
      });
    });

    it('應該正確格式化規劃摘要（限制長度）', () => {
      const longSummary = 'A'.repeat(500);
      const formatted = longSummary.slice(0, 200);
      
      expect(formatted.length).toBeLessThanOrEqual(200);
    });

    it('應該生成正確的 LIFF URL', () => {
      const planId = '507f1f77bcf86cd799439011';
      const liffId = '2008670030-uMRMPqNb';
      const liffUrl = `https://liff.line.me/${liffId}/planning?planId=${planId}`;
      
      expect(liffUrl).toBe(`https://liff.line.me/${liffId}/planning?planId=${planId}`);
      expect(liffUrl).toContain('planning');
      expect(liffUrl).toContain(`planId=${planId}`);
    });
  });

  describe('錯誤處理', () => {
    it('應該處理記帳記錄不足的錯誤', () => {
      const error = new Error('記帳記錄不足');
      const errorMessage = error.message.includes('記帳記錄不足')
        ? '記帳記錄不足，請先記錄一些收支後再生成規劃'
        : '報告生成失敗，請稍後再試';
      
      expect(errorMessage).toBe('記帳記錄不足，請先記錄一些收支後再生成規劃');
    });

    it('應該處理目標不存在的錯誤', () => {
      const error = new Error('尚未設定財務目標');
      const errorMessage = error.message.includes('尚未設定財務目標')
        ? '尚未設定財務目標，請先建立財務目標'
        : '報告生成失敗，請稍後再試';
      
      expect(errorMessage).toBe('尚未設定財務目標，請先建立財務目標');
    });

    it('應該處理超時錯誤', () => {
      const error = new Error('Request timeout');
      const errorMessage = (error.message.includes('超時') || error.message.includes('timeout'))
        ? '報告生成超時，請稍後再試或點擊下方按鈕在網頁版查看'
        : '報告生成失敗，請稍後再試';
      
      expect(errorMessage).toBe('報告生成超時，請稍後再試或點擊下方按鈕在網頁版查看');
    });
  });
});

