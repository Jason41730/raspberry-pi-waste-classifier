# LINE Bot 功能 Flow 設計

## 1. 財務規劃 - LIFF 頁面 Flow（同步生成）

### 用戶流程

```
用戶：「財務規劃」或「生成報告」
    ↓
Bot 回覆：「正在為您生成財務規劃報告...」
    ↓
[同步生成報告，10-30 秒內]
    ↓
Bot 回覆：文字摘要 + LIFF 按鈕
    ┌─────────────────────────────────┐
    │ 📊 財務規劃報告已生成            │
    │                                 │
    │ 💰 儲蓄率：25%                  │
    │ 📈 主要支出：飲食 (30%)         │
    │ 💡 建議：減少娛樂支出可多存...  │
    │                                 │
    │ [查看完整報告] ← LIFF 按鈕      │
    └─────────────────────────────────┘
    ↓
用戶點擊「查看完整報告」
    ↓
打開 LIFF 頁面（在 LINE 內）
    ┌─────────────────────────────────┐
    │ [完整的財務規劃報告頁面]         │
    │ - Notion 風格報告                │
    │ - 互動式圖表                      │
    │ - 詳細建議                        │
    │ - 目標預測                        │
    │                                 │
    │ LIFF URL:                        │
    │ /liff/planning?planId=xxx        │
    └─────────────────────────────────┘
```

### 注意事項
- ✅ **同步生成**：在 replyToken 有效期間（30 秒）內完成
- ⚠️ **超時處理**：如果超過 30 秒，回覆錯誤訊息並引導到網頁版
- ✅ **不需要 Push Message**：所有回覆都在 replyToken 有效期間內完成

### 技術實作 Flow

#### Step 1: 接收用戶訊息
```typescript
// app/api/line/webhook/route.ts
if (userText === '財務規劃' || userText === '生成報告') {
  // 立即回覆
  await client.replyMessage(event.replyToken, {
    type: 'text',
    text: '📊 正在為您生成財務規劃報告，請稍候...'
  });
  
  // 異步生成報告（不阻塞）
  generateAndReplyPlan(lineUserId, userId);
}
```

#### Step 2: 同步生成報告（在 replyToken 有效期間內）
```typescript
// 在 webhook handler 中直接處理
if (userText === '財務規劃' || userText === '生成報告') {
  // 立即回覆「正在生成...」
  await client.replyMessage(event.replyToken, {
    type: 'text',
    text: '📊 正在為您生成財務規劃報告，請稍候...'
  });
  
  try {
    // 同步生成報告（必須在 30 秒內完成）
    const plan = await generateFinancialPlan(userId);
    
    // 格式化摘要
    const summary = formatPlanSummary(plan);
    
    // 生成 LIFF URL（使用現有的 LIFF ID）
    const liffUrl = `https://liff.line.me/2008670030-uMRMPqNb/planning?planId=${plan.id}`;
    
    // 使用 Push Message 回覆（因為 replyToken 已使用）
    // 但用戶說不想用 Push Message，所以我們需要另一個方案...
    // 實際上，如果我們在第一次回覆後立即生成，replyToken 已經用掉了
    // 所以這裡還是需要 Push Message，或者...
    
    // 方案：不先回覆「正在生成」，直接生成後回覆結果
    // 但這樣用戶會等待 10-30 秒沒有回應
    
    // 最佳方案：先回覆「正在生成」，然後用 Push Message 回覆結果
    // 但用戶不想用 Push Message...
    
    // 折衷方案：不先回覆，直接生成（用戶會等待，但至少不需要 Push Message）
    const plan = await generateFinancialPlan(userId);
    const summary = formatPlanSummary(plan);
    const liffUrl = `https://liff.line.me/2008670030-uMRMPqNb/planning?planId=${plan.id}`;
    
    await client.replyMessage(event.replyToken, {
      type: 'template',
      altText: '財務規劃報告',
      template: {
        type: 'buttons',
        title: '📊 財務規劃報告',
        text: summary,
        actions: [
          {
            type: 'uri',
            label: '查看完整報告',
            uri: liffUrl
          },
          {
            type: 'uri',
            label: '開啟網頁版',
            uri: `${BASE_URL}/planning`
          }
        ]
      }
    });
  } catch (error) {
    // 如果超時或錯誤，回覆錯誤訊息
    await client.replyMessage(event.replyToken, {
      type: 'text',
      text: '報告生成失敗或超時，請稍後再試或點擊下方按鈕在網頁版查看'
    });
  }
}
```

**注意**：如果先回覆「正在生成...」，replyToken 會被用掉，後續回覆需要 Push Message。  
**解決方案**：不先回覆，直接生成後回覆結果（用戶會等待 10-30 秒，但不需要 Push Message）。

#### Step 3: LIFF 頁面（單一 LIFF，多個路由）

**重要**：一個 LIFF 可以有多個頁面（路由），不需要第二個 LIFF！

**LIFF 路由結構**：
```
https://liff.line.me/2008670030-uMRMPqNb/planning  → 財務規劃頁面
https://liff.line.me/2008670030-uMRMPqNb/savings   → 儲蓄分配頁面
```

**實作方式**：
```typescript
// app/liff/planning/page.tsx
// 重用現有的 /planning 頁面，但添加 LIFF 認證

