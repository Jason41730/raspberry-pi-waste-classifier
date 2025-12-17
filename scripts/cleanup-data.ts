/**
 * 資料清洗腳本
 * 
 * 功能：
 * 1. 遷移舊的 expenses collection 到 accountRecords
 * 2. 清理重複記錄
 * 3. 修正資料格式不一致
 * 4. 驗證資料完整性
 * 
 * 使用方式：
 * npx tsx scripts/cleanup-data.ts [--dry-run] [--migrate-expenses] [--dedupe] [--validate]
 */

// 延遲載入，避免在檢查參數時就要求環境變數
let getDb: any;
let COLLECTIONS: any;
let ObjectId: any;

async function loadMongoDB() {
  if (!getDb) {
    const mongodb = await import('../lib/mongodb');
    getDb = mongodb.getDb;
    COLLECTIONS = mongodb.COLLECTIONS;
    const mongo = await import('mongodb');
    ObjectId = mongo.ObjectId;
  }
}

interface CleanupOptions {
  dryRun: boolean;
  migrateExpenses: boolean;
  dedupe: boolean;
  validate: boolean;
}

/**
 * 遷移舊的 expenses collection 到 accountRecords
 */
async function migrateExpenses(dryRun: boolean): Promise<void> {
  await loadMongoDB();
  const db = await getDb();
  const expensesCollection = db.collection(COLLECTIONS.EXPENSES);
  const accountRecordsCollection = db.collection(COLLECTIONS.ACCOUNT_RECORDS);

  console.log('📦 開始遷移 expenses 資料...');

  // 取得所有 expenses
  const expenses = await expensesCollection.find({}).toArray();
  console.log(`   找到 ${expenses.length} 筆 expenses 記錄`);

  if (expenses.length === 0) {
    console.log('   ✅ 沒有需要遷移的資料');
    return;
  }

  let migrated = 0;
  let skipped = 0;
  let errors = 0;

  for (const expense of expenses) {
    try {
      // 檢查是否已經存在於 accountRecords（避免重複）
      const existing = await accountRecordsCollection.findOne({
        userId: expense.user_id,
        amount: expense.amount,
        ts: expense.ts,
      });

      if (existing) {
        skipped++;
        continue;
      }

      // 轉換格式
      const date = expense.ts ? expense.ts.split('T')[0] : new Date().toISOString().split('T')[0];
      const ts = expense.ts || new Date().toISOString();

      const accountRecord = {
        userId: expense.user_id,
        type: 'expense' as const, // 舊資料預設為支出
        amount: expense.amount,
        category: expense.category || null,
        description: expense.note || '',
        date,
        ts,
        source: 'line' as const, // 舊資料來自 LINE Bot
        createdAt: expense.createdAt || new Date(),
        updatedAt: new Date(),
      };

      if (!dryRun) {
        await accountRecordsCollection.insertOne(accountRecord);
      }
      migrated++;
    } catch (error) {
      console.error(`   ❌ 遷移失敗 (user_id: ${expense.user_id}, amount: ${expense.amount}):`, error);
      errors++;
    }
  }

  console.log(`   ✅ 遷移完成：${migrated} 筆成功，${skipped} 筆已存在，${errors} 筆失敗`);

  if (!dryRun && migrated > 0) {
    console.log('   💡 建議：遷移完成後可以刪除 expenses collection');
  }
}

/**
 * 清理重複記錄
 */
