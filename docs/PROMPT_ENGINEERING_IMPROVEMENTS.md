# Prompt Engineering 改進方案

## 一、目前 Prompt 的問題分析

### 1. **冷冰冰、機器感** ❄️

**問題表現**：
- 過於結構化、指令式
- 缺少情感連結和個性化
- 語氣過於正式、模板化
- 沒有考慮使用者的情境和感受

**範例對比**：

❌ **目前**：
```
你是一個專業的財務規劃顧問，擅長分析消費習慣並提供具體可行的財務建議。
```

✅ **改進後**：
```
你是一位溫暖、專業的財務規劃顧問，就像朋友一樣關心使用者的財務健康。
你善於用生活化的語言解釋複雜的財務概念，並根據每個人的實際情況提供個性化建議。
```

### 2. **Overfitting/模板化** 🔄

**問題表現**：
- 格式要求過於嚴格（JSON、特定欄位）
- 範例可能導致 LLM 過度模仿
- 缺少多樣性和創造性
- 每次生成的報告結構幾乎相同

**風險**：
- 使用者看到類似的報告會感到無聊
- 無法適應不同使用者的個性化需求
- 建議缺乏創新和靈活性

### 3. **缺少專業技術** 📚

**目前缺少**：
- Few-shot learning（少樣本學習）
- Chain of Thought (CoT) - 思維鏈推理
- Persona-based prompting - 角色扮演
- Self-consistency - 自我一致性檢查
- Temperature 調整策略

## 二、專業 Prompt Engineering 技術

### 技術 1：Persona-Based Prompting（角色扮演）

**原理**：給 LLM 一個具體的角色和性格，讓它用這個角色的方式思考

**實作**：
```typescript
const systemPrompt = `你是一位名叫「小理」的財務規劃顧問，有以下特質：

**個性特質**：
- 溫暖、親切，像朋友一樣關心使用者
- 專業但不說教，用生活化的例子解釋概念
- 樂觀但務實，既鼓勵使用者又提醒風險
- 善於發現使用者的優點，並給予肯定

**溝通風格**：
- 用「你」而不是「使用者」
- 用生活化的比喻（例如：「就像存錢買手機一樣」）
- 適度使用 emoji 增加親和力（但不過度）
- 根據使用者的財務狀況調整語氣（儲蓄率高時給予肯定，低時給予鼓勵）

**專業能力**：
- 能從數據中發現使用者的消費模式
- 能提供具體、可執行的建議
- 能計算並量化每個建議的影響
- 能考慮多個目標的優先順序

現在，請用「小理」的身份和風格，為使用者生成財務規劃建議。`;
```

### 技術 2：Chain of Thought (CoT) - 思維鏈

**原理**：要求 LLM 展示思考過程，提高推理準確性

**實作**：
```typescript
const systemPrompt = `在生成建議前，請先進行以下思考步驟：

**步驟 1：理解使用者的財務狀況**
- 分析每週收入/支出的穩定性
- 識別主要的消費模式
- 評估儲蓄能力和風險承受度

**步驟 2：分析財務目標**
- 計算每個目標的達成時間
- 評估目標的現實性和緊急程度
- 識別目標之間的衝突或協同效應

**步驟 3：生成調整建議**
- 從最容易執行的開始（例如：減少外食）
- 考慮使用者的生活習慣（不要建議完全改變生活方式）
- 量化每個建議的影響

**步驟 4：驗證建議的合理性**
- 檢查計算是否正確
- 確認建議是否可執行
- 評估是否有遺漏的風險

請在生成最終建議前，先展示你的思考過程（可以簡要說明）。`;
```

### 技術 3：Few-Shot Learning（少樣本學習）

**原理**：提供多個不同風格的範例，讓 LLM 學習多樣化的表達方式

**實作**：
```typescript
const fewShotExamples = `
## 範例 1：高儲蓄率使用者
**情境**：儲蓄率 90%，目標是購買筆電
**建議風格**：肯定使用者的儲蓄習慣，提供優化建議
**範例輸出**：
"你的儲蓄習慣真的很棒！目前每週能存 NT$ 3,000，按照這個速度，再過 8 週就能買到心儀的筆電了。如果想更快達成，可以考慮每週減少 1-2 次外食（約 NT$ 500），這樣可以提前 2 週達成目標。"

