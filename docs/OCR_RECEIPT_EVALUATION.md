# OCR 收據記帳功能評估與實作計畫

## 📋 目前實作狀況

### ✅ 已完成的部分

1. **圖片上傳 API** (`/api/upload/route.ts`)
   - ✅ 使用 Cloudinary 上傳圖片
   - ✅ 支援自動壓縮和格式轉換
   - ✅ 返回 secure_url 供後續使用

2. **OCR API** (`/api/upload/ocr/route.ts`)
   - ✅ 使用 OpenAI Vision API (gpt-4o) 識別收據
   - ✅ 提取金額、類別、描述、日期
   - ✅ 整合 `expenseAgent.chat` 自動記帳
   - ✅ 返回 JSON 格式的識別結果

3. **Web 端上傳功能** (`app/records/page.tsx`)
   - ✅ 表單支援圖片上傳
   - ✅ 上傳後取得 imageUrl 並保存到記錄

### ❌ 缺失的部分

1. **LINE Bot Webhook 圖片訊息處理**
   - ❌ 目前 webhook 只處理文字訊息 (`event.message.type === 'text'`)
   - ❌ 沒有處理圖片訊息 (`event.message.type === 'image'`)
   - ❌ 無法從 LINE 接收圖片並觸發 OCR

2. **LINE 圖片下載與轉換**
   - ❌ 需要從 LINE Content API 下載圖片
   - ❌ 需要將圖片上傳到 Cloudinary 或直接傳給 OCR API

3. **錯誤處理與使用者回饋**
   - ❌ OCR 失敗時的錯誤訊息
   - ❌ 圖片格式/大小驗證
   - ❌ 識別結果的確認流程（可選）

## 🎯 實作計畫

### Phase 1: LINE Bot 圖片訊息處理（核心功能）

#### 1.1 在 Webhook 中新增圖片訊息處理

**檔案**: `app/api/line/webhook/route.ts`

```typescript
// 處理圖片訊息
if (event.type === 'message' && event.message.type === 'image') {
  const lineUserId = event.source.userId;
  const messageId = event.message.id;
  
  if (!lineUserId || !messageId) {
    console.error('Missing user ID or message ID');
    continue;
  }
  
  try {
    // 1. 從 LINE Content API 下載圖片
    const imageBuffer = await downloadLineImage(messageId);
    
    // 2. 上傳到 Cloudinary
    const imageUrl = await uploadToCloudinary(imageBuffer);
    
    // 3. 取得對應的 web_user_id
    const userId = await getWebUserIdFromLine(lineUserId);
    
    // 4. 呼叫 OCR API
    const ocrResponse = await fetch(`${baseUrl}/api/upload/ocr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageUrl, userId }),
    });
    
    const ocrResult = await ocrResponse.json();
    
    // 5. 回覆使用者
    if (ocrResult.success) {
      await client.replyMessage(event.replyToken, {
        type: 'text',
        text: ocrResult.message || '✅ 已記帳成功！',
      });
    } else {
      await client.replyMessage(event.replyToken, {
        type: 'text',
        text: '❌ 收據識別失敗，請確認圖片清晰或重新上傳',
      });
    }
  } catch (error) {
    console.error('Error processing image:', error);
    await client.replyMessage(event.replyToken, {
      type: 'text',
      text: '❌ 處理圖片時發生錯誤，請稍後再試',
    });
  }
  continue;
}
```

#### 1.2 實作 LINE 圖片下載函數

**新增檔案**: `lib/lineImageDownload.ts`

```typescript
import { Client } from '@line/bot-sdk';

const client = new Client({
  channelAccessToken: process.env.LINE_MSG_CHANNEL_ACCESS_TOKEN!,
});

/**
 * 從 LINE Content API 下載圖片
 */
export async function downloadLineImage(messageId: string): Promise<Buffer> {
  const response = await client.getMessageContent(messageId);
  const chunks: Buffer[] = [];
  
  for await (const chunk of response) {
    chunks.push(Buffer.from(chunk));
  }
  
  return Buffer.concat(chunks);
}
```

#### 1.3 實作 Cloudinary 上傳函數（如果 OCR API 需要）

**新增檔案**: `lib/cloudinaryUpload.ts` 或直接在 webhook 中實作

```typescript
import { v2 as cloudinary } from 'cloudinary';

