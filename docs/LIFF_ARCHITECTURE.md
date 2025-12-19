# LIFF 架構設計

## 概述

本文件說明 LIFF（LINE Frontend Framework）的統一架構設計，確保所有 LIFF 功能遵循一致的流程，便於維護和擴展。

## 架構組件

### 1. LIFF 認證工具 (`lib/liffAuth.ts`)

統一的 LIFF 初始化和認證邏輯。

**主要函數：**
- `initLiffAuth()`: 初始化 LIFF 並取得 LINE user ID
- `createLiffHeaders()`: 建立 LIFF API 請求的 headers

**使用範例：**
```typescript
import { initLiffAuth, createLiffHeaders } from '@/lib/liffAuth';

// 初始化
const { lineUserId, isInitialized, error } = await initLiffAuth();

// 建立 API headers
const headers = createLiffHeaders(lineUserId);
```

### 2. LIFF Hook (`hooks/useLiffAuth.ts`)

React Hook 封裝 LIFF 認證邏輯，供所有 LIFF 頁面使用。

**使用範例：**
```typescript
import { useLiffAuth } from '@/hooks/useLiffAuth';

function MyLiffPage() {
  const { lineUserId, isInitialized, isLoading, error } = useLiffAuth();
  
  // 使用 lineUserId 進行 API 請求
}
```

### 3. API 認證工具 (`lib/apiAuth.ts`)

統一處理 API 路由的認證邏輯，支援 NextAuth session 和 LIFF LINE user ID。

**主要函數：**
- `getCurrentUserId()`: 取得當前使用者 ID（從 NextAuth 或 LIFF）
- `requireAuth()`: 取得使用者 ID 並驗證授權
- `getRelatedUserIdsFromRequest()`: 取得所有相關的使用者 ID（支援使用者對應）

**使用範例：**
```typescript
import { getCurrentUserId, getRelatedUserIdsFromRequest } from '@/lib/apiAuth';

export async function GET(request: NextRequest) {
  const userId = await getCurrentUserId(request);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  // 取得所有相關使用者 ID（支援使用者對應）
  const relatedUserIds = await getRelatedUserIdsFromRequest(request);
  
  // 查詢資料時使用 relatedUserIds
}
```

## LIFF 頁面開發流程

### 1. 使用統一的 Hook

所有 LIFF 頁面應使用 `useLiffAuth` Hook：

```typescript
import { useLiffAuth } from '@/hooks/useLiffAuth';
import { createLiffHeaders } from '@/lib/liffAuth';

function MyLiffPage() {
  const { lineUserId, isInitialized, isLoading, error } = useLiffAuth();
  
  useEffect(() => {
    if (isInitialized && lineUserId) {
      loadData();
    }
  }, [isInitialized, lineUserId]);
  
  const loadData = async () => {
    const headers = createLiffHeaders(lineUserId);
    const response = await fetch('/api/my-endpoint', { headers });
    // ...
  };
}
```

### 2. API 路由支援 LIFF

所有需要支援 LIFF 的 API 路由應使用 `getRelatedUserIdsFromRequest`：

```typescript
import { getRelatedUserIdsFromRequest } from '@/lib/apiAuth';

export async function GET(request: NextRequest) {
  // 取得所有相關使用者 ID（自動處理 NextAuth 和 LIFF）
  const relatedUserIds = await getRelatedUserIdsFromRequest(request);
  
  // 查詢資料時使用 relatedUserIds
  const records = await collection.find({
    userId: { $in: relatedUserIds }
  }).toArray();
}
```

## 使用者對應機制

系統使用 `userMapping` collection 來對應 LINE user ID 和 Web user ID：

- **查詢時**：使用 `getRelatedUserIds()` 取得所有相關的使用者 ID
- **更新/刪除時**：先查詢記錄，然後使用原始記錄的 `userId` 進行操作

這確保了：
1. LINE Bot 和 Web 使用者可以共用資料
2. 即使記錄是用不同的 `userId` 儲存的，也能正確找到
3. 更新/刪除時使用正確的 `userId`，避免找不到記錄的問題

## 現有 LIFF 頁面

### `/liff/records/[id]`
- 顯示單筆記帳記錄詳情
- 支援編輯和刪除
- ✅ 已使用統一架構

### `/liff/planning`
- 顯示財務規劃報告
- ⚠️ 待更新為統一架構

### `/liff/savings`
- 顯示儲蓄分配介面
- ⚠️ 待更新為統一架構

## 待更新項目

1. **更新其他 LIFF 頁面**：
   - `/liff/planning/page.tsx` → 使用 `useLiffAuth`
   - `/liff/savings/page.tsx` → 使用 `useLiffAuth`

2. **更新其他 API 路由**：
   - `/api/goals/route.ts` → 使用 `getRelatedUserIdsFromRequest`
   - `/api/savings/**/route.ts` → 使用 `getRelatedUserIdsFromRequest`
   - `/api/llm/plan/**/route.ts` → 使用 `getRelatedUserIdsFromRequest`

## 最佳實踐

1. **所有 LIFF 頁面**：
   - 使用 `useLiffAuth` Hook
   - 使用 `createLiffHeaders` 建立 API 請求 headers
   - 等待 `isInitialized` 和 `lineUserId` 設置後再載入資料

2. **所有 API 路由**：
   - 使用 `getRelatedUserIdsFromRequest` 取得相關使用者 ID
   - 查詢時使用 `{ userId: { $in: relatedUserIds } }`
   - 更新/刪除時先查詢記錄，然後使用原始記錄的 `userId`

3. **錯誤處理**：
   - LIFF 頁面應處理 `error` 狀態
   - API 路由應返回適當的錯誤訊息

## 注意事項

- LIFF ID 統一在 `lib/liffAuth.ts` 中定義，便於管理
- 所有 LIFF 頁面都應通過 `/liff` 中轉頁面處理登入流程
- 確保所有 API 路由都支援 `x-line-user-id` header