export default function LIFFPlanningPage() {
  const [liff, setLiff] = useState<any>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [plan, setPlan] = useState<LLMPlan | null>(null);
  
  useEffect(() => {
    // 初始化 LIFF
    import('@line/liff').then((liffModule) => {
      const liff = liffModule.default;
      liff.init({ liffId: '2008670030-uMRMPqNb' })
        .then(() => {
          if (liff.isLoggedIn()) {
            setIsLoggedIn(true);
            // 取得 LINE 用戶資訊
            const profile = liff.getProfile();
            // 與後端驗證，取得 web userId 和 planId
            const urlParams = new URLSearchParams(window.location.search);
            const planId = urlParams.get('planId');
            loadPlan(profile.userId, planId);
          } else {
            liff.login();
          }
        });
    });
  }, []);
  
  // 重用現有的 EnhancedNotionReport 組件
  return plan ? <EnhancedNotionReport plan={plan} /> : <LoadingAnimation />;
}
```

```typescript
// app/liff/savings/page.tsx
// 重用現有的 /savings 頁面，但添加 LIFF 認證

export default function LIFFSavingsPage() {
  // 類似的 LIFF 初始化邏輯
  // 重用現有的 SavingsPoolCard、AllocationForm 等組件
  return <SavingsPageContent />;
}
```

### 優化建議

1. **快取機制**：
   - 如果用戶在 1 小時內再次請求，直接返回上次的報告
   - 避免重複生成，節省成本

2. **進度提示**：
   - 如果生成時間超過 10 秒，發送「報告生成中，請稍候...」
   - 避免用戶以為卡住

3. **錯誤處理**：
   - 如果生成失敗，提供「重試」按鈕
   - 或引導到網頁版

---

## 2. 儲蓄分配 Flow

### 2.1 查看儲蓄分配（Carousel）

#### 用戶流程
```
用戶：「查看儲蓄分配」或「儲蓄分配」
    ↓
Bot 回覆：Carousel 顯示
    ┌─────────────────────────────────┐
    │ [卡片 1] 總儲蓄池                │
    │ 總儲蓄：NT$ 50,000              │
    │ 已分配：NT$ 30,000 (60%)        │
    │ 未分配：NT$ 20,000              │
    │ [查看詳情] [前往分配]            │
    └─────────────────────────────────┘
    ┌─────────────────────────────────┐
    │ [卡片 2] 買電腦                 │
    │ 進度：30% (9,000/30,000)        │
    │ 已分配：NT$ 9,000               │
    │ [查看詳情] [分配更多]           │
    └─────────────────────────────────┘
    ┌─────────────────────────────────┐
    │ [卡片 3] 旅遊基金               │
    │ 進度：21% (21,000/100,000)      │
    │ 已分配：NT$ 21,000              │
    │ [查看詳情] [分配更多]           │
    └─────────────────────────────────┘
