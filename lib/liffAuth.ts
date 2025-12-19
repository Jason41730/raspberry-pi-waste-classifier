/**
 * LIFF 認證工具
 * 
 * 統一處理 LIFF 初始化和認證邏輯
 * 供所有 LIFF 頁面使用
 */

import type { Liff } from '@line/liff';

const LIFF_ID = '2008670030-uMRMPqNb';

export interface LiffAuthResult {
  liff: Liff | null;
  lineUserId: string | null;
  isInitialized: boolean;
  error: string | null;
}

/**
 * 初始化 LIFF 並取得 LINE user ID
 * 
 * @returns LiffAuthResult
 */
export async function initLiffAuth(): Promise<LiffAuthResult> {
  try {
    // 動態載入 @line/liff
    const liffModule = await import('@line/liff');
    const liff = liffModule.default;

    await liff.init({ liffId: LIFF_ID });

    // 檢查是否已登入
    if (!liff.isLoggedIn()) {
      // 在外部瀏覽器開啟時，需要登入
      const currentPath = window.location.pathname + window.location.search;
      const redirectUri = `${window.location.origin}/liff?liff.state=${encodeURIComponent(currentPath)}`;
      console.log('LIFF not logged in, redirecting to:', redirectUri);
      liff.login({ redirectUri });
      return {
        liff,
        lineUserId: null,
        isInitialized: false,
        error: null,
      };
    }

    // 已登入，取得 LINE user ID
    try {
      const profile = await liff.getProfile();
      return {
        liff,
        lineUserId: profile.userId,
        isInitialized: true,
        error: null,
      };
    } catch (profileError) {
      console.error('Failed to get LINE profile:', profileError);
      return {
        liff,
        lineUserId: null,
        isInitialized: false,
        error: '無法取得 LINE 用戶資訊，請稍後再試',
      };
    }
  } catch (error) {
    console.error('LIFF initialization error:', error);
    return {
      liff: null,
      lineUserId: null,
      isInitialized: false,
      error: '無法初始化 LINE 應用程式，請稍後再試',
    };
  }
}

/**
 * 建立 LIFF API 請求的 headers
 * 
 * @param lineUserId - LINE user ID（可選）
 * @returns HeadersInit
 */
export function createLiffHeaders(lineUserId: string | null): HeadersInit {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (lineUserId) {
    headers['x-line-user-id'] = lineUserId;
  }

  return headers;
}

