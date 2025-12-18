# 數據獲取架構

## 目前架構

採用 **Client-Side Fetch**，使用 React `useEffect` + `fetch` API。

### 更新機制

- **Dashboard**: 初始載入 + 頁面可見時自動刷新（debounce 5 秒）
- **Records/Goals**: 初始載入 + 操作後手動更新
- **Planning**: 初始載入 + 用戶點擊「開始分析」時生成

### 為什麼不使用 SSE/WebSocket？

1. **數據更新頻率低**：財務數據不會頻繁變化
2. **用戶操作驅動**：大部分更新都是用戶主動操作
3. **複雜度 vs 收益**：SSE/WebSocket 增加複雜度，但收益有限

## 未來優化選項

### React Query / SWR（推薦）
- 自動緩存管理
- 背景重新驗證
- 減少不必要的請求

### SSE（Server-Sent Events）
- 服務器主動推送
- 單向通信
- 適合需要實時更新的場景

**決策原則**：
- 更新頻率 < 1 次/分鐘 → 傳統 fetch（目前）
- 更新頻率 > 1 次/秒 → React Query 或 SSE
- 需要雙向通信 → WebSocket

