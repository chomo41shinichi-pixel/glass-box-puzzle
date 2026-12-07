// 上部の隅に表示する「正面図」の描画（Three.js不使用）
import { BOX_TYPES, GRID_SIZE } from './config.js';
import { getColumnHeights, getFrontView } from './board.js';

/**
 * 記号をくっきり表示するSVG（iPhoneの絵文字変換を回避）
 */
function createSymbolSvg(typeId, color) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('front-cell-symbol');

  let shape = null;
  switch (typeId) {
    case 'R': {
      shape = document.createElementNS(ns, 'circle');
      shape.setAttribute('cx', '12');
      shape.setAttribute('cy', '12');
      shape.setAttribute('r', '6.5');
      shape.setAttribute('fill', color);
      break;
    }
    case 'G': {
      shape = document.createElementNS(ns, 'polygon');
      shape.setAttribute('points', '12,4.5 19.5,18 4.5,18');
      shape.setAttribute('fill', color);
      break;
    }
    case 'B': {
      shape = document.createElementNS(ns, 'rect');
      shape.setAttribute('x', '6');
      shape.setAttribute('y', '6');
      shape.setAttribute('width', '12');
      shape.setAttribute('height', '12');
      shape.setAttribute('rx', '1.8');
      shape.setAttribute('fill', color);
      break;
    }
    case 'Y': {
      shape = document.createElementNS(ns, 'polygon');
      shape.setAttribute(
        'points',
        '12,3.8 14.3,9 20,9.5 15.6,13.2 17,18.8 12,15.8 7,18.8 8.4,13.2 4,9.5 9.7,9'
      );
      shape.setAttribute('fill', color);
      break;
    }
    case 'P': {
      shape = document.createElementNS(ns, 'polygon');
      shape.setAttribute('points', '12,4 19,12 12,20 5,12');
      shape.setAttribute('fill', color);
      break;
    }
    case 'K': {
      shape = document.createElementNS(ns, 'path');
      shape.setAttribute('d', 'M7 7 L17 17 M17 7 L7 17');
      shape.setAttribute('stroke', color);
      shape.setAttribute('stroke-width', '3.2');
      shape.setAttribute('stroke-linecap', 'round');
      break;
    }
    default:
      break;
  }

  if (shape) {
    svg.appendChild(shape);
  }
  return svg;
}

export class FrontView {
  constructor(gridEl, heightsEl) {
    this.gridEl = gridEl;
    this.heightsEl = heightsEl;
    this.cells = [];
    this.heightBadges = [];
    this._buildDom();
  }

  _buildDom() {
    this.gridEl.innerHTML = '';
    this.heightsEl.innerHTML = '';

    // 上段 y=5 から下段 y=0 の順に並べる
    for (let y = GRID_SIZE - 1; y >= 0; y--) {
      this.cells[y] = [];
      for (let x = 0; x < GRID_SIZE; x++) {
        const cell = document.createElement('div');
        cell.className = 'front-cell';
        this.gridEl.appendChild(cell);
        this.cells[y][x] = cell;
      }
    }

    // 各列の高さ表示（0〜6）
    for (let x = 0; x < GRID_SIZE; x++) {
      const badge = document.createElement('div');
      badge.className = 'front-height-num';
      badge.textContent = '0';
      this.heightsEl.appendChild(badge);
      this.heightBadges.push(badge);
    }
  }

  render(grid) {
    const view = getFrontView(grid);
    const heights = getColumnHeights(grid);

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const cellEl = this.cells[y][x];
        const visible = view[y][x];
        cellEl.innerHTML = '';

        if (!visible) {
          cellEl.classList.remove('is-filled', 'is-far');
          cellEl.style.backgroundColor = '';
          cellEl.style.borderColor = '';
          continue;
        }

        const boxDef = BOX_TYPES[visible.type];
        cellEl.classList.add('is-filled');
        // 奥側（z <= 2）にある箱はわずかに落ち着いた枠で奥行き感を示す
        cellEl.classList.toggle('is-far', visible.z <= 2);
        cellEl.style.backgroundColor = boxDef.color;
        cellEl.style.borderColor = boxDef.border;
        cellEl.appendChild(createSymbolSvg(boxDef.id, boxDef.symbolColor));
      }
    }

    for (let x = 0; x < GRID_SIZE; x++) {
      const h = heights[x];
      const badge = this.heightBadges[x];
      badge.textContent = String(h);
      badge.classList.toggle('is-empty', h === 0);
    }
  }
}
