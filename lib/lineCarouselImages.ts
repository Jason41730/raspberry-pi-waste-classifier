/**
 * LINE Carousel 圖片生成工具
 * 
 * 使用 Emoji 和圖示來生成圖片
 * 支援 LLM 協助選擇 Emoji（可選）
 */

/**
 * 類別到 Emoji 的映射表
 */
const CATEGORY_EMOJI_MAP: Record<string, string> = {
  // 支出類別
  '飲食': '🍽️',
  '交通': '🚗',
  '娛樂': '🎮',
  '購物': '🛍️',
  '醫療': '🏥',
  '教育': '📚',
  '生活': '🏠',
  '服飾': '👕',
  '旅遊': '✈️',
  '通訊': '📱',
  '水電': '💡',
  '保險': '🛡️',
  
  // 收入類別
  '薪資': '💰',
  '投資': '📈',
  '獎金': '🎁',
  '其他收入': '💵',
  '兼職': '💼',
  '租金': '🏘️',
};

/**
 * 類型到 Emoji 的映射
 */
const TYPE_EMOJI_MAP: Record<string, string> = {
  'income': '💰',
  'expense': '💸',
};

/**
 * 預設圖片庫（財務相關主題）
 * 根據不同類別提供視覺差異
 */
const DEFAULT_IMAGES: string[] = [
  // 通用財務圖片
  'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=800&h=600&fit=crop', // 計算機/文件
  'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&h=600&fit=crop', // 圖表/分析
  'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&h=600&fit=crop', // 財務規劃
  'https://images.unsplash.com/photo-1553729459-efe14ef6055d?w=800&h=600&fit=crop', // 金錢/硬幣
  'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=800&h=600&fit=crop', // 儲蓄/目標
  'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&h=600&fit=crop', // 預算/規劃
];

/**
 * 根據 Emoji 選擇對應的預設圖片
 * 
 * 使用 Emoji 的 hash 值來選擇圖片，確保相同 Emoji 總是選擇同一張圖片
 * 這樣既保持了語義化邏輯，又提供了視覺差異
 */
function generateEmojiImageUrl(emoji: string): string {
  // 簡單的 hash 函數：將 Emoji 轉換為數字
  let hash = 0;
  for (let i = 0; i < emoji.length; i++) {
    const char = emoji.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  
  // 使用 hash 選擇圖片（確保是正數）
  const index = Math.abs(hash) % DEFAULT_IMAGES.length;
  return DEFAULT_IMAGES[index];
}

/**
 * 根據記帳記錄類型、類別生成圖片 URL
 * 
 * 流程：
 * 1. 優先使用上傳的圖片
 * 2. 使用映射表選擇 Emoji（如果類別在映射表中）
 * 3. 使用類型預設 Emoji
 * 4. 生成圖片 URL（目前使用預設圖片）
 */
export function getRecordImageUrl(record: {
  type: 'income' | 'expense';
  category?: string | null;
  imageUrl?: string | null;
}): string {
  // 如果有上傳的圖片，優先使用
  if (record.imageUrl) {
    return record.imageUrl;
  }

  // 根據類別選擇對應的 Emoji（使用映射表）
  let emoji = TYPE_EMOJI_MAP[record.type] || '💰';
  
  if (record.category && CATEGORY_EMOJI_MAP[record.category]) {
    emoji = CATEGORY_EMOJI_MAP[record.category];
  }

  // 生成圖片 URL（目前使用預設圖片）
  return generateEmojiImageUrl(emoji);
}

/**
 * 根據財務目標進度生成圖片 URL
 * 
 * 流程：
 * 1. 根據進度選擇對應的 Emoji（使用映射邏輯）
 * 2. 生成圖片 URL（目前使用預設圖片）
 */
export function getGoalImageUrl(goal: {
  progress: number;
  goalName: string;
}): string {
  const progress = goal.progress;
  
  // 根據進度選擇 Emoji（映射邏輯）
  let emoji = '🎯'; // 預設
  if (progress >= 100) {
    emoji = '🎉';
  } else if (progress >= 75) {
    emoji = '⭐';
  } else if (progress >= 50) {
    emoji = '🚀';
  } else if (progress >= 25) {
    emoji = '📊';
  }

  // 生成圖片 URL（目前使用預設圖片）
  // 未來可以根據 Emoji 生成對應的圖片
  return generateEmojiImageUrl(emoji);
}

/**
 * 使用 LLM 協助選擇 Emoji（可選功能）
 * 
 * 如果類別不在映射表中，可以使用 LLM 推薦合適的 Emoji
 * 這是一個可選的進階功能，需要 OPENAI_API_KEY
 * 
 * 使用方式：
 * - 手動呼叫此函數來擴充映射表
 * - 或整合到 getRecordImageUrl 中（如果遇到未知類別）
 */
export async function getEmojiWithLLM(
  category: string, 
  type: 'income' | 'expense'
): Promise<string> {
  // 如果已經在映射表中，直接返回
  if (CATEGORY_EMOJI_MAP[category]) {
    return CATEGORY_EMOJI_MAP[category];
  }

  // 使用 LLM 推薦 Emoji（需要 OpenAI API）
  try {
    const openaiApiKey = process.env.OPENAI_API_KEY;
    if (!openaiApiKey) {
      return TYPE_EMOJI_MAP[type] || '💰';
    }

    const { default: OpenAI } = await import('openai');
    const openai = new OpenAI({ apiKey: openaiApiKey });

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: '你是一個 Emoji 推薦助手。根據類別名稱，推薦一個最合適的 Emoji。只返回 Emoji，不要返回其他文字。',
        },
        {
          role: 'user',
          content: `類別：${category}，類型：${type === 'income' ? '收入' : '支出'}。請推薦一個最合適的 Emoji。`,
        },
      ],
      max_tokens: 10,
      temperature: 0.3,
    });

    const emoji = response.choices[0]?.message?.content?.trim() || TYPE_EMOJI_MAP[type] || '💰';
    
    // 快取這個映射（避免重複呼叫）
    if (emoji && emoji.length <= 2) { // 確保是有效的 Emoji
      CATEGORY_EMOJI_MAP[category] = emoji;
    }
    
    return emoji;
  } catch (error) {
    console.error('Error getting emoji from LLM:', error);
    return TYPE_EMOJI_MAP[type] || '💰';
  }
}
