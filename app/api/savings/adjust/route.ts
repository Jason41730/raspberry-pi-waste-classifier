/**
 * 調整分配金額 API
 * 
 * POST /api/savings/adjust - 直接調整目標的已分配金額
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { adjustAllocation } from '@/lib/savingsAllocation';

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
    const { goalId, newAmount } = body;

    // 驗證請求格式
    if (!goalId || typeof goalId !== 'string') {
      return NextResponse.json(
        { error: 'goalId 必須是字串' },
        { status: 400 }
      );
    }

    if (typeof newAmount !== 'number' || newAmount < 0) {
      return NextResponse.json(
        { error: 'newAmount 必須是大於等於 0 的數字' },
        { status: 400 }
      );
    }

    // 執行調整
    const result = await adjustAllocation(userId, goalId, newAmount);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      goal: result.goal,
    });
  } catch (error) {
    console.error('Error adjusting allocation:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

