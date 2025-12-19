# 財務規劃資料持久化說明

## 資料流程

### 1. 生成規劃時（POST /api/llm/plan）

```typescript
// app/api/llm/plan/route.ts (第 208-222 行)

// 生成財務規劃
const plan = await generateFinancialPlan(userId, allRecords, goalsToPlan);

// 儲存到 MongoDB
const db = await getDb();
const plansCollection = db.collection(COLLECTIONS.LLM_PLANS);

const planDoc = {
  userId: plan.userId,
  planSummary: plan.planSummary,
  planDetail: plan.planDetail,
  assumptions: plan.assumptions,
  achievedGoals: plan.achievedGoals || [],
  createdAt: plan.createdAt,
};

const result = await plansCollection.insertOne(planDoc);
plan.id = result.insertedId.toString();
```

**儲存的資料**：
- ✅ `userId`：使用者 ID
- ✅ `planSummary`：規劃摘要
- ✅ `planDetail`：詳細規劃報告
- ✅ `assumptions`：假設數據（每週支出、儲蓄率、行為調整建議等）
- ✅ `achievedGoals`：已達成的目標
- ✅ `createdAt`：建立時間
- ✅ `_id`：MongoDB 自動生成的 ID

### 2. 取得最新規劃時（GET /api/llm/plan）

```typescript
// app/api/llm/plan/route.ts (第 275-279 行)

const latestPlan = await plansCollection
  .findOne(
    { userId },
    { sort: { createdAt: -1 } }  // 按建立時間降序，取得最新的
  );
```

**查詢邏輯**：
- ✅ 根據 `userId` 查詢
- ✅ 按 `createdAt` 降序排序（最新的在前）
- ✅ 只返回第一筆（最新的規劃）

### 3. Web 端顯示（/planning 頁面）

```typescript
// app/planning/page.tsx (第 70-100 行)

const loadLatestPlan = async () => {
  const response = await fetch("/api/llm/plan", {
    credentials: "include",
  });
  if (response.ok) {
    const data = await response.json();
    setPlan(data);  // 顯示最新的規劃
  }
};
```

**顯示邏輯**：
- ✅ 頁面載入時自動調用 `GET /api/llm/plan`
- ✅ 取得該用戶最新的規劃
- ✅ 使用 `EnhancedNotionReport` 組件顯示

## 跨平台一致性

### 場景：Bot 生成 → LIFF 查看 → Web 查看

```
1. 用戶在 LINE Bot 說「財務規劃」
   ↓
2. Bot 調用 POST /api/llm/plan
   ↓
3. 生成規劃並保存到 MongoDB
   ↓
4. Bot 回覆文字摘要 + LIFF 按鈕
   ↓
5. 用戶點擊 LIFF 按鈕
   ↓
6. LIFF 頁面調用 GET /api/llm/plan?planId=xxx
   ↓
7. 顯示完整報告
   ↓
8. 用戶關閉 LIFF，打開 Web 版
   ↓
9. Web 頁面調用 GET /api/llm/plan
   ↓
10. 顯示最新的規劃（同一個規劃）
```

**關鍵點**：
- ✅ **同一個規劃**：Bot 生成後保存，LIFF 和 Web 都讀取同一個規劃
- ✅ **最新規劃**：Web 端會自動顯示該用戶最新的規劃
- ✅ **資料一致性**：所有平台都從同一個資料庫讀取

## LIFF 頁面實作建議

### 方案 A：使用 planId（精確匹配）

```typescript
// app/liff/planning/page.tsx

export default function LIFFPlanningPage() {
  const [plan, setPlan] = useState<LLMPlan | null>(null);
  
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const planId = urlParams.get('planId');
    
    if (planId) {
      // 使用 planId 取得特定規劃
      fetch(`/api/llm/plan/${planId}`)
        .then(res => res.json())
        .then(data => setPlan(data));
    } else {
      // 沒有 planId，取得最新規劃
      fetch('/api/llm/plan')
        .then(res => res.json())
        .then(data => setPlan(data));
    }
  }, []);
  
  return plan ? <EnhancedNotionReport plan={plan} /> : <LoadingAnimation />;
}
```

**優點**：
- ✅ 精確匹配：確保顯示 Bot 生成的那個規劃
- ✅ 即使用戶在 LIFF 查看時又生成了新規劃，仍顯示指定的規劃

**需要新增 API**：
```typescript
// app/api/llm/plan/[planId]/route.ts
export async function GET(
  request: NextRequest,
  { params }: { params: { planId: string } }
) {
  const planId = params.planId;
  const plan = await plansCollection.findOne({ _id: new ObjectId(planId) });
  return NextResponse.json(plan);
}
```

### 方案 B：使用最新規劃（簡單）

```typescript
// app/liff/planning/page.tsx

export default function LIFFPlanningPage() {
  const [plan, setPlan] = useState<LLMPlan | null>(null);
  
  useEffect(() => {
    // 直接取得最新規劃
    fetch('/api/llm/plan')
      .then(res => res.json())
      .then(data => setPlan(data));
  }, []);
  
  return plan ? <EnhancedNotionReport plan={plan} /> : <LoadingAnimation />;
}
```

**優點**：
- ✅ 實作簡單：不需要新增 API
- ✅ 自動顯示最新規劃

**缺點**：
- ⚠️ 如果用戶在 LIFF 查看時又生成了新規劃，會顯示新的規劃（不是 Bot 生成的那個）

## 建議

**推薦方案 A（使用 planId）**：
- 確保 Bot 生成的規劃和 LIFF 顯示的規劃是同一個
- 即使後續生成了新規劃，LIFF 仍顯示指定的規劃
- 需要新增 `GET /api/llm/plan/[planId]` API

**實作步驟**：
1. 在 Bot 生成規劃後，取得 `plan.id`
2. LIFF URL 包含 `planId`：`https://liff.line.me/2008670030-uMRMPqNb/planning?planId=${plan.id}`
3. LIFF 頁面使用 `planId` 取得特定規劃
4. Web 頁面仍使用最新規劃（因為用戶可能想看到最新的）

## 資料庫結構

```typescript
// MongoDB Collection: llmPlans

{
  _id: ObjectId("..."),
  userId: "96ce6c18-5290-499c-8d95-c10fd8affa5d",
  planSummary: "根據您的記帳記錄...",
  planDetail: "## 消費習慣分析\n...",
  assumptions: {
    weeklySpending: 7975,
    savingsRate: 92.7,
    behaviorAdjustments: [...],
    predictionData: [...]
  },
  achievedGoals: [],
  createdAt: ISODate("2025-12-18T23:46:00.000Z")
}
```

## 總結

- ✅ **後端有記錄**：每次生成規劃都會保存到 MongoDB
- ✅ **跨平台一致**：Bot、LIFF、Web 都從同一個資料庫讀取
- ✅ **Web 顯示最新**：Web 端會自動顯示該用戶最新的規劃
- ✅ **建議使用 planId**：確保 Bot 生成的規劃和 LIFF 顯示的規劃是同一個
