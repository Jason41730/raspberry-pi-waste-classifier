/**
 * 取得特定財務規劃 API
 * 
 * GET /api/llm/plan/[planId]
 * 根據 planId 取得特定的財務規劃
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getDb, COLLECTIONS } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import type { LLMPlan } from '@/types';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ planId: string }> }
) {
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
    const { planId } = await params;

    // 驗證 planId 格式
    if (!ObjectId.isValid(planId)) {
      return NextResponse.json(
        { error: 'Invalid plan ID' },
        { status: 400 }
      );
    }

    // 從 MongoDB 讀取特定規劃
    const db = await getDb();
    const plansCollection = db.collection(COLLECTIONS.LLM_PLANS);

    const planDoc = await plansCollection.findOne({
      _id: new ObjectId(planId),
      userId: userId, // 確保只能讀取自己的規劃
    });

    if (!planDoc) {
      return NextResponse.json(
        { error: 'Plan not found' },
        { status: 404 }
      );
    }

    const plan: LLMPlan = {
      id: planDoc._id.toString(),
      userId: planDoc.userId,
      planSummary: planDoc.planSummary,
      planDetail: planDoc.planDetail,
      assumptions: planDoc.assumptions,
      achievedGoals: planDoc.achievedGoals || [],
      createdAt: new Date(planDoc.createdAt),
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

