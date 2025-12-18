/**
 * 重新分配儲蓄 API
 * 
 * POST /api/savings/reallocate - 從一個目標重新分配到另一個目標
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { reallocateSavings } from '@/lib/savingsAllocation';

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
    const { fromGoalId, toGoalId, amount } = body;

    // 驗證請求格式
    if (!fromGoalId || typeof fromGoalId !== 'string') {
      return NextResponse.json(
        { error: 'fromGoalId 必須是字串' },
        { status: 400 }
      );
    }

    if (!toGoalId || typeof toGoalId !== 'string') {
      return NextResponse.json(
        { error: 'toGoalId 必須是字串' },
        { status: 400 }
      );
    }

    if (typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json(
        { error: 'amount 必須是大於 0 的數字' },
        { status: 400 }
      );
    }

    // 執行重新分配
    const result = await reallocateSavings(userId, fromGoalId, toGoalId, amount);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      goals: result.goals,
    });
  } catch (error) {
    console.error('Error reallocating savings:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

