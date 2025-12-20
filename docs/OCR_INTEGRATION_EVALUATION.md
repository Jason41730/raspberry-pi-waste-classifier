# OCR 功能整合評估報告

## 📊 對比分析

### JayLin Commit (4e8429f) 的實作

**技術棧：**
- Python + Flask
- SQLite (`pending_expense` 表)
- OpenAI Vision API (`client.responses.parse` - 可能是新版 structured output)
- Pydantic BaseModel 定義結構

**核心功能：**
1. ✅ **圖片訊息處理** (`handle_image`)
   - 從 LINE Content API 下載圖片
   - 呼叫 `guess_from_image` 進行識別
   - 支援收據（receipt）和物品照片（item）兩種模式

2. ✅ **Pending 機制**
   - 如果圖片沒有金額，存到 `pending_expense` 表
   - 等使用者回覆金額後，補上金額完成記帳
   - 支援「取消」pending

3. ✅ **結構化識別結果** (`ImageGuess`)
   ```python
   class ImageGuess(BaseModel):
       kind: Literal["receipt", "item", "unknown"]
       item_name: str
       category: Optional[str] = None
       amount: Optional[float] = None
       currency: str = "TWD"
       note: str = ""
       confidence: float
   ```

4. ✅ **智能文字訊息處理**
   - 如果有 pending，檢查文字是否包含金額
   - 如果包含金額，補上金額完成記帳
   - 否則走原本的 chat 流程

### 目前專案的實作

**技術棧：**
- Next.js + TypeScript
- MongoDB
- OpenAI Vision API (標準 `chat.completions.create`)
- JSON 格式回覆

**現況：**
1. ✅ **OCR API** (`/api/upload/ocr/route.ts`)
   - 使用 OpenAI Vision API
   - 只支援收據識別
   - 使用 JSON 格式回覆

2. ❌ **Webhook 圖片處理缺失**
   - 目前 webhook 只處理文字訊息
   - 沒有處理 `ImageMessage`

3. ❌ **沒有 Pending 機制**
   - 如果 OCR 失敗就直接失敗
   - 沒有「等使用者補金額」的流程

4. ⚠️ **識別結果較簡單**
   - 只有 amount, category, note, date
   - 沒有 confidence、kind 等資訊

## 🎯 可融入的優點

### 1. **Pending 機制** ⭐⭐⭐⭐⭐
**價值：** 極高
**原因：**
- 提升使用者體驗：如果圖片模糊或沒有金額，不會直接失敗
- 支援「物品照片」情境：使用者拍物品照片，Bot 識別物品但等使用者補金額
- 降低 OCR 失敗率：即使金額識別失敗，也能透過人工補齊

**實作建議：**
```typescript
// 在 MongoDB 中新增 pendingExpenses collection
interface PendingExpense {
  userId: string;
  category?: string;
  note?: string;
  imageUrl?: string;
  createdAt: Date;
}

// 在 webhook 中處理
if (pending && userText 包含金額) {
  // 補上金額完成記帳
  await addExpense({ ...pending, amount: extractedAmount });
  await clearPendingExpense(userId);
}
```

### 2. **結構化識別結果** ⭐⭐⭐⭐
**價值：** 高
**原因：**
- 更好的型別安全
- 包含 confidence 可以判斷識別品質
- kind 欄位可以區分收據/物品/未知

**實作建議：**
```typescript
interface ImageGuess {
  kind: 'receipt' | 'item' | 'unknown';
  itemName?: string;
  category?: string;
  amount?: number;
  currency?: string;
  note?: string;
  confidence: number;
  date?: string;
}
```

### 3. **支援物品照片模式** ⭐⭐⭐
**價值：** 中高
**原因：**
- 擴展使用情境：不只是收據，也可以是物品照片
- 提升 Bot 的實用性

**實作建議：**
- 在 OCR prompt 中明確區分收據和物品照片
- 根據 kind 決定後續流程（直接記帳 vs 等使用者補金額）

### 4. **智能文字訊息處理** ⭐⭐⭐⭐
**價值：** 高
**原因：**
- 無縫的使用者體驗
- 使用者上傳圖片後，直接回覆金額即可完成記帳

