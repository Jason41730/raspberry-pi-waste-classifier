/**
 * 目標遷移 API
 * 
 * POST /api/goals/migrate
 * 將 localStorage 中的目標遷移到 MongoDB
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { addFinancialGoal } from '@/lib/goalsDb';

/**
 * POST /api/goals/migrate
 * 遷移目標（從前端傳入的目標列表）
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
    const { goals } = body;

    if (!Array.isArray(goals)) {
      return NextResponse.json(
        { error: 'Invalid goals format' },
        { status: 400 }
      );
    }

    const migratedGoals = [];
    const errors = [];

    for (const goal of goals) {
      try {
        // 驗證目標資料
        if (!goal.goalName || !goal.targetAmount || !goal.targetDate) {
          errors.push(`目標 "${goal.goalName || '未知'}" 缺少必填欄位`);
          continue;
        }

        // 檢查目標是否已存在（通過名稱和金額）
        // 這裡我們直接創建，因為去重邏輯在 GET /api/goals 中處理
        
        const newGoal = await addFinancialGoal({
          userId,
          goalName: goal.goalName,
          targetAmount: goal.targetAmount,
          currentSavedAmount: goal.currentSavedAmount || 0,
          targetDate: new Date(goal.targetDate),
        });

        migratedGoals.push(newGoal);
      } catch (error) {
        console.error(`Error migrating goal ${goal.goalName}:`, error);
        errors.push(`目標 "${goal.goalName}" 遷移失敗: ${error instanceof Error ? error.message : '未知錯誤'}`);
      }
    }

    return NextResponse.json({
      success: true,
      migrated: migratedGoals.length,
      total: goals.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error('Error migrating goals:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}





