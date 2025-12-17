import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { chat } from '@/lib/expenseAgent';

/**
 * 解析自然語言記帳輸入
 * POST /api/records/parse
 * Body: { text: string }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { text } = body;

    if (!text || typeof text !== 'string') {
      return NextResponse.json(
        { error: '請提供文字輸入' },
        { status: 400 }
      );
    }

    // 使用 expenseAgent 的 chat 函數處理自然語言
    // 使用 web user_id
    const reply = await chat(text, session.user.id);

    return NextResponse.json({
      success: true,
      reply,
    });
  } catch (error) {
    console.error('Parse error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '解析失敗' },
      { status: 500 }
    );
  }
}
