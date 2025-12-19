'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Layout from '@/components/layout/Layout';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { Bell, Save } from 'lucide-react';

interface NotificationSettings {
  expenseReminder: boolean;
  goalProgress: boolean;
  weeklyReport: boolean;
  monthlyReport: boolean;
}

export default function NotificationsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [settings, setSettings] = useState<NotificationSettings>({
    expenseReminder: true,
    goalProgress: true,
    weeklyReport: false,
    monthlyReport: true,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  useEffect(() => {
    // 載入使用者通知設定（目前使用 localStorage，未來可改為 API）
    if (session?.user?.id) {
      const saved = localStorage.getItem(`notifications_${session.user.id}`);
      if (saved) {
        try {
          setSettings(JSON.parse(saved));
        } catch (error) {
          console.error('Failed to load notification settings:', error);
        }
      }
    }
  }, [session]);

  const handleSave = async () => {
    if (!session?.user?.id) return;

    setIsSaving(true);
    setMessage(null);

    try {
      // 儲存到 localStorage（未來可改為 API）
      localStorage.setItem(`notifications_${session.user.id}`, JSON.stringify(settings));
      
      setMessage({ type: 'success', text: '通知設定已儲存！' });
      
      // 清除訊息
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({ type: 'error', text: '儲存失敗，請稍後再試' });
    } finally {
      setIsSaving(false);
    }
  };

  const toggleSetting = (key: keyof NotificationSettings) => {
    setSettings((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  if (status === 'loading') {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-screen">
          <p className="text-gray-600">載入中...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">通知設定</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">管理推播通知和提醒</p>
        </div>

        <Card>
          <div className="flex items-center space-x-3 mb-6">
            <Bell className="w-5 h-5 text-planova-cadetBlue" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">通知偏好</h2>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-slate-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors">
              <div className="flex-1">
                <h3 className="font-medium text-gray-900 dark:text-gray-100">支出提醒</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  當單筆支出超過設定金額時提醒
                </p>
              </div>
              <button
                onClick={() => toggleSetting('expenseReminder')}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  settings.expenseReminder
                    ? 'bg-planova-cadetBlue'
                    : 'bg-gray-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    settings.expenseReminder ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-slate-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors">
              <div className="flex-1">
                <h3 className="font-medium text-gray-900 dark:text-gray-100">目標進度通知</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  當財務目標達成重要里程碑時通知
                </p>
              </div>
              <button
                onClick={() => toggleSetting('goalProgress')}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  settings.goalProgress
                    ? 'bg-planova-cadetBlue'
                    : 'bg-gray-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    settings.goalProgress ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-slate-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors">
              <div className="flex-1">
                <h3 className="font-medium text-gray-900 dark:text-gray-100">每週報告</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  每週發送財務摘要報告
                </p>
              </div>
              <button
                onClick={() => toggleSetting('weeklyReport')}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  settings.weeklyReport
                    ? 'bg-planova-cadetBlue'
                    : 'bg-gray-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    settings.weeklyReport ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-slate-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors">
              <div className="flex-1">
                <h3 className="font-medium text-gray-900 dark:text-gray-100">每月報告</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  每月發送財務分析報告
                </p>
              </div>
              <button
                onClick={() => toggleSetting('monthlyReport')}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  settings.monthlyReport
                    ? 'bg-planova-cadetBlue'
                    : 'bg-gray-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    settings.monthlyReport ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {message && (
            <div
              className={`mt-4 text-sm p-3 rounded-lg ${
                message.type === 'success'
                  ? 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30'
                  : 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30'
              }`}
            >
              {message.text}
            </div>
          )}

          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="w-full mt-6"
          >
            <Save className="w-4 h-4 mr-2" />
            {isSaving ? '儲存中...' : '儲存設定'}
          </Button>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">關於通知</h2>
          <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
            <p>
              目前通知功能使用瀏覽器通知。未來將支援 LINE 推播通知和電子郵件通知。
            </p>
            <p>
              所有通知設定都會儲存在您的裝置上，確保您的隱私安全。
            </p>
          </div>
        </Card>
      </div>
    </Layout>
  );
}






