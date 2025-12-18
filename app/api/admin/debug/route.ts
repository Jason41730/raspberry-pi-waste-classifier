/**
 * 管理員 Debug API
 * GET /api/admin/debug
 * 用於診斷管理員權限問題
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getDb, COLLECTIONS } from '@/lib/mongodb';
import { getLineUserIdByWebUserId } from '@/lib/userMapping';
import { isAdmin, getAdminIds } from '@/lib/admin';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({
        error: 'Unauthorized',
        session: null,
      });
    }

    const webUserId = session.user.id;
    const sessionLineUserId = (session.user as any).lineUserId;
    
    // 從 userMapping 查詢
    const mappedLineUserId = await getLineUserIdByWebUserId(webUserId);
    
    const lineUserId = sessionLineUserId || mappedLineUserId;
    
    // 取得環境變數（不顯示完整內容，只顯示格式）
    const adminIdsEnv = process.env.ADMIN_USER_IDS || '';
    const adminIdsArray = adminIdsEnv.split(',').map(id => id.trim()).filter(Boolean);
    
    return NextResponse.json({
      webUserId,
      sessionLineUserId: sessionLineUserId || null,
      mappedLineUserId: mappedLineUserId || null,
      finalLineUserId: lineUserId || null,
      adminIds: {
        env: adminIdsEnv ? `${adminIdsArray.length} IDs configured` : 'NOT SET',
        count: adminIdsArray.length,
        firstId: adminIdsArray[0] || null,
        allIds: getAdminIds(), // 顯示實際讀取到的 IDs
      },
      isAdmin: lineUserId ? isAdmin(lineUserId) : false,
      checkResult: {
        hasLineUserId: !!lineUserId,
        isInAdminList: lineUserId ? isAdmin(lineUserId) : false,
        exactMatch: lineUserId ? adminIdsArray.includes(lineUserId) : false,
      },
    });
  } catch (error) {
    console.error('Error in admin debug:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
