/**
 * Rich Menu 設定腳本
 * 
 * 一鍵設定 LINE Bot Rich Menu
 * 
 * 使用方法：
 *   npm run setup-richmenu
 *   或
 *   tsx scripts/setup-richmenu.ts
 */

import { Client } from '@line/bot-sdk';
import { generateRichMenuImage } from '@/lib/richMenuImage';

const channelAccessToken = process.env.LINE_MSG_CHANNEL_ACCESS_TOKEN;

if (!channelAccessToken) {
  console.error('❌ 錯誤：請設定 LINE_MSG_CHANNEL_ACCESS_TOKEN 環境變數');
  process.exit(1);
}

const client = new Client({
  channelAccessToken,
});

async function setupRichMenu() {
  try {
    console.log('🚀 開始設定 Rich Menu...\n');

    // 獲取網頁版 URL
    const webUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://your-domain.com';
    console.log(`📌 網頁版 URL: ${webUrl}\n`);

    // 定義 Rich Menu 結構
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

    // 1. 刪除現有的 Rich Menu
    console.log('🗑️  刪除現有的 Rich Menu...');
    try {
      const existingMenus = await client.getRichMenuList();
      for (const menu of existingMenus) {
        await client.deleteRichMenu(menu.richMenuId);
        console.log(`   ✓ 已刪除: ${menu.richMenuId}`);
      }
      if (existingMenus.length === 0) {
        console.log('   ℹ️  沒有現有的 Rich Menu');
      }
    } catch (error: any) {
      console.warn('   ⚠️  刪除現有 Rich Menu 時發生錯誤:', error.message);
    }
    console.log('');

    // 2. 創建新的 Rich Menu
    console.log('📝 創建新的 Rich Menu...');
    const richMenuId = await client.createRichMenu(richMenu);
    console.log(`   ✓ Rich Menu ID: ${richMenuId}\n`);

    // 3. 生成圖片
    console.log('🎨 生成 Rich Menu 圖片...');
    const imageBuffer = await generateRichMenuImage();
    console.log(`   ✓ 圖片大小: ${imageBuffer.length} bytes\n`);

    // 4. 上傳圖片
    console.log('📤 上傳圖片到 LINE...');
    await client.setRichMenuImage(richMenuId, imageBuffer, 'image/png');
    console.log('   ✓ 圖片上傳成功\n');

    // 5. 設為預設 Rich Menu
    console.log('⭐ 設為預設 Rich Menu...');
    await client.setDefaultRichMenu(richMenuId);
    console.log('   ✓ 已設為預設 Rich Menu\n');

    console.log('✅ Rich Menu 設定完成！');
    console.log(`\n📋 Rich Menu ID: ${richMenuId}`);
    console.log('💡 現在可以在 LINE 中查看 Rich Menu 了！\n');
  } catch (error: any) {
    console.error('\n❌ 設定失敗:', error.message);
    if (error.response?.data) {
      console.error('詳細錯誤:', JSON.stringify(error.response.data, null, 2));
    }
    process.exit(1);
  }
}

// 執行設定
setupRichMenu();


