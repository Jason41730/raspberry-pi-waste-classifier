/**
 * 財務規劃 API
 * 
 * POST /api/llm/plan
 * 根據使用者的記帳記錄和財務目標，生成個人化的財務規劃建議
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getAccountRecords } from '@/lib/accountDb';
import { getFinancialGoals } from '@/lib/goalsDb';
import { generateFinancialPlan } from '@/lib/planGenerator';
import { getDb, COLLECTIONS } from '@/lib/mongodb';
import { getRelatedUserIds } from '@/lib/userMapping';
import { ObjectId } from 'mongodb';
import type { LLMPlan, FinancialGoal } from '@/types';

/**
 * POST /api/llm/plan
 * 生成財務規劃建議
 */
export async function POST(request: NextRequest) {
  try {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/7809b83f-61d0-434b-b0ec-e4f618169a71',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app/api/llm/plan/route.ts:22',message:'POST /api/llm/plan - Entry',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    // 檢查認證
    const session = await auth();
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/7809b83f-61d0-434b-b0ec-e4f618169a71',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app/api/llm/plan/route.ts:26',message:'Session check result',data:{hasSession:!!session,userId:session?.user?.id,userEmail:session?.user?.email},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/7809b83f-61d0-434b-b0ec-e4f618169a71',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app/api/llm/plan/route.ts:35',message:'UserId extracted',data:{userId,userIdType:typeof userId,userIdLength:userId?.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion

    // 解析請求體，獲取可選的 goalIds
    let selectedGoalIds: string[] | undefined;
    try {
      const body = await request.json().catch(() => ({}));
      if (body.goalIds && Array.isArray(body.goalIds)) {
        const filtered = body.goalIds.filter((id: any) => typeof id === 'string' && id.length > 0);
        if (filtered.length > 0) {
          selectedGoalIds = filtered;
          console.log(`[Financial Planning] Selected goal IDs: ${filtered.join(', ')}`);
        }
      }
    } catch (error) {
      // 如果請求體為空或解析失敗，使用所有目標（向後兼容）
      console.log('[Financial Planning] No goalIds in request body, using all goals');
    }

    // 取得所有相關的 user_id（支援使用者對應）
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/7809b83f-61d0-434b-b0ec-e4f618169a71',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app/api/llm/plan/route.ts:37',message:'Before getRelatedUserIds',data:{userId},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    const relatedUserIds = await getRelatedUserIds(userId);
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/7809b83f-61d0-434b-b0ec-e4f618169a71',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'app/api/llm/plan/route.ts:40',message:'After getRelatedUserIds',data:{relatedUserIds,count:relatedUserIds.length,ids:relatedUserIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion

    // 計算日期範圍（最近 90 天）
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 90);
    const startDateStr = startDate.toISOString().split('T')[0];
    const endDateStr = endDate.toISOString().split('T')[0];

    // 從 MongoDB 讀取記帳記錄（最近 90 天，包含所有相關 user_id）
    const allRecords: any[] = [];
    for (const uid of relatedUserIds) {
      const records = await getAccountRecords(uid, {
        startDate: startDateStr,
        endDate: endDateStr,
        limit: 1000, // 最多 1000 筆
      });
      allRecords.push(...records);
    }

    // 排序（由新到舊）
    allRecords.sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime());

    // 從 MongoDB 讀取財務目標（查詢所有相關 user_id 的目標）
    // 使用與目標 API 完全相同的查詢模式
    const allGoals: FinancialGoal[] = [];
    for (const uid of relatedUserIds) {
      try {
        const goals = await getFinancialGoals(uid);
        console.log(`[Financial Planning] Found ${goals.length} goals for userId: ${uid}`);
        allGoals.push(...goals);
      } catch (error) {
        console.error(`[Financial Planning] Error querying goals for userId ${uid}:`, error);
        // 繼續查詢其他用戶的目標，不中斷
      }
    }
    
    console.log(`[Financial Planning] Total goals found: ${allGoals.length} from ${relatedUserIds.length} user(s)`);
    console.log(`[Financial Planning] Related user IDs:`, relatedUserIds);
    console.log(`[Financial Planning] Current user ID:`, userId);
    
    // 去重（如果有多個相關用戶有相同目標）
    const goalsMap = new Map<string, FinancialGoal>();
    allGoals.forEach(goal => {
      const targetDate = goal.targetDate instanceof Date 
        ? goal.targetDate.getTime() 
        : new Date(goal.targetDate).getTime();
      const key = `${goal.goalName}-${goal.targetAmount}-${targetDate}`;
      if (!goalsMap.has(key)) {
        goalsMap.set(key, goal);
      }
    });
    let goals = Array.from(goalsMap.values());
    
    // 如果指定了 goalIds，只使用選定的目標
    if (selectedGoalIds && selectedGoalIds.length > 0) {
      const selectedGoals = goals.filter(goal => selectedGoalIds.includes(goal.id));
      if (selectedGoals.length === 0) {
        return NextResponse.json(
          { 
            error: '選定的目標不存在或無權限訪問',
            debug: {
              selectedGoalIds,
              availableGoalIds: goals.map(g => g.id),
            }
          },
          { status: 400 }
        );
      }
      goals = selectedGoals;
      console.log(`[Financial Planning] Filtered to ${goals.length} selected goals`);
    }
    
    console.log(`[Financial Planning] Unique goals after deduplication: ${goals.length}`);
    if (goals.length > 0) {
      console.log(`[Financial Planning] Goal details:`, goals.map(g => ({
        id: g.id,
        name: g.goalName,
        userId: g.userId,
        targetAmount: g.targetAmount,
      })));
    }
    
    // 如果沒有目標，返回錯誤
    if (goals.length === 0) {
      console.error('[Financial Planning] No goals found!', {
        userId,
        relatedUserIds,
        allGoalsCount: allGoals.length,
      });
      
      // 嘗試直接查詢一次，看看是否有目標
      try {
        const directGoals = await getFinancialGoals(userId);
        console.error('[Financial Planning] Direct query result:', {
          directGoalsCount: directGoals.length,
          directGoals: directGoals.map(g => ({
            id: g.id,
            name: g.goalName,
            userId: g.userId,
          })),
        });
      } catch (error) {
        console.error('[Financial Planning] Direct query failed:', error);
      }
      
      return NextResponse.json(
        { 
          error: '尚未設定財務目標，請先建立財務目標',
          debug: {
            userId,
            relatedUserIds,
            allGoalsCount: allGoals.length,
          }
        },
        { status: 400 }
      );
    }

    // 檢查是否有已達成的目標
    const achievedGoals = goals.filter(g => g.currentSavedAmount >= g.targetAmount);
    const unachievedGoals = goals.filter(g => g.currentSavedAmount < g.targetAmount);
    
    // 如果所有選定的目標都已達成，返回友好訊息
    if (achievedGoals.length > 0 && unachievedGoals.length === 0) {
      const goalNames = achievedGoals.map(g => g.goalName).join('、');
      return NextResponse.json(
        {
          error: `恭喜！您選定的目標（${goalNames}）已經達成目標囉！🎉`,
          achievedGoals: achievedGoals.map(g => ({
            id: g.id,
            name: g.goalName,
            currentAmount: g.currentSavedAmount,
            targetAmount: g.targetAmount,
          })),
        },
        { status: 200 }
      );
    }

    // 如果有部分目標已達成，只對未達成的目標進行規劃
    const goalsToPlan = unachievedGoals.length > 0 ? unachievedGoals : goals;

    // 生成財務規劃
    const plan = await generateFinancialPlan(userId, allRecords, goalsToPlan);

    // 如果有已達成的目標，將它們添加到 plan 中
    if (achievedGoals.length > 0) {
      plan.achievedGoals = achievedGoals.map(g => ({
        id: g.id,
        goalName: g.goalName,
        currentSavedAmount: g.currentSavedAmount,
        targetAmount: g.targetAmount,
      }));
    }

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

    return NextResponse.json(plan, { status: 201 });
  } catch (error) {
    console.error('Error generating financial plan:', error);
    
    // 處理特定錯誤
    if (error instanceof Error) {
      // 資料不足的錯誤
      if (error.message.includes('記帳記錄不足') || error.message.includes('尚未設定財務目標')) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 }
        );
      }
      
      // LLM 相關錯誤
      if (error.message.includes('LLM') || error.message.includes('回傳')) {
        return NextResponse.json(
          { error: '生成財務規劃時發生錯誤，請稍後再試' },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/llm/plan
 * 取得最新的財務規劃
 */
export async function GET(request: NextRequest) {
  try {
    // 檢查認證
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = session.user.id;

    // 從 MongoDB 讀取最新的規劃
    const db = await getDb();
    const plansCollection = db.collection(COLLECTIONS.LLM_PLANS);

    const latestPlan = await plansCollection
      .findOne(
        { userId },
        { sort: { createdAt: -1 } }
      );

    if (!latestPlan) {
      return NextResponse.json(
        { error: 'No plan found' },
        { status: 404 }
      );
    }

    const plan: LLMPlan = {
      id: latestPlan._id.toString(),
      userId: latestPlan.userId,
      planSummary: latestPlan.planSummary,
      planDetail: latestPlan.planDetail,
      assumptions: latestPlan.assumptions,
      achievedGoals: latestPlan.achievedGoals || [],
      createdAt: new Date(latestPlan.createdAt),
    };

    return NextResponse.json(plan);
  } catch (error) {
    console.error('Error fetching financial plan:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