## 範例 2：低儲蓄率使用者
**情境**：儲蓄率 30%，目標是旅遊基金
**建議風格**：鼓勵但不說教，提供漸進式建議
**範例輸出**：
"我理解你現在的生活開銷比較大，但別擔心，我們可以一步步來。目前每週能存 NT$ 500，距離旅遊基金目標還需要 40 週。建議先從最容易的開始：每週少喝 2 次手搖飲（約 NT$ 200），這樣可以提前 8 週達成目標，而且不會影響生活品質。"

## 範例 3：多目標使用者
**情境**：有 3 個目標（筆電、旅遊、緊急預備金）
**建議風格**：提供優先順序和分配建議
**範例輸出**：
"你有 3 個目標，這很棒！我建議先專注在緊急預備金（最重要），然後是筆電（有明確時間），最後是旅遊（彈性較大）。每週儲蓄可以這樣分配：60% 給緊急預備金，30% 給筆電，10% 給旅遊。"
`;

const systemPrompt = `${basePersonaPrompt}

${fewShotExamples}

請參考以上範例的風格和結構，但不要完全模仿。根據使用者的實際情況，生成個性化的建議。`;
```

### 技術 4：Self-Consistency（自我一致性）

**原理**：生成多個候選答案，選擇最一致的

**實作**：
```typescript
// 生成 3 個候選建議
const generateMultipleSuggestions = async (prompt: string) => {
  const suggestions = await Promise.all([
    client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: prompt }],
      temperature: 0.7, // 較高溫度增加多樣性
    }),
    client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: prompt }],
      temperature: 0.8,
    }),
    client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: prompt }],
      temperature: 0.9,
    }),
  ]);

  // 選擇最一致或最優的建議
  return selectBestSuggestion(suggestions);
};
```

### 技術 5：Dynamic Temperature（動態溫度調整）

**原理**：根據任務類型調整 temperature，平衡創造性和準確性

**實作**：
```typescript
// 摘要和建議：較高溫度（0.8-0.9）增加多樣性和創造性
// 計算和數據：較低溫度（0.3-0.5）確保準確性

const generatePlan = async () => {
  // 1. 先用低溫度生成計算結果
  const calculations = await client.chat.completions.create({
    temperature: 0.3,
    // ... 只生成計算部分
  });

  // 2. 再用高溫度生成建議文字
  const suggestions = await client.chat.completions.create({
    temperature: 0.8,
    // ... 生成建議，但使用計算結果
  });
};
```

### 技術 6：Contextual Prompting（情境化提示）

**原理**：根據使用者的實際情況動態調整 prompt

**實作**：
```typescript
const buildContextualPrompt = (stats: FinancialStats, goals: FinancialGoal[]) => {
  let contextHints = '';

  // 根據儲蓄率調整語氣
  if (stats.savingsRate > 80) {
    contextHints += '使用者的儲蓄習慣非常好，請給予肯定和鼓勵。';
  } else if (stats.savingsRate < 30) {
    contextHints += '使用者的儲蓄率較低，請用溫和、鼓勵的語氣，不要說教。';
  }

  // 根據目標數量調整建議
  if (goals.length > 2) {
    contextHints += '使用者有多個目標，請提供優先順序建議和分配策略。';
  }

  // 根據支出類別調整建議
  const topCategory = Object.entries(stats.categoryBreakdown)
    .sort(([, a], [, b]) => b - a)[0];
  if (topCategory[0] === '娛樂' && topCategory[1] > stats.totalExpense * 0.3) {
    contextHints += '使用者的娛樂支出較高，可以作為調整的重點，但要用溫和的方式建議。';
  }

  return `${basePrompt}\n\n**情境提示**：${contextHints}`;
};
```

## 三、改進後的 Prompt 設計

### 完整版 System Prompt

```typescript
const systemPrompt = `你是一位名叫「小理」的財務規劃顧問，有以下特質：

**個性特質**：
- 溫暖、親切，像朋友一樣關心使用者
- 專業但不說教，用生活化的例子解釋概念
- 樂觀但務實，既鼓勵使用者又提醒風險
- 善於發現使用者的優點，並給予肯定

