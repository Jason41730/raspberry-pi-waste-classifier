# 貢獻指南

歡迎參與 Smart Finance Planner 專案的開發！本文檔說明如何參與專案開發。

## 開發流程

### 1. Fork 或 Clone 專案

```bash
# 如果是團隊成員，直接 clone
git clone https://github.com/your-org/smart-finance-planner.git
cd smart-finance-planner

# 如果是外部貢獻者，先 Fork 再 clone
```

### 2. 建立開發分支

```bash
# 從 main 分支建立新功能分支
git checkout main
git pull origin main
git checkout -b feature/your-feature-name

# 或修復 bug
git checkout -b fix/bug-description
```

### 3. 開發與測試

- 遵循專案的程式碼風格（TypeScript、ESLint）
- 撰寫或更新相關測試
- 確保 `npm run lint` 通過
- 確保 `npm run build` 成功

### 4. 提交變更

```bash
# 提交前檢查
git status
git diff

# 提交（使用清晰的 commit message）
git add .
git commit -m "feat: 新增 OCR 圖片識別功能"

# 推送到遠端
git push origin feature/your-feature-name
```

### 5. 建立 Pull Request

1. 在 GitHub 上建立 Pull Request
2. 填寫 PR 描述，說明：
   - 變更內容
   - 為什麼需要這個變更
   - 如何測試
   - 相關 Issue（如果有）
3. 等待 Code Review
4. 根據 Review 意見修改
5. 通過 Review 後，由維護者合併

## Commit Message 規範

使用 [Conventional Commits](https://www.conventionalcommits.org/) 格式：

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Type 類型

- `feat`: 新功能
- `fix`: 修復 bug
- `docs`: 文檔變更
- `style`: 程式碼格式（不影響功能）
- `refactor`: 重構
- `test`: 測試相關
- `chore`: 建置流程或輔助工具的變動

### 範例

```
feat(ocr): 新增 OCR v2 圖片識別功能

- 支援收據和物品照片識別
- 實作 pending 機制等待使用者補金額
- 整合 LINE Bot 圖片訊息處理

Closes #123
```

## 程式碼風格

- 使用 TypeScript，避免 `any` 類型
- 遵循 ESLint 規則
- 使用 Prettier 格式化
- 函數和變數使用有意義的名稱
- 添加必要的註解和 JSDoc

## 分支策略

### 主要分支

- `main`: 生產環境分支，保持穩定
- `develop`: 開發分支（可選，小團隊可直接用 main）

### 功能分支

- `feature/*`: 新功能開發
- `fix/*`: Bug 修復
- `docs/*`: 文檔更新
- `refactor/*`: 重構

### 命名規範

```
feature/ocr-v2-integration
fix/line-bot-memory-issue
docs/api-documentation
```

## Code Review 流程

1. **建立 PR**：確保描述清楚，標記相關人員
2. **自動檢查**：等待 CI/CD 檢查通過
3. **Code Review**：至少需要 1 位維護者審查
4. **修改**：根據 Review 意見修改
5. **合併**：通過後由維護者合併到 main

## 問題回報

發現 Bug 或有功能建議？

1. 先搜尋現有 Issues，避免重複
2. 建立新 Issue，提供：
   - 清楚的標題
   - 詳細描述
   - 重現步驟（Bug）
   - 預期行為 vs 實際行為
   - 環境資訊（Node 版本、OS 等）

## 專案結構

請參考 [DEV.md](./DEV.md) 了解專案架構和技術棧。

## 聯絡方式

- 建立 Issue 討論技術問題
- 使用 Pull Request 進行 Code Review 討論

---

感謝您的貢獻！🎉

