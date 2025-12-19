import { NextRequest, NextResponse } from 'next/server';
import { Client, validateSignature, WebhookEvent } from '@line/bot-sdk';
import { chat } from '@/lib/expenseAgent';
import { getWebUserIdFromLine, getRelatedUserIds } from '@/lib/userMapping';
import { getAccountRecords } from '@/lib/accountDb';
import { getFinancialGoals } from '@/lib/goalsDb';
import { deleteAccountRecord } from '@/lib/accountDb';
import { createRecordsCarousel, createGoalsCarousel, createSavingsAllocationCarousel, createPlanningCarousel } from '@/lib/lineCarousel';
import { generateFinancialPlan } from '@/lib/planGenerator';
import { calculateSavingsSummary } from '@/lib/savingsAllocation';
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
          } else if (userText === '財務規劃' || userText === '生成報告' || userText === '規劃報告') {
            // 同步生成財務規劃報告
            try {
              // 取得所有相關的 user_id（支援使用者對應）
              const relatedUserIds = await getRelatedUserIds(userId);
              
              // 取得記帳記錄（最近 90 天）
              const endDate = new Date();
              const startDate = new Date();
              startDate.setDate(startDate.getDate() - 90);
              
              // 查詢所有相關使用者的記錄
              const allRecords: any[] = [];
              for (const uid of relatedUserIds) {
                const records = await getAccountRecords(uid, {
                  startDate: startDate.toISOString().split('T')[0],
                  endDate: endDate.toISOString().split('T')[0],
                  limit: 1000,
                });
                allRecords.push(...records);
              }
              
              // 排序（由新到舊）
              const records = allRecords.sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime());

              // 取得財務目標
              const goals = await getFinancialGoals(userId);
              
              if (goals.length === 0) {
                await client.replyMessage(event.replyToken, {
                  type: 'text',
                  text: '🎯 尚未設定財務目標，請先建立財務目標後再生成規劃報告',
                });
                return;
              }

              // 生成規劃（同步，必須在 30 秒內完成）
              // 注意：generateFinancialPlan 不會自動保存，需要手動保存
              const plan = await generateFinancialPlan(userId, records, goals);

              // 保存到資料庫
              const { getDb, COLLECTIONS } = await import('@/lib/mongodb');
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
              const planId = result.insertedId.toString();

              // 建立 Carousel 訊息
              const carousel = createPlanningCarousel(plan, planId);
              
              try {
                await client.replyMessage(event.replyToken, carousel);
              } catch (carouselError) {
                console.error('Error sending carousel, falling back to text:', carouselError);
                // 如果 Carousel 失敗，回退到文字訊息
                const assumptions = plan.assumptions || {};
                const weeklySpending = assumptions.weeklySpending || 0;
                const savingsRate = assumptions.savingsRate || 0;
                const liffUrl = `https://liff.line.me/2008670030-uMRMPqNb/planning?planId=${planId}`;
                
                const fallbackText = `📊 財務規劃報告已生成\n\n每週支出：NT$ ${Math.round(weeklySpending).toLocaleString()}\n儲蓄率：${savingsRate.toFixed(1)}%\n\n點擊下方按鈕查看完整報告`;
                
                await client.replyMessage(event.replyToken, {
                  type: 'template',
                  altText: '財務規劃報告',
                  template: {
                    type: 'buttons',
                    title: '📊 財務規劃報告已生成',
                    text: fallbackText,
                    actions: [
                      {
                        type: 'uri',
                        label: '查看完整報告',
                        uri: liffUrl,
                      },
                    ],
                  },
                });
              }
            } catch (error) {
              console.error('Error generating financial plan:', error);
              
              // 錯誤處理
              let errorMessage = '報告生成失敗，請稍後再試';
              if (error instanceof Error) {
                if (error.message.includes('記帳記錄不足')) {
                  errorMessage = '記帳記錄不足，請先記錄一些收支後再生成規劃';
                } else if (error.message.includes('尚未設定財務目標')) {
                  errorMessage = '尚未設定財務目標，請先建立財務目標';
                } else if (error.message.includes('超時') || error.message.includes('timeout')) {
                  errorMessage = '報告生成超時，請稍後再試或點擊下方按鈕在網頁版查看';
                }
              }

              await client.replyMessage(event.replyToken, {
                type: 'template',
                altText: '財務規劃錯誤',
                template: {
                  type: 'buttons',
                  text: errorMessage,
                  actions: [
                    {
                      type: 'uri',
                      label: '開啟網頁版',
                      uri: `${process.env.NEXT_PUBLIC_BASE_URL 
                        || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://planova-smart-financial-planner.vercel.app')}/planning`,
                    },
                  ],
                },
              });
            }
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

