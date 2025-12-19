/**
 * API 認證工具
 * 
 * 統一處理 API 路由的認證邏輯
 * 支援 NextAuth session 和 LIFF LINE user ID
 */

import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { getWebUserIdFromLine, getRelatedUserIds } from '@/lib/userMapping';

/**
 * 取得當前使用者 ID（從 NextAuth session 或 LIFF LINE user ID）
 * 
 * @param request - NextRequest 物件
 * @returns 使用者 ID 或 null
 */
export async function getCurrentUserId(request: NextRequest): Promise<string | null> {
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
 * 取得當前使用者 ID 並驗證授權
 * 
 * @param request - NextRequest 物件
 * @returns 使用者 ID（如果未授權會 throw error）
 * @throws 如果未授權
 */
export async function requireAuth(request: NextRequest): Promise<string> {
  const userId = await getCurrentUserId(request);
  if (!userId) {
    throw new Error('Unauthorized');
  }
  return userId;
}

/**
 * 取得所有相關的使用者 ID（支援使用者對應）
 * 
 * @param request - NextRequest 物件
 * @returns 所有相關的使用者 ID 陣列
 * @throws 如果未授權
 */
export async function getRelatedUserIdsFromRequest(request: NextRequest): Promise<string[]> {
  const userId = await requireAuth(request);
  return await getRelatedUserIds(userId);
}