**實作建議：**
```typescript
// 在文字訊息處理中
const pending = await getPendingExpense(userId);
if (pending) {
  const amount = extractAmountFromText(userText);
  if (amount) {
    await addExpense({ ...pending, amount });
    await clearPendingExpense(userId);
    return '✅ 已記帳：...';
  } else {
    return '我已辨識上一張照片，請直接回覆金額（例如：35）。';
  }
}
```

## ⚠️ 技術差異與挑戰

### 1. **API 差異**
- **JayLin 使用：** `client.responses.parse` (可能是新版 OpenAI API)
- **目前專案使用：** `openai.chat.completions.create` (標準 API)

**解決方案：**
- 繼續使用標準 API，但改用 `response_format: { type: 'json_object' }` 並定義明確的 JSON schema
- 或使用 Zod/TypeScript 進行結果驗證

### 2. **資料庫差異**
- **JayLin：** SQLite `pending_expense` 表
- **目前專案：** MongoDB

**解決方案：**
- 在 MongoDB 中新增 `pendingExpenses` collection
- 結構類似，但使用 MongoDB 的語法

### 3. **語言差異**
- **JayLin：** Python + Pydantic
- **目前專案：** TypeScript

**解決方案：**
- 使用 TypeScript interface + Zod 進行驗證
- 邏輯可以直接移植

## 📋 整合計畫

### Phase 1: 核心功能整合（高優先級）

#### 1.1 在 Webhook 中新增圖片訊息處理
**檔案：** `app/api/line/webhook/route.ts`

```typescript
// 處理圖片訊息
if (event.type === 'message' && event.message.type === 'image') {
  const lineUserId = event.source.userId;
  const messageId = event.message.id;
  
  // 1. 從 LINE Content API 下載圖片
  const imageBuffer = await downloadLineImage(messageId);
  
  // 2. 上傳到 Cloudinary
  const imageUrl = await uploadToCloudinary(imageBuffer);
  
  // 3. 取得對應的 web_user_id
  const userId = await getWebUserIdFromLine(lineUserId);
  
  // 4. 呼叫 OCR API（改進版，支援結構化結果）
  const ocrResult = await recognizeImage(imageBuffer, imageUrl);
  
  // 5. 根據識別結果決定流程
  if (ocrResult.kind === 'receipt' && ocrResult.amount) {
    // 直接記帳
    const replyText = await chat(
      `幫我記一筆 ${ocrResult.category || '其他'} ${ocrResult.amount} 元，備註 ${ocrResult.note || '收據識別'}`,
      userId
    );
    await client.replyMessage(event.replyToken, {
      type: 'text',
      text: replyText,
    });
  } else {
    // 存到 pending，等使用者補金額
    await savePendingExpense(userId, {
      category: ocrResult.category,
      note: ocrResult.note || ocrResult.itemName,
      imageUrl,
    });
    await client.replyMessage(event.replyToken, {
      type: 'text',
      text: `我看起來是：${ocrResult.itemName || '物品'}\n建議分類：${ocrResult.category || '未分類'}\n請回覆金額（例如：35），我就幫你記帳。`,
    });
  }
}
```

#### 1.2 改進 OCR API 支援結構化結果
**檔案：** `app/api/upload/ocr/route.ts`

```typescript
interface ImageGuess {
  kind: 'receipt' | 'item' | 'unknown';
  itemName?: string;
  category?: string;
  amount?: number;
  currency?: string;
  note?: string;
  confidence: number;
  date?: string;
}

// 改進 prompt
const systemPrompt = `你是記帳助理。請分析圖片：
1) 如果是收據/發票：抽出總額（amount）、店名/關鍵資訊（note）、建議分類（category）、日期（date）。
2) 如果是物品照片：辨識物品名稱（itemName）、建議分類（category）、備註（note）。金額要設為 null。
3) kind 請填 receipt/item/unknown，confidence 0~1。

請以 JSON 格式回覆：
{
  "kind": "receipt" | "item" | "unknown",
  "itemName": "物品名稱（如果是物品照片）",
  "category": "類別名稱",
  "amount": 數字或 null,
  "currency": "TWD",
  "note": "描述",
  "confidence": 0.0-1.0,
  "date": "YYYY-MM-DD" 或 null
}`;
```