```

#### 技術實作
```typescript
// lib/lineCarousel.ts
export function createSavingsAllocationCarousel(
  summary: SavingsSummary,
  userId: string
): any {
  const baseUrl = getBaseUrl();
  const columns = [];
  
  // 第一張卡片：總儲蓄池
  columns.push({
    thumbnailImageUrl: 'https://...', // 儲蓄池圖標
    title: '💰 總儲蓄池',
    text: `總儲蓄：NT$ ${summary.totalSavings.toLocaleString()}\n已分配：NT$ ${summary.allocatedSavings.toLocaleString()}\n未分配：NT$ ${summary.unallocatedSavings.toLocaleString()}`,
    actions: [
      {
        type: 'uri',
        label: '查看詳情',
        uri: `${baseUrl}/savings`
      },
      {
        type: 'postback',
        label: '開始分配',
        data: 'action=allocate_start'
      }
    ]
  });
  
  // 每個目標一張卡片
  summary.goals.forEach(goal => {
    const progress = Math.round(goal.progress);
    columns.push({
      thumbnailImageUrl: getGoalImageUrl({ progress, goalName: goal.goalName }),
      title: goal.goalName,
      text: `進度：${progress}%\n已分配：NT$ ${goal.allocatedAmount.toLocaleString()}\n目標：NT$ ${goal.targetAmount.toLocaleString()}`,
      actions: [
        {
          type: 'uri',
          label: '查看詳情',
          uri: `${baseUrl}/goals/${goal.id}`
        },
        {
          type: 'uri',
          label: '編輯分配',
          uri: `https://liff.line.me/2008670030-uMRMPqNb/savings?goalId=${goal.id}`
        }
      ]
    });
  });
  
  return {
    type: 'template',
    altText: `儲蓄分配狀況（共 ${summary.goals.length} 個目標）`,
    template: {
      type: 'carousel',
      columns: columns.slice(0, 10) // LINE 限制最多 10 張卡片
    }
  };
}
```

### 2.2 口頭分配流程

#### 用戶流程

**場景 1：簡單分配**
```
用戶：「分配 5000 給買電腦」
    ↓
Bot：「確認要分配 NT$ 5,000 給「買電腦」嗎？」
    [是] [否]
    ↓
用戶點擊「是」
    ↓
Bot：「✅ 已成功分配 NT$ 5,000 給「買電腦」\n\n目前進度：40% (12,000/30,000)」
```

**場景 2：多目標分配**
```
用戶：「分配 3000 給買電腦，2000 給旅遊基金」
    ↓
Bot：「確認要分配：
  • NT$ 3,000 給「買電腦」
  • NT$ 2,000 給「旅遊基金」
總計：NT$ 5,000
未分配儲蓄：NT$ 20,000
[是] [否]」
    ↓
用戶點擊「是」
    ↓
Bot：「✅ 分配成功：
  • 「買電腦」：NT$ 3,000
  • 「旅遊基金」：NT$ 2,000
目前未分配：NT$ 15,000」
```

**場景 3：從 Carousel 觸發 LIFF 編輯（推薦）**
```
用戶點擊 Carousel 的「編輯分配」按鈕
    ↓
打開 LIFF 頁面（在 LINE 內）
    ┌─────────────────────────────────┐
    │ [儲蓄分配頁面]                   │
    │ - 總儲蓄池卡片                    │
    │ - 目標列表（可編輯）              │
    │ - 分配表單                        │
    │                                 │
    │ LIFF URL:                        │
    │ /liff/savings?goalId=xxx        │
    └─────────────────────────────────┘
    ↓
用戶在 LIFF 頁面中編輯分配
    ↓
完成後關閉 LIFF，回到 LINE 對話
```

**場景 4：口頭分配（備選方案）**
```
用戶：「分配 5000 給買電腦」
    ↓
Bot：「確認要分配 NT$ 5,000 給「買電腦」嗎？」
    [是] [否]
    ↓
用戶點擊「是」
    ↓
