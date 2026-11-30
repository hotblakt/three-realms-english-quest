# 9A-3C · Eiku Premium Manga Rendering

獨立試驗沿用 PR #50 角色整合與 Cinematic C。首次導入正式角色，保留 GLB 的姿勢、貼圖、模型比例、場景、鏡頭和曝光作為共同控制。First Playable 2.0 可獨立演進。製作人以原先 2/5 為比較起點，4/5 由實機評分確認。

| 模式 | 渲染 | 固定條件 |
| --- | --- | --- |
| A | Three.js 原始 glTF 材質、場景燈光 | 同一 GLB 實例、接地、姿勢、鏡頭、位置與畫質 |
| B | PR #50 Premium Manga C 高畫質基準，含原輪廓 | 比較時鎖 High、陰影分界 0.22、輪廓 1.8 CSS px |
| C | 角色方向補光、暖顏與冷影、原貼圖深色線保留、頭頂高光衰減、局部細輪廓 | 相同主光、相同鏡頭及視野；附加材質與輪廓使用獨立 shader variant |

C 保留 Blender／glTF 資料。V1.0 的單材質和單底色貼圖使用角色局部位置和底色明度近似臉、眼附近線條和頭髮。模型正面校準和檢視旋轉各自控制。無眼部獨立遮罩、臉部 SDF 或客製法線。瀏海遮擋與原貼圖烘焙高光仍可見。專用臉部／眼部遮罩、頭髮遮罩或獨立材質留待角色工廠等對應資產交付再測。無新增 WebGL pass、陰影貼圖或模型紋理。B/C 各以同一原幾何額外繪製一次反殼輪廓。低畫質降低 DPR 上限（1.4 → 0.85）、關閉場景陰影並減弱第三亮階和輪廓。沒有新增依賴，建置附 Three.js MIT 聲明。

## 私人手機預覽方案

1. 從本 PR 的固定 Candidate SHA checkout 後依 lockfile 執行 `npm ci` 和 `npm run build:eiku-lab`。只取 `dist/eiku-premium-lab/` 作為壓縮或上架內容，檢查沒有 GLB、來源圖和私人畫面。
2. 使用核准、啟用帳號驗證與有效 HTTPS 的既有私人預覽路徑，掛在獨立路徑或實例，先以已登出工作階段確認伺服器拒絕存取。鑑權覆蓋 HTML、JS、CSS 和直接資源網址。保留頁面的 CSP。不啟動公開 Pages 或正式部署。可在同裝置以 localhost 供工程驗證。
3. 製作人在 GitHub 私人封存依既有授權下載 Eiku V1.0 GLB 到「檔案」，以 Safari 開預覽、從本機挑選。頁面先驗 SHA-256，再以內嵌資源載入。預覽站無 GLB URL、上傳表單或模型快取。關閉預覽頁或按卸載可釋放資源。
4. iPhone 和 iPad 橫向各測 High 與 Low。先用臉部特寫確認正面朝向，再於同設定切 A/B/C。保留 Cinematic C、全身特寫與臉部特寫。按「隱藏設定」截圖，點畫面恢復。固定擷取亦可用 `?capture&mode=C&view=face&angle=-60&front=90`，換模式時只改 `mode`。畫面只存私人審查資料。
5. 各裝置記錄型號、系統版本、方向、畫質、視角、冷載首次準備及第一幀體感，暖機後 A/B/C 每組量測三次，每次 5 秒。報中位數、p95、draw calls、triangles，及是否出現黑屏或重載。GL 程式準備和第一次 draw CPU 計時包含瀏覽器與驅動排程，無法當作精準 GPU 計時。畫面閒置時不連續渲染。
6. 製作人以同姿勢比較眼神可讀性、臉部暗部、髮束、外輪廓和整體日系質感。4/5 目標和 60 FPS 期待由 iPhone/iPad 實測驗收，30 FPS 是本實驗的最低參考門檻。模型、比對圖及 mobile 測量結果只經私人交接。

## 技術參考

- [Arc System Works · Guilty Gear Xrd GDC 2015](https://www.gdcvault.com/play/1022031)｜依角色控制光向、陰影與輪廓。Strive 用於觀察臉部與輪廓的畫面表現。
- [Cygames · Granblue Fantasy: Relink 角色造型分享](https://www.youtube.com/watch?v=rrDDT2nKseg)｜角色各部位形體、材質和美術一致性。用於保留 Eiku 五官和原有配件識別。
- [CyberConnect2 訪談](https://www.t-ono.net/interview/taichiro-miyazaki-interview-anime-expo-2023.html)｜Demon Slayer 的風格化角色與 cel 表達。用於審視暗部面積及眼髮交界。
