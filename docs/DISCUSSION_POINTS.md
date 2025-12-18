# 待討論的改進點

## 1. 第三個統計卡片的計算邏輯邊界情況

### 問題
目前計算每週儲蓄的邏輯：
```typescript
const weeklyIncome = weeklySpending / (1 - savingsRate / 100);
const weeklySavings = weeklyIncome - weeklySpending;
```

### 潛在問題
- **儲蓄率接近 100%**：當 `savingsRate` 接近 100% 時，`(1 - savingsRate / 100)` 接近 0，會導致 `weeklyIncome` 趨於無窮大
- **儲蓄率 = 100%**：會導致除零錯誤
- **儲蓄率 > 100%**：理論上不應該發生，但需要防護

### 建議
```typescript
if (savingsRate > 0 && savingsRate < 100 && weeklySpending > 0) {
  const weeklyIncome = weeklySpending / (1 - savingsRate / 100);
  weeklySavings = weeklyIncome - weeklySpending;
  // 添加合理性檢查
  if (weeklySavings > weeklyIncome * 0.99) {
    // 儲蓄率過高，可能計算有誤
    weeklySavings = weeklyIncome * 0.99;
  }
}
```

**決策：** 是否需要添加邊界檢查和合理性驗證？

---

## 2. Dashboard 錯誤處理和用戶提示

### 目前狀況
- API 失敗時只有 `console.error`，沒有用戶可見的錯誤提示
- 用戶可能不知道數據載入失敗

### 建議
添加錯誤狀態和用戶提示：
```typescript
const [error, setError] = useState<string | null>(null);

// 在 loadData 中
catch (error) {
  setError('載入數據時發生錯誤，請稍後再試');
  console.error('Failed to load data:', error);
}

// 在 UI 中顯示錯誤
{error && (
  <Card className="bg-red-50 dark:bg-red-900/20 border-red-200">
    <p className="text-red-800 dark:text-red-200">{error}</p>
  </Card>
)}
```

**決策：** 是否需要添加錯誤提示 UI？

---

## 3. Dashboard 手動刷新功能

### 目前狀況
- Records 和 Goals 頁面在操作後會自動更新
- Dashboard 沒有手動刷新按鈕
- 如果用戶在 LINE Bot 添加記錄，Dashboard 不會自動更新

### 建議選項

#### 選項 A：添加手動刷新按鈕
```typescript
<Button onClick={loadData}>
  <RefreshCw className="w-4 h-4 mr-2" />
  刷新數據
</Button>
```

#### 選項 B：添加自動刷新（可選）
- 只在用戶切換回頁面時刷新（使用 `document.visibilitychange`）
- 或添加一個「自動刷新」開關

**決策：** 是否需要手動刷新功能？如果需要，選擇哪種方式？

---

## 4. 數據載入的 Loading 狀態一致性

### 目前狀況
- Dashboard 有 Skeleton Loading
- Planning 有 LoadingAnimation
- Records 和 Goals 的 Loading 狀態可能不一致

### 建議
統一所有頁面的 Loading 狀態樣式，確保用戶體驗一致。

**決策：** 是否需要統一 Loading 狀態？

---

## 5. API 錯誤處理的一致性

### 目前狀況
- 不同頁面的錯誤處理方式可能不一致
- 有些只 console.error，有些有用戶提示

### 建議
建立統一的錯誤處理機制：
- 統一錯誤提示組件
- 統一錯誤處理邏輯
- 統一錯誤訊息格式

**決策：** 是否需要統一錯誤處理機制？

---

## 6. 財務規劃報告的數據驗證

### 目前狀況
- 財務規劃報告依賴 LLM 生成的數據
- 如果 LLM 返回異常數據（例如儲蓄率 > 100%），可能導致顯示問題

### 建議
在顯示前驗證數據的合理性：
- 儲蓄率範圍：0-100%
- 金額必須為正數
- 日期必須有效

**決策：** 是否需要添加數據驗證？

---

## 總結

這些都是**可選的改進點**，不是必須的。根據項目時間和優先級來決定：

**高優先級（建議實施）：**
1. ✅ 第三個統計卡片的邊界檢查（避免除零錯誤）
2. ✅ Dashboard 錯誤提示（改善用戶體驗）

**中優先級（可選）：**
3. Dashboard 手動刷新功能
4. 統一 Loading 狀態

**低優先級（未來考慮）：**
5. 統一錯誤處理機制
6. 數據驗證

