// 段階1のエントリーポイント：3D表示・正面図・⇄回転ボタンを連動させる
import { createStage1TestGrid, rotateGridClockwise } from './board.js';
import { GlassBoxRenderer3D } from './renderer3d.js';
import { FrontView } from './frontView.js';

function preventUnwantedSafariGestures() {
  // ピンチズーム防止（iOS Safari）
  document.addEventListener(
    'gesturestart',
    (e) => {
      e.preventDefault();
    },
    { passive: false }
  );

  // 引っ張り更新・画面スクロール防止
  document.addEventListener(
    'touchmove',
    (e) => {
      e.preventDefault();
    },
    { passive: false }
  );

  // ボタン以外のダブルタップズーム防止（ボタンの素早い連打は妨げない）
  let lastTouchEnd = 0;
  document.addEventListener(
    'touchend',
    (e) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 300 && !e.target.closest('button')) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    },
    { passive: false }
  );
}

function init() {
  preventUnwantedSafariGestures();

  const sceneMount = document.getElementById('scene-container');
  const frontGridEl = document.getElementById('front-view-grid');
  const frontHeightsEl = document.getElementById('front-view-heights');
  const rotateBtn = document.getElementById('btn-rotate');
  const fallbackEl = document.getElementById('webgl-fallback');

  let grid = createStage1TestGrid();
  const frontView = new FrontView(frontGridEl, frontHeightsEl);

  let renderer3d = null;
  try {
    renderer3d = new GlassBoxRenderer3D(sceneMount);
    renderer3d.renderGrid(grid);
  } catch (err) {
    console.error('3D表示の初期化に失敗しました:', err);
    if (fallbackEl) {
      fallbackEl.hidden = false;
    }
  }

  frontView.render(grid);

  const handleRotate = () => {
    grid = rotateGridClockwise(grid);
    if (renderer3d) {
      renderer3d.renderGrid(grid);
      renderer3d.triggerClockwiseRotationAnimation();
    }
    frontView.render(grid);
  };

  rotateBtn.addEventListener('click', handleRotate);

  // 画面リサイズ・回転時のカメラ調整
  const handleResize = () => {
    if (renderer3d) {
      renderer3d.resize();
    }
  };
  window.addEventListener('resize', handleResize);
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(handleResize);
    ro.observe(sceneMount);
  }
}

init();
