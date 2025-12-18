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
  console.log('[addFinancialGoal] Entry with goal:', {
    userId: goal.userId,
    userIdType: typeof goal.userId,
    goalName: goal.goalName,
    targetAmount: goal.targetAmount,
  });
  
  const db = await getDb();
  const collection = db.collection(COLLECTIONS.FINANCIAL_GOALS);

  const now = new Date();
  
  // 參考記帳記錄的保存方式：直接創建對象，明確設置所有字段
  const goalDoc: any = {
    userId: goal.userId, // 確保 userId 是字符串
    goalName: goal.goalName,
    targetAmount: goal.targetAmount,
    currentSavedAmount: goal.currentSavedAmount,
    targetDate: goal.targetDate instanceof Date ? goal.targetDate : new Date(goal.targetDate),
    createdAt: now,
  };
  
  console.log('[addFinancialGoal] MongoDB document to insert:', {
    userId: goalDoc.userId,
    userIdType: typeof goalDoc.userId,
    goalName: goalDoc.goalName,
    targetDate: goalDoc.targetDate,
    fullDoc: JSON.stringify(goalDoc, null, 2),
  });

  try {
    const result = await collection.insertOne(goalDoc);
    console.log('[addFinancialGoal] Insert result:', {
      insertedId: result.insertedId?.toString(),
      acknowledged: result.acknowledged,
    });
    
    // 驗證目標是否真的保存了
    const verifyGoal = await collection.findOne({ _id: result.insertedId });
    console.log('[addFinancialGoal] Verification query result:', {
      found: !!verifyGoal,
      verifiedUserId: verifyGoal?.userId,
      verifiedUserIdType: typeof verifyGoal?.userId,
      goalName: verifyGoal?.goalName,
    });
    
    // 使用 fromMongoDB 轉換
    const savedGoal = fromMongoDB(verifyGoal!);
    console.log('[addFinancialGoal] Saved goal:', {
      id: savedGoal.id,
      userId: savedGoal.userId,
      userIdType: typeof savedGoal.userId,
      goalName: savedGoal.goalName,
    });
    
    return savedGoal;
  } catch (error) {
    console.error('[addFinancialGoal] Error inserting goal:', error);
    throw error;
  }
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

