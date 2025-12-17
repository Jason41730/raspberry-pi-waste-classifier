# 資料清洗腳本

## 功能說明

這個腳本用於清洗和整理後端資料庫，主要功能包括：

1. **遷移舊資料** (`--migrate-expenses`)
   - 將舊的 `expenses` collection 資料遷移到新的 `accountRecords` collection
   - 自動轉換資料格式（user_id → userId, note → description 等）
   - 避免重複遷移（檢查是否已存在）

2. **清理重複記錄** (`--dedupe`)
   - 找出重複的記錄（相同 userId, amount, date, description）
   - 保留最早的一筆，刪除其他重複的

3. **驗證資料完整性** (`--validate`)
   - 檢查必填欄位是否完整
   - 驗證金額、日期格式是否正確
   - 統計資料分布（按類型、來源分類）

4. **修正資料格式** (自動執行)
   - 補齊缺少的 `type` 欄位（預設為 `expense`）
   - 補齊缺少的 `source` 欄位（預設為 `line`）
   - 補齊缺少的 `createdAt` 欄位

## 使用方式

### 預覽模式（推薦先執行）

```bash
npm run cleanup:preview
```

這會顯示所有操作會做什麼，但不會實際修改資料。

### 執行所有操作

```bash
npm run cleanup:all
```

### 只執行特定操作

```bash
# 只遷移 expenses 資料
npm run cleanup:migrate

# 只清理重複記錄
npm run cleanup:dedupe

# 只驗證資料
npm run cleanup:validate
```

### 手動執行（進階）

```bash
# 預覽所有操作
npx tsx scripts/cleanup-data.ts --all --dry-run

# 執行所有操作
npx tsx scripts/cleanup-data.ts --all

# 只遷移 expenses（預覽）
npx tsx scripts/cleanup-data.ts --migrate-expenses --dry-run
```

## 注意事項

1. **建議先執行預覽模式**：使用 `--dry-run` 查看會做什麼修改
2. **備份資料**：執行前建議先備份 MongoDB 資料
3. **遷移後清理**：遷移完成後，可以考慮刪除舊的 `expenses` collection
4. **環境變數**：確保 `MONGODB_URI` 環境變數已正確設定

## 執行流程建議

1. 先執行預覽：`npm run cleanup:preview`
2. 檢查輸出，確認要執行的操作
3. 執行實際操作：`npm run cleanup:all`
4. 再次驗證：`npm run cleanup:validate`

