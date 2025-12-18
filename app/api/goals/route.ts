/**
 * 財務目標 API
 * 
 * GET /api/goals - 取得使用者的所有財務目標
 * POST /api/goals - 新增財務目標
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getFinancialGoals, addFinancialGoal } from '@/lib/goalsDb';
import { getRelatedUserIds } from '@/lib/userMapping';
import type { FinancialGoal } from '@/types';

/**
 * GET /api/goals
 * 取得使用者的所有財務目標
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    
    // 取得所有相關的 user_id（支援使用者對應）
    const relatedUserIds = await getRelatedUserIds(userId);
    
    console.log('[Goals API] Debug:', {
      userId,
      relatedUserIds,
    });
    
    // 查詢所有相關用戶的目標
    const allGoals: FinancialGoal[] = [];
    for (const uid of relatedUserIds) {
      const goals = await getFinancialGoals(uid);
      console.log(`[Goals API] Found ${goals.length} goals for userId: ${uid}`);
      if (goals.length > 0) {
        console.log(`[Goals API] Goal details:`, goals.map(g => ({
          id: g.id,
          name: g.goalName,
          userId: g.userId,
        })));
      }
      allGoals.push(...goals);
    }
    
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
    
    // 按創建時間排序（最新的在前）
    goals.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return NextResponse.json(goals);
  } catch (error) {
    console.error('Error fetching goals:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/goals
 * 新增財務目標
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const body = await request.json();
    
    console.log('[Goals API] Creating goal with userId:', userId);
    console.log('[Goals API] Request body:', body);
    
    const { goalName, targetAmount, currentSavedAmount, targetDate } = body;

    // 驗證必填欄位
    if (!goalName || !targetAmount || targetDate === undefined) {
      return NextResponse.json(
        { error: '缺少必填欄位：goalName, targetAmount, targetDate' },
        { status: 400 }
      );
    }

    // 驗證數值
    if (typeof targetAmount !== 'number' || targetAmount <= 0) {
      return NextResponse.json(
        { error: 'targetAmount 必須是大於 0 的數字' },
        { status: 400 }
      );
    }

    const savedAmount = typeof currentSavedAmount === 'number' 
      ? Math.max(0, currentSavedAmount) 
      : 0;

    // 建立目標
    const goalData = {
      userId,
      goalName,
      targetAmount,
      currentSavedAmount: savedAmount,
      targetDate: new Date(targetDate),
    };
    
    console.log('[Goals API] Goal data to save:', goalData);
    
    const goal = await addFinancialGoal(goalData);
    
    console.log('[Goals API] Goal created successfully:', {
      id: goal.id,
      userId: goal.userId,
      goalName: goal.goalName,
    });

    return NextResponse.json(goal, { status: 201 });
  } catch (error) {
    console.error('Error creating goal:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

