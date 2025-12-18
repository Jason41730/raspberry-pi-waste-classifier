# 開發者指南

快速掌握專案核心架構與開發重點。

## 專案架構概覽

### 核心架構

- **資料庫**：MongoDB Atlas，統一使用 `accountRecords`、`userMappings`、`financialGoals`、`llmPlans` 等 collections
- **認證**：NextAuth.js (JWT)，支援 Credentials 和 LINE Login
- **使用者對應**：`userMappings` 實現 LINE ↔ Web 雙向綁定
- **API**：RESTful API，透過 `getRelatedUserIds` 自動查詢相關記錄
- **部署**：Vercel，自動部署 Git push

## LINE Bot

- **LINE ID**: `@129sanuz`
- **Webhook**: `/api/line/webhook`
- **核心邏輯**: `lib/expenseAgent.ts`
- **部署**: Vercel

## Prompt 工程

### 核心檔案

- **LINE Bot Prompt**: `lib/expenseAgent.ts` (System Prompt + 工具描述)
- **財務規劃 Prompt**: `lib/planGenerator.ts` (System Prompt + 數據處理)

### 調整方式

**LINE Bot Prompt** (`lib/expenseAgent.ts`):
- System Prompt：約 280-360 行
- 工具描述：約 23-150 行
- 設計原則：語意理解優先、上下文記憶、Few-Shot Learning

**財務規劃 Prompt** (`lib/planGenerator.ts`):
- System Prompt：包含核心原則、任務定義、輸出格式
- 防護機制：輸入驗證、輸出清理、fallback 機制

詳細指南請參考 [docs/PROMPT_GUIDE.md](./docs/PROMPT_GUIDE.md)

## 對話記憶管理

### 架構

- **儲存**: `lib/conversationDb.ts`
- **使用**: `lib/expenseAgent.ts` (約 274-282 行)

### 記憶機制

```typescript
// 載入對話歷史
const conversationHistory = await getConversationHistory(userId, 10);

// 儲存對話
await saveConversationMessage(userId, 'user', userText);
await saveConversationMessage(userId, 'assistant', reply);
```

### 設定

- **保留天數**: 7 天 (`MAX_CONVERSATION_AGE_DAYS`)
- **最大訊息數**: 20 輪 (`MAX_MESSAGES_PER_CONVERSATION`)
- **載入數量**: 10 條（用於 LLM context）

### 容錯機制

- MongoDB 連線失敗時，返回空陣列（不中斷流程）
- 對話歷史儲存失敗時，不影響記帳功能
- 開發環境會記錄對話歷史載入情況

## 資料庫架構

### Collections

- `users`: 使用者基本資料
- `userMappings`: LINE ↔ Web 使用者對應
- `accountRecords`: 統一記帳記錄（收入+支出）
- `conversations`: 對話歷史
- `financialGoals`: 財務目標
- `llmPlans`: LLM 生成的規劃

### 統一記帳 API

- **檔案**: `lib/accountDb.ts`
- **支援**: 收入/支出、多來源（web/line/ocr）
- **格式**: `camelCase`、ISO 日期

## 使用者對應

### 架構

- **檔案**: `lib/userMapping.ts`
- **策略**: 雙向綁定（LINE ↔ Web）
- **使用**: API Routes 自動處理

### 對應流程

1. LINE Login → 建立/更新 mapping
2. Web 登入 → 透過 mapping 查詢相關記錄
3. LINE Bot → 透過 mapping 同步資料

## API 架構

### RESTful Endpoints

- `GET /api/records`: 查詢記帳記錄
- `POST /api/records`: 新增記錄
- `GET /api/records/[id]`: 取得單筆記錄
- `PUT /api/records/[id]`: 更新記錄
- `DELETE /api/records/[id]`: 刪除記錄

### 認證

- **Session**: NextAuth.js (JWT)
- **檔案**: `app/api/auth/[...nextauth]/route.ts`
- **策略**: Credentials Provider + LINE Login

## 開發工具

### 測試
```bash
npm test          # 執行測試
npm run test:watch # 監聽模式
npm run test:ui    # UI 模式
```

### 檢查工具
```bash
npm run check-params  # 檢查 Next.js 16 params Promise 處理
```

### 技術指南
- **Next.js 16 Params**: `docs/NEXTJS16_PARAMS_GUIDE.md`
- **數據獲取架構**: `docs/DATA_FETCHING_ARCHITECTURE.md`
- **Prompt 工程**: `docs/PROMPT_GUIDE.md`

## 環境變數

詳細設定請參考 `VERCEL_ENV.example.txt`。

**關鍵變數**:
- `MONGODB_URI`: MongoDB 連線字串
- `OPENAI_API_KEY`: OpenAI API 金鑰
- `LINE_MSG_*`: LINE Messaging API
- `LINE_LOGIN_*`: LINE Login API
- `NEXTAUTH_SECRET`: NextAuth 密鑰

## 除錯

### 對話歷史

開發環境會自動記錄對話歷史載入情況：
```
[對話歷史] 載入了 2 條歷史訊息：
  1. [user] 晚餐150
  2. [assistant] 請問是今天的晚餐嗎？類別是飲食對吧？
```

### MongoDB 連線

檢查 Vercel Logs，確認連線狀態。

### LLM 回應

檢查 `lib/expenseAgent.ts` 中的 console.log（開發環境）。

## 常見問題

**Q: LINE Bot 沒有記憶？**
- 檢查 MongoDB 連線是否正常（Vercel Logs）
- 確認 `conversationDb.ts` 的錯誤處理
- 查看 Vercel Logs 的對話歷史載入情況

**Q: Prompt 調整沒效果？**
- 確認已重新部署（Vercel）
- 檢查 System Prompt 和工具描述的格式
- 查看 LLM 回應日誌

**Q: 資料不同步？**
- 檢查 `userMapping.ts` 的對應關係
- 確認 API 使用 `getRelatedUserIds` 查詢

