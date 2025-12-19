import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDb, COLLECTIONS } from '@/lib/mongodb';

/**
 * 刪除使用者帳號
 * DELETE /api/auth/delete-account
 */
export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const db = await getDb();
    const userId = session.user.id;

    // 刪除使用者資料
    const usersCollection = db.collection(COLLECTIONS.USERS);
    await usersCollection.deleteOne({ web_user_id: userId });

    // 刪除記帳記錄
    const recordsCollection = db.collection(COLLECTIONS.ACCOUNT_RECORDS);
    await recordsCollection.deleteMany({ userId });

    // 刪除財務目標
    const goalsCollection = db.collection(COLLECTIONS.FINANCIAL_GOALS);
    await goalsCollection.deleteMany({ userId });

    // 刪除 LLM 規劃
    const plansCollection = db.collection(COLLECTIONS.LLM_PLANS);
    await plansCollection.deleteMany({ userId });

    // 刪除使用者對應關係
    const mappingsCollection = db.collection(COLLECTIONS.USER_MAPPINGS);
    await mappingsCollection.deleteMany({ web_user_id: userId });

    // 刪除對話歷史（如果有的話）
    const conversationsCollection = db.collection(COLLECTIONS.CONVERSATIONS);
    await conversationsCollection.deleteMany({ user_id: userId });

    return NextResponse.json({
      success: true,
      message: '帳號已刪除',
    });
  } catch (error) {
    console.error('Delete account error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}






