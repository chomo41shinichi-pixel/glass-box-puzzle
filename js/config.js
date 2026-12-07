// ガラス箱パズル 共通設定（Three.jsに依存しない定数）

export const GRID_SIZE = 6;

// 箱の種類ごとの色と記号（見分けやすさ優先）
export const BOX_TYPES = {
  R: {
    id: 'R',
    label: '赤',
    color: '#E53935',
    border: '#B71C1C',
    symbol: '●',
    symbolColor: '#FFFFFF',
  },
  G: {
    id: 'G',
    label: '緑',
    color: '#2E9E5B',
    border: '#1B6B3B',
    symbol: '▲',
    symbolColor: '#FFFFFF',
  },
  B: {
    id: 'B',
    label: '青',
    color: '#1E78E8',
    border: '#114B9A',
    symbol: '■',
    symbolColor: '#FFFFFF',
  },
  Y: {
    id: 'Y',
    label: '黄',
    color: '#F2C91D',
    border: '#B89100',
    symbol: '★',
    symbolColor: '#3B2D00',
  },
  P: {
    id: 'P',
    label: '紫',
    color: '#9B4DCA',
    border: '#682B91',
    symbol: '◆',
    symbolColor: '#FFFFFF',
  },
  K: {
    id: 'K',
    label: '黒',
    color: '#252A34',
    border: '#0E1117',
    symbol: '✕',
    symbolColor: '#E2E8F0',
  },
};

// 投げる距離（手前の縁 z=5 が近・1マス目、z=4 が中・2マス目、z=3 が遠・3マス目）
export const THROW_DISTANCES = [
  { key: 'near', label: '近', z: 5 },
  { key: 'mid', label: '中', z: 4 },
  { key: 'far', label: '遠', z: 3 },
];

// 中を確かめる表示：選んだ段以上を半透明にする（1始まり、nullは透かしなし）
export const TRANSLUCENT_OPTIONS = [
  { minLayer: null, label: 'なし' },
  { minLayer: 6, label: '6段目' },
  { minLayer: 5, label: '5段以上' },
  { minLayer: 4, label: '4段以上' },
  { minLayer: 3, label: '3段以上' },
  { minLayer: 2, label: '2段以上' },
];

// 段階2の動作確認用に順番に出てくる箱の組
export const STAGE2_TEST_PAIRS = [
  ['R', 'G'],
  ['B', 'Y'],
  ['P', 'R'],
  ['G', 'B'],
  ['Y', 'P'],
  ['R', 'B'],
  ['G', 'Y'],
  ['P', 'G'],
];
