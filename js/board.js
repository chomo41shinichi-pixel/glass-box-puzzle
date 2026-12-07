// 盤面の状態と判定・回転・落下の純粋な処理（Three.js不使用）
// 座標系:
//   x: 0(左) 〜 5(右)
//   y: 0(一番下の段=1段目) 〜 5(一番上の段=6段目)
//   z: 0(一番奥) 〜 5(一番手前)

import { GRID_SIZE } from './config.js';

/**
 * 空の 6×6×6 盤面を作る（grid[y][z][x]）
 */
export function createEmptyGrid() {
  const grid = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    const layer = [];
    for (let z = 0; z < GRID_SIZE; z++) {
      layer.push(new Array(GRID_SIZE).fill(null));
    }
    grid.push(layer);
  }
  return grid;
}

/**
 * 盤面のコピーを作る
 */
export function cloneGrid(grid) {
  return grid.map((layer) => layer.map((row) => row.slice()));
}

/**
 * 座標が容器の範囲内かどうか
 */
export function isInsideGrid(x, y, z) {
  return (
    x >= 0 &&
    x < GRID_SIZE &&
    y >= 0 &&
    y < GRID_SIZE &&
    z >= 0 &&
    z < GRID_SIZE
  );
}

/**
 * 指定座標に箱を置く
 */
export function setBox(grid, x, y, z, type) {
  if (!isInsideGrid(x, y, z)) {
    throw new RangeError(`座標が範囲外です: (${x}, ${y}, ${z})`);
  }
  grid[y][z][x] = type;
}

/**
 * 指定座標の箱を取得する
 */
export function getBox(grid, x, y, z) {
  if (!isInsideGrid(x, y, z)) {
    return null;
  }
  return grid[y][z][x];
}

/**
 * 左の箱の列番号を 0〜4（1〜5列目）に収める（右の箱はその隣の +1）
 */
export function clampLeftColumn(col) {
  return Math.max(0, Math.min(GRID_SIZE - 2, col));
}

/**
 * 容器を上から見て時計回りに90度回転させた新しい盤面を返す
 * 変換式: (x, z) -> (x' = GRID_SIZE - 1 - z, z' = x)
 *   奥左(0,0) -> 奥右(5,0) -> 手前右(5,5) -> 手前左(0,5) -> 奥左(0,0)
 */
export function rotateGridClockwise(grid) {
  const next = createEmptyGrid();
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const box = grid[y][z][x];
        if (box !== null) {
          const nextX = GRID_SIZE - 1 - z;
          const nextZ = x;
          next[y][nextZ][nextX] = box;
        }
      }
    }
  }
  return next;
}

/**
 * 指定した (x, z) に上から箱を1個落としたときの着地段 (0〜6) を返す
 * 6 を返した場合は、すでに6段目まで埋まっていてはみ出す状態
 */
export function getLandingY(grid, x, z) {
  for (let y = GRID_SIZE - 1; y >= 0; y--) {
    if (grid[y][z][x] !== null) {
      return y + 1;
    }
  }
  return 0;
}

/**
 * 今の位置（左の箱の列 leftCol）と距離（手前の縁からの行 targetZ: 5〜3）で
 * 2個の箱を投げたときの着地先を計算する（影の表示と落下用）
 */
export function previewPairLanding(grid, leftCol, targetZ, leftType, rightType) {
  const safeLeftCol = clampLeftColumn(leftCol);
  const rightCol = safeLeftCol + 1;

  const leftY = getLandingY(grid, safeLeftCol, targetZ);
  const rightY = getLandingY(grid, rightCol, targetZ);

  const left = {
    x: safeLeftCol,
    y: leftY,
    z: targetZ,
    type: leftType,
    overflow: leftY >= GRID_SIZE,
  };
  const right = {
    x: rightCol,
    y: rightY,
    z: targetZ,
    type: rightType,
    overflow: rightY >= GRID_SIZE,
  };

  return {
    left,
    right,
    hasOverflow: left.overflow || right.overflow,
  };
}

/**
 * 2個の箱を投げ入れて着地させた新しい盤面を返す
 * はみ出す場合は元の盤面のコピーを返し hasOverflow: true で知らせる
 */
export function dropPair(grid, leftCol, targetZ, leftType, rightType) {
  const preview = previewPairLanding(grid, leftCol, targetZ, leftType, rightType);
  const next = cloneGrid(grid);

  if (!preview.hasOverflow) {
    setBox(next, preview.left.x, preview.left.y, preview.left.z, preview.left.type);
    setBox(next, preview.right.x, preview.right.y, preview.right.z, preview.right.type);
  }

  return {
    grid: next,
    placements: [preview.left, preview.right],
    hasOverflow: preview.hasOverflow,
  };
}

/**
 * 動作確認用の初期テスト配置（全5色＋黒、宙に浮く箱なし、非対称）
 */
export function createStage1TestGrid() {
  const grid = createEmptyGrid();

  // 手前左 (x=0, z=5): 高さ3（赤・赤・黄）
  setBox(grid, 0, 0, 5, 'R');
  setBox(grid, 0, 1, 5, 'R');
  setBox(grid, 0, 2, 5, 'Y');

  // 手前左の隣 (x=1, z=5): 高さ1（黒）
  setBox(grid, 1, 0, 5, 'K');

  // 手前右寄り (x=4, z=4): 高さ2（青・青）
  setBox(grid, 4, 0, 4, 'B');
  setBox(grid, 4, 1, 4, 'B');

  // 中央付近 (x=2, z=2): 高さ4（緑・緑・紫・黒）
  setBox(grid, 2, 0, 2, 'G');
  setBox(grid, 2, 1, 2, 'G');
  setBox(grid, 2, 2, 2, 'P');
  setBox(grid, 2, 3, 2, 'K');

  // 奥右 (x=5, z=0): 高さ3（黄・紫・赤）
  setBox(grid, 5, 0, 0, 'Y');
  setBox(grid, 5, 1, 0, 'P');
  setBox(grid, 5, 2, 0, 'R');

  // 奥左寄り (x=1, z=1): 高さ2（黒・緑）
  setBox(grid, 1, 0, 1, 'K');
  setBox(grid, 1, 1, 1, 'G');

  // 右中央 (x=5, z=3): 高さ1（青）
  setBox(grid, 5, 0, 3, 'B');

  return grid;
}

export const createInitialTestGrid = createStage1TestGrid;
