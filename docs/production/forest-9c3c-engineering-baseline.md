# 9C-3C｜工程基線整合

從 PR #55 的 `1e00f02494e3469c43154882ac5d53b7d2b1083f` 建立獨立候選，移植 PR #54 的 `c302f5af7737e56959290daa86b4506e94be2a72`。保留 #55 的戰鬥程式、Before／After 驗證和 Vite 整合入口，使用 #54 的 esbuild 單檔建置及 Chromium 測試。原先漏匯出 `height` 的多變數宣告維持原樣，以實際 Canvas 首幀覆蓋回歸。[PR #54](https://github.com/hotblakt/three-realms-english-quest/pull/54) · [PR #55](https://github.com/hotblakt/three-realms-english-quest/pull/55)

- 單檔正式產物 SHA-256 為 `493c6ce7cb99d3f62f680ed2d34f0ceb25e495b01a912b5c128490a912ce7fb5`。模擬 iPhone／iPad 橫向在 Chromium 驗證 560 × 295 背景、真實 Canvas 像素、計時、實際角色位移與雙指移動／閃避。
- 桌面 Chromium 以虛擬時鐘完成前兩戰。停用語音辨識後可以打開可選的英語活動、自行朗讀並進入守衛戰。Node VM 在兩組戰鬥設定各完成六場戰鬥、兩次守衛、風刃重玩與 180 秒上限。
- Vite 產物兩種渲染器各驗證 Before 和 After。Canvas 檢查不透明且非單色的實際畫素，Three.js 檢查 WebGL2 context 與連續繪圖。四組均驗證由開始進入倒數，以及觸控揮劍被戰鬥系統接收。WebGL 使用 SwiftShader，未做 Safari 實機驗收。
- 本機 npm ci、兩種正式建置、164 項 Node 回歸、11 項 Python 回歸、7 個 Chromium 情境及 Actions 語法檢查通過。既有 20 項 QA 測試維持待驗收。
- 用相同 npm 鎖檔條件重建 PR #55。一般 `dist` 與候選逐位元組相同，獨立 Vite 產物另外輸出至 `dist/first-playable-lab`。56 份原有公開素材無變更。沒有合併、部署或採購。

## 品質閘門與重現

先執行 `npm ci`、`npm run build` 和 `npm run build:first-playable`。執行 `npx playwright install --with-deps chromium` 安裝 CI 所需 Chromium，再執行 `node --test tests/forest-v3/gameplay-learning-9b1.browser.mjs`。本機已有 Chromium 時可指定 `CHROMIUM_BIN`。CI 的 PR Quality Node 工作涵蓋單檔與整合輸出。上游成功紀錄屬於各自提交，不能視為整合候選通過。[PR #54 CI](https://github.com/hotblakt/three-realms-english-quest/actions/runs/46286197411) · [PR #55 CI](https://github.com/hotblakt/three-realms-english-quest/actions/runs/46286808174)

## 執行記錄

- 開始時間（UTC）2026-11-30T00:01:22Z，從啟動至完成本機整合、驗證與整理紀錄為 125 秒。推送和 PR 查核另計。
- 人工介入 0 秒。實機 Safari、真實語音辨識及製作人手感評估尚未測量。
