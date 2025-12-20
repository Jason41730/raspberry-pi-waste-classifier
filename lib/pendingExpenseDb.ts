import { getDb, COLLECTIONS } from './mongodb';
import type { PendingExpense } from '@/types';

/**
 * 儲存待記帳項目（圖片識別後，等待使用者補金額）
 */
export async function savePendingExpense(
  userId: string,
  data: Omit<PendingExpense, 'userId' | 'createdAt'>
): Promise<void> {
  const db = await getDb();
  await db.collection(COLLECTIONS.PENDING_EXPENSES).updateOne(
    { userId },
    {
      $set: {
        ...data,
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );
}

/**
 * 取得使用者的待記帳項目
 */
export async function getPendingExpense(
  userId: string
): Promise<PendingExpense | null> {
  const db = await getDb();
  const result = await db
    .collection(COLLECTIONS.PENDING_EXPENSES)
    .findOne({ userId });
  
  if (!result) return null;
  
  return {
    userId: result.userId as string,
    category: result.category as string | undefined,
    note: result.note as string | undefined,
    imageUrl: result.imageUrl as string | undefined,
    createdAt: result.createdAt as Date,
  };
}

/**
 * 清除使用者的待記帳項目
 */
export async function clearPendingExpense(userId: string): Promise<void> {
  const db = await getDb();
  await db.collection(COLLECTIONS.PENDING_EXPENSES).deleteOne({ userId });
}




