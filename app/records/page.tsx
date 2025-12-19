"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useSession } from "next-auth/react";
import { fetchRecords, createRecord, updateRecord, deleteRecord } from "@/lib/apiClient";
import { formatCurrency, formatDate } from "@/lib/utils";
import Layout from "@/components/layout/Layout";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import type { AccountRecord, FinancialGoal } from "@/types";
import { Plus, Edit, Trash2, Search, Upload, Loader2 } from "lucide-react";
import { Skeleton, SkeletonCard } from "@/components/ui/Skeleton";

const expenseCategories = ["飲食", "交通", "購物", "娛樂", "醫療", "教育", "其他"];
const incomeCategories = ["薪資", "獎金", "投資", "兼職", "禮金", "其他收入"];

const recordSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.number().min(1, "金額必須大於 0"),
  category: z.string().min(1, "請選擇類別"),
  description: z.string(),
  date: z.string().min(1, "請選擇日期"),
  goalId: z.string().optional(), // 可選：目標基金 ID
  imageUrl: z.string().optional(), // 可選：圖片 URL
});

type RecordForm = z.infer<typeof recordSchema>;

export default function RecordsPage() {
  const router = useRouter();
  const { data: session } = useSession();
  
  // 檢測是否在 LIFF 環境中
  useEffect(() => {
    // 檢查 URL 是否包含 liff.line.me 或 referrer
    const isLIFF = typeof window !== 'undefined' && (
      window.location.href.includes('liff.line.me') ||
      document.referrer.includes('liff.line.me')
    );
    
    if (isLIFF) {
      // 如果是 LIFF，重定向到 LIFF 專用頁面
      router.replace('/liff/records' + window.location.search);
    }
  }, [router]);
  
  const [records, setRecords] = useState<AccountRecord[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AccountRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [naturalLanguageText, setNaturalLanguageText] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [recordType, setRecordType] = useState<"income" | "expense">("expense");

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RecordForm>({
    resolver: zodResolver(recordSchema),
    defaultValues: {
      type: "expense",
      description: "",
      date: new Date().toISOString().split("T")[0],
    },
  });

  const currentType = watch("type");

  useEffect(() => {
    // Session 檢查由 layout.tsx 處理
    loadRecords();
    loadGoals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const loadGoals = async () => {
    if (!session?.user?.id) return;
    
    try {
      const response = await fetch("/api/goals", {
        credentials: "include",
      });
      
      if (response.ok) {
        const data = await response.json();
        setGoals(data);
      }
    } catch (error) {
      console.error("Error loading goals:", error);
    }
  };

  const loadRecords = async () => {
    setIsLoading(true);
    try {
      const records = await fetchRecords();
      setRecords(records);
    } catch (error) {
      console.error('Failed to load records:', error);
      // 如果 API 失敗，顯示錯誤訊息
      if (error instanceof Error && error.message === 'Unauthorized') {
        router.push('/login');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data: RecordForm) => {
    try {
      // 修正金額精度問題：四捨五入到 2 位小數
      const normalizedAmount = Math.round(data.amount * 100) / 100;
      
      if (editingRecord) {
        await updateRecord(editingRecord.id, {
          type: data.type,
          amount: normalizedAmount,
          category: data.category,
          description: data.description || "",
          date: data.date,
          goalId: data.goalId,
          imageUrl: data.imageUrl,
        });
      } else {
        await createRecord({
          type: data.type,
          amount: normalizedAmount,
          category: data.category,
          description: data.description || "",
          date: data.date,
          source: 'web',
          goalId: data.goalId,
          imageUrl: data.imageUrl,
        });

        // 如果是收入且選擇了目標，更新目標的儲蓄金額
        if (data.type === "income" && data.goalId) {
          const goal = goals.find((g) => g.id === data.goalId);
          if (goal) {
            try {
              // 確保金額精度正確
              const updatedAmount = Math.round((goal.currentSavedAmount + normalizedAmount) * 100) / 100;
              await fetch(`/api/goals/${goal.id}`, {
                method: "PUT",
                headers: {
                  "Content-Type": "application/json",
                },
                credentials: "include",
                body: JSON.stringify({
                  currentSavedAmount: updatedAmount,
                }),
              });
              await loadGoals();
            } catch (error) {
              console.error("Error updating goal:", error);
            }
          }
        }
      }

      reset();
      setIsModalOpen(false);
      setEditingRecord(null);
      setUploadedImageUrl(null);
      setNaturalLanguageText("");
      await loadRecords();
    } catch (error) {
      console.error('Failed to save record:', error);
      alert(error instanceof Error ? error.message : '儲存失敗，請稍後再試');
    }
  };

  const handleEdit = (record: AccountRecord) => {
    setEditingRecord(record);
    // 處理舊記錄沒有 type 字段的情況，預設為支出
    const recordType = record.type || "expense";
    setRecordType(recordType);
    reset({
      type: recordType,
      amount: record.amount,
      category: record.category,
      description: record.description || "",
      date: new Date(record.date).toISOString().split("T")[0],
      goalId: record.goalId || "",
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm("確定要刪除此記錄嗎？")) {
      try {
        await deleteRecord(id);
        await loadRecords();
      } catch (error) {
        console.error('Failed to delete record:', error);
        alert(error instanceof Error ? error.message : '刪除失敗，請稍後再試');
      }
    }
  };

  const handleParseNaturalLanguage = async () => {
    if (!naturalLanguageText.trim()) {
      alert('請輸入記帳內容');
      return;
    }

    setIsParsing(true);
    try {
      const response = await fetch('/api/records/parse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: naturalLanguageText }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '解析失敗');
      }

      // 解析成功後，重新載入記錄（因為 expenseAgent 會自動創建記錄）
      await loadRecords();
      setNaturalLanguageText("");
      alert(data.reply || '記帳成功！');
    } catch (error) {
      console.error('Failed to parse:', error);
      alert(error instanceof Error ? error.message : '解析失敗，請稍後再試');
    } finally {
      setIsParsing(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 檢查檔案類型
    if (!file.type.startsWith('image/')) {
      alert('請上傳圖片檔案');
      return;
    }

    // 檢查檔案大小（限制 10MB）
    if (file.size > 10 * 1024 * 1024) {
      alert('圖片大小不能超過 10MB');
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '上傳失敗');
      }

      setUploadedImageUrl(data.url);
      // 將圖片 URL 設置到表單中（如果表單支持 imageUrl）
      setValue('imageUrl', data.url);
      alert('圖片上傳成功！');
    } catch (error) {
      console.error('Failed to upload:', error);
      alert(error instanceof Error ? error.message : '上傳失敗，請稍後再試');
    } finally {
      setIsUploading(false);
    }
  };

  const filteredRecords = records.filter(
    (r) =>
      r.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Layout>
      <div className="space-y-4 md:space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-gray-100">記帳管理</h1>
            <p className="text-sm md:text-base text-gray-600 dark:text-gray-400 mt-1">記錄您的每一筆收入和支出</p>
          </div>
          <Button variant="secondary" onClick={() => setIsModalOpen(true)} className="w-full md:w-auto min-h-[44px]">
            <Plus className="w-5 h-5 mr-2" />
            新增記錄
          </Button>
        </div>

        {/* Search */}
        <Card>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 w-5 h-5" />
            <input
              type="text"
              placeholder="搜尋記錄..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-planova-cadetBlue bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
            />
          </div>
        </Card>

        {/* Records List */}
        <Card>
          <div className="space-y-3">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="p-4 bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700">
                    <Skeleton className="h-4 w-1/3 mb-2" />
                    <Skeleton className="h-4 w-1/2 mb-2" />
                    <Skeleton className="h-4 w-1/4" />
                  </div>
                ))}
              </div>
            ) : filteredRecords.length === 0 ? (
              <p className="text-gray-500 dark:text-gray-400 text-center py-8">尚無記帳記錄</p>
            ) : (
              filteredRecords.map((record) => (
                <div
                  key={record.id}
                  className="flex items-center justify-between p-4 bg-gray-50 dark:bg-slate-800/50 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center space-x-3">
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded ${
                          record.type === "income"
                            ? "bg-planova-coral/20 text-planova-coral dark:bg-planova-coral/30 dark:text-planova-coralLight"
                            : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                        }`}
                      >
                        {record.type === "income" ? "收入" : "支出"}
                      </span>
                      <p className="font-medium text-gray-900 dark:text-gray-100">{record.description}</p>
                      <span className="px-2 py-1 text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 rounded">
                        {record.category}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      {formatDate(record.date)}
                    </p>
                  </div>
                  <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
                    <p
                      className={`text-base md:text-lg font-semibold ${
                        record.type === "income"
                          ? "text-planova-coral dark:text-planova-coralLight"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {record.type === "income" ? "+" : "-"}
                      {formatCurrency(record.amount)}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(record)}
                        className="min-h-[44px] min-w-[44px]"
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(record.id)}
                        className="min-h-[44px] min-w-[44px]"
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Add/Edit Modal */}
        <Modal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingRecord(null);
            setRecordType("expense");
            setUploadedImageUrl(null);
            setNaturalLanguageText("");
            reset({
              type: "expense",
              date: new Date().toISOString().split("T")[0],
            });
          }}
          title={editingRecord ? "編輯記錄" : "新增記錄"}
        >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-h-[80vh] overflow-y-auto">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                類型
              </label>
              <div className="flex space-x-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    value="expense"
                    {...register("type")}
                    onChange={(e) => {
                      const value = e.target.value as "income" | "expense";
                      setRecordType(value);
                      setValue("type", value);
                    }}
                    className="mr-2"
                  />
                  <span className="text-red-600 font-medium">支出</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    value="income"
                    {...register("type")}
                    onChange={(e) => {
                      const value = e.target.value as "income" | "expense";
                      setRecordType(value);
                      setValue("type", value);
                    }}
                    className="mr-2"
                  />
                  <span className="text-green-600 font-medium">收入</span>
                </label>
              </div>
              {errors.type && (
                <p className="mt-1 text-sm text-red-600">{errors.type.message}</p>
              )}
            </div>

            <Input
              label="金額"
              type="number"
              step="0.01"
              error={errors.amount?.message}
              {...register("amount", { valueAsNumber: true })}
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                類別
              </label>
              <select
                className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-planova-cadetBlue bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100"
                {...register("category")}
              >
                <option value="">請選擇類別</option>
                {(currentType === "income" ? incomeCategories : expenseCategories).map(
                  (cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  )
                )}
              </select>
              {errors.category && (
                <p className="mt-1 text-sm text-red-600">{errors.category.message}</p>
              )}
            </div>

            <Input
              label="描述（選填）"
              type="text"
              placeholder="例如：午餐（可留空）"
              error={errors.description?.message}
              {...register("description")}
            />

            <Input
              label="日期"
              type="date"
              error={errors.date?.message}
              {...register("date")}
            />

            {/* 目標基金選擇（僅收入時顯示） */}
            {currentType === "income" && goals.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  存入目標基金（選填）
                </label>
                <select
                  className="w-full px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-planova-cadetBlue bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100"
                  {...register("goalId")}
                >
                  <option value="">不存入目標基金</option>
                  {goals.map((goal) => (
                    <option key={goal.id} value={goal.id}>
                      {goal.goalName}（目標：{formatCurrency(goal.targetAmount)}）
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Natural Language Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                自然語言輸入
              </label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  placeholder="例如：午餐 150 咖哩飯"
                  value={naturalLanguageText}
                  onChange={(e) => setNaturalLanguageText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isParsing) {
                      handleParseNaturalLanguage();
                    }
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-planova-cadetBlue bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleParseNaturalLanguage}
                  disabled={isParsing || !naturalLanguageText.trim()}
                >
                  {isParsing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "解析"
                  )}
                </Button>
              </div>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                輸入記帳內容，AI 會自動解析並記帳
              </p>
            </div>

            {/* Image Upload */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                上傳收據
              </label>
              <div className="border-2 border-dashed border-gray-300 dark:border-slate-600 rounded-lg p-6 text-center bg-gray-50 dark:bg-slate-800/50 hover:border-planova-cadetBlue dark:hover:border-planova-cadetBlue transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={isUploading}
                  className="hidden"
                  id="receipt-upload"
                />
                <label
                  htmlFor="receipt-upload"
                  className="cursor-pointer flex flex-col items-center"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="w-8 h-8 text-planova-cadetBlue animate-spin mb-2" />
                      <p className="text-sm text-gray-600 dark:text-gray-400">上傳中...</p>
                    </>
                  ) : uploadedImageUrl ? (
                    <>
                      <Upload className="w-8 h-8 text-planova-coral mb-2" />
                      <p className="text-sm text-planova-coral mb-1">圖片已上傳</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">點擊重新上傳</p>
                    </>
                  ) : (
                    <>
                      <Upload className="w-8 h-8 text-gray-400 dark:text-gray-500 mb-2" />
                      <p className="text-sm text-gray-600 dark:text-gray-400">點擊或拖放圖片到此處上傳</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">支援 JPG、PNG、GIF（最大 10MB）</p>
                    </>
                  )}
                </label>
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-3 pt-4">
              <Button type="submit" className="flex-1 min-h-[44px]">
                {editingRecord ? "更新" : "新增"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingRecord(null);
                  setUploadedImageUrl(null);
                  setNaturalLanguageText("");
                  reset();
                }}
                className="min-h-[44px]"
              >
                取消
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </Layout>
  );
}