export async function uploadBufferToCloudinary(
  buffer: Buffer,
  folder: string = 'smart-finance/receipts'
): Promise<string> {
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        {
          resource_type: 'image',
          folder,
          transformation: [
            { quality: 'auto' },
            { fetch_format: 'auto' },
          ],
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result!.secure_url);
        }
      )
      .end(buffer);
  });
}
```

### Phase 2: OCR API 優化

#### 2.1 改進 OCR Prompt

**檔案**: `app/api/upload/ocr/route.ts`

目前 prompt 較簡單，可以改進為：

```typescript
const systemPrompt = `你是一個專業的收據識別專家。請從圖片中提取以下資訊：

**必填項目：**
1. 金額（amount）：數字，必須 > 0
2. 類別（category）：從以下選項選擇
   - 支出類別：飲食、交通、購物、娛樂、醫療、教育、其他
   - 收入類別：薪資、獎金、投資、兼職、禮金、其他收入
   - 如果無法判斷，預設為「其他」

**選填項目：**
3. 描述（note）：商家名稱、商品名稱、發票號碼等
4. 日期（date）：格式 YYYY-MM-DD，如果沒有則為 null

**注意事項：**
- 如果圖片不是收據或發票，返回錯誤訊息
- 如果金額無法識別，返回錯誤訊息
- 優先識別發票上的「應收金額」或「總額」
- 如果有多個金額，選擇最大的那個（通常是總額）

請以 JSON 格式回覆：
{
  "amount": 數字,
  "category": "類別名稱",
  "note": "描述（可包含發票號碼、商家名稱等）",
  "date": "YYYY-MM-DD" 或 null
}`;
```

#### 2.2 錯誤處理改進

- 圖片格式驗證（只接受 jpg, png, gif）
- 圖片大小限制（建議 10MB 以內）
- OCR 失敗時的詳細錯誤訊息
- 重試機制（可選）

### Phase 3: 使用者體驗優化

#### 3.1 識別結果確認（可選）

在記帳前先顯示識別結果，讓使用者確認：

```typescript
// OCR 成功後，先顯示識別結果
await client.replyMessage(event.replyToken, {
  type: 'template',
  altText: '收據識別結果',
  template: {
    type: 'confirm',
    text: `識別結果：\n金額：${ocrResult.amount} 元\n類別：${ocrResult.category}\n\n是否確認記帳？`,
    actions: [
      { type: 'postback', label: '確認', data: `confirm_ocr:${messageId}` },
      { type: 'postback', label: '取消', data: 'cancel_ocr' },
    ],
  },
});
```

#### 3.2 進度提示

在處理圖片時顯示「正在識別中...」訊息：

```typescript
// 立即回覆「正在處理中」
await client.replyMessage(event.replyToken, {
  type: 'text',
  text: '🔍 正在識別收據內容，請稍候...',
});

// 然後在背景處理 OCR
// （注意：replyToken 只能使用一次，所以需要改用 pushMessage）
```

## 📝 實作步驟

### Step 1: 實作 LINE 圖片下載
1. 建立 `lib/lineImageDownload.ts`
2. 實作 `downloadLineImage` 函數
3. 測試下載功能

### Step 2: 在 Webhook 中新增圖片處理
1. 在 `app/api/line/webhook/route.ts` 中新增圖片訊息處理邏輯
2. 整合圖片下載 → Cloudinary 上傳 → OCR API
3. 回覆使用者識別結果

### Step 3: OCR API 優化
1. 改進 prompt 以提高識別準確度
2. 新增錯誤處理和驗證
3. 測試各種收據格式

### Step 4: 測試與優化
1. 測試不同類型的收據（統一發票、收據、小票等）
2. 測試錯誤情況（模糊圖片、非收據圖片等）
3. 優化使用者體驗

## 🔍 技術細節

### LINE Content API 使用

```typescript
// LINE Bot SDK 已經提供 getMessageContent 方法
const stream = await client.getMessageContent(messageId);
// stream 是一個 ReadableStream，需要轉換為 Buffer
```

### Cloudinary 上傳 Buffer

```typescript
// 使用 upload_stream 方法上傳 Buffer
cloudinary.uploader.upload_stream(
  { resource_type: 'image', folder: 'smart-finance/receipts' },
  (error, result) => { ... }
).end(buffer);
```

### OCR API 呼叫

```typescript
// 從 webhook 內部呼叫 OCR API
const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
const response = await fetch(`${baseUrl}/api/upload/ocr`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ imageUrl, userId }),
});
```

## ⚠️ 注意事項

1. **ReplyToken 限制**：每個 webhook event 的 `replyToken` 只能使用一次，如果要在處理完成後再回覆，需要使用 `pushMessage` API（需要 `channelAccessToken`）

2. **非同步處理**：OCR 可能需要幾秒鐘，建議：
   - 立即回覆「正在處理中...」
   - 使用 `pushMessage` 在處理完成後回覆結果

3. **錯誤處理**：需要處理各種錯誤情況：
   - LINE API 錯誤
   - Cloudinary 上傳失敗
   - OCR 識別失敗
   - 記帳失敗

4. **圖片大小限制**：LINE 圖片可能很大，需要考慮：
   - 下載時間
   - 記憶體使用
   - Cloudinary 上傳時間

## 📊 預期效果

完成後，使用者可以：
1. 在 LINE Bot 中直接上傳收據圖片
2. Bot 自動識別收據內容（金額、類別、日期等）
3. Bot 自動記帳並回覆確認訊息
4. 收據圖片保存在 Cloudinary，可在 Web 端查看

## 🔗 相關檔案

- `/app/api/upload/ocr/route.ts` - OCR API 端點
- `/app/api/upload/route.ts` - 圖片上傳 API
- `/app/api/line/webhook/route.ts` - LINE Bot Webhook（需要新增圖片處理）
- `/lib/expenseAgent.ts` - 記帳 Agent（已整合）