Bot：「✅ 分配成功」
```

**場景 4：錯誤處理**
```
用戶：「分配 50000 給買電腦」
    ↓
Bot：「❌ 無法分配：未分配儲蓄只有 NT$ 20,000，無法分配 NT$ 50,000\n\n建議：\n• 減少分配金額\n• 或選擇其他目標」
```

#### 技術實作

**Step 1: 自然語言解析**
```typescript
// lib/allocationParser.ts
export function parseAllocationIntent(text: string): {
  action: 'allocate' | 'confirm' | 'cancel' | 'unknown',
  allocations?: Array<{ goalName: string, amount: number }>,
  goalId?: string,
  amount?: number
} {
  // 解析「分配 5000 給買電腦」
  const singleMatch = text.match(/分配\s*(\d+)\s*給\s*(.+)/);
  if (singleMatch) {
    return {
      action: 'allocate',
      allocations: [{
        goalName: singleMatch[2].trim(),
        amount: parseInt(singleMatch[1])
      }]
    };
  }
  
  // 解析「分配 3000 給買電腦，2000 給旅遊基金」
  const multiMatch = text.match(/分配\s*(.+)/);
  if (multiMatch) {
    // 解析多個分配
    const parts = multiMatch[1].split(/[，,]/);
    const allocations = parts.map(part => {
      const m = part.match(/(\d+)\s*給\s*(.+)/);
      return m ? { goalName: m[2].trim(), amount: parseInt(m[1]) } : null;
    }).filter(Boolean);
    
    if (allocations.length > 0) {
      return { action: 'allocate', allocations };
    }
  }
  
  // 解析確認
  if (text.match(/^(是|對|好|確認|ok|yes)$/i)) {
    return { action: 'confirm' };
  }
  
  // 解析取消
  if (text.match(/^(否|不|取消|no)$/i)) {
    return { action: 'cancel' };
  }
  
  // 解析純數字（在分配流程中）
  const numberMatch = text.match(/^(\d+)$/);
  if (numberMatch) {
    return { action: 'allocate', amount: parseInt(numberMatch[1]) };
  }
  
  return { action: 'unknown' };
}
```

**Step 2: 對話狀態管理**
```typescript
// lib/conversationState.ts
interface AllocationState {
  action: 'allocate' | 'confirm',
  goalId?: string,
  goalName?: string,
  amount?: number,
  allocations?: Array<{ goalId: string, goalName: string, amount: number }>,
  timestamp: number
}

const conversationStates = new Map<string, AllocationState>();

export function setAllocationState(userId: string, state: AllocationState) {
  conversationStates.set(userId, { ...state, timestamp: Date.now() });
}

export function getAllocationState(userId: string): AllocationState | null {
  const state = conversationStates.get(userId);
  if (!state) return null;
  
  // 清除過期狀態（5 分鐘）
  if (Date.now() - state.timestamp > 5 * 60 * 1000) {
    conversationStates.delete(userId);
    return null;
  }
  
  return state;
}

export function clearAllocationState(userId: string) {
  conversationStates.delete(userId);
}
```

**Step 3: Webhook 處理邏輯**
```typescript
// app/api/line/webhook/route.ts

