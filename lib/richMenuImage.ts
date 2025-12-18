/**
 * Rich Menu 圖片生成
 * 
 * 生成 2500 × 1686 像素的 Rich Menu 圖片
 * 使用 SVG 轉換為 PNG
 */

import sharp from 'sharp';

/**
 * 生成 Rich Menu 圖片
 * 返回 PNG 格式的 Buffer
 */
export async function generateRichMenuImage(): Promise<Buffer> {
  // 創建 SVG 內容（2500 × 1686 像素）
  const svg = `
<svg width="2500" height="1686" xmlns="http://www.w3.org/2000/svg">
  <!-- 背景漸層 -->
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#3b82f6;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#8b5cf6;stop-opacity:1" />
    </linearGradient>
  </defs>
  
  <!-- 背景 -->
  <rect width="2500" height="1686" fill="url(#bg)"/>
  
  <!-- 分隔線 -->
  <line x1="1250" y1="0" x2="1250" y2="1686" stroke="#ffffff" stroke-width="4" opacity="0.3"/>
  <line x1="0" y1="843" x2="2500" y2="843" stroke="#ffffff" stroke-width="4" opacity="0.3"/>
  
  <!-- 左上：記帳 -->
  <g>
    <rect x="50" y="50" width="1150" height="743" rx="20" fill="#ffffff" fill-opacity="0.15" stroke="#ffffff" stroke-width="3"/>
    <text x="625" y="400" font-family="Arial, sans-serif" font-size="120" font-weight="bold" fill="#ffffff" text-anchor="middle">📝</text>
    <text x="625" y="550" font-family="Arial, sans-serif" font-size="80" font-weight="bold" fill="#ffffff" text-anchor="middle">記帳</text>
    <text x="625" y="650" font-family="Arial, sans-serif" font-size="50" fill="#ffffff" text-anchor="middle" opacity="0.9">快速記錄收支</text>
  </g>
  
  <!-- 右上：查詢記錄 -->
  <g>
    <rect x="1300" y="50" width="1150" height="743" rx="20" fill="#ffffff" fill-opacity="0.15" stroke="#ffffff" stroke-width="3"/>
    <text x="1875" y="400" font-family="Arial, sans-serif" font-size="120" font-weight="bold" fill="#ffffff" text-anchor="middle">📊</text>
    <text x="1875" y="550" font-family="Arial, sans-serif" font-size="80" font-weight="bold" fill="#ffffff" text-anchor="middle">查詢記錄</text>
    <text x="1875" y="650" font-family="Arial, sans-serif" font-size="50" fill="#ffffff" text-anchor="middle" opacity="0.9">查看歷史記錄</text>
  </g>
  
  <!-- 左下：設定目標 -->
  <g>
    <rect x="50" y="893" width="1150" height="743" rx="20" fill="#ffffff" fill-opacity="0.15" stroke="#ffffff" stroke-width="3"/>
    <text x="625" y="1243" font-family="Arial, sans-serif" font-size="120" font-weight="bold" fill="#ffffff" text-anchor="middle">🎯</text>
    <text x="625" y="1393" font-family="Arial, sans-serif" font-size="80" font-weight="bold" fill="#ffffff" text-anchor="middle">設定目標</text>
    <text x="625" y="1493" font-family="Arial, sans-serif" font-size="50" fill="#ffffff" text-anchor="middle" opacity="0.9">管理財務目標</text>
  </g>
  
  <!-- 右下：開啟網頁版 -->
  <g>
    <rect x="1300" y="893" width="1150" height="743" rx="20" fill="#ffffff" fill-opacity="0.15" stroke="#ffffff" stroke-width="3"/>
    <text x="1875" y="1243" font-family="Arial, sans-serif" font-size="120" font-weight="bold" fill="#ffffff" text-anchor="middle">🌐</text>
    <text x="1875" y="1393" font-family="Arial, sans-serif" font-size="80" font-weight="bold" fill="#ffffff" text-anchor="middle">開啟網頁版</text>
    <text x="1875" y="1493" font-family="Arial, sans-serif" font-size="50" fill="#ffffff" text-anchor="middle" opacity="0.9">完整功能體驗</text>
  </g>
</svg>
  `.trim();

  // 使用 sharp 將 SVG 轉換為 PNG
  try {
    const pngBuffer = await sharp(Buffer.from(svg))
      .png()
      .toBuffer();
    
    console.log('[Rich Menu Image] Generated PNG:', pngBuffer.length, 'bytes');
    return pngBuffer;
  } catch (error) {
    console.error('[Rich Menu Image] Error generating image:', error);
    throw new Error('Failed to generate Rich Menu image');
  }
}

