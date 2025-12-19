/**
 * LIFF 認證 Hook
 * 
 * 統一處理 LIFF 初始化和認證的 React Hook
 * 供所有 LIFF 頁面使用
 */

import { useEffect, useState } from 'react';
import { initLiffAuth, type LiffAuthResult } from '@/lib/liffAuth';
import type { Liff } from '@line/liff';

export interface UseLiffAuthReturn {
  liff: Liff | null;
  lineUserId: string | null;
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
}

/**
 * LIFF 認證 Hook
 * 
 * @returns UseLiffAuthReturn
 */
export function useLiffAuth(): UseLiffAuthReturn {
  const [state, setState] = useState<LiffAuthResult>({
    liff: null,
    lineUserId: null,
    isInitialized: false,
    error: null,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      const result = await initLiffAuth();
      
      if (mounted) {
        setState(result);
        setIsLoading(false);
      }
    };

    initialize();

    return () => {
      mounted = false;
    };
  }, []);

  return {
    liff: state.liff,
    lineUserId: state.lineUserId,
    isInitialized: state.isInitialized,
    isLoading,
    error: state.error,
  };
}

