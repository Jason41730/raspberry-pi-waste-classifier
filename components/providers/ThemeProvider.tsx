"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * ThemeProvider 設定說明：
 * 
 * - attribute="class": 使用 class 屬性來切換主題（在 <html> 標籤上添加 "dark" class）
 * - defaultTheme="system": 預設跟隨系統偏好設定（如果用戶沒有手動選擇過主題）
 * - enableSystem: 啟用系統偏好檢測（會自動偵測用戶的系統深色模式設定）
 * - disableTransitionOnChange: 切換主題時禁用過渡動畫（避免閃爍）
 * 
 * 行為：
 * 1. 首次訪問：自動跟隨系統偏好（如果系統是深色模式，網站就是深色模式）
 * 2. 用戶手動切換：會記住用戶的選擇（存儲在 localStorage）
 * 3. 之後訪問：使用用戶上次選擇的主題，不再跟隨系統
 * 
 * 深色模式切換：
 * - 用戶可以通過 Header 中的主題切換按鈕手動切換
 * - 切換後會立即生效並記住選擇
 */
export default function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem={true}
      disableTransitionOnChange={false}
      storageKey="planova-theme"
    >
      {children}
    </NextThemesProvider>
  );
}







