# 智選理財家（Smart Finance Planner）

LLM 驅動的全端智能記帳與財務規劃服務

## 專題概述

結合 Web 全端服務、LINE Chatbot、LLM 語義理解與財務規劃能力，打造一個「能記帳、也能替你理財」的完整服務。

詳細規格請參考 [SmartFinanceProposal.md](./SmartFinanceProposal.md)

## 技術棧

- **前端**: Next.js 14+ (App Router) + TypeScript + Tailwind CSS
- **後端**: Next.js API Routes + MongoDB
- **LINE Bot**: LINE Messaging API + LIFF
- **LLM**: OpenAI API (Function Calling)
- **圖片**: Cloudinary
- **部署**: Vercel

## 快速開始

### Web 應用

訪問部署網站，註冊帳號後即可開始使用。
https://planova-smart-financial-planner.vercel.app/

### LINE Bot

搜尋 LINE ID `@129sanuz`，加入好友後即可開始記帳。
https://line.me/R/ti/p/@129sanuz

## 功能特性

### 核心功能

- ✅ **用戶認證**：註冊/登入、LINE Login 整合
- ✅ **記帳管理**：收入/支出記錄、類別分類、日期管理
- ✅ **數據可視化**：Dashboard 收支趨勢、類別分析、圖表展示
- ✅ **財務目標**：目標設定、進度追蹤、達成時間預估
- ✅ **智能規劃**：LLM 驅動的財務規劃報告、行為調整建議
- ✅ **LINE Bot**：自然語言記帳、對話記憶、上下文理解
- ✅ **資料同步**：Web 與 LINE Bot 雙向同步


## 使用說明

### Web 應用

1. **註冊帳號**: 創建新帳號
2. **記帳**: 添加收入/支出記錄
3. **設定目標**: 設定財務目標
4. **查看分析**: Dashboard 查看收支趨勢和類別分析

### LINE Bot

1. **加入好友**: 搜尋 LINE ID `@129sanuz`
2. **自然語言記帳**: 直接說「晚餐150元」、「午餐200元，飲食」等
3. **查詢記錄**: 詢問「今天花了多少」、「最近幾筆」等
4. **資料同步**: 與 Web 應用資料自動同步

## 開發狀態

✅ **核心功能已完成**  
✅ **財務規劃功能已上線**  
✅ **收據 OCR 功能已實現**  
⏳ **持續優化中**（UI/UX、Prompt 工程）

---

開發者請參考 [DEV.md](./DEV.md)
