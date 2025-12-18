# 數據獲取架構說明

## 目前的架構

### 數據獲取方式
目前採用 **傳統的 Client-Side Fetch** 方式，沒有使用 SSE（Server-Sent Events）或 WebSocket。

**特點：**
- 使用 React `useEffect` + `fetch` API
- 數據在組件掛載時載入
- 手動觸發更新（用戶操作後）

### 各頁面的數據更新機制

#### 1. Dashboard (`/app/dashboard/page.tsx`)
- **初始載入**：組件掛載時載入一次
- **自動刷新**：~~已移除~~ 原本有 `window.addEventListener("focus")` 會在頁面獲得焦點時刷新
- **手動刷新**：無（用戶需要手動刷新頁面）

#### 2. Records (`/app/records/page.tsx`)
- **初始載入**：組件掛載時載入
- **更新觸發**：創建/更新/刪除記錄後手動調用 `loadData()`

#### 3. Goals (`/app/goals/page.tsx`)
- **初始載入**：組件掛載時載入
- **更新觸發**：創建/更新/刪除目標後手動調用 `loadData()`

#### 4. Planning (`/app/planning/page.tsx`)
- **初始載入**：組件掛載時載入最新規劃
- **更新觸發**：用戶點擊「開始分析」按鈕時生成新規劃

## 為什麼不使用 SSE/WebSocket？

### 目前不需要的原因：
1. **數據更新頻率低**：財務數據不會頻繁變化
2. **用戶操作驅動**：大部分更新都是用戶主動操作（記帳、設定目標）
3. **複雜度 vs 收益**：SSE/WebSocket 會增加架構複雜度，但收益有限

### 如果未來需要實時更新，可以考慮：

#### 選項 1：React Query / SWR（推薦）
```typescript
// 使用 React Query 管理數據緩存和更新
import { useQuery } from '@tanstack/react-query';

const { data, refetch } = useQuery({
  queryKey: ['records'],
  queryFn: fetchRecords,
  staleTime: 5 * 60 * 1000, // 5 分鐘內不重新獲取
});
```

**優點：**
- 自動緩存管理
- 背景重新驗證（stale-while-revalidate）
- 減少不必要的請求
- 簡單易用

#### 選項 2：SSE（Server-Sent Events）
```typescript
// 客戶端
const eventSource = new EventSource('/api/events');
eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data);
  // 更新本地狀態
};
```

**優點：**
- 服務器主動推送更新
- 單向通信（服務器 → 客戶端）
- 自動重連機制

**缺點：**
- 需要服務器端實現
- 增加服務器負擔
- 對於財務應用可能過度設計

#### 選項 3：Polling（輪詢）
```typescript
// 每 30 秒輪詢一次
useEffect(() => {
  const interval = setInterval(() => {
    loadData();
  }, 30000);
  return () => clearInterval(interval);
}, []);
```

**優點：**
- 實現簡單
- 不需要服務器端改動

**缺點：**
- 浪費資源（即使沒有更新也會請求）
- 可能造成不必要的負擔

## 最佳實踐建議

### 目前的改進：
1. ✅ **移除自動刷新**：已移除 `window.addEventListener("focus")` 的自動刷新
2. ✅ **手動更新**：只在用戶操作後更新數據
3. ✅ **錯誤處理**：API 調用都有適當的錯誤處理

### 未來可考慮的優化：
1. **React Query / SWR**：如果數據更新變得頻繁，可以引入這些庫
2. **樂觀更新**：在用戶操作時立即更新 UI，然後在背景同步
3. **增量更新**：只更新變化的部分，而不是重新載入所有數據

## 數據流示意圖

```
用戶操作
  ↓
觸發 API 請求 (fetch)
  ↓
更新本地狀態 (useState)
  ↓
UI 自動重新渲染
```

**特點：**
- 單向數據流
- 簡單易懂
- 易於調試和維護

## 性能考量

### 目前的優化：
1. **按需載入**：只在需要時載入數據
2. **無自動輪詢**：避免不必要的請求
3. **錯誤處理**：所有 API 調用都有適當的錯誤處理和用戶提示

### 數據量：
- 記帳記錄：通常每個用戶幾十到幾百筆
- 財務目標：通常每個用戶 1-5 個
- 財務規劃：每個用戶只有最新的 1 份

**結論：** 數據量不大，傳統 fetch 方式完全足夠。

## 總結

目前的架構是**簡單且有效**的：
- ✅ 不需要複雜的實時更新機制
- ✅ 用戶操作驅動的更新已經足夠
- ✅ 避免不必要的網絡請求和服務器負擔
- ✅ 易於理解和維護
- ✅ 適合財務應用的使用場景

**決策原則：**
- 如果數據更新頻率低（< 1 次/分鐘），使用傳統 fetch
- 如果數據更新頻率高（> 1 次/秒），考慮 React Query 或 SSE
- 如果需要雙向通信，考慮 WebSocket

如果未來需要更頻繁的數據同步（例如多用戶協作、實時通知等），再考慮引入 React Query 或 SSE。

