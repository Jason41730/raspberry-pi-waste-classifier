"use client";

import {
  LineChart as RechartsLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from "recharts";
import { formatCurrency } from "@/lib/utils";
import { format, parseISO } from "date-fns";
import { zhTW } from "date-fns/locale";

interface PredictionDataPoint {
  date: string;
  amount: number;
}

interface PredictionChartProps {
  goalName: string;
  currentWay: PredictionDataPoint[];
  optimizedWay: PredictionDataPoint[];
  targetAmount: number;
  targetDate: string;
}

export default function PredictionChart({
  goalName,
  currentWay,
  optimizedWay,
  targetAmount,
  targetDate,
}: PredictionChartProps) {
  // 合併數據點，確保兩個系列有相同的日期點
  const dates = new Set<string>();
  currentWay.forEach((p) => dates.add(p.date));
  optimizedWay.forEach((p) => dates.add(p.date));
  dates.add(targetDate);
  
  const sortedDates = Array.from(dates).sort();
  
  const chartData = sortedDates.map((date) => {
    const currentPoint = currentWay.find((p) => p.date === date);
    const optimizedPoint = optimizedWay.find((p) => p.date === date);
    
    // 如果某個日期沒有數據點，使用線性插值
    let currentAmount = currentPoint?.amount;
    let optimizedAmount = optimizedPoint?.amount;
    
    if (!currentAmount && currentWay.length > 0) {
      // 找到最近的點進行插值
      const before = currentWay.filter((p) => p.date < date).pop();
      const after = currentWay.find((p) => p.date > date);
      if (before && after) {
        const beforeDate = parseISO(before.date).getTime();
        const afterDate = parseISO(after.date).getTime();
        const currentDate = parseISO(date).getTime();
        const ratio = (currentDate - beforeDate) / (afterDate - beforeDate);
        currentAmount = before.amount + (after.amount - before.amount) * ratio;
      } else if (before) {
        currentAmount = before.amount;
      } else if (after) {
        currentAmount = after.amount;
      }
    }
    
    if (!optimizedAmount && optimizedWay.length > 0) {
      const before = optimizedWay.filter((p) => p.date < date).pop();
      const after = optimizedWay.find((p) => p.date > date);
      if (before && after) {
        const beforeDate = parseISO(before.date).getTime();
        const afterDate = parseISO(after.date).getTime();
        const currentDate = parseISO(date).getTime();
        const ratio = (currentDate - beforeDate) / (afterDate - beforeDate);
        optimizedAmount = before.amount + (after.amount - before.amount) * ratio;
      } else if (before) {
        optimizedAmount = before.amount;
      } else if (after) {
        optimizedAmount = after.amount;
      }
    }
    
    return {
      date,
      dateFormatted: format(parseISO(date), "MM/dd", { locale: zhTW }),
      currentWay: currentAmount ?? 0,
      optimizedWay: optimizedAmount ?? 0,
      target: targetAmount,
    };
  });

  const formatTooltipValue = (value: number) => formatCurrency(value);
  const formatXAxisLabel = (tickItem: string) => {
    try {
      return format(parseISO(tickItem), "MM/dd", { locale: zhTW });
    } catch {
      return tickItem;
    }
  };

  return (
    <div className="w-full">
      <ResponsiveContainer width="100%" height={350}>
        <RechartsLineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
          <XAxis
            dataKey="date"
            tickFormatter={formatXAxisLabel}
            className="text-xs text-gray-600 dark:text-gray-400"
          />
          <YAxis
            tickFormatter={(value) => formatCurrency(value)}
            className="text-xs text-gray-600 dark:text-gray-400"
          />
          <Tooltip
            formatter={(value: number, name: string) => [formatTooltipValue(value), name]}
            labelFormatter={(label) => {
              try {
                return format(parseISO(label), "yyyy 年 MM 月 dd 日", { locale: zhTW });
              } catch {
                return label;
              }
            }}
            contentStyle={{
              backgroundColor: "rgba(255, 255, 255, 0.95)",
              border: "1px solid #e5e7eb",
              borderRadius: "8px",
            }}
          />
          <Legend
            formatter={(value) => {
              if (value === "currentWay") return "現有方式";
              if (value === "optimizedWay") return "LLM 規劃方式";
              if (value === "target") return "目標金額";
              return value;
            }}
          />
          <ReferenceLine
            y={targetAmount}
            stroke="#f59e0b"
            strokeDasharray="5 5"
            label={{ value: "目標金額", position: "right" }}
          />
          <Line
            type="monotone"
            dataKey="currentWay"
            stroke="#9ca3af"
            strokeWidth={2}
            dot={false}
            name="現有方式"
          />
          <Line
            type="monotone"
            dataKey="optimizedWay"
            stroke="#10b981"
            strokeWidth={2}
            dot={false}
            name="LLM 規劃方式"
          />
        </RechartsLineChart>
      </ResponsiveContainer>
    </div>
  );
}


