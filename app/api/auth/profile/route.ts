import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDb, COLLECTIONS } from '@/lib/mongodb';

/**
 * 更新使用者個人資料
 * PUT /api/auth/profile
 */
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { name, email } = await request.json();

    if (!name || !email) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const usersCollection = db.collection(COLLECTIONS.USERS);

    // 檢查 email 是否已被其他使用者使用
    const existingUser = await usersCollection.findOne({
      email,
      web_user_id: { $ne: session.user.id },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: '此電子郵件已被使用' },
        { status: 400 }
      );
    }

    // 更新使用者資料
    await usersCollection.updateOne(
      { web_user_id: session.user.id },
      {
        $set: {
          name,
          email,
          updatedAt: new Date(),
        },
      }
    );

    return NextResponse.json({
      success: true,
      message: '個人資料已更新',
    });
  } catch (error) {
    console.error('Profile update error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}






