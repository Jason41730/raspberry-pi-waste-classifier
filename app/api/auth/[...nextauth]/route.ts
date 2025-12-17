/**
 * NextAuth.js Route Handler
 * 
 * 使用共用的 auth 設定
 */

import { authOptions } from '@/lib/auth';
import NextAuth from 'next-auth';

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
