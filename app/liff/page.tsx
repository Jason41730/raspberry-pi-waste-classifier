'use client';

import React, { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function LiffRedirectContent() {
    const router = useRouter();
    const searchParams = useSearchParams();

    useEffect(() => {
        const initLiff = async () => {
            try {
                const liffModule = await import('@line/liff');
                const liff = liffModule.default;

                // 初始化 LIFF 以完成登入流程 (交換 token)
                await liff.init({ liffId: '2008670030-uMRMPqNb' });

                // 檢查是否有 liff.state 或 state 參數
                const liffState = searchParams.get('liff.state');
                const state = searchParams.get('state');

                let targetPath = '/';

                // 優先使用 liff.state
                if (liffState) {
                    let decodedPath = decodeURIComponent(liffState);
                    // 移除開頭的 /liff 如果存在（避免重複）
                    if (decodedPath.startsWith('/liff/')) {
                        decodedPath = decodedPath.substring(6); // 移除 '/liff/'
                    } else if (decodedPath.startsWith('/liff')) {
                        decodedPath = decodedPath.substring(5); // 移除 '/liff'
                    }
                    // 確保路徑以 / 開頭
                    if (!decodedPath.startsWith('/')) {
                        decodedPath = '/' + decodedPath;
                    }
                    // 加上 /liff 前綴
                    targetPath = `/liff${decodedPath}`;
                    console.log('Redirecting using liff.state to:', targetPath);
                }
                // 其次使用 state (LINE Login 回調)
                else if (state) {
                    if (!state.includes('/')) {
                        console.log('Random state detected, ignoring redirect or redirecting to home');
                        // targetPath remains '/'
                    } else {
                        let decodedPath = decodeURIComponent(state);
                        // 移除開頭的 /liff 如果存在（避免重複）
                        if (decodedPath.startsWith('/liff/')) {
                            decodedPath = decodedPath.substring(6);
                        } else if (decodedPath.startsWith('/liff')) {
                            decodedPath = decodedPath.substring(5);
                        }
                        // 確保路徑以 / 開頭
                        if (!decodedPath.startsWith('/')) {
                            decodedPath = '/' + decodedPath;
                        }
                        // 加上 /liff 前綴
                        targetPath = `/liff${decodedPath}`;
                        console.log('Redirecting using state to:', targetPath);
                    }
                }
                // 如果都沒有，檢查當前 URL 路徑
                else {
                    // 從當前 URL 取得路徑
                    const currentPath = window.location.pathname;
                    if (currentPath.startsWith('/liff/')) {
                        targetPath = currentPath; // 已經是 /liff/xxx，直接使用
                    } else if (currentPath === '/liff') {
                        // 如果只是 /liff，導向預設頁面
                        targetPath = '/liff/planning';
                    } else {
                        // 其他情況，加上 /liff 前綴
                        targetPath = `/liff${currentPath}`;
                    }
                    console.log('Redirecting using current path to:', targetPath);
                }

                // 導向目標頁面
                router.replace(targetPath);
            } catch (err) {
                console.error('LIFF init failed in redirect page:', err);
                // 發生錯誤時，至少嘗試導回首頁或顯示錯誤
                router.replace('/'); // Fallback to home on error
            }
        };

        initLiff();
    }, [searchParams, router]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
            <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
                <p className="text-gray-600 dark:text-gray-400">正在導向...</p>
            </div>
        </div>
    );
}

export default function LiffRedirectPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
                    <p className="text-gray-600 dark:text-gray-400">載入中...</p>
                </div>
            </div>
        }>
            <LiffRedirectContent />
        </Suspense>
    );
}

