import { NextRequest, NextResponse } from 'next/server';
import { Client, validateSignature, WebhookEvent } from '@line/bot-sdk';
import { chat } from '@/lib/expenseAgent';
import { getWebUserIdFromLine } from '@/lib/userMapping';
import { getAccountRecords } from '@/lib/accountDb';
import { getFinancialGoals } from '@/lib/goalsDb';
import { deleteAccountRecord } from '@/lib/accountDb';
import { createRecordsCarousel, createGoalsCarousel } from '@/lib/lineCarousel';
import crypto from 'crypto';

// LINE Bot 設定 (Messaging API)
const channelAccessToken = process.env.LINE_MSG_CHANNEL_ACCESS_TOKEN;
const channelSecret = process.env.LINE_MSG_CHANNEL_SECRET;

if (!channelAccessToken || !channelSecret) {
  throw new Error('請設定 LINE_MSG_CHANNEL_ACCESS_TOKEN 和 LINE_MSG_CHANNEL_SECRET');
}

const client = new Client({
  channelAccessToken,
  channelSecret,
});

// LINE webhook handler
export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const signature = request.headers.get('x-line-signature');

    if (!signature) {
      return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
    }

    if (!channelSecret) {
      return NextResponse.json({ error: 'Channel secret not configured' }, { status: 500 });
    }

    // 驗證簽章
    const hash = crypto
      .createHmac('sha256', channelSecret)
      .update(body)
      .digest('base64');

    if (hash !== signature) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const events: WebhookEvent[] = JSON.parse(body).events;

    // 處理每個事件
    for (const event of events) {
      // 處理加好友事件（歡迎訊息）
      if (event.type === 'follow') {
        const userId = event.source.userId;
        
        if (!userId) {
          console.error('Missing user ID in follow event');
          continue;
        }

        try {
          console.log('New user followed:', userId);
          
          const welcomeMessage = `👋 歡迎加入 Planova！

我是您的智能記帳助理，可以幫您：
📝 快速記帳（例如：「午餐 150 元」）
📊 查詢收支記錄
🎯 設定財務目標
💡 獲得理財建議

試試看直接告訴我您的支出或收入吧！

例如：
• 「午餐 150 元」
• 「今天買了咖啡 80 元」
• 「收入 5000 元」`;

          await client.replyMessage(event.replyToken, {
            type: 'text',
            text: welcomeMessage,
          });
        } catch (error) {
          console.error('Error sending welcome message:', error);
        }
        continue;
      }

      // 處理 Postback 事件（按鈕點擊）
      if (event.type === 'postback') {
        const lineUserId = event.source.userId;
        const postbackData = event.postback.data;

        if (!lineUserId) {
          console.error('Missing user ID in postback event');
          continue;
        }

        try {
          // 解析 postback data（格式：action=delete&type=record&id=xxx）
          const params = new URLSearchParams(postbackData);
          const action = params.get('action');
          const type = params.get('type');
          const id = params.get('id');

          if (action === 'delete' && type === 'record' && id) {
            // 取得對應的 web_user_id
            const userId = await getWebUserIdFromLine(lineUserId);
            
            // 刪除記錄
            const deleted = await deleteAccountRecord(id, userId);
            
            if (deleted) {
              await client.replyMessage(event.replyToken, {
                type: 'text',
                text: '✅ 記錄已刪除',
              });
            } else {
              await client.replyMessage(event.replyToken, {
                type: 'text',
                text: '❌ 刪除失敗，記錄不存在或無權限',
              });
            }
          } else {
            await client.replyMessage(event.replyToken, {
              type: 'text',
              text: '❌ 無效的操作',
            });
          }
        } catch (error) {
          console.error('Error processing postback:', error);
          try {
            await client.replyMessage(event.replyToken, {
              type: 'text',
              text: '❌ 處理操作時發生錯誤',
            });
          } catch (replyError) {
            console.error('Failed to send error reply:', replyError);
          }
        }
        continue;
      }

      // 處理文字訊息
      if (event.type === 'message' && event.message.type === 'text') {
        const lineUserId = event.source.userId;
        const userText = event.message.text;

        if (!lineUserId) {
          console.error('Missing user ID');
          continue;
        }

        try {
          console.log('Processing message:', { lineUserId, userText });
          
          // 取得對應的 web_user_id（用於查詢資料庫）
          const userId = await getWebUserIdFromLine(lineUserId);
          
          // 處理 Rich Menu 觸發的快捷訊息
          if (userText === '記帳') {
            const replyText = `📝 記帳功能

請直接告訴我您的收支記錄，例如：
• 「午餐 150 元」
• 「今天買了咖啡 80 元」
• 「收入 5000 元」

我會自動幫您記錄！`;

            await client.replyMessage(event.replyToken, {
              type: 'text',
              text: replyText,
            });
          } else if (userText === '查詢記錄' || userText === '查詢紀錄' || userText === '查看記錄' || userText === '查看紀錄') {
            // 查詢最近 10 筆記錄
            const records = await getAccountRecords(userId, {
              limit: 10,
            });

            if (records.length === 0) {
              await client.replyMessage(event.replyToken, {
                type: 'text',
                text: '📭 目前還沒有任何記帳記錄\n\n試試看告訴我您的支出或收入吧！',
              });
            } else {
              // 建立 Carousel 訊息
              const carousel = createRecordsCarousel(records, userId);
              
              try {
                await client.replyMessage(event.replyToken, carousel);
              } catch (carouselError) {
                console.error('Error sending carousel, falling back to text:', carouselError);
                // 如果 Carousel 失敗，回退到文字訊息
                const recordsText = records
                  .slice(0, 5)
                  .map((r, i) => {
                    const typeLabel = r.type === 'expense' ? '支出' : '收入';
                    return `${i + 1}. ${typeLabel} ${r.amount} 元 - ${r.category || '未分類'} (${r.date})`;
                  })
                  .join('\n');
                
                await client.replyMessage(event.replyToken, {
                  type: 'text',
                  text: `📊 您的記帳記錄（最近 ${records.length} 筆）：\n\n${recordsText}\n\n點擊下方「開啟網頁版」查看完整記錄`,
                });
              }
            }
          } else if (userText === '查看目標' || userText === '我的目標' || userText === '目標列表') {
            // 查詢所有財務目標
            const goals = await getFinancialGoals(userId);

            if (goals.length === 0) {
              await client.replyMessage(event.replyToken, {
                type: 'text',
                text: '🎯 目前還沒有設定任何財務目標\n\n點擊下方「開啟網頁版」來設定您的第一個目標吧！',
              });
            } else {
              // 建立 Carousel 訊息
              const carousel = createGoalsCarousel(goals, userId);
              
              try {
                await client.replyMessage(event.replyToken, carousel);
              } catch (carouselError) {
                console.error('Error sending carousel, falling back to text:', carouselError);
                // 如果 Carousel 失敗，回退到文字訊息
                // 注意：replyToken 只能使用一次，如果第一次失敗，fallback 也會失敗
                // 但我們仍然嘗試，因為有些錯誤可能不是 token 相關的
                try {
                  const goalsText = goals
                    .slice(0, 5)
                    .map((g, i) => {
                      const progress = g.targetAmount > 0 
                        ? Math.round((g.currentSavedAmount / g.targetAmount) * 100) 
                        : 0;
                      return `${i + 1}. ${g.goalName} - ${progress}% (${g.currentSavedAmount}/${g.targetAmount})`;
                    })
                    .join('\n');
                  
                  await client.replyMessage(event.replyToken, {
                    type: 'text',
                    text: `🎯 您的財務目標（共 ${goals.length} 個）：\n\n${goalsText}\n\n點擊下方「開啟網頁版」查看完整目標`,
                  });
                } catch (fallbackError) {
                  console.error('Error sending fallback text message:', fallbackError);
                  // replyToken 已過期，無法再發送訊息
                }
              }
            }
          } else if (userText === '設定目標') {
            const replyText = `🎯 設定財務目標

您可以：
1. 點擊下方「開啟網頁版」按鈕，在網頁上設定目標
2. 或告訴我您的目標，例如：
   • 「目標：存 10 萬元買筆電」
   • 「目標：6 個月存 5 萬元」

我會幫您記錄並追蹤進度！`;

            await client.replyMessage(event.replyToken, {
              type: 'text',
              text: replyText,
            });
          } else if (userText === '財務規劃' || userText === '生成報告' || userText === '規劃報告') {
            const replyText = `📊 財務規劃功能

正在為您生成財務規劃報告...
請稍候，報告生成後會通知您。

或點擊下方「開啟網頁版」在網頁上查看完整報告：
• 查看詳細的財務分析
• 獲得個人化建議
• 追蹤目標達成進度`;

            await client.replyMessage(event.replyToken, {
              type: 'text',
              text: replyText,
            });
          } else if (userText === '儲蓄分配' || userText === '分配儲蓄') {
            const replyText = `💰 儲蓄分配功能

管理您的總儲蓄池並分配給不同目標。

點擊下方「開啟網頁版」進入儲蓄分配頁面：
• 查看總儲蓄池
• 分配儲蓄給目標
• 調整分配金額
• 追蹤分配進度`;

            await client.replyMessage(event.replyToken, {
              type: 'text',
              text: replyText,
            });
          } else {
            // 其他訊息使用 expense agent 處理
            const replyText = await chat(userText, lineUserId);
            
            await client.replyMessage(event.replyToken, {
              type: 'text',
              text: replyText,
            });
          }
        } catch (error) {
          console.error('Error processing message:', error);
          console.error('Error details:', JSON.stringify(error, null, 2));
          
          // 回覆錯誤訊息（不顯示技術細節給使用者）
          try {
            await client.replyMessage(event.replyToken, {
              type: 'text',
              text: `記帳系統目前有點問題，晚點再試試看 QQ`,
            });
          } catch (replyError) {
            console.error('Failed to send error reply:', replyError);
          }
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// 只允許 POST
export async function GET() {
  return NextResponse.json({ message: 'LINE Webhook endpoint' });
}

