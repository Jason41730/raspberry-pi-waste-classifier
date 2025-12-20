import { NextRequest, NextResponse } from 'next/server';
import { Client, validateSignature, WebhookEvent } from '@line/bot-sdk';
import { chat } from '@/lib/expenseAgent';
import { getWebUserIdFromLine, getRelatedUserIds } from '@/lib/userMapping';
import { getAccountRecords } from '@/lib/accountDb';
import { getFinancialGoals } from '@/lib/goalsDb';
import { deleteAccountRecord } from '@/lib/accountDb';
import { createRecordsCarousel, createGoalsCarousel, createSavingsAllocationCarousel } from '@/lib/lineCarousel';
// import { generateFinancialPlan } from '@/lib/planGenerator'; // 已移除：不再在 LINE Bot 中生成財務報告
import { calculateSavingsSummary } from '@/lib/savingsAllocation';
import { downloadLineImage } from '@/lib/lineImageDownload';
import { uploadBufferToCloudinary } from '@/lib/cloudinaryUpload';
import { savePendingExpense, getPendingExpense, clearPendingExpense } from '@/lib/pendingExpenseDb';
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

      // 處理圖片訊息（實驗性功能，由環境變數控制）
      if (
        process.env.EXPERIMENTAL_OCR === '1' &&
        event.type === 'message' &&
        event.message.type === 'image'
      ) {
        const lineUserId = event.source.userId;
        const messageId = event.message.id;

        if (!lineUserId || !messageId) {
          console.error('Missing user ID or message ID in image event');
          continue;
        }

        try {
          console.log('Processing image message:', { lineUserId, messageId });

          // 取得對應的 web_user_id
          const userId = await getWebUserIdFromLine(lineUserId);

          // 1. 從 LINE Content API 下載圖片
          const imageBuffer = await downloadLineImage(messageId);

          // 2. 上傳到 Cloudinary
          const imageUrl = await uploadBufferToCloudinary(imageBuffer);

          // 3. 呼叫 OCR v2 API
          const baseUrl = process.env.NEXT_PUBLIC_BASE_URL 
            || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
          
          const ocrResponse = await fetch(`${baseUrl}/api/upload/ocr-v2`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageUrl }),
          });

          if (!ocrResponse.ok) {
            throw new Error('OCR API 呼叫失敗');
          }

          const ocrResult = await ocrResponse.json();
          
          // 驗證 OCR 結果格式
          if (!ocrResult.success || !ocrResult.guess) {
            throw new Error('OCR API 回傳格式錯誤');
          }
          
          const guess = ocrResult.guess;

          // 4. 根據識別結果決定流程
          if (guess.kind === 'receipt' && guess.amount) {
            // 收據且抓到總額：直接記帳
            const note = guess.note || '收據識別';
            const dateStr = guess.date ? `，日期 ${guess.date}` : '';
            const replyText = await chat(
              `幫我記一筆 ${guess.category || '其他'} ${guess.amount} 元，備註 ${note}${dateStr}`,
              userId
            );
            
            await client.replyMessage(event.replyToken, {
              type: 'text',
              text: replyText,
            });
          } else {
            // 物品照/抓不到金額：先存 pending，等使用者回金額
            await savePendingExpense(userId, {
              category: guess.category,
              note: guess.note || guess.itemName,
              imageUrl,
            });

            const itemName = guess.itemName || '物品';
            const category = guess.category || '未分類';
            
            await client.replyMessage(event.replyToken, {
              type: 'text',
              text: `我看起來是：${itemName}\n建議分類：${category}\n請回覆金額（例如：35），我就幫你記帳。`,
            });
          }
        } catch (error) {
          console.error('Error processing image:', error);
          try {
            await client.replyMessage(event.replyToken, {
              type: 'text',
              text: '❌ 圖片辨識目前有點問題，晚點再試試看 QQ',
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
        const userText = event.message.text.trim();

        if (!lineUserId) {
          console.error('Missing user ID');
          continue;
        }

        try {
          console.log('Processing message:', { lineUserId, userText });
          
          // 取得對應的 web_user_id（用於查詢資料庫）
          const userId = await getWebUserIdFromLine(lineUserId);

          // 檢查是否有 pending expense（實驗性功能）
          if (process.env.EXPERIMENTAL_OCR === '1') {
            const pending = await getPendingExpense(userId);
            
            if (pending) {
              // 取消 pending
              if (userText.toLowerCase() === '取消' || userText.toLowerCase() === 'cancel') {
                await clearPendingExpense(userId);
                await client.replyMessage(event.replyToken, {
                  type: 'text',
                  text: '已取消上一張照片的待記帳項目。',
                });
                continue;
              }
              
              // 提取金額
              const amountMatch = userText.match(/(\d+(?:\.\d+)?)/);
              if (amountMatch) {
                const amount = parseFloat(amountMatch[1]);
                const replyText = await chat(
                  `幫我記一筆 ${pending.category || '其他'} ${amount} 元，備註 ${pending.note || ''}`,
                  userId
                );
                await clearPendingExpense(userId);
                await client.replyMessage(event.replyToken, {
                  type: 'text',
                  text: replyText,
                });
                continue;
              } else {
                await client.replyMessage(event.replyToken, {
                  type: 'text',
                  text: '我已辨識上一張照片，請直接回覆金額（例如：35）。',
                });
                continue;
              }
            }
          }
          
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
            // 取得所有相關的 user_id（支援使用者對應）
            const relatedUserIds = await getRelatedUserIds(userId);
            
            // 查詢所有相關使用者的記錄
            const allRecords: any[] = [];
            for (const uid of relatedUserIds) {
              const records = await getAccountRecords(uid, {
                limit: 10,
              });
              allRecords.push(...records);
            }
            
            // 排序（由新到舊）並限制筆數
            const records = allRecords
              .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime())
              .slice(0, 10);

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
            // 取得所有相關的 user_id（支援使用者對應）
            const relatedUserIds = await getRelatedUserIds(userId);
            
            // 查詢所有相關使用者的目標
            const allGoals: any[] = [];
            for (const uid of relatedUserIds) {
              const goals = await getFinancialGoals(uid);
              allGoals.push(...goals);
            }
            
            // 去重並排序（根據建立時間，由新到舊）
            const goalsMap = new Map();
            allGoals.forEach(goal => {
              if (!goalsMap.has(goal.id)) {
                goalsMap.set(goal.id, goal);
              }
            });
            const goals = Array.from(goalsMap.values())
              .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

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
          } else if (userText === '財務規劃' || userText === '查看圖表' || userText === '生成圖表' || userText === '生成報告' || userText === '規劃報告') {
            // 不再在 LINE Bot 中生成財務報告，改為引導用戶到網頁版
            // 「查看詳情」按鈕應該指向 LIFF URL，讓用戶在 LINE 內開啟網頁版
            const liffUrl = `https://liff.line.me/2008670030-uMRMPqNb/planning`;
            
            await client.replyMessage(event.replyToken, {
              type: 'template',
              altText: '生成圖表',
              template: {
                type: 'buttons',
                title: '📊 生成圖表',
                text: '財務規劃報告需要在網頁版生成，點擊下方按鈕前往：',
                actions: [
                  {
                    type: 'uri',
                    label: '查看詳情',
                    uri: liffUrl,
                  },
                ],
              },
            });
          } else if (userText === '儲蓄分配' || userText === '分配儲蓄') {
            // 取得所有相關的 user_id（支援使用者對應）
            const relatedUserIds = await getRelatedUserIds(userId);
            
            // 顯示儲蓄分配 Carousel
            try {
              // 計算所有相關使用者的儲蓄摘要（使用主要 userId）
              const summary = await calculateSavingsSummary(userId);
              
              if (summary.goals.length === 0) {
                await client.replyMessage(event.replyToken, {
                  type: 'text',
                  text: '🎯 尚未設定財務目標，請先建立財務目標後再進行儲蓄分配',
                });
                return;
              }
              
              const carousel = createSavingsAllocationCarousel(summary, userId);
              
              try {
                await client.replyMessage(event.replyToken, carousel);
              } catch (carouselError) {
                console.error('Error sending carousel, falling back to text:', carouselError);
                // 如果 Carousel 失敗，回退到文字訊息
                const summaryText = `💰 總儲蓄：NT$ ${summary.totalSavings.toLocaleString()}\n已分配：NT$ ${summary.allocatedSavings.toLocaleString()}\n未分配：NT$ ${summary.unallocatedSavings.toLocaleString()}`;
                
                await client.replyMessage(event.replyToken, {
                  type: 'text',
                  text: `📊 儲蓄分配狀況：\n\n${summaryText}\n\n點擊下方「開啟網頁版」查看完整分配`,
                });
              }
            } catch (error) {
              console.error('Error getting savings allocation:', error);
              await client.replyMessage(event.replyToken, {
                type: 'text',
                text: '載入儲蓄分配資訊失敗，請稍後再試',
              });
            }
          } else {
            // 其他訊息使用 expense agent 處理
            const replyText = await chat(userText, lineUserId);
            
            // 檢查是否為財務報告需求（LLM 會在回覆開頭加上「📊 財務規劃：」標記）
            if (replyText.startsWith('📊 財務規劃：') || replyText.startsWith('📊 財務規劃') || replyText.includes('財務報告需要在網頁版') || replyText.includes('網頁版生成')) {
              // 轉換為按鈕訊息，提供更好的 UX
              // 「查看詳情」按鈕應該指向 LIFF URL，讓用戶在 LINE 內開啟網頁版
              const liffUrl = `https://liff.line.me/2008670030-uMRMPqNb/planning`;
              
              await client.replyMessage(event.replyToken, {
                type: 'template',
                altText: '生成圖表',
                template: {
                  type: 'buttons',
                  title: '📊 生成圖表',
                  text: '財務規劃報告需要在網頁版生成，可以為您提供完整的財務分析和圖表視覺化。',
                  actions: [
                    {
                      type: 'uri',
                      label: '查看詳情',
                      uri: liffUrl,
                    },
                  ],
                },
              });
            } else if (replyText.startsWith('🎯 設定目標：') || replyText.startsWith('🎯 設定目標')) {
              // 設定目標需求（資訊不完整，需要引導到網頁版）
              const baseUrl = process.env.NEXT_PUBLIC_BASE_URL 
                || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://planova-smart-financial-planner.vercel.app');
              // 「開啟網頁版」按鈕應該指向 LINE Login 端點，讓用戶登入後自動進入服務
              const webUrl = `${baseUrl}/api/line/login`;
              
              await client.replyMessage(event.replyToken, {
                type: 'template',
                altText: '設定目標',
                template: {
                  type: 'buttons',
                  title: '🎯 設定目標',
                  text: '設定財務目標需要在網頁版完成，可以為您提供更完整的設定選項。',
                  actions: [
                    {
                      type: 'uri',
                      label: '開啟網頁版',
                      uri: webUrl,
                    },
                  ],
                },
              });
            } else if (replyText.startsWith('💰 儲蓄分配：') || replyText.startsWith('💰 儲蓄分配')) {
              // 儲蓄分配需求（資訊不完整，需要引導到 LIFF）
              const liffUrl = `https://liff.line.me/2008670030-uMRMPqNb/savings`;
              
              await client.replyMessage(event.replyToken, {
                type: 'template',
                altText: '儲蓄分配',
                template: {
                  type: 'buttons',
                  title: '💰 儲蓄分配',
                  text: '儲蓄分配需要在網頁版完成，可以為您提供更完整的分配選項。',
                  actions: [
                    {
                      type: 'uri',
                      label: '開啟分配頁面',
                      uri: liffUrl,
                    },
                  ],
                },
              });
            } else {
              // 一般回覆（包含成功創建目標或分配儲蓄的回覆）
              await client.replyMessage(event.replyToken, {
                type: 'text',
                text: replyText,
              });
            }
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

