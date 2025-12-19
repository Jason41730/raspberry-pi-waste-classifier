"use client";

import { useEffect, useState, Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Layout from "@/components/layout/Layout";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import ErrorAlert from "@/components/ui/ErrorAlert";
import { Skeleton, SkeletonCard } from "@/components/ui/Skeleton";
import type { AccountRecord } from "@/types";
import { formatCurrency, formatDate } from "@/lib/utils";
import { ArrowLeft, Edit, Trash2, Loader2 } from "lucide-react";

function RecordDetailContent() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const [record, setRecord] = useState<AccountRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const recordId = params.id as string;

  // 檢測是否在 LIFF 環境中
  useEffect(() => {
    // 檢查 URL 是否包含 liff.line.me 或 referrer
    const isLIFF = typeof window !== 'undefined' && (
      window.location.href.includes('liff.line.me') ||
      document.referrer.includes('liff.line.me')
    );
    
    if (isLIFF) {
      // 如果是 LIFF，重定向到 LIFF 專用頁面
      router.replace(`/liff/records/${recordId}` + window.location.search);
      return;
    }
  }, [router, recordId]);

  useEffect(() => {
    if (session?.user?.id && recordId) {
      loadRecord();
    }
  }, [session, recordId]);

  const loadRecord = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(`/api/records/${recordId}`, {
        credentials: "include",
      });

      if (response.ok) {
        const data = await response.json();
        setRecord(data);
      } else if (response.status === 404) {
        setError("找不到此記帳記錄");
      } else {
        const data = await response.json().catch(() => ({ error: "載入記錄時發生錯誤" }));
        setError(data.error || "載入記錄時發生錯誤");
      }
    } catch (err) {
      console.error("Error loading record:", err);
      setError("載入記錄時發生錯誤，請稍後再試");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("確定要刪除此記帳記錄嗎？此操作無法復原。")) {
      return;
    }

    try {
      setIsDeleting(true);
      setError(null);

      const response = await fetch(`/api/records/${recordId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (response.ok) {
        // 刪除成功，返回記錄列表
        router.push("/records");
      } else {
        const data = await response.json().catch(() => ({ error: "刪除失敗" }));
        setError(data.error || "刪除失敗");
      }
    } catch (err) {
      console.error("Error deleting record:", err);
      setError("刪除記錄時發生錯誤，請稍後再試");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="space-y-6">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </Layout>
    );
  }

  if (error && !record) {
    return (
      <Layout>
        <div className="space-y-6">
          <Button
            onClick={() => router.push("/records")}
            variant="outline"
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            返回記錄列表
          </Button>
          <ErrorAlert message={error} />
        </div>
      </Layout>
    );
  }

  if (!record) {
    return (
      <Layout>
        <div className="space-y-6">
          <Button
            onClick={() => router.push("/records")}
            variant="outline"
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            返回記錄列表
          </Button>
          <Card>
            <div className="text-center py-12">
              <p className="text-gray-500 dark:text-gray-400">找不到此記帳記錄</p>
            </div>
          </Card>
        </div>
      </Layout>
    );
  }

  const typeLabel = record.type === "expense" ? "支出" : "收入";
  const typeColor = record.type === "expense" ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400";

  return (
    <Layout>
      <div className="space-y-6">
        {/* 返回按鈕 */}
        <Button
          onClick={() => router.push("/records")}
          variant="outline"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          返回記錄列表
        </Button>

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
                <Button
                  onClick={() => router.push(`/records?edit=${recordId}`)}
                  variant="outline"
                  size="sm"
                >
                  <Edit className="w-4 h-4 mr-2" />
                  編輯
                </Button>
                <Button
                  onClick={handleDelete}
                  variant="outline"
                  size="sm"
                  className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                  disabled={isDeleting}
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
                  {record.category || "未分類"}
                </p>
              </div>

              {/* 日期 */}
              <div>
                <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  日期
                </label>
                <p className="mt-1 text-lg text-gray-900 dark:text-gray-100">
                  {formatDate(record.date)}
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
                  {record.source === "web" ? "網頁版" : record.source === "line" ? "LINE Bot" : "OCR"}
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </Layout>
  );
}

export default function RecordDetailPage() {
  return (
    <Suspense fallback={
      <Layout>
        <div className="space-y-6">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </Layout>
    }>
      <RecordDetailContent />
    </Suspense>
  );
}

