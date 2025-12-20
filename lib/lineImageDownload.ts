import { Client } from '@line/bot-sdk';

if (!process.env.LINE_MSG_CHANNEL_ACCESS_TOKEN) {
  throw new Error('請設定環境變數 LINE_MSG_CHANNEL_ACCESS_TOKEN');
}

const client = new Client({
  channelAccessToken: process.env.LINE_MSG_CHANNEL_ACCESS_TOKEN,
});

/**
 * 從 LINE Content API 下載圖片
 * @param messageId LINE 訊息 ID
 * @returns 圖片的 Buffer
 */
export async function downloadLineImage(messageId: string): Promise<Buffer> {
  try {
    const stream = await client.getMessageContent(messageId);
    const chunks: Buffer[] = [];
    
    for await (const chunk of stream) {
      chunks.push(Buffer.from(chunk));
    }
    
    return Buffer.concat(chunks);
  } catch (error) {
    console.error('Error downloading LINE image:', error);
    throw new Error('無法下載 LINE 圖片');
  }
}




