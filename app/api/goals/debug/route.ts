/**
 * 目標診斷 API
 * 
 * GET /api/goals/debug
 * 診斷目標查詢問題
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getFinancialGoals } from '@/lib/goalsDb';
import { getRelatedUserIds } from '@/lib/userMapping';
import { getDb, COLLECTIONS } from '@/lib/mongodb';

/**
 * GET /api/goals/debug
 * 診斷目標查詢問題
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
    
    // 取得所有相關的 user_id
    const relatedUserIds = await getRelatedUserIds(userId);
    
    // 查詢所有相關用戶的目標
    const allGoals: any[] = [];
    const goalsByUserId: Record<string, any[]> = {};
    
    for (const uid of relatedUserIds) {
      const goals = await getFinancialGoals(uid);
      goalsByUserId[uid] = goals.map(g => ({
        id: g.id,
        goalName: g.goalName,
        targetAmount: g.targetAmount,
        currentSavedAmount: g.currentSavedAmount,
        targetDate: g.targetDate,
        userId: g.userId,
        createdAt: g.createdAt,
      }));
      allGoals.push(...goals);
    }
    
    // 直接查詢 MongoDB 看看是否有目標
    const db = await getDb();
    const collection = db.collection(COLLECTIONS.FINANCIAL_GOALS);
    
    const directQuery = await collection
      .find({ userId })
      .toArray();
    
    const allGoalsInDb = await collection
      .find({})
      .limit(10)
      .toArray();

    return NextResponse.json({
      userId,
      relatedUserIds,
      goalsByUserId,
      totalGoalsFound: allGoals.length,
      directQueryCount: directQuery.length,
      directQueryGoals: directQuery.map((g: any) => ({
        id: g._id?.toString(),
        goalName: g.goalName,
        userId: g.userId,
        targetAmount: g.targetAmount,
      })),
      sampleGoalsInDb: allGoalsInDb.map((g: any) => ({
        id: g._id?.toString(),
        goalName: g.goalName,
        userId: g.userId,
        targetAmount: g.targetAmount,
      })),
    });
  } catch (error) {
    console.error('Error in debug endpoint:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}





