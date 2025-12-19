'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Layout from '@/components/layout/Layout';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { Shield, Save, Trash2 } from 'lucide-react';

interface PrivacySettings {
  dataSharing: boolean;
  analytics: boolean;
  showEmail: boolean;
}

export default function PrivacyPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [settings, setSettings] = useState<PrivacySettings>({
    dataSharing: false,
    analytics: true,
    showEmail: false,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  useEffect(() => {
    // 載入使用者隱私設定
    if (session?.user?.id) {
      const saved = localStorage.getItem(`privacy_${session.user.id}`);
      if (saved) {
        try {
          setSettings(JSON.parse(saved));
        } catch (error) {
          console.error('Failed to load privacy settings:', error);
        }
      }
    }
  }, [session]);

  const handleSave = async () => {
    if (!session?.user?.id) return;

    setIsSaving(true);
    setMessage(null);

    try {
      localStorage.setItem(`privacy_${session.user.id}`, JSON.stringify(settings));
      setMessage({ type: 'success', text: '隱私設定已儲存！' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({ type: 'error', text: '儲存失敗，請稍後再試' });
    } finally {
      setIsSaving(false);
    }
  };

  const toggleSetting = (key: keyof PrivacySettings) => {
    setSettings((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleDeleteAccount = async () => {
    if (!confirm('確定要刪除帳號嗎？此操作無法復原，所有資料將被永久刪除。')) {
      return;
    }

    if (!confirm('請再次確認：您真的要刪除帳號嗎？')) {
      return;
    }

    try {
      const response = await fetch('/api/auth/delete-account', {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('刪除失敗');
      }

      // 登出並跳轉到首頁
      window.location.href = '/login';
    } catch (error) {
      alert('刪除帳號失敗，請稍後再試');
    }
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
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">隱私與安全</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">管理您的隱私設定和安全性</p>
        </div>

        <Card>
          <div className="flex items-center space-x-3 mb-6">
            <Shield className="w-5 h-5 text-planova-cadetBlue" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">隱私設定</h2>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-slate-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors">
              <div className="flex-1">
                <h3 className="font-medium text-gray-900 dark:text-gray-100">資料分享</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  允許匿名資料用於改善服務品質
                </p>
              </div>
              <button
                onClick={() => toggleSetting('dataSharing')}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  settings.dataSharing
                    ? 'bg-planova-cadetBlue'
                    : 'bg-gray-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    settings.dataSharing ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-slate-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors">
              <div className="flex-1">
                <h3 className="font-medium text-gray-900 dark:text-gray-100">使用分析</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  收集使用數據以改善使用者體驗
                </p>
              </div>
              <button
                onClick={() => toggleSetting('analytics')}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  settings.analytics
                    ? 'bg-planova-cadetBlue'
                    : 'bg-gray-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    settings.analytics ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-slate-700 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors">
              <div className="flex-1">
                <h3 className="font-medium text-gray-900 dark:text-gray-100">顯示電子郵件</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  在個人資料中顯示電子郵件地址
                </p>
              </div>
              <button
                onClick={() => toggleSetting('showEmail')}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  settings.showEmail
                    ? 'bg-planova-cadetBlue'
                    : 'bg-gray-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    settings.showEmail ? 'translate-x-6' : 'translate-x-1'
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

        {/* 刪除帳號 */}
        <Card>
          <div className="flex items-center space-x-3 mb-4">
            <Shield className="w-5 h-5 text-red-600" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">危險區域</h2>
          </div>

          <div className="p-4 border border-red-200 dark:border-red-900/50 rounded-lg bg-red-50 dark:bg-red-900/10">
            <h3 className="font-medium text-red-900 dark:text-red-300 mb-2">刪除帳號</h3>
            <p className="text-sm text-red-700 dark:text-red-400 mb-4">
              刪除帳號將永久移除您的所有資料，包括記帳記錄、財務目標和個人設定。此操作無法復原。
            </p>
            <Button
              variant="danger"
              onClick={handleDeleteAccount}
              className="w-full"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              刪除帳號
            </Button>
          </div>
        </Card>
      </div>
    </Layout>
  );
}






