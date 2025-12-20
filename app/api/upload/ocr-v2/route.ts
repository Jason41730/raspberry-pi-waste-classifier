import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import type { ImageGuess } from '@/types';

if (!process.env.OPENAI_API_KEY) {
  throw new Error('請設定環境變數 OPENAI_API_KEY');
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * OCR v2: 改進版圖像識別（參考 JayLin 設計）
 * 支援結構化 ImageGuess 結果，包含收據/物品照片雙模式
 * POST /api/upload/ocr-v2
 * Body: { imageUrl: string } 或 { imageBuffer: Buffer, mime: string }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { imageUrl, imageBuffer, mime } = body;

    if (!imageUrl && !imageBuffer) {
      return NextResponse.json(
        { error: '請提供 imageUrl 或 imageBuffer' },
        { status: 400 }
      );
    }

    // 準備圖片內容（支援 URL 或 base64）
    let imageContent: { type: 'image_url'; image_url: { url: string } };
    
    if (imageUrl) {
      imageContent = {
        type: 'image_url',
        image_url: { url: imageUrl },
      };
    } else if (imageBuffer && mime) {
      // 如果是 Buffer，轉換為 base64
      const base64 = Buffer.from(imageBuffer).toString('base64');
      imageContent = {
        type: 'image_url',
        image_url: { url: `data:${mime};base64,${base64}` },
      };
    } else {
      return NextResponse.json(
        { error: '請提供 imageUrl 或 (imageBuffer + mime)' },
        { status: 400 }
      );
    }

    // 使用 OpenAI Vision API 識別圖片（參考 JayLin 的 prompt）
    const systemPrompt = `你是記帳助理。請分析圖片：
1) 如果是收據/發票：抽出總額（amount）、店名/關鍵資訊（note）、建議分類（category）、日期（date）。
2) 如果是物品照片：辨識物品名稱（itemName）、建議分類（category）、備註（note）。金額要設為 null。
3) kind 請填 receipt/item/unknown，confidence 0~1。

請以 JSON 格式回覆：
{
  "kind": "receipt" | "item" | "unknown",
  "itemName": "物品名稱（如果是物品照片）",
  "category": "類別名稱（飲食、交通、購物、娛樂、醫療、教育、其他）",
  "amount": 數字或 null,
  "currency": "TWD",
  "note": "描述（可包含發票號碼、商家名稱等）",
  "confidence": 0.0-1.0,
  "date": "YYYY-MM-DD" 或 null
}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o', // 使用 gpt-4o 以獲得更好的識別效果
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: '請識別這張圖片的內容',
            },
            imageContent,
          ],
        },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3, // 降低溫度以提高識別準確度
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error('OCR 回傳內容為空');
    }

    let ocrResult: Partial<ImageGuess>;
    try {
      ocrResult = JSON.parse(content) as Partial<ImageGuess>;
    } catch (parseError) {
      console.error('OCR JSON 解析失敗:', parseError, 'Content:', content);
      throw new Error('OCR 回傳格式錯誤，無法解析 JSON');
    }

    // 驗證和補全結果
    const imageGuess: ImageGuess = {
      kind: (ocrResult.kind || 'unknown') as ImageGuess['kind'],
      itemName: ocrResult.itemName,
      category: ocrResult.category,
      amount: ocrResult.amount !== null && ocrResult.amount !== undefined ? ocrResult.amount : undefined,
      currency: ocrResult.currency || 'TWD',
      note: ocrResult.note || '',
      confidence: ocrResult.confidence ?? 0.5,
      date: ocrResult.date || undefined,
    };

    return NextResponse.json({
      success: true,
      guess: imageGuess,
    });
  } catch (error) {
    console.error('OCR v2 error:', error);
    return NextResponse.json(
      { 
        error: 'OCR 識別失敗',
        details: error instanceof Error ? error.message : '未知錯誤',
      },
      { status: 500 }
    );
  }
}




