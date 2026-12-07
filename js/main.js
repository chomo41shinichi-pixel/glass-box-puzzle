// 段階2のエントリーポイント：おじさんの操作・影・投げる・落下・回転・段の半透明化を連動
import { GRID_SIZE, STAGE2_TEST_PAIRS } from './config.js';
import {
  clampLeftColumn,
  createInitialTestGrid,
  dropPair,
  previewPairLanding,
  rotateGridClockwise,
} from './board.js';
import { GlassBoxRenderer3D } from './renderer3d.js';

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
  const fallbackEl = document.getElementById('webgl-fallback');
  const toastEl = document.getElementById('status-toast');

  const layerButtons = Array.from(document.querySelectorAll('.layer-btn'));
  const distButtons = Array.from(document.querySelectorAll('.dist-btn'));
  const leftBtn = document.getElementById('btn-left');
  const rightBtn = document.getElementById('btn-right');
  const swapBtn = document.getElementById('btn-swap');
  const rotateBtn = document.getElementById('btn-rotate');
  const throwBtn = document.getElementById('btn-throw');

  // ゲーム状態（段階2）
  let grid = createInitialTestGrid();
  let leftCol = 2; // 0〜4（1〜5列目、最初は中央の3・4列目）
  let targetZ = 5; // 5=近(手前から1マス目), 4=中(2マス目), 3=遠(3マス目)
  let pairIndex = 0;
  let currentPair = [...STAGE2_TEST_PAIRS[pairIndex]];
  let translucentMinLayer = null;
  let isThrowing = false;
  let isCarryingIn = false;
  let toastTimer = null;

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

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 1800);
  }

  function syncUiAndPreview() {
    const busy = isThrowing || isCarryingIn;
    const preview = previewPairLanding(
      grid,
      leftCol,
      targetZ,
      currentPair[0],
      currentPair[1]
    );

    if (renderer3d) {
      renderer3d.setThrowerState(
        leftCol,
        currentPair[0],
        currentPair[1],
        targetZ,
        !isThrowing
      );
      renderer3d.renderLandingShadows(preview, !busy);
    }

    // ボタン状態の更新
    leftBtn.disabled = busy || leftCol <= 0;
    rightBtn.disabled = busy || leftCol >= GRID_SIZE - 2;
    swapBtn.disabled = busy;
    rotateBtn.disabled = busy;
    throwBtn.disabled = busy;

    for (const btn of distButtons) {
      const z = Number(btn.dataset.z);
      btn.classList.toggle('is-active', z === targetZ);
      btn.disabled = busy;
    }

    for (const btn of layerButtons) {
      const val = btn.dataset.minLayer === '' ? null : Number(btn.dataset.minLayer);
      btn.classList.toggle('is-active', val === translucentMinLayer);
    }
  }

  function startCarryInNextPair() {
    if (!renderer3d) {
      isCarryingIn = false;
      syncUiAndPreview();
      return;
    }
    isCarryingIn = true;
    syncUiAndPreview();
    renderer3d.triggerCarryIn(() => {
      isCarryingIn = false;
      syncUiAndPreview();
    });
  }

  // 横移動（← / →）
  leftBtn.addEventListener('click', () => {
    if (isThrowing || isCarryingIn) return;
    leftCol = clampLeftColumn(leftCol - 1);
    syncUiAndPreview();
  });

  rightBtn.addEventListener('click', () => {
    if (isThrowing || isCarryingIn) return;
    leftCol = clampLeftColumn(leftCol + 1);
    syncUiAndPreview();
  });

  // 投げる距離（近・中・遠：手前の縁から1〜3マス目）
  for (const btn of distButtons) {
    btn.addEventListener('click', () => {
      if (isThrowing || isCarryingIn) return;
      targetZ = Number(btn.dataset.z);
      syncUiAndPreview();
    });
  }

  // 入れ替え（2人と組ごとくるっと入れ替え）
  swapBtn.addEventListener('click', () => {
    if (isThrowing || isCarryingIn) return;
    currentPair = [currentPair[1], currentPair[0]];
    if (renderer3d) {
      renderer3d.triggerSwapAnimation();
    }
    syncUiAndPreview();
  });

  // 容器の90度回転（⇄）
  rotateBtn.addEventListener('click', () => {
    if (isThrowing || isCarryingIn) return;
    grid = rotateGridClockwise(grid);
    if (renderer3d) {
      renderer3d.renderGrid(grid);
      renderer3d.triggerClockwiseRotationAnimation();
    }
    syncUiAndPreview();
  });

  // 中を確かめる表示（指定段以上を半透明）
  for (const btn of layerButtons) {
    btn.addEventListener('click', () => {
      const val = btn.dataset.minLayer === '' ? null : Number(btn.dataset.minLayer);
      translucentMinLayer = val;
      if (renderer3d) {
        renderer3d.setTranslucentMinLayer(translucentMinLayer);
        renderer3d.renderGrid(grid);
      }
      syncUiAndPreview();
    });
  }

  // 投げる・落下
  throwBtn.addEventListener('click', () => {
    if (isThrowing || isCarryingIn) return;

    const preview = previewPairLanding(
      grid,
      leftCol,
      targetZ,
      currentPair[0],
      currentPair[1]
    );

    if (preview.hasOverflow) {
      showToast('6段より上には置けません（場所か回転を変えてください）');
      return;
    }

    isThrowing = true;
    syncUiAndPreview();

    const commitDrop = () => {
      const dropped = dropPair(
        grid,
        leftCol,
        targetZ,
        currentPair[0],
        currentPair[1]
      );
      grid = dropped.grid;

      pairIndex = (pairIndex + 1) % STAGE2_TEST_PAIRS.length;
      currentPair = [...STAGE2_TEST_PAIRS[pairIndex]];
      isThrowing = false;

      if (renderer3d) {
        renderer3d.renderGrid(grid);
      }
      startCarryInNextPair();
    };

    if (renderer3d) {
      renderer3d.animateThrowAndFall(preview, commitDrop);
    } else {
      commitDrop();
    }
  });

  // 最初の組も画面の右外から運んで来る
  startCarryInNextPair();

  // リサイズ対応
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
