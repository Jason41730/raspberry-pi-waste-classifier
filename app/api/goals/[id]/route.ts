/**
 * 財務目標 API（單一目標操作）
 * 
 * PUT /api/goals/[id] - 更新財務目標
 * DELETE /api/goals/[id] - 刪除財務目標
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { updateFinancialGoal, deleteFinancialGoal } from '@/lib/goalsDb';

/**
 * PUT /api/goals/[id]
 * 更新財務目標
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const { id: goalId } = await params;
    const body = await request.json();
    
    const { goalName, targetAmount, currentSavedAmount, targetDate } = body;

    // 構建更新物件
    const updates: any = {};
    if (goalName !== undefined) updates.goalName = goalName;
    if (targetAmount !== undefined) {
      if (typeof targetAmount !== 'number' || targetAmount <= 0) {
        return NextResponse.json(
          { error: 'targetAmount 必須是大於 0 的數字' },
          { status: 400 }
        );
      }
      updates.targetAmount = targetAmount;
    }
    if (currentSavedAmount !== undefined) {
      if (typeof currentSavedAmount !== 'number' || currentSavedAmount < 0) {
        return NextResponse.json(
          { error: 'currentSavedAmount 必須是大於等於 0 的數字' },
          { status: 400 }
        );
      }
      updates.currentSavedAmount = currentSavedAmount;
    }
    if (targetDate !== undefined) {
      updates.targetDate = new Date(targetDate);
    }

    const goal = await updateFinancialGoal(goalId, userId, updates);

    if (!goal) {
      return NextResponse.json(
        { error: '目標不存在或無權限' },
        { status: 404 }
      );
    }

    return NextResponse.json(goal);
  } catch (error) {
    console.error('Error updating goal:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/goals/[id]
 * 刪除財務目標
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const { id: goalId } = await params;

    const success = await deleteFinancialGoal(goalId, userId);

    if (!success) {
      return NextResponse.json(
        { error: '目標不存在或無權限' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting goal:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}





