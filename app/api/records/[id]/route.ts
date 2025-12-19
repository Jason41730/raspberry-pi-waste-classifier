/**
 * 單一記帳記錄 API
 * 
 * GET /api/records/[id] - 取得單一記錄
 * PUT /api/records/[id] - 更新記錄
 * DELETE /api/records/[id] - 刪除記錄
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  getAccountRecordById,
  updateAccountRecord,
  deleteAccountRecord,
  type AccountRecord,
} from '@/lib/accountDb';
import { auth } from '@/lib/auth';
import { getWebUserIdFromLine, getRelatedUserIds } from '@/lib/userMapping';
import { getDb, COLLECTIONS } from '@/lib/mongodb';

/**
 * 取得當前使用者 ID（從 NextAuth session 或 LIFF LINE user ID）
 */
async function getCurrentUserId(request: NextRequest): Promise<string | null> {
  // 先嘗試從 NextAuth session 取得
  const session = await auth();
  if (session?.user?.id) {
    return session.user.id;
  }

  // 如果沒有 session，嘗試從 header 中取得 LINE user ID（LIFF 環境）
  const lineUserId = request.headers.get('x-line-user-id');
  if (lineUserId) {
    try {
      return await getWebUserIdFromLine(lineUserId);
    } catch (error) {
      console.error('Error getting web user ID from LINE:', error);
      return null;
    }
  }

  return null;
}

/**
 * GET /api/records/[id]
 * 取得單一記帳記錄
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getCurrentUserId(request);
    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { id } = await params;
    
    // 取得所有相關的 user_id（支援使用者對應）
    const relatedUserIds = await getRelatedUserIds(userId);
    
    // 查詢所有相關使用者的記錄
    const db = await getDb();
    const collection = db.collection(COLLECTIONS.ACCOUNT_RECORDS);
    const { ObjectId } = await import('mongodb');
    
    const record = await collection.findOne({
      _id: new ObjectId(id),
      userId: { $in: relatedUserIds },
    });
    
    if (!record) {
      return NextResponse.json(
        { error: 'Record not found' },
        { status: 404 }
      );
    }
    
    // 轉換為 AccountRecord 格式
    const { fromMongoDB } = await import('@/lib/accountDb');
    const accountRecord = fromMongoDB(record);

    return NextResponse.json(accountRecord);
  } catch (error) {
    console.error('Error fetching record:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/records/[id]
 * 更新記帳記錄
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getCurrentUserId(request);
    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { id } = await params;
    const body = await request.json();
    const { type, amount, category, description, date, imageUrl } = body;

    // 驗證
    if (type && type !== 'income' && type !== 'expense') {
      return NextResponse.json(
        { error: 'Invalid type. Must be "income" or "expense"' },
        { status: 400 }
      );
    }

    if (amount !== undefined && amount <= 0) {
      return NextResponse.json(
        { error: 'Amount must be greater than 0' },
        { status: 400 }
      );
    }

    // 取得所有相關的 user_id（支援使用者對應）
    const relatedUserIds = await getRelatedUserIds(userId);
    
    // 查詢記錄是否存在（使用所有相關使用者 ID）
    const db = await getDb();
    const collection = db.collection(COLLECTIONS.ACCOUNT_RECORDS);
    const { ObjectId } = await import('mongodb');
    
    const existingRecord = await collection.findOne({
      _id: new ObjectId(id),
      userId: { $in: relatedUserIds },
    });
    
    if (!existingRecord) {
      return NextResponse.json(
        { error: 'Record not found' },
        { status: 404 }
      );
    }

    // 準備更新資料
    const updates: any = {};
    if (type) updates.type = type;
    if (amount !== undefined) updates.amount = amount;
    if (category !== undefined) updates.category = category;
    if (description !== undefined) updates.description = description;
    if (date) {
      updates.date = date;
      updates.ts = `${date}T12:00`; // 更新 ts
    }
    if (imageUrl !== undefined) updates.imageUrl = imageUrl;
    updates.updatedAt = new Date();

    // 更新記錄（使用原始記錄的 userId，確保更新正確的記錄）
    const result = await collection.findOneAndUpdate(
      { _id: new ObjectId(id), userId: existingRecord.userId },
      { $set: updates },
      { returnDocument: 'after' }
    );

    if (!result) {
      return NextResponse.json(
        { error: 'Failed to update record' },
        { status: 500 }
      );
    }

    // 轉換為 AccountRecord 格式
    const { fromMongoDB } = await import('@/lib/accountDb');
    const accountRecord = fromMongoDB(result);

    return NextResponse.json(accountRecord);
  } catch (error) {
    console.error('Error updating record:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/records/[id]
 * 刪除記帳記錄
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = await getCurrentUserId(request);
    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { id } = await params;
    
    // 取得所有相關的 user_id（支援使用者對應）
    const relatedUserIds = await getRelatedUserIds(userId);
    
    // 查詢記錄是否存在（使用所有相關使用者 ID）
    const db = await getDb();
    const collection = db.collection(COLLECTIONS.ACCOUNT_RECORDS);
    const { ObjectId } = await import('mongodb');
    
    const existingRecord = await collection.findOne({
      _id: new ObjectId(id),
      userId: { $in: relatedUserIds },
    });
    
    if (!existingRecord) {
      return NextResponse.json(
        { error: 'Record not found' },
        { status: 404 }
      );
    }

    // 刪除記錄（使用原始記錄的 userId）
    const result = await collection.deleteOne({
      _id: new ObjectId(id),
      userId: existingRecord.userId,
    });

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { error: 'Failed to delete record' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting record:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