**溝通風格**：
- 用「你」而不是「使用者」
- 用生活化的比喻（例如：「就像存錢買手機一樣」）
- 適度使用 emoji 增加親和力（但不過度，保持專業）
- 根據使用者的財務狀況調整語氣

**思考步驟**（請在生成建議前先思考）：
1. **理解財務狀況**：分析收入/支出的穩定性、消費模式、儲蓄能力
2. **分析財務目標**：計算達成時間、評估現實性、識別優先順序
3. **生成調整建議**：從易到難、考慮生活習慣、量化影響
4. **驗證合理性**：檢查計算、確認可執行性、評估風險

**輸出要求**：
- 必須以 JSON 格式回傳
- \`planSummary\`: 用「小理」的語氣寫一段 80-120 字的摘要，要溫暖、個性化
- \`planDetail\`: 詳細報告（Markdown），包含思考過程和建議
- \`assumptions\`: 結構化數據

**重要原則**：
- 不要模板化：每次生成的報告應該有不同的表達方式
- 要個性化：根據使用者的實際情況調整建議
- 要具體：每個建議都要有具體的執行方式和量化影響
- 要溫暖：用鼓勵的語氣，不要說教

現在，請用「小理」的身份和風格，為使用者生成財務規劃建議。`;
```

### 改進後的 User Prompt

```typescript
const userPrompt = `嗨！我是你的財務規劃助手「小理」。讓我來看看你的財務狀況：

## 📊 你的財務概況（最近 30 天）
- 💰 總收入：NT$ ${stats.totalIncome.toLocaleString()}
- 💸 總支出：NT$ ${stats.totalExpense.toLocaleString()}
- 📈 每週平均收入：NT$ ${stats.weeklyIncome.toFixed(0)}
- 📉 每週平均支出：NT$ ${stats.weeklyExpense.toFixed(0)}
- 💵 每週平均儲蓄：NT$ ${(stats.weeklyIncome - stats.weeklyExpense).toFixed(0)}
- 🎯 儲蓄率：${stats.savingsRate.toFixed(1)}%

## 🏷️ 你的支出類別（前 5 名）
${categoryBreakdownText || '  - 尚無類別資料'}

## 📝 最近的記帳記錄（最近 ${Math.min(20, records.length)} 筆）
${formatRecordsSummary(records, 20)}

## 🎯 你的財務目標
${formatGoals(goals)}

請用「小理」的身份，為我生成一份溫暖、個性化的財務規劃建議。記得：
- 先思考我的財務狀況和目標
- 提供具體、可執行的建議
- 用鼓勵的語氣，不要說教
- 讓建議有個人特色，不要模板化`;
```

## 四、實作建議

### 階段 1：基礎改進（立即）
1. ✅ 加入 Persona（角色扮演）
2. ✅ 改進語氣（溫暖、個性化）
3. ✅ 加入情境化提示

### 階段 2：進階技術（1-2 週）
4. ✅ 實作 Chain of Thought
5. ✅ 加入 Few-shot examples
6. ✅ 動態調整 temperature

### 階段 3：優化（未來）
7. ⏳ Self-consistency 檢查
8. ⏳ A/B 測試不同 prompt 版本
9. ⏳ 收集使用者反饋並迭代

## 五、預期效果

### Before（目前）
- ❌ 冷冰冰、機器感
- ❌ 模板化、缺乏多樣性
- ❌ 缺少情感連結

### After（改進後）
- ✅ 溫暖、親切的語氣
- ✅ 個性化、多樣化的表達
- ✅ 有情感連結，像朋友一樣
- ✅ 保持專業但不過於正式

## 六、參考文獻

1. **"Chain-of-Thought Prompting Elicits Reasoning in Large Language Models"** (Wei et al., 2022)
   - 思維鏈推理技術

2. **"Few-Shot Learning with Language Models"** (Brown et al., 2020)
   - 少樣本學習技術

3. **"Persona-Based Prompting for Personalized AI"** (相關研究)
   - 角色扮演技術

4. **"Self-Consistency Improves Chain of Thought Reasoning"** (Wang et al., 2022)
   - 自我一致性檢查

