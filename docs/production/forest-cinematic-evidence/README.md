# 電影感基準實際畫面

所有圖檔由 Chromium 直接擷取。表內除了連斬是 Phaser 畫布繪製完成時的 PNG，其餘含 HUD 的檔案是 Playwright 的 CSS 尺寸畫面擷取。連續 WebM 是遊戲 Canvas，沒有另行混音或後製。

| 地點及操作 | PR #46 | 1.52× 候選 |
| --- | --- | --- |
| 石燈小徑探索 | [原版](baseline-exploration.jpg) | [候選](framed-exploration.jpg) |
| 竹芽遭遇 | [原版](baseline-first-encounter.jpg) | [候選](framed-first-encounter.jpg) |
| 三連斬終擊 | [原版](baseline-three-hit-combo.png) | [候選](framed-three-hit-combo.png) |
| 守衛橙色預警 | [原版](baseline-guardian.jpg) | [候選](framed-guardian.jpg) |
| 手機 HUD | [原版](baseline-mobile-hud.jpg) | [候選](framed-mobile-hud.jpg) |
| 南口到首戰勝利 | [原版實拍](baseline-continuous.webm) | [候選實拍](framed-continuous.webm) |
| 模擬 iPad 軟體 WebGL | [原版](baseline-tablet-exploration.jpg) | [候選](tablet-exploration.jpg) |

[1.30× 寬景](wide-exploration.jpg) · [1.70× 近景](close-exploration.jpg) · [低畫質](low-exploration.jpg) · [256 第 0 格](framed-matched-idle.png) · [384 第 0 格](tier384-matched-idle.png)

照片的同位置比較使用受控座標。守衛畫面的前置通關收據為測試資料，紅橙預警實際由遊戲產生。兩段連續影片從新存檔入口開始操作觸控，到石燈試煉勝利。沒有傳送。連斬照片取自這兩段操作。

[視角、HUD 與紋理量測](audit.json) · [冷暖啟動與幀間隔](performance.json) · [首戰實測](combat-playtest.json)
