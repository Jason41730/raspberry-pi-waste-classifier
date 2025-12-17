'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Layout from '@/components/layout/Layout';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { User, Save } from 'lucide-react';

const profileSchema = z.object({
  name: z.string().min(2, '姓名至少需要 2 個字元'),
  email: z.string().email('請輸入有效的電子郵件'),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, '請輸入目前密碼'),
  newPassword: z.string().min(6, '新密碼至少需要 6 個字元'),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: '密碼不一致',
  path: ['confirmPassword'],
});

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

export default function AccountSettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [profileError, setProfileError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    formState: { errors: profileErrors, isSubmitting: isProfileSubmitting },
    reset: resetProfile,
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: session?.user?.name || '',
      email: session?.user?.email || '',
    },
  });

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    formState: { errors: passwordErrors, isSubmitting: isPasswordSubmitting },
    reset: resetPassword,
  } = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  });

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  useEffect(() => {
    if (session?.user) {
      resetProfile({
        name: session.user.name || '',
        email: session.user.email || '',
      });
    }
  }, [session, resetProfile]);

  const onProfileSubmit = async (data: ProfileForm) => {
    setProfileError('');
    setProfileSuccess('');

    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || '更新失敗');
      }

      setProfileSuccess('個人資料已更新！請重新登入以查看變更。');
      // 重新載入 session
      window.location.reload();
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : '更新失敗，請稍後再試');
    }
  };

  const onPasswordSubmit = async (data: PasswordForm) => {
    setPasswordError('');
    setPasswordSuccess('');

    try {
      const response = await fetch('/api/auth/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || '密碼更新失敗');
      }

      setPasswordSuccess('密碼已更新！');
      resetPassword();
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : '密碼更新失敗，請稍後再試');
    }
  };

  if (status === 'loading') {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-screen">
          <p className="text-gray-600 dark:text-gray-400">載入中...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">帳號設定</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">管理您的個人資料和帳號資訊</p>
        </div>

        {/* 個人資料 */}
        <Card>
          <div className="flex items-center space-x-3 mb-6">
            <User className="w-5 h-5 text-planova-cadetBlue" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">個人資料</h2>
          </div>

          <form onSubmit={handleProfileSubmit(onProfileSubmit)} className="space-y-4">
            <Input
              label="姓名"
              type="text"
              error={profileErrors.name?.message}
              {...registerProfile('name')}
            />

            <Input
              label="電子郵件"
              type="email"
              error={profileErrors.email?.message}
              {...registerProfile('email')}
            />

            {profileError && (
              <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 p-3 rounded-lg">
                {profileError}
              </div>
            )}

            {profileSuccess && (
              <div className="text-sm text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 p-3 rounded-lg">
                {profileSuccess}
              </div>
            )}

            <Button type="submit" disabled={isProfileSubmitting} className="w-full">
              <Save className="w-4 h-4 mr-2" />
              {isProfileSubmitting ? '更新中...' : '儲存變更'}
            </Button>
          </form>
        </Card>

        {/* 修改密碼 */}
        <Card>
          <div className="flex items-center space-x-3 mb-6">
            <User className="w-5 h-5 text-planova-cadetBlue" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">修改密碼</h2>
          </div>

          <form onSubmit={handlePasswordSubmit(onPasswordSubmit)} className="space-y-4">
            <Input
              label="目前密碼"
              type="password"
              placeholder="••••••••"
              error={passwordErrors.currentPassword?.message}
              {...registerPassword('currentPassword')}
            />

            <Input
              label="新密碼"
              type="password"
              placeholder="••••••••"
              error={passwordErrors.newPassword?.message}
              {...registerPassword('newPassword')}
            />

            <Input
              label="確認新密碼"
              type="password"
              placeholder="••••••••"
              error={passwordErrors.confirmPassword?.message}
              {...registerPassword('confirmPassword')}
            />

            {passwordError && (
              <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 p-3 rounded-lg">
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div className="text-sm text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 p-3 rounded-lg">
                {passwordSuccess}
              </div>
            )}

            <Button type="submit" disabled={isPasswordSubmitting} className="w-full">
              <Save className="w-4 h-4 mr-2" />
              {isPasswordSubmitting ? '更新中...' : '更新密碼'}
            </Button>
          </form>
        </Card>
      </div>
    </Layout>
  );
}

