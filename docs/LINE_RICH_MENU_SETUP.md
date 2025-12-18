# LINE Rich Menu 設定指南

本專案支援兩種方式設定 Rich Menu：
1. **程式碼設定**（推薦）：使用 API 或腳本自動設定
2. **網頁設定**：使用 LINE Developers Console 手動設定

## 方式一：程式碼設定（推薦）

### 使用管理腳本（最簡單）

```bash
npm run setup-richmenu
```

這個腳本會：
- 自動生成 Rich Menu 圖片
- 創建 Rich Menu 並上傳圖片
- 設為預設 Rich Menu

### 使用 API

#### 創建 Rich Menu
```bash
curl -X POST https://your-domain.com/api/line/richmenu \
  -H "Content-Type: application/json" \
  -d '{"webUrl": "https://your-domain.com"}'
```

#### 列出所有 Rich Menu
```bash
curl https://your-domain.com/api/line/richmenu
```

#### 刪除所有 Rich Menu
```bash
curl -X DELETE https://your-domain.com/api/line/richmenu
```

### Rich Menu 配置

預設配置（2x2 布局）：
- **左上**：記帳（發送「記帳」訊息）
- **右上**：查詢記錄（發送「查詢記錄」訊息）
- **左下**：設定目標（發送「設定目標」訊息）
- **右下**：開啟網頁版（URI 動作）

圖片會自動生成，包含清晰的按鈕標籤和圖示。

## 方式二：網頁設定

使用 LINE Developers Console 網頁介面設定 Rich Menu。

## 前置準備

1. **圖片準備**
   - **大型尺寸**：2500 × 1686 像素（推薦）
   - **小型尺寸**：2500 × 843 像素
   - 格式：PNG 或 JPEG
   - 檔案大小：< 1 MB

2. **登入 LINE Developers Console**
   - 前往：https://developers.line.biz/console/
   - 選擇你的 Provider 和 Channel

## 設定步驟

### 1. 進入 Rich Menu 設定頁面

1. 在 Channel 頁面，點擊左側選單的 **「Messaging API」**
2. 找到 **「Rich Menu」** 區塊
3. 點擊 **「建立」** 或 **「Create」** 按鈕

### 2. 上傳圖片

1. 點擊 **「Upload image」** 或 **「上傳圖片」**
2. 選擇已準備好的 Rich Menu 圖片
3. 等待上傳完成

### 3. 設定選單區域（Areas）

Rich Menu 支援多個可點擊區域，每個區域可以設定不同的動作。

#### 區域設定方式：

1. **點擊圖片上的區域**：在預覽圖上點擊要設定的區域
2. **設定區域範圍**：拖曳調整區域大小和位置
3. **設定動作（Action）**：
   - **Message**：發送文字訊息（例如：「記帳」、「查詢」）
   - **URI**：開啟網頁（例如：LIFF URL）
   - **Postback**：發送 postback 事件（程式碼處理）

#### 常用設定範例：

**記帳 Bot 建議設定：**

| 區域 | 動作類型 | 內容 |
|------|---------|------|
| 左上 | Message | 「記帳」 |
| 右上 | Message | 「查詢記錄」 |
| 左下 | Message | 「設定目標」 |
| 右下 | URI | LIFF URL（開啟網頁版） |

### 4. 設定顯示條件（選填）

- **預設顯示**：所有用戶都看到
- **條件顯示**：根據用戶屬性顯示（需要進階設定）

### 5. 儲存並發布

1. 確認所有設定無誤
2. 點擊 **「Save」** 或 **「儲存」**
3. 點擊 **「Set as default」** 或 **「設為預設」**（讓所有用戶看到）

## 注意事項

### 圖片設計建議

1. **清晰標示**：每個可點擊區域要有清楚的文字或圖示
2. **留白區域**：避免在非點擊區域放置重要資訊
3. **品牌一致性**：使用專案品牌色調和風格

### 動作設定建議

- **Message 動作**：設定簡單的關鍵字，讓 Bot 能理解用戶意圖
  - 例如：「記帳」、「查詢」、「目標」
- **URI 動作**：可以開啟 LIFF 網頁版
  - 例如：`https://liff.line.me/YOUR_LIFF_ID`

### 測試

1. 設定完成後，在 LINE 中打開 Bot
2. 確認 Rich Menu 正常顯示
3. 點擊各個區域，確認動作正確執行

## 常見問題

**Q: 圖片上傳失敗？**
- 檢查圖片尺寸是否符合要求
- 確認檔案大小 < 1 MB
- 嘗試使用 PNG 格式

**Q: 點擊區域沒反應？**
- 確認已設定動作（Action）
- 檢查動作類型是否正確
- 確認已發布 Rich Menu

**Q: 如何修改 Rich Menu？**
- 在 Rich Menu 列表中找到要修改的項目
- 點擊編輯，修改後重新發布

**Q: 如何刪除 Rich Menu？**
- 在 Rich Menu 列表中找到要刪除的項目
- 點擊刪除按鈕
- 注意：刪除後用戶將看不到 Rich Menu

## 與程式碼設定的差異

### 網頁設定（推薦）
- ✅ 視覺化操作，簡單直觀
- ✅ 即時預覽效果
- ✅ 不需要寫程式碼
- ✅ 容易修改和維護

### 程式碼設定
- ❌ 需要寫程式碼，較複雜
- ❌ 修改需要重新部署
- ✅ 可以動態設定（根據用戶條件）

**建議**：使用網頁設定即可，除非需要動態設定功能。

