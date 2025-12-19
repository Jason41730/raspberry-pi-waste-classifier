# 開發者指南

專案技術架構、開發環境設定與開發重點。

## 技術棧

- **前端**: Next.js 16 (App Router) + TypeScript + Tailwind CSS
- **後端**: Next.js API Routes + MongoDB
- **認證**: NextAuth.js (JWT)
- **LINE Bot**: LINE Messaging API + LIFF
- **LLM**: OpenAI API (Function Calling)
- **圖片**: Cloudinary
- **部署**: Vercel

## 專案架構

### 核心架構

- **資料庫**：MongoDB Atlas
  - Collections: `users`, `userMappings`, `accountRecords`, `financialGoals`, `llmPlans`, `conversations`
- **認證**：NextAuth.js (JWT)
  - 支援 Credentials Provider 和 LINE Login
- **使用者對應**：`userMappings` 實現 LINE ↔ Web 雙向綁定
- **API**：RESTful API，透過 `getRelatedUserIds` 自動查詢相關記錄
- **部署**：Vercel，自動部署 Git push

### 目錄結構

```
app/
  ├── api/              # API Routes
  │   ├── auth/         # 認證相關
  │   ├── line/         # LINE Bot webhook
  │   ├── llm/          # LLM 規劃 API
  │   └── savings/      # 儲蓄分配 API
  ├── dashboard/        # 儀表板頁面
  ├── records/          # 記帳頁面
  ├── goals/            # 目標頁面
  ├── planning/         # 財務規劃頁面
  ├── savings/          # 儲蓄分配頁面
  └── liff/             # LIFF 頁面

lib/
  ├── accountDb.ts      # 記帳資料庫操作
  ├── goalsDb.ts        # 目標資料庫操作
  ├── planGenerator.ts  # 財務規劃生成邏輯
  ├── expenseAgent.ts   # LINE Bot 記帳助理
  ├── lineCarousel.ts   # LINE Carousel 訊息生成
  ├── savingsAllocation.ts  # 儲蓄分配邏輯
  └── mongodb.ts        # MongoDB 連線管理

components/
  ├── layout/           # 布局組件
  ├── planning/         # 財務規劃組件
  ├── savings/          # 儲蓄分配組件
  └── ui/               # UI 組件
```

## LINE Bot 架構

### Webhook
- **路由**: `/api/line/webhook`
- **處理**: 文字訊息、Postback 事件、Follow 事件

### 核心功能
- **記帳助理**: `lib/expenseAgent.ts` - 自然語言記帳處理
- **Carousel 訊息**: `lib/lineCarousel.ts` - 記錄、目標、儲蓄分配 Carousel
- **財務規劃**: 同步生成報告，回覆 LIFF 按鈕
- **儲蓄分配**: Carousel 顯示，LIFF 編輯

### LIFF 整合
- **LIFF ID**: `2008670030-uMRMPqNb`
- **路由**:
  - `/liff/planning?planId=xxx` - 財務規劃報告
  - `/liff/savings?goalId=xxx` - 儲蓄分配

## 資料庫架構

### Collections

- `users`: 使用者基本資料
- `userMappings`: LINE ↔ Web 使用者對應
- `accountRecords`: 統一記帳記錄（收入+支出）
- `financialGoals`: 財務目標
- `llmPlans`: LLM 生成的規劃
- `conversations`: LINE Bot 對話歷史

### 資料流程

```
LINE Bot / Web 應用
    ↓
API Routes
    ↓
lib/*.ts (業務邏輯)
    ↓
MongoDB
```

## API 架構

### RESTful Endpoints

**記帳記錄**:
- `GET /api/records` - 查詢記錄
- `POST /api/records` - 新增記錄
- `GET /api/records/[id]` - 取得單筆記錄
- `PUT /api/records/[id]` - 更新記錄
- `DELETE /api/records/[id]` - 刪除記錄

**財務目標**:
- `GET /api/goals` - 查詢目標
- `POST /api/goals` - 新增目標
- `PUT /api/goals/[id]` - 更新目標
- `DELETE /api/goals/[id]` - 刪除目標

**財務規劃**:
- `POST /api/llm/plan` - 生成規劃
- `GET /api/llm/plan` - 取得最新規劃
- `GET /api/llm/plan/[planId]` - 取得特定規劃

**儲蓄分配**:
- `GET /api/savings/summary` - 取得儲蓄摘要
- `POST /api/savings/allocate` - 分配儲蓄
- `POST /api/savings/adjust` - 調整分配
- `POST /api/savings/unallocate` - 取消分配

### 認證

- **Session**: NextAuth.js (JWT)
- **檔案**: `app/api/auth/[...nextauth]/route.ts`
- **策略**: Credentials Provider + LINE Login

## Prompt 工程

### 核心檔案

- **LINE Bot Prompt**: `lib/expenseAgent.ts`
  - System Prompt：語意理解、上下文記憶
  - 工具描述：記帳、查詢功能
- **財務規劃 Prompt**: `lib/planGenerator.ts`
  - System Prompt：財務分析、建議生成
  - 防護機制：輸入驗證、輸出清理、fallback

詳細指南請參考 [docs/PROMPT_GUIDE.md](./docs/PROMPT_GUIDE.md)

## 開發工具

### 測試
```bash
npm test          # 執行測試
npm run test:watch # 監聽模式
npm run test:ui    # UI 模式
```

### 開發
```bash
npm run dev       # 開發伺服器
npm run build     # 建置專案
npm run lint      # 程式碼檢查
```

## 環境變數

**關鍵變數**:
- `MONGODB_URI`: MongoDB 連線字串
- `OPENAI_API_KEY`: OpenAI API 金鑰
- `LINE_MSG_CHANNEL_ACCESS_TOKEN`: LINE Messaging API Token
- `LINE_MSG_CHANNEL_SECRET`: LINE Messaging API Secret
- `LINE_LOGIN_CLIENT_ID`: LINE Login Client ID
- `LINE_LOGIN_CLIENT_SECRET`: LINE Login Client Secret
- `NEXTAUTH_SECRET`: NextAuth 密鑰
- `NEXT_PUBLIC_BASE_URL`: 應用程式基礎 URL

詳細設定請參考 `VERCEL_ENV.example.txt`

## 技術文檔

- [Prompt 設計指南](./docs/PROMPT_GUIDE.md) - LLM Prompt 設計原則
- [LINE Bot 功能指南](./docs/LINE_BOT_GUIDE.md) - LINE Bot 功能說明
- [資料獲取架構](./docs/DATA_FETCHING_ARCHITECTURE.md) - 資料獲取策略
- [Next.js 16 Params 指南](./docs/NEXTJS16_PARAMS_GUIDE.md) - 動態路由參數處理
- [財務規劃資料持久化](./docs/PLAN_DATA_PERSISTENCE.md) - 資料保存邏輯

## 常見問題

**Q: LINE Bot 沒有記憶？**
- 檢查 MongoDB 連線（Vercel Logs）
- 確認 `conversationDb.ts` 的錯誤處理

**Q: Prompt 調整沒效果？**
- 確認已重新部署（Vercel）
- 檢查 System Prompt 格式

**Q: 資料不同步？**
- 檢查 `userMapping.ts` 的對應關係
- 確認 API 使用 `getRelatedUserIds` 查詢
