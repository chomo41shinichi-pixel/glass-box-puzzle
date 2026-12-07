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
