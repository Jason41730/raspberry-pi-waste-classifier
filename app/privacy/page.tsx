"use client";

import Layout from "@/components/layout/Layout";
import Card from "@/components/ui/Card";
import { Shield, ArrowLeft } from "lucide-react";
import Link from "next/link";
import Button from "@/components/ui/Button";

export default function PrivacyPage() {
  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* 返回按鈕 */}
        <Link href="/dashboard">
          <Button variant="ghost" className="mb-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            返回
          </Button>
        </Link>

        {/* 標題 */}
        <div className="flex items-center space-x-3">
          <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
            <Shield className="w-8 h-8 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">隱私權政策</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">最後更新日期：2024年12月</p>
          </div>
        </div>

        <Card>
          <div className="prose prose-slate dark:prose-invert max-w-none space-y-6">
            {/* 引言 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">1. 引言</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                Planova（以下簡稱「我們」或「本服務」）重視您的隱私權。本隱私權政策說明我們如何收集、使用、儲存和保護您的個人資料。使用本服務即表示您同意本政策的內容。
              </p>
            </section>

            {/* 資料收集 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">2. 我們收集的資料</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-medium text-gray-900 dark:text-gray-100 mb-2">2.1 帳號資訊</h3>
                  <ul className="list-disc list-inside space-y-1 text-gray-700 dark:text-gray-300 ml-4">
                    <li>姓名、電子郵件地址</li>
                    <li>登入憑證（經過加密處理）</li>
                    <li>第三方登入服務（如 Google、GitHub、LINE）的識別碼</li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-xl font-medium text-gray-900 dark:text-gray-100 mb-2">2.2 財務資料</h3>
                  <ul className="list-disc list-inside space-y-1 text-gray-700 dark:text-gray-300 ml-4">
                    <li>記帳記錄（收入、支出、類別、描述、日期）</li>
                    <li>財務目標（目標名稱、目標金額、目前儲蓄金額、目標日期）</li>
                    <li>財務規劃報告和建議</li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-xl font-medium text-gray-900 dark:text-gray-100 mb-2">2.3 使用資料</h3>
                  <ul className="list-disc list-inside space-y-1 text-gray-700 dark:text-gray-300 ml-4">
                    <li>使用服務的時間和頻率</li>
                    <li>功能使用情況</li>
                    <li>裝置資訊和瀏覽器類型</li>
                  </ul>
                </div>
              </div>
            </section>

            {/* 資料使用 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">3. 資料使用目的</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-3">
                我們使用您的資料用於以下目的：
              </p>
              <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300 ml-4">
                <li>提供和維護本服務的功能</li>
                <li>生成個人化的財務規劃建議</li>
                <li>處理您的記帳記錄和財務目標</li>
                <li>改善服務品質和使用者體驗</li>
                <li>發送重要的服務通知（如系統更新、安全警示）</li>
                <li>遵守法律義務和防範詐欺行為</li>
              </ul>
            </section>

            {/* 資料儲存與安全 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">4. 資料儲存與安全</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-medium text-gray-900 dark:text-gray-100 mb-2">4.1 資料儲存</h3>
                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    您的資料儲存在安全的雲端資料庫中，我們使用業界標準的加密技術保護資料傳輸和儲存。資料僅儲存在必要的期間內，或直到您要求刪除為止。
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-medium text-gray-900 dark:text-gray-100 mb-2">4.2 安全措施</h3>
                  <ul className="list-disc list-inside space-y-1 text-gray-700 dark:text-gray-300 ml-4">
                    <li>使用 HTTPS 加密傳輸</li>
                    <li>密碼經過雜湊處理，無法還原</li>
                    <li>定期進行安全審查和更新</li>
                    <li>限制資料庫存取權限</li>
                    <li>實施防火牆和入侵偵測系統</li>
                  </ul>
                </div>
              </div>
            </section>

            {/* 資料分享 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">5. 資料分享與揭露</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-3">
                我們不會出售、租賃或交易您的個人資料。我們僅在以下情況下分享您的資料：
              </p>
              <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300 ml-4">
                <li><strong>服務提供者：</strong>與協助我們營運服務的第三方（如雲端主機、資料庫服務）分享，這些服務提供者均受保密協議約束</li>
                <li><strong>法律要求：</strong>當法律、法規或法院命令要求時</li>
                <li><strong>保護權利：</strong>為保護我們的權利、財產或安全，或保護使用者或公眾的安全</li>
                <li><strong>業務轉讓：</strong>在合併、收購或資產出售的情況下，資料可能轉移給新的所有權人</li>
              </ul>
            </section>

            {/* AI 與第三方服務 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">6. AI 服務與第三方整合</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="text-xl font-medium text-gray-900 dark:text-gray-100 mb-2">6.1 AI 財務規劃</h3>
                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    我們使用 AI 技術（如大型語言模型）來生成個人化的財務規劃建議。您的財務資料會被傳送至 AI 服務提供者進行處理，但我們會確保：
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-gray-700 dark:text-gray-300 ml-4 mt-2">
                    <li>資料僅用於生成財務建議，不會用於訓練模型</li>
                    <li>資料傳輸經過加密</li>
                    <li>服務提供者遵守嚴格的資料保護標準</li>
                  </ul>
                </div>
                <div>
                  <h3 className="text-xl font-medium text-gray-900 dark:text-gray-100 mb-2">6.2 LINE Bot 整合</h3>
                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    如果您選擇綁定 LINE 帳號，我們會與 LINE Corporation 分享必要的識別資訊以提供服務。LINE 的使用條款和隱私權政策也適用於此整合。
                  </p>
                </div>
              </div>
            </section>

            {/* 您的權利 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">7. 您的權利</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-3">
                您對自己的個人資料享有以下權利：
              </p>
              <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300 ml-4">
                <li><strong>存取權：</strong>您可以隨時查看我們持有的您的個人資料</li>
                <li><strong>更正權：</strong>您可以要求更正不正確或不完整的資料</li>
                <li><strong>刪除權：</strong>您可以要求刪除您的帳號和所有相關資料</li>
                <li><strong>資料可攜權：</strong>您可以要求以結構化格式匯出您的資料</li>
                <li><strong>撤回同意：</strong>您可以隨時撤回對資料處理的同意</li>
              </ul>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mt-4">
                如需行使上述權利，請透過設定頁面或聯絡我們。
              </p>
            </section>

            {/* Cookie 與追蹤 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">8. Cookie 與追蹤技術</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-3">
                我們使用 Cookie 和類似技術來：
              </p>
              <ul className="list-disc list-inside space-y-1 text-gray-700 dark:text-gray-300 ml-4">
                <li>維持您的登入狀態</li>
                <li>記住您的偏好設定（如主題模式）</li>
                <li>分析服務使用情況以改善功能</li>
              </ul>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mt-4">
                您可以透過瀏覽器設定管理 Cookie，但這可能影響某些功能的正常運作。
              </p>
            </section>

            {/* 兒童隱私 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">9. 兒童隱私</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                本服務不適用於未滿 18 歲的使用者。我們不會故意收集未滿 18 歲兒童的個人資料。如果我們發現收集了兒童的資料，我們會立即刪除。
              </p>
            </section>

            {/* 政策變更 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">10. 政策變更</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                我們可能會不定期更新本隱私權政策。重大變更時，我們會透過電子郵件或服務內通知告知您。繼續使用服務即表示您接受更新後的政策。
              </p>
            </section>

            {/* 聯絡方式 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">11. 聯絡我們</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-3">
                如果您對本隱私權政策有任何疑問、意見或需要行使您的權利，請透過以下方式聯絡我們：
              </p>
              <div className="bg-gray-50 dark:bg-slate-800 rounded-lg p-4">
                <p className="text-gray-700 dark:text-gray-300">
                  <strong>Planova 團隊</strong><br />
                  電子郵件：透過設定頁面中的「聯絡我們」功能<br />
                  服務時間：週一至週五 09:00 - 18:00（台灣時間）
                </p>
              </div>
            </section>

            {/* 適用法律 */}
            <section>
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">12. 適用法律</h2>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                本隱私權政策適用於中華民國（台灣）法律。如有任何爭議，應以台灣法律為準據法，並由台灣法院管轄。
              </p>
            </section>
          </div>
        </Card>

        {/* 返回按鈕 */}
        <div className="flex justify-center pt-6">
          <Link href="/dashboard">
            <Button>
              <ArrowLeft className="w-4 h-4 mr-2" />
              返回儀表板
            </Button>
          </Link>
        </div>
      </div>
    </Layout>
  );
}

