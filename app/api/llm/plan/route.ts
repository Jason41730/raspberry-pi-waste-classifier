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
    console.log('[Financial Planning] Before querying goals:', {
      userId,
      relatedUserIds,
      relatedUserIdsCount: relatedUserIds.length,
    });
    
    const allGoals: FinancialGoal[] = [];
    const queryErrors: Array<{ userId: string; error: string }> = [];
    
    for (const uid of relatedUserIds) {
      console.log(`[Financial Planning] Querying goals for userId: ${uid} (type: ${typeof uid})`);
      try {
        const goals = await getFinancialGoals(uid);
        console.log(`[Financial Planning] Found ${goals.length} goals for userId: ${uid}`);
        if (goals.length > 0) {
          console.log(`[Financial Planning] Goal details for ${uid}:`, goals.map(g => ({
            id: g.id,
            name: g.goalName,
            targetAmount: g.targetAmount,
            userId: g.userId,
            userIdType: typeof g.userId,
          })));
        }
        allGoals.push(...goals);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.error(`[Financial Planning] Error querying goals for ${uid}:`, errorMsg);
        queryErrors.push({ userId: uid, error: errorMsg });
        // 繼續查詢其他用戶的目標，不中斷
      }
    }
    
    // 記錄查詢結果
    console.log('[Financial Planning] Goals query summary:', {
      totalGoalsFound: allGoals.length,
      queryErrors: queryErrors.length > 0 ? queryErrors : undefined,
    });
    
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
    const goals = Array.from(goalsMap.values());
    
    // 調試日誌
    console.log('[Financial Planning API] Debug info:', {
      userId,
      relatedUserIds,
      totalGoalsFound: allGoals.length,
      uniqueGoalsCount: goals.length,
      recordsCount: allRecords.length,
      goalDetails: goals.map(g => ({
        id: g.id,
        name: g.goalName,
        targetAmount: g.targetAmount,
        currentSaved: g.currentSavedAmount,
        userId: g.userId,
      })),
    });
    
    // 如果沒有目標，提供更詳細的錯誤信息
    if (goals.length === 0) {
      const debugInfo = {
        userId,
        relatedUserIds,
        allGoalsCount: allGoals.length,
        recordsCount: allRecords.length,
      };
      
      console.error('[Financial Planning] No goals found!', debugInfo);
      
      // 嘗試直接查詢一次，看看是否有目標
      let directGoals: FinancialGoal[] = [];
      try {
        directGoals = await getFinancialGoals(userId);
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
      
      // 返回詳細的錯誤信息給前端
      const errorResponse = {
        error: '尚未設定財務目標，請先建立財務目標',
        debug: {
          ...debugInfo,
          directGoalsCount: directGoals.length,
          queryErrors: queryErrors.length > 0 ? queryErrors : undefined,
          suggestion: directGoals.length > 0 
            ? '目標存在但 userId 不匹配，請檢查使用者對應設定'
            : '請前往目標頁面建立財務目標',
        },
      };
      
      console.error('[Financial Planning] Returning error response:', errorResponse);
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // 生成財務規劃
    const plan = await generateFinancialPlan(userId, allRecords, goals);

    // 儲存到 MongoDB
    const db = await getDb();
    const plansCollection = db.collection(COLLECTIONS.LLM_PLANS);

    const planDoc = {
      userId: plan.userId,
      planSummary: plan.planSummary,
      planDetail: plan.planDetail,
      assumptions: plan.assumptions,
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

