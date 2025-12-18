# Next.js 16 Params 處理

## 問題

Next.js 16 將動態路由的 `params` 從同步物件改為 Promise。

## 解決方案

### 使用 Helper 函數（推薦）

```typescript
import { getParams, getIdParam } from '@/lib/routeHelpers';

// 單一 ID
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

### 直接使用 await

```typescript
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;  // 必須 await
  // 使用 id...
}
```

## 檢查工具

```bash
npm run check-params
```

掃描所有動態路由，找出未正確處理 params Promise 的地方。

## 常見錯誤

❌ **忘記 await**:
```typescript
const id = params.id;  // 錯誤！
```

✅ **正確寫法**:
```typescript
const { id } = await params;  // 正確
```

