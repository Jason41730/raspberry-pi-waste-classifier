# 測試說明

## 測試框架

使用 **Vitest** 作為測試框架，支援：
- TypeScript
- Watch mode
- UI 模式
- Coverage 報告

## 執行測試

```bash
# 執行所有測試
npm test

# Watch mode（開發時使用）
npm run test:watch

# UI 模式（視覺化測試結果）
npm run test:ui
```

## 測試檔案

### 主要功能測試
- `MAIN_FEATURES.test.ts` - **主要功能測試**（✅ 可執行，純函數測試）
  - LINE Bot Carousel 訊息生成
  - 螢光筆效果提取
  - 關鍵數字提取
  - Postback 事件處理
  - 文字訊息指令識別
  - 用戶 ID 格式驗證
  - Carousel 按鈕動作

### 詳細功能測試
- `lineCarousel.test.ts` - LINE Bot Carousel 功能測試（✅ 可執行）
  - 記帳記錄 Carousel
  - 財務目標 Carousel
  - **儲蓄分配 Carousel**（新增）
- `lineBotPlanning.test.ts` - LINE Bot 財務規劃功能測試（✅ 可執行）
  - 財務規劃觸發指令識別
  - LIFF URL 生成
  - 錯誤處理邏輯
- `notionReport.test.ts` - Notion 風格報告功能測試（✅ 可執行）
- `webhook.test.ts` - LINE Webhook 功能測試（✅ 可執行）
- `userMapping.test.ts` - 使用者對應測試（✅ 可執行，格式驗證）
- `admin.test.ts` - 管理員權限測試（✅ 可執行）
- `savingsAllocation.test.ts` - 儲蓄分配功能測試（✅ 可執行）
- `api.test.ts` - API 端點測試（⚠️ 需要 session mock）
- `accountDb.test.ts` - 記帳資料庫測試（⚠️ 需要 MongoDB）
- `expenseAgent.test.ts` - LINE Bot 記帳助理測試（⚠️ 需要 OpenAI API）

## 測試狀態

### ✅ 可執行測試（不需要外部依賴）
- `MAIN_FEATURES.test.ts` - 主要功能測試，涵蓋所有核心功能
- `lineCarousel.test.ts` - Carousel 訊息生成測試（包含儲蓄分配 Carousel）
- `lineBotPlanning.test.ts` - LINE Bot 財務規劃功能測試（新增）
- `notionReport.test.ts` - 螢光筆效果和關鍵點提取測試
- `webhook.test.ts` - Webhook 事件處理測試
- `userMapping.test.ts` - 用戶 ID 格式驗證測試
- `admin.test.ts` - 管理員權限測試
- `savingsAllocation.test.ts` - 儲蓄分配邏輯測試

### ⚠️ 需要改進的測試
- `api.test.ts` - 需要 session mock 或測試資料庫
- `userMapping.test.ts` - 需要 MongoDB 連線（建議使用測試資料庫）
- `accountDb.test.ts` - 需要 MongoDB 連線
- `expenseAgent.test.ts` - 需要 OpenAI API（建議使用 mock）

## 測試環境變數

建立 `.env.test` 檔案（用於測試環境）：

```env
MONGODB_URI=mongodb://localhost:27017/smart-finance-test
NEXTAUTH_SECRET=test-secret-key
ADMIN_USER_IDS=test_admin_1,test_admin_2
```

## 未來改進

- [ ] 加入 MongoDB 測試資料庫設定
- [ ] 加入 Session mock 工具
- [ ] 加入 OpenAI API mock
- [ ] 加入 E2E 測試（Playwright）
- [ ] 設定 CI/CD 自動測試