#### 1.3 新增 Pending 機制
**檔案：** `lib/pendingExpenseDb.ts` (新建)

```typescript
import { getDb, COLLECTIONS } from './mongodb';

export interface PendingExpense {
  userId: string;
  category?: string;
  note?: string;
  imageUrl?: string;
  createdAt: Date;
}

export async function savePendingExpense(
  userId: string,
  data: Omit<PendingExpense, 'userId' | 'createdAt'>
): Promise<void> {
  const db = await getDb();
  await db.collection(COLLECTIONS.PENDING_EXPENSES).updateOne(
    { userId },
    {
      $set: {
        ...data,
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );
}

export async function getPendingExpense(
  userId: string
): Promise<PendingExpense | null> {
  const db = await getDb();
  const result = await db
    .collection(COLLECTIONS.PENDING_EXPENSES)
    .findOne({ userId });
  return result ? (result as PendingExpense) : null;
}

export async function clearPendingExpense(userId: string): Promise<void> {
  const db = await getDb();
  await db.collection(COLLECTIONS.PENDING_EXPENSES).deleteOne({ userId });
}
```

#### 1.4 在文字訊息處理中整合 Pending
**檔案：** `app/api/line/webhook/route.ts`

```typescript
// 在文字訊息處理中
if (event.type === 'message' && event.message.type === 'text') {
  const lineUserId = event.source.userId;
  const userText = event.message.text.trim();
  
  // 檢查是否有 pending
  const pending = await getPendingExpense(userId);
  
  if (pending) {
    // 取消 pending
    if (userText.toLowerCase() === '取消' || userText.toLowerCase() === 'cancel') {
      await clearPendingExpense(userId);
      await client.replyMessage(event.replyToken, {
        type: 'text',
        text: '已取消上一張照片的待記帳項目。',
      });
      continue;
    }
    
    // 提取金額
    const amountMatch = userText.match(/(\d+(?:\.\d+)?)/);
    if (amountMatch) {
      const amount = parseFloat(amountMatch[1]);
      const replyText = await chat(
        `幫我記一筆 ${pending.category || '其他'} ${amount} 元，備註 ${pending.note || ''}`,
        userId
      );
      await clearPendingExpense(userId);
      await client.replyMessage(event.replyToken, {
        type: 'text',
        text: replyText,
      });
      continue;
    } else {
      await client.replyMessage(event.replyToken, {
        type: 'text',
        text: '我已辨識上一張照片，請直接回覆金額（例如：35）。',
      });
      continue;
    }
  }
  
  // 沒有 pending，走原本的 chat 流程
  // ...
}
```

### Phase 2: 優化與擴展（中優先級）

1. **改進 OCR Prompt**
   - 更詳細的收據識別指引
   - 支援更多收據格式（統一發票、小票、電子發票等）

2. **錯誤處理**
   - OCR 失敗時的詳細錯誤訊息
   - 圖片格式/大小驗證

3. **使用者體驗優化**
   - 識別結果確認（可選）
   - 進度提示

## ✅ 結論

### 可以融入的部分（強烈建議）

1. ✅ **Pending 機制** - 極高價值，強烈建議實作
2. ✅ **結構化識別結果** - 高價值，建議實作
3. ✅ **智能文字訊息處理** - 高價值，建議實作
4. ✅ **支援物品照片模式** - 中高價值，可選實作

### 不建議直接合併的部分

1. ❌ **Python 檔案** (`app.py`, `db.py`, `expense_agent.py`)
   - 技術棧不同，無法直接使用
   - 但邏輯可以參考並移植到 TypeScript

2. ❌ **SQLite 資料庫**
   - 目前專案使用 MongoDB
   - 需要改用 MongoDB 實作

### 建議的整合方式

**不直接 merge commit，而是：**
1. 參考 JayLin 的設計思路（特別是 Pending 機制）
2. 用 TypeScript + MongoDB 重新實作
3. 整合到現有的 Next.js 架構中
4. 保持與現有程式碼的一致性

這樣既能獲得 JayLin 設計的優點，又能保持專案架構的一致性。