async function dedupeRecords(dryRun: boolean): Promise<void> {
  await loadMongoDB();
  const db = await getDb();
  const collection = db.collection(COLLECTIONS.ACCOUNT_RECORDS);

  console.log('🔍 開始清理重複記錄...');

  // 找出重複記錄（相同 userId, amount, date, description）
  const duplicates = await collection
    .aggregate([
      {
        $group: {
          _id: {
            userId: '$userId',
            amount: '$amount',
            date: '$date',
            description: '$description',
          },
          count: { $sum: 1 },
          ids: { $push: '$_id' },
        },
      },
      {
        $match: {
          count: { $gt: 1 },
        },
      },
    ])
    .toArray();

  console.log(`   找到 ${duplicates.length} 組重複記錄`);

  let deleted = 0;

  for (const dup of duplicates) {
    // 保留最早的一筆，刪除其他的
    const ids = dup.ids as InstanceType<typeof ObjectId>[];
    const toDelete = ids.slice(1); // 保留第一筆

    if (!dryRun) {
      await collection.deleteMany({
        _id: { $in: toDelete },
      });
    }
    deleted += toDelete.length;
  }

  console.log(`   ✅ 清理完成：刪除 ${deleted} 筆重複記錄`);
}

/**
 * 驗證資料完整性
 */
async function validateData(): Promise<void> {
  await loadMongoDB();
  const db = await getDb();
  const collection = db.collection(COLLECTIONS.ACCOUNT_RECORDS);

  console.log('✅ 開始驗證資料完整性...');

  const issues: string[] = [];

  // 檢查必填欄位
  const missingFields = await collection
    .find({
      $or: [
        { userId: { $exists: false } },
        { amount: { $exists: false } },
        { date: { $exists: false } },
        { ts: { $exists: false } },
        { type: { $exists: false } },
      ],
    })
    .toArray();

  if (missingFields.length > 0) {
    issues.push(`   ⚠️  找到 ${missingFields.length} 筆記錄缺少必填欄位`);
  }

  // 檢查金額有效性
  const invalidAmounts = await collection
    .find({
      $or: [
        { amount: { $lte: 0 } },
        { amount: { $type: 'string' } }, // 金額應該是數字
      ],
    })
    .toArray();

  if (invalidAmounts.length > 0) {
    issues.push(`   ⚠️  找到 ${invalidAmounts.length} 筆記錄金額無效`);
  }

  // 檢查日期格式
  const invalidDates = await collection
    .find({
      date: { $not: /^\d{4}-\d{2}-\d{2}$/ },
    })
    .toArray();

  if (invalidDates.length > 0) {
    issues.push(`   ⚠️  找到 ${invalidDates.length} 筆記錄日期格式不正確`);
  }

  // 檢查 type 欄位
  const invalidTypes = await collection
    .find({
      type: { $nin: ['income', 'expense'] },
    })
    .toArray();

  if (invalidTypes.length > 0) {
    issues.push(`   ⚠️  找到 ${invalidTypes.length} 筆記錄類型不正確`);
  }

  // 統計資訊
  const total = await collection.countDocuments();
  const byType = await collection
    .aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const bySource = await collection
    .aggregate([
      {
        $group: {
          _id: '$source',
          count: { $sum: 1 },
        },
      },
    ])
    .toArray();

  console.log(`   📊 總記錄數：${total}`);
  console.log(`   📊 按類型分類：`);
  byType.forEach((item: any) => {
    console.log(`      - ${item._id || '(null)'}: ${item.count} 筆`);
  });
  console.log(`   📊 按來源分類：`);
  bySource.forEach((item: any) => {
    console.log(`      - ${item._id || '(null)'}: ${item.count} 筆`);
  });

  if (issues.length === 0) {
    console.log('   ✅ 資料驗證通過，沒有發現問題');
  } else {
    console.log('   ⚠️  發現以下問題：');
    issues.forEach((issue) => console.log(issue));
  }
}

/**
 * 修正資料格式
 */
