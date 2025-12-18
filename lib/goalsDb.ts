/**
 * 財務目標資料庫操作
 * 
 * 此模組提供財務目標的 CRUD 操作，統一儲存在 financialGoals collection
 */

import { getDb, COLLECTIONS } from './mongodb';
import { ObjectId } from 'mongodb';
import type { FinancialGoal } from '@/types';

/**
 * 從 MongoDB 文件轉換為 FinancialGoal
 */
function fromMongoDB(doc: any): FinancialGoal {
  return {
    id: doc._id?.toString() || '',
    userId: doc.userId,
    goalName: doc.goalName,
    targetAmount: doc.targetAmount,
    currentSavedAmount: doc.currentSavedAmount,
    targetDate: new Date(doc.targetDate),
    createdAt: new Date(doc.createdAt),
  };
}

/**
 * 轉換為 MongoDB 文件格式
 */
function toMongoDB(goal: Partial<FinancialGoal>): any {
  const { id, ...rest } = goal;
  const doc: any = { ...rest };
  
  if (id) {
    doc._id = new ObjectId(id);
  }
  
  return doc;
}

/**
 * 取得使用者的所有財務目標
 * 
 * @param userId - 使用者 ID
 * @returns 財務目標陣列
 */
export async function getFinancialGoals(userId: string): Promise<FinancialGoal[]> {
  console.log(`[getFinancialGoals] Entry with userId: ${userId} (type: ${typeof userId})`);
  try {
    const db = await getDb();
    console.log(`[getFinancialGoals] MongoDB connection successful, collection: ${COLLECTIONS.FINANCIAL_GOALS}`);
    const collection = db.collection(COLLECTIONS.FINANCIAL_GOALS);

    console.log(`[getFinancialGoals] Querying with: { userId: "${userId}" }`);
    const goals = await collection
      .find({ userId })
      .sort({ createdAt: -1 })
      .toArray();
    console.log(`[getFinancialGoals] Query result: ${goals.length} goals found`);
    if (goals.length > 0) {
      console.log(`[getFinancialGoals] Raw goals:`, goals.map((g: any) => ({
        _id: g._id?.toString(),
        userId: g.userId,
        userIdType: typeof g.userId,
        goalName: g.goalName,
      })));
    }

    const mappedGoals = goals.map(fromMongoDB);
    console.log(`[getFinancialGoals] Mapped goals count: ${mappedGoals.length}`);
    return mappedGoals;
  } catch (error) {
    console.error(`[getFinancialGoals] Error:`, error);
    throw error;
  }
}

/**
 * 取得單一財務目標
 * 
 * @param goalId - 目標 ID
 * @param userId - 使用者 ID（用於驗證）
 * @returns 財務目標，如果不存在則回傳 null
 */
export async function getFinancialGoal(
  goalId: string,
  userId: string
): Promise<FinancialGoal | null> {
  const db = await getDb();
  const collection = db.collection(COLLECTIONS.FINANCIAL_GOALS);

  const goal = await collection.findOne({
    _id: new ObjectId(goalId),
    userId,
  });

  return goal ? fromMongoDB(goal) : null;
}

/**
 * 新增財務目標
 * 
 * @param goal - 財務目標資料（不包含 id 和 createdAt）
 * @returns 新增的財務目標
 */
export async function addFinancialGoal(
  goal: Omit<FinancialGoal, 'id' | 'createdAt'>
): Promise<FinancialGoal> {
  const db = await getDb();
  const collection = db.collection(COLLECTIONS.FINANCIAL_GOALS);

  const now = new Date();
  
  // 與記帳記錄完全一致的保存方式：創建完整的 FinancialGoal 對象
  const newGoal: FinancialGoal = {
    userId: String(goal.userId), // 確保 userId 是字符串類型
    goalName: goal.goalName,
    targetAmount: goal.targetAmount,
    currentSavedAmount: goal.currentSavedAmount,
    targetDate: goal.targetDate instanceof Date ? goal.targetDate : new Date(goal.targetDate),
    id: '', // 將由 MongoDB 生成
    createdAt: now,
  };

  // 使用 toMongoDB 轉換（與記帳記錄一致）
  const result = await collection.insertOne(toMongoDB(newGoal));
  
  // 使用 fromMongoDB 轉換返回（與記帳記錄一致）
  return fromMongoDB({ ...newGoal, _id: result.insertedId });
}

/**
 * 更新財務目標
 * 
 * @param goalId - 目標 ID
 * @param userId - 使用者 ID（用於驗證）
 * @param updates - 要更新的欄位
 * @returns 更新後的財務目標，如果不存在則回傳 null
 */
export async function updateFinancialGoal(
  goalId: string,
  userId: string,
  updates: Partial<Omit<FinancialGoal, 'id' | 'userId' | 'createdAt'>>
): Promise<FinancialGoal | null> {
  const db = await getDb();
  const collection = db.collection(COLLECTIONS.FINANCIAL_GOALS);

  const updateDoc: any = {
    ...updates,
    updatedAt: new Date(),
  };

  // 處理 Date 物件
  if (updates.targetDate) {
    updateDoc.targetDate = updates.targetDate instanceof Date 
      ? updates.targetDate 
      : new Date(updates.targetDate);
  }

  const result = await collection.findOneAndUpdate(
    { _id: new ObjectId(goalId), userId },
    { $set: updateDoc },
    { returnDocument: 'after' }
  );

  return result ? fromMongoDB(result) : null;
}

/**
 * 刪除財務目標
 * 
 * @param goalId - 目標 ID
 * @param userId - 使用者 ID（用於驗證）
 * @returns 是否成功刪除
 */
export async function deleteFinancialGoal(
  goalId: string,
  userId: string
): Promise<boolean> {
  const db = await getDb();
  const collection = db.collection(COLLECTIONS.FINANCIAL_GOALS);

  const result = await collection.deleteOne({
    _id: new ObjectId(goalId),
    userId,
  });

  return result.deletedCount > 0;
}


