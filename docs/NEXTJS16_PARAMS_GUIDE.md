# Next.js 16 Params Promise 處理指南

## 問題說明

Next.js 16 將動態路由的 `params` 從同步物件改為 Promise，這是為了支援 Streaming 和更好的 Server Components 整合。

## 解決方案

### 方案 1：使用 Helper 函數（推薦）

使用 `lib/routeHelpers.ts` 提供的 helper 函數，可以統一處理 Next.js 15 和 16 的差異。

#### 基本用法

```typescript
import { getParams, getIdParam } from '@/lib/routeHelpers';

// 單一 ID 參數
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const id = await getIdParam(params);
  // 使用 id...
}

// 多個參數
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; slug: string }> }
) {
  const { id, slug } = await getParams(params);
  // 使用 id 和 slug...
}
```

#### 優點
- ✅ 統一處理，避免忘記 await
- ✅ 向後相容 Next.js 15
- ✅ 類型安全
- ✅ 程式碼更簡潔

### 方案 2：直接使用 await（標準寫法）

```typescript
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;  // 必須 await
  // 使用 id...
}
```

#### 注意事項
- ⚠️ 必須記得 await
- ⚠️ 類型必須是 `Promise<{ id: string }>`
- ⚠️ 忘記 await 會導致 TypeScript 錯誤

## 檢查工具

使用檢查腳本來找出所有需要修正的檔案：

```bash
npm run check-params
```

這個腳本會：
- 掃描所有 `app/api/**/[*]/route.ts` 檔案
- 找出可能未正確處理 params Promise 的地方
- 提供修正建議

## 常見錯誤

### ❌ 錯誤 1：忘記 await

```typescript
// 錯誤
const id = params.id;  // TypeScript 錯誤：Property 'id' does not exist on type 'Promise<{ id: string }>'
```

### ❌ 錯誤 2：類型定義錯誤

```typescript
// 錯誤
{ params }: { params: { id: string } }  // 應該是 Promise<{ id: string }>
```

### ✅ 正確寫法

```typescript
// 正確
{ params }: { params: Promise<{ id: string }> }
const { id } = await params;
```

## 最佳實踐

1. **統一使用 helper 函數**：使用 `getParams` 或 `getIdParam`
2. **類型定義一致**：使用 `Promise<{ id: string }>` 類型
3. **定期檢查**：在 commit 前執行 `npm run check-params`
4. **CI/CD 整合**：可以在 CI 中加入檢查步驟

## 範例

### 範例 1：單一 ID 參數

```typescript
import { getIdParam } from '@/lib/routeHelpers';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const id = await getIdParam(params);
  // 使用 id...
}
```

### 範例 2：多個參數

```typescript
import { getParams } from '@/lib/routeHelpers';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; slug: string }> }
) {
  const { id, slug } = await getParams(params);
  // 使用 id 和 slug...
}
```

### 範例 3：複雜參數

```typescript
import { getParams } from '@/lib/routeHelpers';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string; recordId: string }> }
) {
  const { userId, recordId } = await getParams(params);
  // 使用 userId 和 recordId...
}
```

