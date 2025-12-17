'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import Layout from '@/components/layout/Layout';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Link from 'next/link';
import { 
  User, 
  Link as LinkIcon, 
  Bell, 
  Shield, 
  CreditCard,
  ChevronRight 
} from 'lucide-react';

export default function SettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  if (status === 'loading') {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-screen">
          <p className="text-gray-600">載入中...</p>
        </div>
      </Layout>
    );
  }

  const hasLineBinding = (session?.user as any)?.lineUserId;

  const settingsItems = [
    {
      title: '帳號設定',
      icon: User,
      href: '#',
      description: '管理您的個人資料和帳號資訊',
      badge: null,
    },
    {
      title: '綁定 LINE 帳號',
      icon: LinkIcon,
      href: '/settings/bind-line',
      description: '連結 LINE Bot 以同步記帳資料',
      badge: hasLineBinding ? '已綁定' : '未綁定',
      badgeColor: hasLineBinding ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800',
    },
    {
      title: '通知設定',
      icon: Bell,
      href: '#',
      description: '管理推播通知和提醒',
      badge: null,
    },
    {
      title: '隱私與安全',
      icon: Shield,
      href: '#',
      description: '管理您的隱私設定和安全性',
      badge: null,
    },
    {
      title: '付款方式',
      icon: CreditCard,
      href: '#',
      description: '管理付款方式和帳單資訊',
      badge: null,
    },
  ];

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">設定</h1>
          <p className="text-gray-600 mt-1">管理您的帳號和偏好設定</p>
        </div>

        {/* 用戶資訊卡片 */}
        <Card>
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
              <User className="w-8 h-8 text-blue-600" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-gray-900">
                {session?.user?.name || '使用者'}
              </h2>
              <p className="text-sm text-gray-600">{session?.user?.email}</p>
            </div>
          </div>
        </Card>

        {/* 設定選項列表 */}
        <Card>
          <div className="space-y-1">
            {settingsItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  href={item.href}
                  className="flex items-center justify-between p-4 hover:bg-gray-50 rounded-lg transition-colors group"
                >
                  <div className="flex items-center space-x-4 flex-1">
                    <div className="p-2 bg-gray-100 rounded-lg group-hover:bg-gray-200 transition-colors">
                      <Icon className="w-5 h-5 text-gray-700" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <h3 className="font-medium text-gray-900">{item.title}</h3>
                        {item.badge && (
                          <span
                            className={`px-2 py-0.5 text-xs font-medium rounded-full ${item.badgeColor}`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 mt-0.5">{item.description}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-gray-600 transition-colors" />
                </Link>
              );
            })}
          </div>
        </Card>
      </div>
    </Layout>
  );
}

