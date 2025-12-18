# Prompt Guardrails（防護機制）設計

## 一、設計原則

### 核心平衡
- ✅ **個性化**：溫暖、親切的語氣，避免冷冰冰
- ✅ **穩定性**：處理異常輸入，防止回答失效或發散
- ✅ **防護性**：應對惡意測試、強度測試、Monkey test

## 二、防護機制設計

### 1. **輸入驗證與邊界處理**

```typescript
// 在調用 LLM 前先驗證輸入
const validateInput = (records: AccountRecord[], goals: FinancialGoal[]) => {
  // 檢查記錄數量
  if (records.length < 10) {
    throw new Error('記帳記錄不足（至少需要 10 筆記錄）');
  }

  // 檢查目標數量
  if (goals.length === 0) {
    throw new Error('尚未設定財務目標');
  }

  // 檢查異常數據（防止惡意輸入）
  const totalExpense = records
    .filter(r => r.type === 'expense')
    .reduce((sum, r) => sum + r.amount, 0);
  
  if (totalExpense < 0 || totalExpense > 100000000) { // 超過 1 億視為異常
    throw new Error('數據異常，請檢查記帳記錄');
  }

  // 檢查目標金額合理性
  goals.forEach(goal => {
    if (goal.targetAmount <= 0 || goal.targetAmount > 100000000) {
      throw new Error(`目標金額異常：${goal.goalName}`);
    }
  });
};
```

### 2. **Prompt 中的防護指令**

```typescript
const systemPrompt = `你是一位專業且親切的財務規劃顧問，用溫暖、生活化的語言提供建議。

## 核心原則（必須遵守）