// 處理文字訊息
if (event.type === 'message' && event.message.type === 'text') {
  const userText = event.message.text;
  const intent = parseAllocationIntent(userText);
  const state = getAllocationState(userId);
  
  // 如果有待確認的分配
  if (state?.action === 'confirm') {
    if (intent.action === 'confirm') {
      // 執行分配
      const result = await allocateSavings(userId, state.allocations || [{
        goalId: state.goalId!,
        amount: state.amount!
      }]);
      
      if (result.success) {
        await client.replyMessage(event.replyToken, {
          type: 'text',
          text: `✅ 分配成功！\n\n${formatAllocationResult(result)}`
        });
        clearAllocationState(userId);
      } else {
        await client.replyMessage(event.replyToken, {
          type: 'text',
          text: `❌ ${result.error}`
        });
        clearAllocationState(userId);
      }
    } else if (intent.action === 'cancel') {
      await client.replyMessage(event.replyToken, {
        type: 'text',
        text: '已取消分配'
      });
      clearAllocationState(userId);
    }
    return;
  }
  
  // 處理分配意圖
  if (intent.action === 'allocate') {
    if (intent.allocations) {
      // 多目標分配
      const goals = await getFinancialGoals(userId);
      const matchedAllocations = intent.allocations.map(alloc => {
        const goal = goals.find(g => g.goalName.includes(alloc.goalName) || alloc.goalName.includes(g.goalName));
        return goal ? { goalId: goal.id, goalName: goal.goalName, amount: alloc.amount } : null;
      }).filter(Boolean);
      
      if (matchedAllocations.length === 0) {
        await client.replyMessage(event.replyToken, {
          type: 'text',
          text: '❌ 找不到對應的目標，請確認目標名稱'
        });
        return;
      }
      
      // 驗證金額
      const summary = await calculateSavingsSummary(userId);
      const totalAmount = matchedAllocations.reduce((sum, a) => sum + a.amount, 0);
      
      if (totalAmount > summary.unallocatedSavings) {
        await client.replyMessage(event.replyToken, {
          type: 'text',
          text: `❌ 未分配儲蓄只有 NT$ ${summary.unallocatedSavings.toLocaleString()}，無法分配 NT$ ${totalAmount.toLocaleString()}`
        });
        return;
      }
      
      // 生成確認訊息
      const confirmText = `確認要分配：\n${matchedAllocations.map(a => `  • NT$ ${a.amount.toLocaleString()} 給「${a.goalName}」`).join('\n')}\n總計：NT$ ${totalAmount.toLocaleString()}`;
      
      await client.replyMessage(event.replyToken, {
        type: 'template',
        altText: '確認分配',
        template: {
          type: 'confirm',
          text: confirmText,
          actions: [
            { type: 'postback', label: '是', data: `confirm_allocate=yes&allocations=${JSON.stringify(matchedAllocations)}` },
            { type: 'postback', label: '否', data: 'confirm_allocate=no' }
          ]
        }
      });
      
      setAllocationState(userId, {
        action: 'confirm',
        allocations: matchedAllocations,
        timestamp: Date.now()
      });
    }
  }
}

// 處理 Postback 事件（如果保留口頭分配功能）
if (event.type === 'postback') {
  const data = event.postback.data;
  
  // 如果用戶選擇口頭分配（備選方案）
  if (data.startsWith('action=allocate&goalId=')) {
    const goalId = data.split('goalId=')[1];
    const goal = await getFinancialGoal(goalId, userId);
    const summary = await calculateSavingsSummary(userId);
    
    await client.replyMessage(event.replyToken, {
      type: 'text',
      text: `請輸入要分配給「${goal.goalName}」的金額\n\n目前未分配：NT$ ${summary.unallocatedSavings.toLocaleString()}`
    });
    
    setAllocationState(userId, {
      action: 'allocate',
      goalId: goal.id,
      goalName: goal.goalName,
      timestamp: Date.now()
    });
  }
  
  if (data.startsWith('confirm_allocate=')) {
    // 處理確認
    if (data.includes('yes')) {
      const state = getAllocationState(userId);
      if (state) {
        // 執行分配
        const result = await allocateSavings(userId, state.allocations || [{
          goalId: state.goalId!,
          amount: state.amount!
        }]);
        // ... 回覆結果
      }
    }
  }
}

// 注意：如果使用 LIFF 編輯，不需要 Postback 處理分配邏輯
// 分配邏輯在 LIFF 頁面中完成，完成後可以關閉 LIFF 並通知用戶
```

### 優化建議

1. **目標名稱匹配**：
   - 支援部分匹配（「買電腦」可以匹配「買電腦」）
   - 支援模糊匹配（「電腦」可以匹配「買電腦」）

2. **錯誤處理**：
   - 金額不足 → 提示並建議
   - 目標不存在 → 列出所有目標
   - 格式錯誤 → 提供範例

3. **狀態清理**：
   - 5 分鐘後自動清除對話狀態
   - 用戶說「取消」時清除狀態

