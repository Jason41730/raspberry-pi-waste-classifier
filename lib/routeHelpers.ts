/**
 * Next.js Route Helpers
 * 
 * 提供統一的工具函數來處理 Next.js 16+ 的 API route 參數
 * 
 * 使用這些 helper 可以：
 * 1. 統一處理 Next.js 15 和 16 的差異
 * 2. 確保類型安全
 * 3. 避免忘記 await params 的問題
 */

/**
 * Next.js 16+ 的 Route Handler Context 類型定義
 * 
 * 使用這個類型可以確保類型安全
 * 
 * @example
 * export async function GET(
 *   request: NextRequest,
 *   context: RouteContext<{ id: string }>
 * ) {
 *   const { id } = await getParams(context.params);
 * }
 */
export type RouteContext<T extends Record<string, string> = Record<string, string>> = {
  params: Promise<T>;
};

/**
 * 從 Next.js 16+ 的 params Promise 中取得參數值
 * 
 * @param params - Next.js 16+ 的 params Promise
 * @returns 解析後的 params 物件
 * 
 * @example
 * // Next.js 16+
 * export async function GET(
 *   request: NextRequest,
 *   { params }: { params: Promise<{ id: string }> }
 * ) {
 *   const { id } = await getParams(params);
 *   // 使用 id...
 * }
 */
export async function getParams<T extends Record<string, string>>(
  params: Promise<T> | T
): Promise<T> {
  // 檢查是否為 Promise（Next.js 16+）
  if (params && typeof params === 'object' && 'then' in params && typeof (params as any).then === 'function') {
    return await (params as Promise<T>);
  }
  // Next.js 15 或已經是解析後的物件
  return params as T;
}

/**
 * 取得單一 ID 參數（常用於 [id] 路由）
 * 
 * @param params - Next.js 16+ 的 params Promise
 * @returns ID 字串
 * 
 * @example
 * export async function GET(
 *   request: NextRequest,
 *   { params }: { params: Promise<{ id: string }> }
 * ) {
 *   const id = await getIdParam(params);
 *   // 使用 id...
 * }
 */
export async function getIdParam(
  params: Promise<{ id: string }> | { id: string }
): Promise<string> {
  const resolved = await getParams(params);
  return resolved.id;
}

