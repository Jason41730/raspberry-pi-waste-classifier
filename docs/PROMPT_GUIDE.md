# Prompt 工程指南

## 概述

專案中有兩個主要的 LLM 應用場景：
1. **LINE Bot 記帳** (`lib/expenseAgent.ts`) - 自然語言記帳與對話
2. **財務規劃報告** (`lib/planGenerator.ts`) - 生成財務分析與建議

## LINE Bot Prompt

### 核心設計原則

1. **語意理解優先**：不使用關鍵字匹配，完全依賴 LLM 語意理解
2. **上下文記憶**：明確指示 LLM 參考對話歷史
3. **Few-Shot Learning**：提供 5+ 個對話範例
4. **工具使用規範**：明確說明何時呼叫工具、如何提取資訊

### 調整位置

**System Prompt** (`lib/expenseAgent.ts` 約 280-360 行):
```typescript
const systemPrompt = `你是一個記帳助理...`;
```

**工具描述** (`lib/expenseAgent.ts` 約 23-150 行):
```typescript
const tools = [{
  type: 'function' as const,
  function: {
    name: 'add_expense',
    description: `...`, // 調整這裡
  }
}];
```

### 優化重點

- **對話記憶**：強調「必須參考對話歷史」來理解確認詞
- **意圖判斷**：避免關鍵字匹配，依賴語意理解
- **錯誤處理**：提供清楚的錯誤訊息和處理方式

## 財務規劃 Prompt

### 核心設計原則

1. **嚴格 JSON 格式**：要求 LLM 嚴格遵守 JSON 輸出格式
2. **數據驗證**：輸入驗證、輸出清理、數值合理性檢查
3. **防護機制**：處理異常輸入、防止無效回應
4. **Fallback**：LLM 失敗時提供安全的預設回應

### 調整位置

**System Prompt** (`lib/planGenerator.ts`):
- 核心原則定義
- 任務定義（消費分析、目標分析、行為調整建議）
- 輸出格式要求

**User Prompt** (`lib/planGenerator.ts`):
- 統計數據（每週收支、類別分布、儲蓄率）
- 財務目標列表
- 分析要求

### 防護機制

- **輸入驗證**：檢查記錄數量、金額合理性、目標有效性
- **輸出清理**：JSON 解析、內容清理、數值驗證
- **Fallback**：LLM 失敗時返回安全的預設規劃

## 最佳實踐

1. **調整前先測試**：在開發環境測試 Prompt 調整效果
2. **保持格式一致**：不要隨意改變 JSON 格式要求
3. **記錄變更**：重要 Prompt 調整應記錄在 commit message
4. **監控回應品質**：觀察 LLM 回應是否符合預期

## 常見問題

**Q: Prompt 調整沒效果？**
- 確認已重新部署（Vercel）
- 檢查 System Prompt 和工具描述的格式
- 查看 LLM 回應日誌

**Q: LLM 回應不符合格式？**
- 檢查 System Prompt 中的格式要求是否明確
- 確認輸出驗證邏輯是否正確
- 查看 fallback 機制是否正常運作

