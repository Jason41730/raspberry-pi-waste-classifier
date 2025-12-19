/**
 * 記帳記錄詳情 LIFF 頁面
 * 
 * 在 LINE 內顯示單筆記帳記錄的詳情
 * URL: https://liff.line.me/2008670030-uMRMPqNb/records/[id]
 */

"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import ErrorAlert from "@/components/ui/ErrorAlert";
import LoadingAnimation from "@/components/ui/LoadingAnimation";
import { Skeleton, SkeletonCard } from "@/components/ui/Skeleton";
import type { AccountRecord } from "@/types";
import { formatCurrency, formatDate } from "@/lib/utils";
import { ArrowLeft, Trash2, Loader2, Edit } from "lucide-react";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import { useLiffAuth } from "@/hooks/useLiffAuth";
import { createLiffHeaders } from "@/lib/liffAuth";

function RecordDetailContent() {
  const params = useParams();
  const router = useRouter();
  const [record, setRecord] = useState<AccountRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editForm, setEditForm] = useState({
    amount: '',
    category: '',
    description: '',
    date: '',
  });
  const expenseCategories = ['飲食', '交通', '購物', '娛樂', '醫療', '教育', '其他'];
  const incomeCategories = ['薪資', '獎金', '投資', '兼職', '禮金', '其他收入'];

  const recordId = params.id as string;
  
  // 使用統一的 LIFF 認證 Hook
  const { lineUserId, isInitialized: liffInitialized, isLoading: liffLoading, error: liffError } = useLiffAuth();

  // 當 lineUserId 和 recordId 都設置後，載入記錄
  useEffect(() => {
    if (liffInitialized && lineUserId && recordId) {
      loadRecord();
    }
  }, [liffInitialized, lineUserId, recordId]);
  
  // 處理 LIFF 錯誤
  useEffect(() => {
    if (liffError) {
      setError(liffError);
      setIsLoading(false);
    }
  }, [liffError]);

  const loadRecord = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const headers = createLiffHeaders(lineUserId);

      const response = await fetch(`/api/records/${recordId}`, {
        credentials: 'include',
        headers,
      });

      if (response.ok) {
        const data = await response.json();
        setRecord(data);
        // 初始化編輯表單
        // 處理 date：轉換為 YYYY-MM-DD 格式
        let dateStr = '';
        if (data.date) {
          if (typeof data.date === 'string') {
            dateStr = data.date.split('T')[0];
          } else if (data.date instanceof Date) {
            dateStr = data.date.toISOString().split('T')[0];
          } else {
            dateStr = String(data.date);
          }
        }
        setEditForm({
          amount: data.amount.toString(),
          category: data.category || '',
          description: data.description || '',
          date: dateStr,
        });
      } else if (response.status === 404) {
        setError('找不到此記帳記錄');
      } else {
        const data = await response.json().catch(() => ({ error: '載入記錄時發生錯誤' }));
        setError(data.error || '載入記錄時發生錯誤');
      }
    } catch (err) {
      console.error('Error loading record:', err);
      setError('載入記錄時發生錯誤，請稍後再試');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = () => {
    if (record) {
      // 初始化編輯表單
      let dateStr = '';
      if (record.date) {
        const dateValue = record.date as string | Date;
        if (typeof dateValue === 'string') {
          dateStr = dateValue.split('T')[0];
        } else if (dateValue instanceof Date) {
          dateStr = dateValue.toISOString().split('T')[0];
        } else {
          dateStr = String(dateValue);
        }
      }
      setEditForm({
        amount: record.amount.toString(),
        category: record.category || '',
        description: record.description || '',
        date: dateStr,
      });
      setIsEditing(true);
    }
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      setError(null);

      const headers = createLiffHeaders(lineUserId);

      const response = await fetch(`/api/records/${recordId}`, {
        method: 'PUT',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          amount: parseFloat(editForm.amount),
          category: editForm.category,
          description: editForm.description,
          date: editForm.date,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setRecord(data);
        setIsEditing(false);
        alert('記錄已更新');
      } else {
        const data = await response.json().catch(() => ({ error: '更新失敗' }));
        setError(data.error || '更新失敗');
      }
    } catch (err) {
      console.error('Error updating record:', err);
      setError('更新記錄時發生錯誤，請稍後再試');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (record) {
      // 處理 date：轉換為 YYYY-MM-DD 格式
      let dateStr = '';
      if (record.date) {
        const dateValue = record.date as string | Date;
        if (typeof dateValue === 'string') {
          dateStr = dateValue.split('T')[0];
        } else if (dateValue instanceof Date) {
          dateStr = dateValue.toISOString().split('T')[0];
        } else {
          dateStr = String(dateValue);
        }
      }
      setEditForm({
        amount: record.amount.toString(),
        category: record.category || '',
        description: record.description || '',
        date: dateStr,
      });
    }
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (!confirm('確定要刪除此記帳記錄嗎？此操作無法復原。')) {
      return;
    }

    try {
      setIsDeleting(true);
      setError(null);

      const headers: HeadersInit = {};
      
      // 如果有 LINE user ID，在 header 中帶上
      if (lineUserId) {
        headers['x-line-user-id'] = lineUserId;
      }

      const response = await fetch(`/api/records/${recordId}`, {
        method: 'DELETE',
        headers,
        credentials: 'include',
      });

      if (response.ok) {
        // 刪除成功，返回記錄列表（在 LINE 內顯示成功訊息）
        alert('記錄已刪除');
        // 關閉 LIFF 視窗
        const liffModule = await import('@line/liff');
        const liff = liffModule.default;
        if (liff.isInClient()) {
          liff.closeWindow();
        } else {
          router.push('/records');
        }
      } else {
        const data = await response.json().catch(() => ({ error: '刪除失敗' }));
        setError(data.error || '刪除失敗');
      }
    } catch (err) {
      console.error('Error deleting record:', err);
      setError('刪除記錄時發生錯誤，請稍後再試');
    } finally {
      setIsDeleting(false);
    }
  };

  if (!liffInitialized) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <LoadingAnimation message="正在初始化..." />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
        <div className="max-w-2xl mx-auto space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (error && !record) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
        <div className="max-w-2xl mx-auto space-y-4">
          <ErrorAlert message={error} />
          <Button
            onClick={() => {
              const liffModule = import('@line/liff');
              liffModule.then(m => {
                if (m.default.isInClient()) {
                  m.default.closeWindow();
                } else {
                  router.push('/records');
                }
              });
            }}
            variant="outline"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            返回
          </Button>
        </div>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
        <div className="max-w-2xl mx-auto space-y-4">
          <Card>
            <div className="text-center py-12">
              <p className="text-gray-500 dark:text-gray-400">找不到此記帳記錄</p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  const typeLabel = record.type === 'expense' ? '支出' : '收入';
  const typeColor = record.type === 'expense' 
    ? 'text-red-600 dark:text-red-400' 
    : 'text-green-600 dark:text-green-400';

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-4">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* 錯誤提示 */}
        {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

        {/* 記錄詳情 */}
        <Card>
          <div className="space-y-6">
            {/* 標題 */}
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                記帳記錄詳情
              </h1>
              <div className="flex items-center space-x-2">
                {!isEditing && (
                  <Button
                    onClick={handleEdit}
                    variant="outline"
                    size="sm"
                  >
                    <Edit className="w-4 h-4 mr-2" />
                    編輯
                  </Button>
                )}
                <Button
                  onClick={handleDelete}
                  variant="outline"
                  size="sm"
                  className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                  disabled={isDeleting || isEditing}
                >
                  {isDeleting ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4 mr-2" />
                  )}
                  刪除
                </Button>
              </div>
            </div>

            {/* 記錄資訊 */}
            {isEditing ? (
              /* 編輯表單 */
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* 金額 */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      金額 *
                    </label>
                    <Input
                      type="number"
                      value={editForm.amount}
                      onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                      placeholder="請輸入金額"
                      required
                    />
                  </div>

                  {/* 類別 */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      類別
                    </label>
                    <select
                      value={editForm.category}
                      onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">選擇類別</option>
                      {(record.type === 'expense' ? expenseCategories : incomeCategories).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 日期 */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      日期 *
                    </label>
                    <Input
                      type="date"
                      value={editForm.date}
                      onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                      required
                    />
                  </div>

                  {/* 描述 */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      描述
                    </label>
                    <Input
                      type="text"
                      value={editForm.description}
                      onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                      placeholder="請輸入描述（選填）"
                    />
                  </div>
                </div>

                {/* 操作按鈕 */}
                <div className="flex items-center justify-end space-x-2 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <Button
                    onClick={handleCancel}
                    variant="outline"
                    disabled={isSaving}
                  >
                    取消
                  </Button>
                  <Button
                    onClick={handleSave}
                    disabled={isSaving || !editForm.amount || !editForm.date}
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        儲存中...
                      </>
                    ) : (
                      '儲存'
                    )}
                  </Button>
                </div>
              </div>
            ) : (
              /* 顯示模式 */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* 類型 */}
                <div>
                  <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    類型
                  </label>
                  <p className={`mt-1 text-lg font-semibold ${typeColor}`}>
                    {typeLabel}
                  </p>
                </div>

                {/* 金額 */}
                <div>
                  <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    金額
                  </label>
                  <p className={`mt-1 text-2xl font-bold ${typeColor}`}>
                    {formatCurrency(record.amount)}
                  </p>
                </div>

                {/* 類別 */}
                <div>
                  <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    類別
                  </label>
                  <p className="mt-1 text-lg text-gray-900 dark:text-gray-100">
                    {record.category || '未分類'}
                  </p>
                </div>

                {/* 日期 */}
                <div>
                  <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    日期
                  </label>
                  <p className="mt-1 text-lg text-gray-900 dark:text-gray-100">
                    {formatDate(record.date instanceof Date ? record.date : new Date(record.date))}
                  </p>
                </div>

                {/* 描述 */}
                {record.description && (
                  <div className="md:col-span-2">
                    <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                      描述
                    </label>
                    <p className="mt-1 text-lg text-gray-900 dark:text-gray-100">
                      {record.description}
                    </p>
                  </div>
                )}

                {/* 圖片 */}
                {record.imageUrl && (
                  <div className="md:col-span-2">
                    <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                      圖片
                    </label>
                    <div className="mt-2">
                      <img
                        src={record.imageUrl}
                        alt="記帳記錄圖片"
                        className="max-w-full h-auto rounded-lg border border-gray-200 dark:border-gray-700"
                      />
                    </div>
                  </div>
                )}

                {/* 來源 */}
                <div>
                  <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    來源
                  </label>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                    {record.source === 'web' ? '網頁版' : record.source === 'line' ? 'LINE Bot' : 'OCR'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function LIFFRecordDetailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <LoadingAnimation message="正在載入..." />
      </div>
    }>
      <RecordDetailContent />
    </Suspense>
  );
}

