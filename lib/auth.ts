/**
 * NextAuth.js 共用設定
 * 
 * 將 NextAuth 設定抽離，供 route handlers 和 server components 使用
 */

import NextAuth, { type NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { getServerSession } from 'next-auth/next';
import { getDb, COLLECTIONS } from '@/lib/mongodb';
import bcrypt from 'bcryptjs';

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const db = await getDb();
        const usersCollection = db.collection(COLLECTIONS.USERS);

        // 查詢使用者（使用 email 或 web_user_id）
        const user = await usersCollection.findOne({
          $or: [
            { email: credentials.email },
            { web_user_id: credentials.email }, // 也支援用 web_user_id 登入
          ],
        });

        if (!user) {
          return null;
        }

        // 驗證密碼（如果有的話）
        if (user.password) {
          const isValid = await bcrypt.compare(credentials.password, user.password);
          if (!isValid) {
            return null;
          }
        } else {
          // 如果沒有密碼（例如 LINE 使用者），檢查是否為臨時密碼或允許登入
          // 這裡簡化處理：如果沒有密碼，暫時不允許登入（未來可改進）
          return null;
        }

        return {
          id: user.web_user_id || user._id?.toString() || user.email,
          email: user.email || credentials.email,
          name: user.name || user.displayName || 'User',
        };
      },
    }),
  ],
  session: {
    strategy: 'jwt' as const,
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  callbacks: {
    async jwt({ token, user, account }: any) {
      // 如果這是新的登入（有 user 物件）
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
      }
      
      // 如果是 LINE Login，儲存 line_user_id
      if (account?.provider === 'line') {
        token.lineUserId = account.providerAccountId;
      }
      
      // 如果 token 中已有 lineUserId（從 LINE Login callback 設定的），保留它
      // 從 MongoDB 查詢 lineUserId（如果 token.sub 存在）
      if (token.sub && !token.lineUserId) {
        try {
          const db = await getDb();
          const mappingsCollection = db.collection(COLLECTIONS.USER_MAPPINGS);
          const mapping = await mappingsCollection.findOne({
            web_user_id: token.sub,
          });
          if (mapping?.line_user_id) {
            token.lineUserId = mapping.line_user_id;
          }
        } catch (error) {
          // 忽略錯誤，繼續執行
          console.warn('Failed to fetch lineUserId:', error);
        }
      }
      
      return token;
    },
    async session({ session, token }: any) {
      if (session.user) {
        // 從 token.sub 取得 user id（NextAuth 標準）
        session.user.id = (token.sub || token.id) as string;
        session.user.email = (token.email || '') as string;
        session.user.name = (token.name || 'User') as string;
        if (token.lineUserId) {
          (session.user as any).lineUserId = token.lineUserId as string;
        }
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    signOut: '/login',
    error: '/login',
  },
  secret: process.env.NEXTAUTH_SECRET || 'your-secret-key-change-in-production',
};

// 建立 handler（供 route handler 使用）
const handler = NextAuth(authOptions);

// 導出供 route handlers 使用
export { handler };

// 導出 auth 函數（供 server-side 使用）
// 在 Next.js App Router 中，應該使用 getServerSession
export async function auth() {
  return await getServerSession(authOptions as NextAuthOptions);
}

// 導出 signIn 和 signOut（如果需要）
export const { signIn, signOut } = handler;

