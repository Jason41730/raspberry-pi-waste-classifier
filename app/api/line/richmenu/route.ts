import { NextRequest, NextResponse } from 'next/server';
import { Client } from '@line/bot-sdk';
import { generateRichMenuImage } from '@/lib/richMenuImage';

// LINE Bot 設定
const channelAccessToken = process.env.LINE_MSG_CHANNEL_ACCESS_TOKEN;

if (!channelAccessToken) {
  throw new Error('請設定 LINE_MSG_CHANNEL_ACCESS_TOKEN');
}

const client = new Client({
  channelAccessToken,
});

/**
 * POST /api/line/richmenu
 * 創建並設定 Rich Menu
 */
export async function POST(request: NextRequest) {
  try {
    // 獲取網頁版 URL（從環境變數或請求參數）
    const body = await request.json().catch(() => ({}));
    const webUrl = body.webUrl || process.env.NEXT_PUBLIC_BASE_URL || 'https://your-domain.com';

    // 定義 Rich Menu 結構（2x2 布局，2500 × 1686 像素）
    const richMenu = {
      size: {
        width: 2500,
        height: 1686,
      },
      selected: true,
      name: 'Planova 主選單',
      chatBarText: '選單',
      areas: [
        // 左上：記帳
        {
          bounds: {
            x: 0,
            y: 0,
            width: 1250,
            height: 843,
          },
          action: {
            type: 'message' as const,
            text: '記帳',
          },
        },
        // 右上：查詢記錄
        {
          bounds: {
            x: 1250,
            y: 0,
            width: 1250,
            height: 843,
          },
          action: {
            type: 'message' as const,
            text: '查詢記錄',
          },
        },
        // 左下：設定目標
        {
          bounds: {
            x: 0,
            y: 843,
            width: 1250,
            height: 843,
          },
          action: {
            type: 'message' as const,
            text: '設定目標',
          },
        },
        // 右下：開啟網頁版
        {
          bounds: {
            x: 1250,
            y: 843,
            width: 1250,
            height: 843,
          },
          action: {
            type: 'uri' as const,
            uri: webUrl,
          },
        },
      ],
    };

    // 創建 Rich Menu
    const richMenuId = await client.createRichMenu(richMenu);
    console.log('[Rich Menu] Created:', richMenuId);

    // 生成圖片
    const imageBuffer = await generateRichMenuImage();
    console.log('[Rich Menu] Image generated:', imageBuffer.length, 'bytes');

    // 上傳圖片
    await client.setRichMenuImage(richMenuId, imageBuffer, 'image/png');
    console.log('[Rich Menu] Image uploaded');

    // 設為預設 Rich Menu
    await client.setDefaultRichMenu(richMenuId);
    console.log('[Rich Menu] Set as default');

    return NextResponse.json({
      success: true,
      richMenuId,
      message: 'Rich Menu 設定成功！',
    });
  } catch (error: any) {
    console.error('[Rich Menu] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Unknown error',
        details: error.response?.data || error,
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/line/richmenu
 * 列出所有 Rich Menu
 */
export async function GET() {
  try {
    const richMenus = await client.getRichMenuList();
    return NextResponse.json({
      success: true,
      richMenus: richMenus.map(menu => ({
        richMenuId: menu.richMenuId,
        size: menu.size,
        name: menu.name,
        chatBarText: menu.chatBarText,
        selected: menu.selected,
      })),
      count: richMenus.length,
    });
  } catch (error: any) {
    console.error('[Rich Menu] Error listing:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/line/richmenu
 * 刪除所有 Rich Menu
 */
export async function DELETE() {
  try {
    const richMenus = await client.getRichMenuList();
    
    for (const menu of richMenus) {
      await client.deleteRichMenu(menu.richMenuId);
      console.log('[Rich Menu] Deleted:', menu.richMenuId);
    }

    return NextResponse.json({
      success: true,
      message: `已刪除 ${richMenus.length} 個 Rich Menu`,
      deletedCount: richMenus.length,
    });
  } catch (error: any) {
    console.error('[Rich Menu] Error deleting:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Unknown error',
      },
      { status: 500 }
    );
  }
}

