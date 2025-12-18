/**
 * 取消分配儲蓄 API
 * 
 * POST /api/savings/unallocate - 將已分配金額移回未分配池
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { unallocateSavings } from '@/lib/savingsAllocation';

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
    const { goalId, amount } = body;

    // 驗證請求格式
    if (!goalId || typeof goalId !== 'string') {
      return NextResponse.json(
        { error: 'goalId 必須是字串' },
        { status: 400 }
      );
    }

    if (amount !== undefined && (typeof amount !== 'number' || amount <= 0)) {
      return NextResponse.json(
        { error: 'amount 必須是大於 0 的數字（如果提供）' },
        { status: 400 }
      );
    }

    // 執行取消分配
    const result = await unallocateSavings(userId, goalId, amount);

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
    console.error('Error unallocating savings:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

