#!/usr/bin/env tsx
/**
 * 檢查 Next.js 16 params Promise 問題
 * 
 * 這個腳本會掃描所有 API routes，找出可能未正確處理 params Promise 的檔案
 * 
 * 使用方法：
 * npx tsx scripts/check-params.ts
 */

import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

interface Issue {
  file: string;
  line: number;
  issue: string;
  suggestion: string;
}

const issues: Issue[] = [];

function checkFile(filePath: string) {
  const content = readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');

  // 檢查是否有動態路由參數
  const hasDynamicRoute = filePath.includes('[') && filePath.includes(']');
  if (!hasDynamicRoute) return;

  // 檢查是否有 params 使用
  const hasParams = content.includes('params');
  if (!hasParams) return;

  lines.forEach((line, index) => {
    const lineNum = index + 1;

    // 檢查舊的寫法：params: { id: string }（沒有 Promise）
    if (line.includes('params') && line.includes(':') && line.includes('{') && line.includes('id') && !line.includes('Promise')) {
      // 但排除註解和已經正確的 await params
      if (!line.trim().startsWith('//') && !line.includes('await params')) {
        issues.push({
          file: filePath,
          line: lineNum,
          issue: '可能使用了舊的 params 寫法（非 Promise）',
          suggestion: '將 params 類型改為 Promise<{ id: string }>，並使用 await params',
        });
      }
    }

    // 檢查直接使用 params.id 而沒有 await
    if (line.includes('params.') && !line.includes('await') && !line.includes('Promise')) {
      // 排除註解和類型定義
      if (!line.trim().startsWith('//') && !line.includes(':') && !line.includes('type')) {
        issues.push({
          file: filePath,
          line: lineNum,
          issue: '直接使用 params.id 而沒有 await',
          suggestion: '使用 const { id } = await params; 或 await getIdParam(params)',
        });
      }
    }
  });
}

function scanDirectory(dir: string) {
  const entries = readdirSync(dir);

  for (const entry of entries) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);

    if (stat.isDirectory()) {
      scanDirectory(fullPath);
    } else if (entry === 'route.ts' || entry === 'route.js') {
      checkFile(fullPath);
    }
  }
}

// 開始掃描
const apiDir = join(process.cwd(), 'app', 'api');
if (statSync(apiDir).isDirectory()) {
  scanDirectory(apiDir);
}

// 輸出結果
if (issues.length === 0) {
  console.log('✅ 沒有發現 params Promise 相關問題！');
} else {
  console.log(`\n⚠️  發現 ${issues.length} 個潛在問題：\n`);
  issues.forEach((issue, index) => {
    console.log(`${index + 1}. ${issue.file}:${issue.line}`);
    console.log(`   問題：${issue.issue}`);
    console.log(`   建議：${issue.suggestion}\n`);
  });
  process.exit(1);
}


