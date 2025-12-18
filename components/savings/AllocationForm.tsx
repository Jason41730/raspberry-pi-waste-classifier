/**
 * 分配儲蓄表單組件
 * 
 * 可同時分配給多個目標
 */

"use client";

import React, { useState, useEffect } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Slider from "@/components/ui/Slider";
import Card from "@/components/ui/Card";
import { Plus, Trash2, Target, DollarSign } from "lucide-react";
import type { FinancialGoal } from "@/types";

const allocationSchema = z.object({
  allocations: z.array(
    z.object({
      goalId: z.string().min(1, "請選擇目標"),
      amount: z.number().min(0, "分配金額不能為負數"),
    })
  ).min(1, "至少需要一個分配項目"),
});

type AllocationForm = z.infer<typeof allocationSchema>;

interface AllocationFormProps {
  goals: FinancialGoal[];
  unallocatedSavings: number;
  onAllocate: (allocations: Array<{ goalId: string; amount: number }>) => Promise<void>;
  isLoading?: boolean;
  preselectedGoalId?: string; // 預選的目標（從目標頁面跳轉過來）
}

export default function AllocationForm({
  goals,
  unallocatedSavings,
  onAllocate,
  isLoading = false,
  preselectedGoalId,
}: AllocationFormProps) {
  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    reset,
  } = useForm<AllocationForm>({
    resolver: zodResolver(allocationSchema),
    defaultValues: {
      allocations: preselectedGoalId
        ? [{ goalId: preselectedGoalId, amount: 0 }]
        : [{ goalId: "", amount: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "allocations",
  });

  const watchedAllocations = watch("allocations");
  const totalAllocation = watchedAllocations.reduce(
    (sum, a) => sum + (a.amount || 0),
    0
  );

  const onSubmit = async (data: AllocationForm) => {
    if (totalAllocation > unallocatedSavings) {
      alert(`分配金額 (NT$ ${totalAllocation.toLocaleString()}) 超過未分配儲蓄 (NT$ ${unallocatedSavings.toLocaleString()})`);
      return;
    }

    await onAllocate(data.allocations);
    reset();
  };

  const addAllocation = () => {
    append({ goalId: "", amount: 0 });
  };

  return (
    <Card className="p-6">
      <div className="flex items-center space-x-3 mb-6">
        <div className="p-2 bg-green-100 dark:bg-green-900/40 rounded-lg">
          <DollarSign className="w-5 h-5 text-green-600 dark:text-green-400" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
          分配儲蓄
        </h2>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* 未分配儲蓄提示 */}
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
          <p className="text-sm text-gray-700 dark:text-gray-300">
            <span className="font-semibold">可分配金額：</span>
            <span className="text-lg font-bold text-amber-600 dark:text-amber-400 ml-2">
              NT$ {unallocatedSavings.toLocaleString()}
            </span>
          </p>
        </div>

        {/* 分配項目列表 */}
        <div className="space-y-4">
          {fields.map((field, index) => {
            const goal = goals.find((g) => g.id === watchedAllocations[index]?.goalId);
            const remaining = goal
              ? goal.targetAmount - goal.currentSavedAmount
              : 0;

            return (
              <div
                key={field.id}
                className="bg-gray-50 dark:bg-slate-800/50 rounded-lg p-4 border border-gray-200 dark:border-slate-700"
              >
                <div className="flex items-start space-x-4">
                  {/* 目標選擇 */}
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      選擇目標
                    </label>
                    <select
                      {...register(`allocations.${index}.goalId`)}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="">-- 選擇目標 --</option>
                      {goals.map((goal) => {
                        const progress = (goal.currentSavedAmount / goal.targetAmount) * 100;
                        const remaining = goal.targetAmount - goal.currentSavedAmount;
                        return (
                          <option key={goal.id} value={goal.id}>
                            {goal.goalName} (進度: {progress.toFixed(1)}%, 還需: NT$ {remaining.toLocaleString()})
                          </option>
                        );
                      })}
                    </select>
                    {errors.allocations?.[index]?.goalId && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors.allocations[index]?.goalId?.message}
                      </p>
                    )}

                    {/* 目標資訊 */}
                    {goal && (
                      <div className="mt-2 text-xs text-gray-600 dark:text-gray-400">
                        <p>
                          目標: NT$ {goal.targetAmount.toLocaleString()} | 
                          已存: NT$ {goal.currentSavedAmount.toLocaleString()} | 
                          還需: NT$ {remaining.toLocaleString()}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* 分配金額 */}
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      分配金額
                    </label>
                    {goal ? (
                      <div className="space-y-3">
                        {/* 滑桿 */}
                        <div>
                          {(() => {
                            const maxAmount = Math.min(remaining, unallocatedSavings);
                            const currentAmount = watchedAllocations[index]?.amount || 0;
                            // step 計算：根據 maxAmount 動態調整，但不能大於 maxAmount
                            // 如果 maxAmount >= 1000，step = 100
                            // 如果 maxAmount < 1000，step = maxAmount / 20（至少 1）
                            const stepAmount = maxAmount > 0 
                              ? Math.min(maxAmount, Math.max(1, maxAmount >= 1000 ? 100 : Math.floor(maxAmount / 20)))
                              : 1;
                            
                            return (
                              <Slider
                                value={Math.max(0, Math.min(currentAmount, maxAmount))}
                                onChange={(value) => {
                                  const clampedValue = Math.max(0, Math.min(value, maxAmount));
                                  setValue(`allocations.${index}.amount`, clampedValue, {
                                    shouldValidate: true,
                                    shouldDirty: true,
                                  });
                                }}
                                min={0}
                                max={maxAmount}
                                step={stepAmount}
                                disabled={!goal || maxAmount <= 0}
                                className="mb-2"
                              />
                            );
                          })()}
                          <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                            <span>NT$ 0</span>
                            <span className="font-medium text-blue-600 dark:text-blue-400">
                              NT$ {Math.min(remaining, unallocatedSavings).toLocaleString()}
                            </span>
                          </div>
                        </div>
                        {/* 輸入框 */}
                        <Input
                          type="number"
                          min="0"
                          step="100"
                          {...register(`allocations.${index}.amount`, {
                            valueAsNumber: true,
                            min: { value: 0, message: "金額不能為負數" },
                            max: {
                              value: Math.min(remaining, unallocatedSavings),
                              message: `不能超過目標剩餘金額或未分配儲蓄`,
                            },
                          })}
                          placeholder="輸入金額"
                          className="w-full"
                        />
                      </div>
                    ) : (
                      <Input
                        type="number"
                        min="0"
                        step="100"
                        {...register(`allocations.${index}.amount`, {
                          valueAsNumber: true,
                          min: { value: 0, message: "金額不能為負數" },
                        })}
                        placeholder="請先選擇目標"
                        className="w-full"
                        disabled
                      />
                    )}
                    {errors.allocations?.[index]?.amount && (
                      <p className="text-xs text-red-500 mt-1">
                        {errors.allocations[index]?.amount?.message}
                      </p>
                    )}
                    {goal && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        可分配上限: NT$ {Math.min(remaining, unallocatedSavings).toLocaleString()}
                      </p>
                    )}
                  </div>

                  {/* 刪除按鈕 */}
                  {fields.length > 1 && (
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      className="mt-8 p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 總分配金額 */}
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              總分配金額
            </span>
            <span className={`text-lg font-bold ${
              totalAllocation > unallocatedSavings
                ? 'text-red-600 dark:text-red-400'
                : 'text-blue-600 dark:text-blue-400'
            }`}>
              NT$ {totalAllocation.toLocaleString()}
            </span>
          </div>
          {totalAllocation > unallocatedSavings && (
            <p className="text-xs text-red-500 mt-1">
              超過可分配金額 NT$ {(totalAllocation - unallocatedSavings).toLocaleString()}
            </p>
          )}
        </div>

        {/* 操作按鈕 */}
        <div className="flex items-center space-x-3">
          <Button
            type="button"
            variant="outline"
            onClick={addAllocation}
            className="flex items-center space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>新增分配項目</span>
          </Button>
          <Button
            type="submit"
            disabled={isLoading || totalAllocation <= 0 || totalAllocation > unallocatedSavings}
            className="flex-1"
          >
            {isLoading ? "分配中..." : "確認分配"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

