/**
 * 總儲蓄池摘要 API
 * 
 * GET /api/savings/summary - 取得總儲蓄池資訊
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getRelatedUserIds } from '@/lib/userMapping';
import { calculateSavingsSummary } from '@/lib/savingsAllocation';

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
    
    // 計算總儲蓄池摘要（使用主要 userId）
    const summary = await calculateSavingsSummary(userId);
    
    return NextResponse.json(summary);
  } catch (error) {
    console.error('Error fetching savings summary:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

