/**
 * 取得特定財務規劃 API
 * 
 * GET /api/llm/plan/[planId]
 * 根據 planId 取得特定的財務規劃
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb, COLLECTIONS } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import type { LLMPlan } from '@/types';
import { getRelatedUserIdsFromRequest } from '@/lib/apiAuth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ planId: string }> }
) {
  try {
    // 檢查認證（支援 NextAuth session 和 LIFF LINE user ID）
    const relatedUserIds = await getRelatedUserIdsFromRequest(request);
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

    // 查詢所有相關使用者的規劃
    const planDoc = await plansCollection.findOne({
      _id: new ObjectId(planId),
      userId: { $in: relatedUserIds }, // 支援使用者對應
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

