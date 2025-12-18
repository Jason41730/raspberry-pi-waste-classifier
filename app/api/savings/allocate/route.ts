/**
 * 分配儲蓄 API
 * 
 * POST /api/savings/allocate - 分配儲蓄給目標
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { allocateSavings } from '@/lib/savingsAllocation';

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
    const { allocations } = body;

    // 驗證請求格式
    if (!Array.isArray(allocations) || allocations.length === 0) {
      return NextResponse.json(
        { error: 'allocations 必須是非空陣列' },
        { status: 400 }
      );
    }

    // 驗證每個分配項目
    for (const allocation of allocations) {
      if (!allocation.goalId || typeof allocation.goalId !== 'string') {
        return NextResponse.json(
          { error: '每個分配項目必須包含 goalId (string)' },
          { status: 400 }
        );
      }
      if (typeof allocation.amount !== 'number' || allocation.amount <= 0) {
        return NextResponse.json(
          { error: '每個分配項目的 amount 必須是大於 0 的數字' },
          { status: 400 }
        );
      }
    }

    // 執行分配
    const result = await allocateSavings(userId, allocations);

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
    console.error('Error allocating savings:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

