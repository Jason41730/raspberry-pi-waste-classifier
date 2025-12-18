/**
 * 管理員測試資料生成 API
 * 
 * POST /api/admin/generate-test-data
 * 為當前使用者生成測試用的記帳記錄
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { addAccountRecord } from '@/lib/accountDb';
import { getDb, COLLECTIONS } from '@/lib/mongodb';
import { isAdmin } from '@/lib/admin';
import { getRelatedUserIds } from '@/lib/userMapping';

// 測試資料範本
const TEST_EXPENSES = [
  { category: '飲食', description: '早餐', amount: 80 },
  { category: '飲食', description: '午餐便當', amount: 120 },
  { category: '飲食', description: '晚餐', amount: 200 },
  { category: '飲食', description: '手搖飲', amount: 65 },
  { category: '交通', description: '捷運', amount: 50 },
  { category: '交通', description: '計程車', amount: 150 },
  { category: '購物', description: '生活用品', amount: 350 },
  { category: '購物', description: '衣服', amount: 800 },
  { category: '娛樂', description: '電影', amount: 280 },
  { category: '娛樂', description: 'KTV', amount: 500 },
  { category: '醫療', description: '看診', amount: 200 },
  { category: '其他', description: '雜項', amount: 100 },
];

const TEST_INCOMES = [
  { category: '薪資', description: '月薪', amount: 50000 },
  { category: '獎金', description: '績效獎金', amount: 10000 },
  { category: '投資', description: '股票獲利', amount: 5000 },
  { category: '其他', description: '兼職', amount: 3000 },
];

/**
 * POST /api/admin/generate-test-data
 * 生成測試資料
 */
export async function POST(request: NextRequest) {
  try {
    // 檢查認證
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // 檢查是否為管理員
    const currentUserId = session.user.id;
    
    // 取得 LINE user_id（從 session 或透過 userMapping 查詢）
    let lineUserId = (session.user as any).lineUserId;
    
    if (!lineUserId) {
      const db = await getDb();
      const mappingsCollection = db.collection(COLLECTIONS.USER_MAPPINGS);
      const mapping = await mappingsCollection.findOne({
        web_user_id: currentUserId,
      });
      lineUserId = mapping?.line_user_id;
    }

    if (!lineUserId || !isAdmin(lineUserId)) {
      console.error('Admin check failed:', {
        currentUserId: currentUserId,
        lineUserId: lineUserId,
        isAdmin: lineUserId ? isAdmin(lineUserId) : false,
      });
      return NextResponse.json(
        { error: 'Forbidden: Admin access required. Please ensure your LINE user_id is in ADMIN_USER_IDS.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { count = 15, userId } = body;

    // 取得所有相關的 user_id（支援使用者對應）
    const relatedUserIds = await getRelatedUserIds(session.user.id);
    
    // 使用指定的 userId 或第一個相關的 user_id（優先使用 LINE user_id）
    let targetUserId = userId;
    if (!targetUserId) {
      // 優先使用 LINE user_id，如果沒有則使用 web_user_id
      targetUserId = lineUserId || relatedUserIds[0] || session.user.id;
    }

    console.log('Generating test data:', {
      count,
      targetUserId,
      lineUserId,
      relatedUserIds,
      sessionUserId: session.user.id,
    });

    // 生成日期範圍（最近 30 天）
    const today = new Date();
    const records = [];
    const categories = ['飲食', '交通', '購物', '娛樂', '醫療', '其他'];

    // 生成支出記錄
    for (let i = 0; i < count; i++) {
      const daysAgo = Math.floor(Math.random() * 30);
      const date = new Date(today);
      date.setDate(date.getDate() - daysAgo);
      const dateStr = date.toISOString().split('T')[0];

      // 隨機選擇測試資料或生成隨機資料
      const useTemplate = Math.random() > 0.3; // 70% 使用範本
      let expense;

      if (useTemplate && TEST_EXPENSES.length > 0) {
        expense = TEST_EXPENSES[Math.floor(Math.random() * TEST_EXPENSES.length)];
      } else {
        const category = categories[Math.floor(Math.random() * categories.length)];
        expense = {
          category,
          description: `${category}相關支出`,
          amount: Math.floor(Math.random() * 1000) + 50,
        };
      }

      const record = await addAccountRecord(
        targetUserId,
        'expense',
        expense.amount,
        expense.category,
        expense.description,
        dateStr,
        'web'
      );
      records.push(record);
    }

    // 生成一些收入記錄（約 20%）
    const incomeCount = Math.floor(count * 0.2);
    for (let i = 0; i < incomeCount; i++) {
      const daysAgo = Math.floor(Math.random() * 30);
      const date = new Date(today);
      date.setDate(date.getDate() - daysAgo);
      const dateStr = date.toISOString().split('T')[0];

      const income = TEST_INCOMES[Math.floor(Math.random() * TEST_INCOMES.length)];
      const record = await addAccountRecord(
        targetUserId,
        'income',
        income.amount,
        income.category,
        income.description,
        dateStr,
        'web'
      );
      records.push(record);
    }

    console.log('Test data generated successfully:', {
      totalRecords: records.length,
      targetUserId,
    });

    return NextResponse.json({
      success: true,
      message: `成功生成 ${records.length} 筆測試記錄（${count} 筆支出 + ${Math.floor(count * 0.2)} 筆收入）`,
      count: records.length,
      userId: targetUserId,
    });
  } catch (error) {
    console.error('Error generating test data:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