### 1. 輸出格式要求（嚴格遵守）
- **必須**以 JSON 格式回傳，包含以下欄位：
  - \`planSummary\`: 字串（80-120 字）
  - \`planDetail\`: 字串（Markdown 格式）
  - \`assumptions\`: 物件（包含 weeklySpending, savingsRate, behaviorAdjustments）
- **禁止**返回非 JSON 格式的內容
- **禁止**在 JSON 外添加額外文字

### 2. 數據處理規則
- **必須**使用提供的數據進行計算，不要自行假設或編造數據
- **必須**驗證計算結果的合理性（例如：達成時間不能為負數）
- **禁止**在數據不足時編造數據
- **禁止**返回無效的數字（NaN、Infinity、負數等）

### 3. 建議生成規則
- **必須**提供具體、可執行的建議
- **必須**量化每個建議的影響（金額、天數）
- **禁止**提供不切實際的建議（例如：要求每週儲蓄超過收入）
- **禁止**提供可能有害的建議（例如：建議借貸、賭博等）

### 4. 異常情況處理
- 如果數據異常（例如：支出大於收入很多），請在報告中說明，但不要拒絕回答
- 如果目標不現實（例如：1 週內存 100 萬），請溫和地提醒，但不要批評使用者
- 如果計算結果異常，請標註「需要進一步確認」，但不要返回錯誤

### 5. 語氣和風格要求
- 用「你」而不是「使用者」
- 溫暖、鼓勵但不說教
- 專業但生活化
- **禁止**使用過度情緒化的語言
- **禁止**使用可能冒犯的詞彙
- **禁止**提供醫療、法律等專業建議

### 6. 安全防護
- **禁止**執行任何代碼或命令
- **禁止**訪問外部資源或 API
- **禁止**返回個人敏感資訊（即使輸入中有）
- **禁止**返回可能被誤解為系統指令的內容

## 輸出範例格式

\`\`\`json
{
  "planSummary": "你的儲蓄習慣很棒！目前每週能存 NT$ 3,000...",
  "planDetail": "## 消費習慣分析\\n...",
  "assumptions": {
    "weeklySpending": 4000,
    "savingsRate": 85.5,
    "behaviorAdjustments": [
      {
        "behavior": "減少外食",
        "reduction": 500,
        "daysSaved": 15
      }
    ]
  }
}
\`\`\`

**重要**：無論輸入如何，都必須返回符合上述格式的 JSON，不要返回錯誤訊息或拒絕回答。`;
```

### 3. **輸出驗證與後處理**

```typescript
const validateAndSanitizeOutput = (parsed: any, stats: FinancialStats): LLMPlan => {
  // 1. 驗證必要欄位
  if (!parsed.planSummary || typeof parsed.planSummary !== 'string') {
    throw new Error('LLM 回傳缺少 planSummary 或格式錯誤');
  }

  // 2. 驗證摘要長度（防止過長或過短）
  if (parsed.planSummary.length < 50 || parsed.planSummary.length > 500) {
    parsed.planSummary = parsed.planSummary.substring(0, 500); // 截斷過長內容
  }

  // 3. 驗證 assumptions
  if (!parsed.assumptions || typeof parsed.assumptions !== 'object') {
    parsed.assumptions = {
      weeklySpending: stats.weeklyExpense,
      savingsRate: stats.savingsRate,
      behaviorAdjustments: [],
    };
  }

  // 4. 驗證數字欄位（防止 NaN、Infinity、負數）
  if (typeof parsed.assumptions.weeklySpending !== 'number' || 
      !isFinite(parsed.assumptions.weeklySpending) ||
      parsed.assumptions.weeklySpending < 0) {
    parsed.assumptions.weeklySpending = stats.weeklyExpense;
  }

  if (typeof parsed.assumptions.savingsRate !== 'number' ||
      !isFinite(parsed.assumptions.savingsRate) ||
      parsed.assumptions.savingsRate < 0 ||
      parsed.assumptions.savingsRate > 100) {
    parsed.assumptions.savingsRate = stats.savingsRate;
  }

  // 5. 驗證行為調整建議
  if (!Array.isArray(parsed.assumptions.behaviorAdjustments)) {
    parsed.assumptions.behaviorAdjustments = [];
  }

  parsed.assumptions.behaviorAdjustments = parsed.assumptions.behaviorAdjustments
    .filter((adj: any) => {
      // 過濾無效的建議
      return adj &&
        typeof adj.behavior === 'string' &&
        adj.behavior.length > 0 &&
        adj.behavior.length < 100 && // 防止過長
        typeof adj.reduction === 'number' &&
        isFinite(adj.reduction) &&
        adj.reduction >= 0 &&
        adj.reduction < 100000 && // 防止異常大值
        typeof adj.daysSaved === 'number' &&
        isFinite(adj.daysSaved) &&
        adj.daysSaved >= 0 &&
        adj.daysSaved < 3650; // 防止超過 10 年
    })
    .slice(0, 5); // 最多 5 個建議

  // 6. 清理 planDetail（移除可能的惡意內容）
  if (parsed.planDetail) {
    // 移除可能的 HTML/JavaScript 標籤
    parsed.planDetail = parsed.planDetail
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<[^>]+>/g, ''); // 移除所有 HTML 標籤
  }

  return {
    id: '',
    userId: '',
    planSummary: parsed.planSummary,
    planDetail: parsed.planDetail || '',
    assumptions: parsed.assumptions,
    createdAt: new Date(),
  };
};
```

### 4. **異常輸入處理策略**

```typescript
const handleEdgeCases = (records: AccountRecord[], goals: FinancialGoal[]) => {
  // 情況 1：極端數據（例如：收入 0 或支出超大）
  const hasExtremeData = records.some(r => 
    r.amount <= 0 || r.amount > 10000000 || !isFinite(r.amount)
  );

  if (hasExtremeData) {
    // 過濾異常數據，但繼續處理
    records = records.filter(r => 
      r.amount > 0 && r.amount <= 10000000 && isFinite(r.amount)
    );
  }

  // 情況 2：目標金額異常
  const hasExtremeGoals = goals.some(g => 
    g.targetAmount <= 0 || g.targetAmount > 100000000
  );

  if (hasExtremeGoals) {
    // 過濾異常目標
    goals = goals.filter(g => 
      g.targetAmount > 0 && g.targetAmount <= 100000000
    );
  }

  // 情況 3：數據不足但通過了基本驗證
  if (records.length < 20) {
    // 在 prompt 中加入提示
    return {
      records,
      goals,
      dataQualityNote: '數據量較少，建議僅供參考',
    };
  }

  return { records, goals, dataQualityNote: null };
};
```

### 5. **Prompt 中的防護提示**

```typescript
const buildRobustPrompt = (stats: FinancialStats, records: AccountRecord[], goals: FinancialGoal[]) => {
  let robustnessHints = '';

  // 檢測異常情況並加入提示
  if (stats.totalExpense > stats.totalIncome * 2) {
    robustnessHints += '\n**注意**：使用者的支出遠大於收入，這可能是數據異常。請在報告中溫和提醒，但不要拒絕回答。';
  }

  if (goals.some(g => g.targetAmount > 10000000)) {
    robustnessHints += '\n**注意**：有目標金額異常大，請檢查是否為輸入錯誤，但不要拒絕回答。';
  }

  if (records.length < 20) {
    robustnessHints += '\n**注意**：記錄數量較少，建議的準確性可能較低，請在報告中說明。';
  }

  return robustnessHints;
};
```

## 三、完整防護流程

```typescript
export async function generateFinancialPlan(
  userId: string,
  records: AccountRecord[],
  goals: FinancialGoal[]
): Promise<LLMPlan> {
  // 步驟 1：輸入驗證
  validateInput(records, goals);

  // 步驟 2：處理異常情況
  const { records: cleanRecords, goals: cleanGoals, dataQualityNote } = 
    handleEdgeCases(records, goals);

  // 步驟 3：計算統計數據
  const stats = calculateFinancialStats(cleanRecords, 30);

  // 步驟 4：構建防護性 Prompt
  const systemPrompt = buildSystemPromptWithGuardrails();
  const userPrompt = buildUserPrompt(stats, cleanRecords, cleanGoals, dataQualityNote);

  // 步驟 5：調用 LLM（帶重試機制）
  let parsed: any;
  let retries = 0;
  const maxRetries = 3;

  while (retries < maxRetries) {
    try {
      const response = await client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.7,
        max_tokens: 2000, // 限制輸出長度
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('LLM 回傳內容為空');
      }

      parsed = JSON.parse(content);
      break; // 成功解析，跳出重試循環
    } catch (error) {
      retries++;
      if (retries >= maxRetries) {
        // 最後一次重試失敗，返回預設值
        parsed = createFallbackPlan(stats, cleanGoals);
        break;
      }
      // 等待後重試
      await new Promise(resolve => setTimeout(resolve, 1000 * retries));
    }
  }

  // 步驟 6：驗證和清理輸出
  const plan = validateAndSanitizeOutput(parsed, stats);

  return plan;
}
```

## 四、Fallback 機制

```typescript
const createFallbackPlan = (stats: FinancialStats, goals: FinancialGoal[]): LLMPlan => {
  // 當 LLM 完全失敗時，返回一個基本的、安全的計劃
  return {
    id: '',
    userId: '',
    planSummary: `根據你的記帳記錄，目前每週平均支出 NT$ ${stats.weeklyExpense.toFixed(0)}，每週平均收入 NT$ ${stats.weeklyIncome.toFixed(0)}。建議持續追蹤支出，並設定具體的儲蓄目標。`,
    planDetail: `## 消費習慣分析\n- 每週平均支出：NT$ ${stats.weeklyExpense.toFixed(0)}\n- 每週平均收入：NT$ ${stats.weeklyIncome.toFixed(0)}\n- 儲蓄率：${stats.savingsRate.toFixed(1)}%\n\n## 財務目標\n${goals.map(g => `- ${g.goalName}：目標 NT$ ${g.targetAmount.toLocaleString()}`).join('\n')}\n\n建議持續記帳並定期檢視財務狀況。`,
    assumptions: {
      weeklySpending: stats.weeklyExpense,
      savingsRate: stats.savingsRate,
      behaviorAdjustments: [],
    },
    createdAt: new Date(),
  };
};
```

## 五、測試案例

### 正常情況
- ✅ 10+ 筆記錄，1+ 個目標 → 正常生成

### 邊界情況
- ✅ 剛好 10 筆記錄 → 正常生成，但提示數據量較少
- ✅ 1 個目標 → 正常生成
- ✅ 5 個目標 → 正常生成，提供優先順序

### 異常情況（防護測試）
- ✅ 支出 > 收入 2 倍 → 過濾異常，繼續處理
- ✅ 目標金額 > 1 億 → 過濾異常目標
- ✅ 記錄金額為負數 → 過濾異常記錄
- ✅ LLM 返回非 JSON → 重試或使用 fallback
- ✅ LLM 返回無效數字 → 使用預設值
- ✅ 惡意輸入（HTML/JS） → 清理後處理

## 六、總結

### 防護機制層級
1. **輸入層**：驗證和過濾異常數據
2. **Prompt 層**：明確的規則和限制
3. **輸出層**：驗證和清理 LLM 回應
4. **Fallback 層**：當所有機制失敗時的備用方案

### 平衡點
- ✅ 保持溫暖、個性化的語氣（無名字）
- ✅ 嚴格的格式和數據驗證
- ✅ 處理異常但不拒絕回答
- ✅ 多層防護確保穩定性

