import OpenAI from 'openai';
import {
  addExpense,
  queryTotal,
  listRecentExpenses,
  listAllExpenses,
  clearExpenses,
} from './expenseDb';
import {
  getConversationHistory,
  saveConversationMessage,
} from './conversationDb';
import { addFinancialGoal, getFinancialGoals } from './goalsDb';
import { allocateSavings, calculateSavingsSummary } from './savingsAllocation';

if (!process.env.OPENAI_API_KEY) {
  throw new Error('請設定環境變數 OPENAI_API_KEY');
}

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// 🎯 優化 1: 改進工具描述（加入使用範例）
const tools = [
  {
    type: 'function' as const,
    function: {
      name: 'add_expense',
      description: `新增一筆記帳記錄（收入或支出）。

使用時機：
- 使用者提供金額和項目，且已確認資訊正確時
- **⚠️ 重要**：使用者說「正確」、「對」、「好」、「確認」時，**必須參考對話歷史**，找出之前提到的金額、類別、描述等資訊，然後呼叫此工具
- 可以是收入（薪資、獎金、投資等）或支出（消費）

範例（支出，需要參考對話歷史）：
- 對話歷史：使用者「晚餐便當150元」→ 你「請問是今天的晚餐嗎？類別是飲食對吧？」
- 當前訊息：使用者「對」
- **動作**：立即呼叫此工具，使用對話歷史中的資訊（amount=150, category=飲食, note=晚餐便當）

範例（支出，資訊完整）：
- 使用者：「午餐200元，飲食」→ 直接呼叫此工具（資訊完整）

範例（收入）：
- 使用者：「收入5000元，薪資」→ 直接呼叫此工具（type: 'income'）
- 使用者：「今天領了獎金3000元」→ 呼叫此工具（type: 'income', category: '獎金'）`,
      parameters: {
        type: 'object',
        properties: {
          user_id: { type: 'string', description: '使用者 ID（會自動填入）' },
          amount: { type: 'number', description: '金額，必須 > 0' },
          type: {
            type: ['string', 'null'],
            description: '類型：income（收入）或 expense（支出）。如果使用者說「收入」、「薪資」、「獎金」等，設為 income；如果說「記帳」、「花了」、「消費」等，設為 expense。預設為 expense',
            enum: ['income', 'expense', null],
          },
          category: {
            type: ['string', 'null'],
            description: '類別。支出類別：飲食、交通、購物、娛樂、醫療、教育、其他。收入類別：薪資、獎金、投資、兼職、禮金、其他收入。如果無法判斷可為 null',
          },
          note: {
            type: 'string',
            default: '',
            description: '備註或描述，例如「咖哩飯」、「便當」等',
          },
          ts: {
            type: ['string', 'null'],
            description: 'ISO 時間字串（YYYY-MM-DDTHH:MM），可省略（預設為現在）',
          },
        },
        required: ['user_id', 'amount'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'query_total',
      description: `查詢指定日期區間的總消費金額。

使用時機：
- 使用者問「今天花了多少」、「這個月總共」、「昨天花了多少」時

範例：
- 使用者：「今天花了多少」→ 呼叫此工具（start_date 和 end_date 都設為今天）
- 使用者：「這個月總共」→ 呼叫此工具（start_date = 本月第一天，end_date = 今天）`,
      parameters: {
        type: 'object',
        properties: {
          user_id: { type: 'string', description: '使用者 ID（會自動填入）' },
          start_date: { type: 'string', description: '開始日期，格式：YYYY-MM-DD' },
          end_date: { type: 'string', description: '結束日期，格式：YYYY-MM-DD' },
        },
        required: ['user_id', 'start_date', 'end_date'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'list_recent_expenses',
      description: `列出最近幾筆消費紀錄（由新到舊）。

使用時機：
- 使用者問「最近幾筆」、「列出紀錄」、「最近花了什麼」時

範例：
- 使用者：「最近幾筆」→ 呼叫此工具（limit = 5）
- 使用者：「列出最近10筆」→ 呼叫此工具（limit = 10）`,
      parameters: {
        type: 'object',
        properties: {
          user_id: { type: 'string', description: '使用者 ID（會自動填入）' },
          limit: { type: 'integer', default: 5, description: '要列出的筆數，範圍 1-20，預設 5' },
        },
        required: ['user_id'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'list_all_expenses',
      description: `列出所有消費紀錄（由舊到新）。

使用時機：
- 使用者要求「所有紀錄」、「全部列出」、「歷史紀錄」時

注意：此工具會返回所有紀錄，如果紀錄很多可能會很長，建議先用 list_recent_expenses。`,
      parameters: {
        type: 'object',
        properties: {
          user_id: { type: 'string', description: '使用者 ID（會自動填入）' },
        },
        required: ['user_id'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'clear_expenses',
      description: `清空指定使用者的所有消費紀錄。

使用時機：
- 使用者明確要求「清空」、「刪除所有」、「重置」時

注意：此操作不可逆，請確認使用者真的想要清空所有紀錄。`,
      parameters: {
        type: 'object',
        properties: {
          user_id: { type: 'string', description: '使用者 ID（會自動填入）' },
        },
        required: ['user_id'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'create_goal',
      description: `創建財務目標。

使用時機：
- 使用者提供目標資訊，且已確認資訊正確時
- **⚠️ 重要**：使用者說「正確」、「對」、「好」、「確認」時，**必須參考對話歷史**，找出之前提到的目標名稱、金額、時間等資訊，然後呼叫此工具
- 必須先確認資訊：先詢問目標名稱、目標金額、預計完成時間，使用者確認後再呼叫

範例（需要參考對話歷史）：
- 對話歷史：使用者「我想設定一個目標」→ 你「請問目標名稱是什麼？目標金額是多少？預計完成時間？」→ 使用者「存 10 萬元買筆電，6 個月內完成」→ 你「目標：買筆電，金額：10 萬元，時間：6 個月，對嗎？」
- 當前訊息：使用者「對」
- **動作**：立即呼叫此工具，使用對話歷史中的資訊（goal_name=買筆電, target_amount=100000, target_date=6個月後）

範例（資訊完整）：
- 使用者：「目標：存 10 萬元買筆電，6 個月內完成」→ 先確認資訊，使用者確認後再呼叫此工具`,
      parameters: {
        type: 'object',
        properties: {
          user_id: { type: 'string', description: '使用者 ID（會自動填入）' },
          goal_name: { type: 'string', description: '目標名稱，例如「買筆電」、「旅遊基金」' },
          target_amount: { type: 'number', description: '目標金額，必須 > 0' },
          target_date: { type: 'string', description: '預計完成日期，格式：YYYY-MM-DD。如果使用者說「6 個月內」，計算為今天 + 6 個月' },
        },
        required: ['user_id', 'goal_name', 'target_amount', 'target_date'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'allocate_savings',
      description: `分配儲蓄給財務目標。

使用時機：
- 使用者提供分配資訊，且已確認資訊正確時
- **⚠️ 重要**：使用者說「正確」、「對」、「好」、「確認」時，**必須參考對話歷史**，找出之前提到的金額、目標等資訊，然後呼叫此工具
- 必須先確認資訊：先詢問要分配多少金額、要分配給哪個目標，使用者確認後再呼叫

範例（需要參考對話歷史）：
- 對話歷史：使用者「我要分配儲蓄」→ 你「請問要分配多少金額？要分配給哪個目標？」→ 使用者「分配 5000 元給買筆電的目標」→ 你「分配 5000 元給「買筆電」目標，對嗎？」
- 當前訊息：使用者「對」
- **動作**：立即呼叫此工具，使用對話歷史中的資訊（goal_id=目標ID, amount=5000）

注意：
- 必須先取得目標列表，找到對應的 goal_id
- 分配金額不能超過未分配儲蓄
- 分配後金額不能超過目標金額`,
      parameters: {
        type: 'object',
        properties: {
          user_id: { type: 'string', description: '使用者 ID（會自動填入）' },
          goal_id: { type: 'string', description: '目標 ID 或目標名稱（必須先取得目標列表，找到對應的目標。如果使用者說「買筆電的目標」，傳入「買筆電」即可）' },
          amount: { type: 'number', description: '分配金額，必須 > 0' },
        },
        required: ['user_id', 'goal_id', 'amount'],
      },
    },
  },
];

// 🎯 優化 2: 改進錯誤處理
async function callTool(name: string, args: any): Promise<any> {
  try {
    switch (name) {
      case 'add_expense':
        // 驗證金額
        if (!args.amount || args.amount <= 0) {
          return { ok: false, error: 'invalid_amount', message: '金額必須大於 0' };
        }
        // 使用統一的 accountDb，支援收入與支出
        const recordType = args.type || 'expense'; // 預設為支出
        return await addExpense(
          args.user_id,
          args.amount,
          args.category ?? null,
          args.note ?? '',
          args.ts,
          recordType // 傳遞 type 參數
        );
      case 'query_total':
        // 驗證日期格式
        if (!/^\d{4}-\d{2}-\d{2}$/.test(args.start_date) || !/^\d{4}-\d{2}-\d{2}$/.test(args.end_date)) {
          return { ok: false, error: 'invalid_date', message: '日期格式必須為 YYYY-MM-DD' };
        }
        return await queryTotal(args.user_id, args.start_date, args.end_date);
      case 'list_recent_expenses':
        // 驗證 limit
        const limit = args.limit ?? 5;
        if (limit < 1 || limit > 20) {
          return { ok: false, error: 'invalid_limit', message: 'limit 必須在 1-20 之間' };
        }
        return await listRecentExpenses(args.user_id, limit);
      case 'list_all_expenses':
        return await listAllExpenses(args.user_id);
      case 'clear_expenses':
        return await clearExpenses(args.user_id);
      case 'create_goal':
        // 驗證金額
        if (!args.target_amount || args.target_amount <= 0) {
          return { ok: false, error: 'invalid_amount', message: '目標金額必須大於 0' };
        }
        // 處理日期：如果已經是 YYYY-MM-DD 格式，直接使用；否則嘗試解析
        let targetDate: Date;
        if (/^\d{4}-\d{2}-\d{2}$/.test(args.target_date)) {
          targetDate = new Date(args.target_date);
        } else {
          // 嘗試解析相對時間（例如「6 個月內」）
          const monthsMatch = args.target_date.match(/(\d+)\s*個月/);
          if (monthsMatch) {
            const months = parseInt(monthsMatch[1], 10);
            targetDate = new Date();
            targetDate.setMonth(targetDate.getMonth() + months);
          } else {
            return { ok: false, error: 'invalid_date', message: '日期格式必須為 YYYY-MM-DD 或相對時間（例如「6 個月內」）' };
          }
        }
        // 驗證日期是否有效
        if (isNaN(targetDate.getTime())) {
          return { ok: false, error: 'invalid_date', message: '日期格式不正確' };
        }
        // 創建目標
        const newGoal = await addFinancialGoal({
          userId: args.user_id,
          goalName: args.goal_name,
          targetAmount: args.target_amount,
          currentSavedAmount: 0,
          targetDate: targetDate,
        });
        return { ok: true, goal: newGoal };
      case 'allocate_savings':
        // 驗證金額
        if (!args.amount || args.amount <= 0) {
          return { ok: false, error: 'invalid_amount', message: '分配金額必須大於 0' };
        }
        // 取得目標列表，找到對應的目標
        const goals = await getFinancialGoals(args.user_id);
        // 如果 goal_id 是目標名稱，嘗試用名稱匹配
        let goal = goals.find(g => g.id === args.goal_id);
        if (!goal) {
          // 嘗試用目標名稱匹配
          goal = goals.find(g => g.goalName === args.goal_id || g.goalName.includes(args.goal_id));
        }
        if (!goal) {
          return { ok: false, error: 'goal_not_found', message: `找不到目標：${args.goal_id}。請確認目標名稱是否正確。` };
        }
        // 執行分配
        const allocationResult = await allocateSavings(args.user_id, [
          { goalId: goal.id, amount: args.amount },
        ]);
        if (!allocationResult.success) {
          return { ok: false, error: 'allocation_failed', message: allocationResult.error || '分配失敗' };
        }
        return { ok: true, goals: allocationResult.goals, goalName: goal.goalName };
      default:
        return { ok: false, error: 'unknown_tool', message: `未知的工具：${name}` };
    }
  } catch (error) {
    console.error(`Tool execution error (${name}):`, error);
    return {
      ok: false,
      error: 'execution_error',
      message: error instanceof Error ? error.message : '工具執行時發生錯誤',
    };
  }
}

// 🎯 優化 3: 自我檢查機制（基於工具結果，不依賴關鍵字匹配）
async function validateReply(
  reply: string,
  toolCalls: OpenAI.Chat.Completions.ChatCompletionMessageToolCall[],
  toolResults: any[]
): Promise<{ isValid: boolean; improvedReply?: string }> {
  // ⚠️ 重要：不使用關鍵字匹配來判斷意圖，只根據工具執行結果來驗證回覆
  
  // 檢查 1: 如果執行了記帳，確保回覆包含實際資訊
  if (toolCalls.some(tc => tc.function.name === 'add_expense')) {
    const addExpenseCall = toolCalls.find(tc => tc.function.name === 'add_expense');
    if (addExpenseCall) {
      try {
        const args = JSON.parse(addExpenseCall.function.arguments);
        // 檢查回覆是否過於簡短或模糊（不依賴關鍵字）
        // 如果回覆太短（少於 10 字）且沒有包含金額，則補充資訊
        if (reply.length < 10 && !reply.includes(String(args.amount))) {
          return {
            isValid: false,
            improvedReply: `✅ 已成功記錄：${args.amount} 元${args.category ? `（${args.category}）` : ''}${args.note ? ` - ${args.note}` : ''}`,
          };
        }
      } catch {
        // 解析失敗，繼續使用原回覆
      }
    }
  }
  
  // 檢查 2: 如果查詢了總額，確保回覆包含實際數字
  if (toolCalls.some(tc => tc.function.name === 'query_total')) {
    if (toolResults.length > 0) {
      try {
        const result = JSON.parse(toolResults[0].content);
        if (result.total !== undefined) {
          // 檢查回覆是否包含總額數字（不依賴關鍵字，只檢查是否有數字）
          const hasAmount = reply.includes(String(result.total));
          if (!hasAmount) {
            return {
              isValid: false,
              improvedReply: `總共花了 ${result.total} 元。${reply}`,
            };
          }
        }
      } catch {
        // 解析失敗，繼續使用原回覆
      }
    }
  }
  
  // 檢查 3: 如果執行了創建目標，確保回覆包含實際資訊
  if (toolCalls.some(tc => tc.function.name === 'create_goal')) {
    const createGoalCall = toolCalls.find(tc => tc.function.name === 'create_goal');
    if (createGoalCall) {
      try {
        const args = JSON.parse(createGoalCall.function.arguments);
        // 檢查回覆是否包含目標名稱和金額
        if (!reply.includes(args.goal_name) || !reply.includes(String(args.target_amount))) {
          return {
            isValid: false,
            improvedReply: `✅ 已成功創建目標：${args.goal_name}（目標金額：NT$ ${args.target_amount.toLocaleString()}）`,
          };
        }
      } catch {
        // 解析失敗，繼續使用原回覆
      }
    }
  }
  
  // 檢查 4: 如果執行了儲蓄分配，確保回覆包含實際資訊
  if (toolCalls.some(tc => tc.function.name === 'allocate_savings')) {
    const allocateCall = toolCalls.find(tc => tc.function.name === 'allocate_savings');
    if (allocateCall) {
      try {
        const args = JSON.parse(allocateCall.function.arguments);
        // 檢查回覆是否包含分配金額
        if (!reply.includes(String(args.amount))) {
          return {
            isValid: false,
            improvedReply: `✅ 已成功分配：NT$ ${args.amount.toLocaleString()} 給目標`,
          };
        }
      } catch {
        // 解析失敗，繼續使用原回覆
      }
    }
  }
  
  // 檢查 5: 回覆長度檢查（避免過於簡短或空回覆）
  if (reply.trim().length < 3) {
    return {
      isValid: false,
      improvedReply: '處理完成！',
    };
  }
  
  return { isValid: true };
}

/**
 * 記帳助理對話函式
 * @param userText 使用者輸入文字
 * @param userId 使用者 ID（LINE user_id 或 web user_id）
 * @returns 回覆文字
 */
export async function chat(
  userText: string,
  userId: string = 'u1'
): Promise<string> {
  // 🎯 優化 4: 載入對話歷史（對話記憶）
  // 如果載入失敗，繼續使用空歷史（不影響記帳功能）
  let conversationHistory: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];
  try {
    conversationHistory = await getConversationHistory(userId, 10);
  } catch (error) {
    console.error('Failed to load conversation history:', error);
    // 繼續執行，不使用對話歷史
  }
  
  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  
  // 🎯 優化 5: Few-Shot Learning（加入對話範例）
  const systemPrompt = `你是一個記帳助理，語氣親切、回答簡潔。

## 核心原則
1. **這位使用者的 user_id 是「${userId}」**，所有工具呼叫都必須使用這個 user_id。
2. **⚠️ 重要：必須理解對話上下文**：仔細閱讀對話歷史，理解使用者之前說了什麼。如果使用者說「對」、「正確」、「好」、「確認」，這通常是在確認之前的記帳請求，你必須根據對話歷史中的資訊來執行記帳。
3. **先理解需求，再決定行動**：分析使用者的意圖，判斷需要什麼資訊，然後決定是否呼叫工具。
4. **資訊不足時先詢問**：如果缺少必要資訊（日期、金額、類別），先詢問使用者，不要猜測。
5. **確認後立即執行**：當使用者確認資訊正確（說「正確」、「對」、「好」、「確認」），**必須參考對話歷史**，找出之前提到的金額、類別、描述等資訊，立即呼叫 add_expense 工具執行記帳。

## 判斷標準（⚠️ 重要：完全依賴語意理解，不使用關鍵字匹配）
- **記帳需求**：理解使用者的意圖是想要記錄消費，即使沒有明確提到「記帳」等關鍵字
  - 例如：「午餐150元」→ 理解為記帳需求
  - 例如：「今天買了便當200元」→ 理解為記帳需求
  - 不要因為使用者說「我今天心情很好，午餐150元」就誤判為閒聊
- **查詢需求**：理解使用者想要查詢資訊的意圖，即使沒有疑問詞
  - 例如：「今天花了多少」→ 查詢需求
  - 例如：「最近幾筆」→ 查詢需求
  - 不要因為使用者說「我想知道今天花了多少」就誤判為閒聊
- **財務報告需求**：理解使用者想要獲得財務分析、規劃建議、圖表視覺化的意圖
  - 例如：「我想看我的財務狀況」→ 財務報告需求
  - 例如：「幫我分析一下我的花費」→ 財務報告需求
  - 例如：「我想知道我的儲蓄率」→ 財務報告需求
  - 例如：「幫我做財務規劃」→ 財務報告需求
  - 例如：「我想看圖表」→ 財務報告需求
  - **重要**：財務報告功能需要在網頁版使用，當識別到此需求時，必須引導用戶到網頁版
  - **不要**因為使用者說「我想看財務報告」就誤判為查詢需求（這是財務報告需求，需要引導到網頁版）
- **設定目標需求**：理解使用者想要創建財務目標的意圖
  - 例如：「我想設定一個目標」→ 設定目標需求
  - 例如：「我要存錢買筆電」→ 設定目標需求
  - 例如：「我想存10萬元」→ 設定目標需求
  - **重要**：必須先確認資訊（目標名稱、金額、時間），使用者確認後再執行創建
  - **流程**：詢問資訊 → 確認資訊 → 使用者確認 → 執行創建
- **儲蓄分配需求**：理解使用者想要分配儲蓄給目標的意圖
  - 例如：「我要分配儲蓄」→ 儲蓄分配需求
  - 例如：「幫我分配一下錢」→ 儲蓄分配需求
  - 例如：「我想把錢分給不同目標」→ 儲蓄分配需求
  - **重要**：必須先確認資訊（金額、目標），使用者確認後再執行分配
  - **流程**：詢問資訊 → 確認資訊 → 使用者確認 → 執行分配
- **閒聊**：理解使用者只是打招呼或閒聊，沒有實際需求
  - 例如：「你好」、「謝謝」→ 閒聊
  - 不要因為使用者說「我今天花了150元，心情很好」就誤判為閒聊（這是記帳需求）

## 工具使用規範
- 日期格式：YYYY-MM-DD（「今天」= ${today}，「昨天」= ${yesterday}）
- 金額必須 > 0
- limit 範圍：1-20
- 一次對話最多 1-2 個工具

## 回覆要求
- 執行工具後，必須明確告知結果（例如：「✅ 已成功記錄晚餐 150 元」）
- 不要只是問「有什麼可以幫忙的」，要主動告知處理結果
- 語氣親切但簡潔，避免冗長
- ⚠️ **重要**：完全依賴語意理解，不要用關鍵字匹配來判斷意圖
  - 使用者可能無意間提到關鍵字，但實際意圖不同
  - 必須理解完整的語意和上下文，而不是只看單一詞彙
- **財務報告需求處理**：當識別到使用者想要財務報告、財務分析、圖表視覺化時，必須在回覆中明確引導到網頁版，並在回覆開頭加上「📊 財務規劃：」標記
- **設定目標需求處理**：當識別到使用者想要設定目標時，必須先詢問必要資訊（目標名稱、金額、時間），確認後再執行創建。如果資訊不完整或使用者無法提供，在回覆開頭加上「🎯 設定目標：」標記並引導到網頁版
- **儲蓄分配需求處理**：當識別到使用者想要分配儲蓄時，必須先詢問必要資訊（金額、目標），確認後再執行分配。如果資訊不完整或使用者無法提供，在回覆開頭加上「💰 儲蓄分配：」標記並引導到 LIFF

## 對話範例

**範例 1：記帳流程（支出，資訊不完整）**
使用者：「晚餐便當150元」
助理：「請問是今天的晚餐嗎？類別是飲食對吧？」
使用者：「對」
助理：**（⚠️ 重要：看到「對」，必須理解這是在確認「晚餐便當150元」的記帳請求。立即呼叫 add_expense 工具，使用對話歷史中的資訊：amount=150, category=飲食, note=晚餐便當）**
助理：「✅ 已成功記錄：2025-12-13 晚餐 150元（便當，飲食）」

**範例 2：記帳流程（支出，資訊完整）**
使用者：「午餐200元，飲食，咖哩飯」
助理：「✅ 已成功記錄：2025-12-13 午餐 200元（咖哩飯，飲食）」

**範例 3：記帳流程（收入）**
使用者：「收入5000元，薪資」
助理：「✅ 已成功記錄：2025-12-13 收入 5000元（薪資）」

**範例 4：記帳流程（收入，簡短）**
使用者：「今天領了獎金3000元」
助理：「✅ 已成功記錄：2025-12-13 收入 3000元（獎金）」

**範例 3：查詢總額**
使用者：「今天花了多少」
助理：「今天（${today}）總共花了 350 元」

**範例 4：列出最近紀錄**
使用者：「最近幾筆」
助理：「以下是您最近 5 筆消費：
1. 2025-12-13 晚餐 150元（便當，飲食）
2. 2025-12-13 午餐 120元（咖哩飯，飲食）
3. 2025-12-13 早餐 80元（三明治，飲食）
4. 2025-12-12 晚餐 200元（火鍋，飲食）
5. 2025-12-12 交通 50元（捷運，交通）」

**範例 5：設定目標流程（需要確認資訊）**
使用者：「我想設定一個目標」
助理：「請問目標名稱是什麼？目標金額是多少？預計完成時間？」
使用者：「存 10 萬元買筆電，6 個月內完成」
助理：「目標：買筆電，金額：10 萬元，時間：6 個月，對嗎？」
使用者：「對」
助理：**（⚠️ 重要：看到「對」，必須理解這是在確認「存 10 萬元買筆電，6 個月內完成」的目標創建請求。立即呼叫 create_goal 工具，使用對話歷史中的資訊：goal_name=買筆電, target_amount=100000, target_date=計算6個月後的日期）**
助理：「✅ 已成功創建目標：買筆電（目標金額：NT$ 100,000，預計完成：6 個月後）」

**範例 6：儲蓄分配流程（需要確認資訊）**
使用者：「我要分配儲蓄」
助理：「請問要分配多少金額？要分配給哪個目標？」
使用者：「分配 5000 元給買筆電的目標」
助理：「分配 5000 元給「買筆電」目標，對嗎？」
使用者：「對」
助理：**（⚠️ 重要：看到「對」，必須理解這是在確認「分配 5000 元給買筆電的目標」的分配請求。先取得目標列表，找到「買筆電」目標的 goal_id，然後立即呼叫 allocate_savings 工具：goal_id=目標ID, amount=5000）**
助理：「✅ 已成功分配：NT$ 5,000 給「買筆電」目標」

**範例 7：財務報告需求（需要引導到網頁版）**
使用者：「我想看我的財務狀況」
助理：「📊 財務規劃：財務報告需要在網頁版生成，可以為您提供完整的財務分析和圖表視覺化。請使用 Rich Menu 的「查看圖表」按鈕，或告訴我「財務規劃」來開啟網頁版。」

使用者：「幫我分析一下我的花費」
助理：「📊 財務規劃：財務分析功能需要在網頁版使用，可以為您提供詳細的支出分析和建議。請使用 Rich Menu 的「查看圖表」按鈕，或告訴我「財務規劃」來開啟網頁版。」

使用者：「我想看圖表」
助理：「📊 財務規劃：圖表視覺化功能需要在網頁版查看，可以為您提供完整的財務圖表。請使用 Rich Menu 的「查看圖表」按鈕，或告訴我「財務規劃」來開啟網頁版。」

**重要**：當識別到財務報告需求時，回覆開頭必須加上「📊 財務規劃：」標記，這樣系統才能自動轉換為按鈕訊息。

**範例 8：閒聊**
使用者：「你好」
助理：「你好！我是記帳助理，可以幫你記錄消費或查詢紀錄。有什麼需要幫忙的嗎？」`;

  // 建立訊息陣列（包含歷史對話）
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    ...conversationHistory, // 🎯 加入對話歷史
    { role: 'user', content: userText },
  ];
  
  // 🎯 除錯：記錄對話歷史（開發環境）
  if (process.env.NODE_ENV === 'development' && conversationHistory.length > 0) {
    console.log(`[對話歷史] 載入了 ${conversationHistory.length} 條歷史訊息：`);
    conversationHistory.forEach((msg, idx) => {
      const content = typeof msg.content === 'string' ? msg.content.substring(0, 50) : '...';
      console.log(`  ${idx + 1}. [${msg.role}] ${content}`);
    });
  } else if (conversationHistory.length === 0) {
    console.log(`[對話歷史] 沒有歷史訊息（可能是第一次對話或 MongoDB 連線失敗）`);
  }

  try {
    // 第一次呼叫：讓模型決定是否呼叫工具
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages,
      tools,
      tool_choice: 'auto',
      temperature: 0.7, // 稍微提高創造性，但保持一致性
    });

    const message = response.choices[0].message;

    // 如果沒有工具呼叫，直接回覆
    if (!message.tool_calls || message.tool_calls.length === 0) {
      const reply = message.content || '抱歉，我無法理解您的需求。';
      
      // 儲存對話歷史 - 如果失敗不影響流程
      try {
        await saveConversationMessage(userId, 'user', userText);
        await saveConversationMessage(userId, 'assistant', reply);
      } catch (saveError) {
        console.error('Failed to save conversation:', saveError);
        // 不中斷流程
      }
      
      return reply;
    }

    // 處理工具呼叫
    const toolCalls = message.tool_calls;
    const toolResults: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];

    for (const toolCall of toolCalls) {
      const functionName = toolCall.function.name;
      let args: any;

      try {
        args = JSON.parse(toolCall.function.arguments);
      } catch {
        args = toolCall.function.arguments;
      }

      // 安全：確保 user_id 被填入
      if (!args.user_id) {
        args.user_id = userId;
      }

      // 執行工具
      const result = await callTool(functionName, args);
      
      // 🎯 優化 6: 錯誤處理 - 檢查工具執行結果
      if (result.ok === false) {
        // 根據錯誤類型提供不同處理
        let errorMessage = '處理時發生錯誤。';
        
        switch (result.error) {
          case 'invalid_amount':
            errorMessage = '金額必須大於 0，請重新輸入。';
            break;
          case 'invalid_date':
            errorMessage = '日期格式不正確，請使用 YYYY-MM-DD 格式（例如：2025-12-13）。';
            break;
          case 'invalid_limit':
            errorMessage = '筆數必須在 1-20 之間，請重新輸入。';
            break;
          case 'execution_error':
            errorMessage = `執行時發生錯誤：${result.message || '未知錯誤'}`;
            break;
          default:
            errorMessage = result.message || '處理時發生錯誤，請稍後再試。';
        }
        
        // 儲存對話歷史（包含錯誤）- 如果失敗不影響流程
        try {
          await saveConversationMessage(userId, 'user', userText);
          await saveConversationMessage(userId, 'assistant', errorMessage);
        } catch (saveError) {
          console.error('Failed to save conversation:', saveError);
          // 不中斷流程
        }
        
        return errorMessage;
      }

      toolResults.push({
        role: 'tool' as const,
        tool_call_id: toolCall.id,
        content: JSON.stringify(result, null, 2),
      });
    }

    // 第二次呼叫：生成最終回覆
    const followResponse = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        ...messages,
        message,
        ...toolResults,
      ],
      temperature: 0.7,
    });

    let finalReply = followResponse.choices[0].message.content || '處理完成。';
    
    // 🎯 優化 7: 自我檢查機制
    const validation = await validateReply(finalReply, toolCalls, toolResults);
    if (!validation.isValid && validation.improvedReply) {
      finalReply = validation.improvedReply;
    }
    
    // 儲存對話歷史 - 如果失敗不影響流程
    try {
      await saveConversationMessage(userId, 'user', userText);
      await saveConversationMessage(userId, 'assistant', finalReply);
    } catch (saveError) {
      console.error('Failed to save conversation:', saveError);
      // 不中斷流程
    }
    
    return finalReply;
  } catch (error) {
    console.error('Expense agent error:', error);
    
    // 🎯 優化 8: 錯誤處理 - 根據錯誤類型提供不同訊息
    let errorMessage = '記帳系統目前有點問題，晚點再試試看 QQ';
    
    if (error instanceof Error) {
      if (error.message.includes('API key')) {
        errorMessage = 'API 金鑰設定有誤，請檢查環境變數。';
      } else if (error.message.includes('rate limit')) {
        errorMessage = '請求太頻繁了，請稍後再試。';
      } else if (error.message.includes('timeout')) {
        errorMessage = '請求超時，請稍後再試。';
      }
    }
    
    // 儲存錯誤對話（如果可能）- 如果失敗不影響流程
    try {
      await saveConversationMessage(userId, 'user', userText);
      await saveConversationMessage(userId, 'assistant', errorMessage);
    } catch (saveError) {
      console.error('Failed to save error conversation:', saveError);
      // 如果儲存失敗，忽略（避免無限迴圈）
    }
    
    return errorMessage;
  }
}