async function fixDataFormat(dryRun: boolean): Promise<void> {
  await loadMongoDB();
  const db = await getDb();
  const collection = db.collection(COLLECTIONS.ACCOUNT_RECORDS);

  console.log('🔧 開始修正資料格式...');

  let fixed = 0;

  // 修正缺少 type 的記錄（預設為 expense）
  const missingType = await collection
    .find({ type: { $exists: false } })
    .toArray();

  if (missingType.length > 0) {
    if (!dryRun) {
      await collection.updateMany(
        { type: { $exists: false } },
        { $set: { type: 'expense' } }
      );
    }
    fixed += missingType.length;
    console.log(`   ✅ 修正 ${missingType.length} 筆缺少 type 的記錄`);
  }

  // 修正缺少 source 的記錄（預設為 line）
  const missingSource = await collection
    .find({ source: { $exists: false } })
    .toArray();

  if (missingSource.length > 0) {
    if (!dryRun) {
      await collection.updateMany(
        { source: { $exists: false } },
        { $set: { source: 'line' } }
      );
    }
    fixed += missingSource.length;
    console.log(`   ✅ 修正 ${missingSource.length} 筆缺少 source 的記錄`);
  }

  // 修正缺少 createdAt 的記錄
  const missingCreatedAt = await collection
    .find({ createdAt: { $exists: false } })
    .toArray();

  if (missingCreatedAt.length > 0) {
    if (!dryRun) {
      await collection.updateMany(
        { createdAt: { $exists: false } },
        { $set: { createdAt: new Date() } }
      );
    }
    fixed += missingCreatedAt.length;
    console.log(`   ✅ 修正 ${missingCreatedAt.length} 筆缺少 createdAt 的記錄`);
  }

  if (fixed === 0) {
    console.log('   ✅ 沒有需要修正的資料');
  } else {
    console.log(`   ✅ 總共修正 ${fixed} 筆記錄`);
  }
}

/**
 * 主函數
 */
async function main() {
  const args = process.argv.slice(2);
  const options: CleanupOptions = {
    dryRun: args.includes('--dry-run'),
    migrateExpenses: args.includes('--migrate-expenses') || args.includes('--all'),
    dedupe: args.includes('--dedupe') || args.includes('--all'),
    validate: args.includes('--validate') || args.includes('--all'),
  };

  if (!options.migrateExpenses && !options.dedupe && !options.validate) {
    console.log('📋 資料清洗腳本');
    console.log('\n請指定要執行的操作：');
    console.log('  --migrate-expenses  遷移舊的 expenses 資料到 accountRecords');
    console.log('  --dedupe            清理重複記錄');
    console.log('  --validate          驗證資料完整性（會自動修正格式）');
    console.log('  --all               執行所有操作');
    console.log('  --dry-run           預覽模式（不實際修改）');
    console.log('\n使用 npm scripts：');
    console.log('  npm run cleanup:preview    # 預覽所有操作');
    console.log('  npm run cleanup:all         # 執行所有操作');
    console.log('  npm run cleanup:migrate     # 只遷移 expenses');
    console.log('  npm run cleanup:dedupe      # 只清理重複記錄');
    console.log('  npm run cleanup:validate    # 只驗證資料');
    console.log('\n⚠️  注意：執行前請確保 MONGODB_URI 環境變數已設定');
    process.exit(0);
  }

  // 檢查環境變數
  if (!process.env.MONGODB_URI) {
    console.error('❌ 錯誤：請設定 MONGODB_URI 環境變數');
    console.error('   例如：export MONGODB_URI="mongodb+srv://..."');
    process.exit(1);
  }

  if (options.dryRun) {
    console.log('🔍 預覽模式（不會實際修改資料）\n');
  }

  try {
    if (options.migrateExpenses) {
      await migrateExpenses(options.dryRun);
      console.log('');
    }

    if (options.dedupe) {
      await dedupeRecords(options.dryRun);
      console.log('');
    }

    // 總是執行格式修正（在驗證之前）
    await fixDataFormat(options.dryRun);
    console.log('');

    if (options.validate) {
      await validateData();
      console.log('');
    }

    console.log('✅ 資料清洗完成！');
  } catch (error) {
    console.error('❌ 資料清洗失敗：', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

main();

