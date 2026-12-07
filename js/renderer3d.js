// Three.js を使った3Dガラス容器と箱の表示
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
import { BOX_TYPES, GRID_SIZE } from './config.js';

const BOX_VISUAL_SIZE = 0.92;
const HALF_GRID = GRID_SIZE / 2;

/**
 * 記号をCanvasにベクター描画する（iPhoneの絵文字変換を避け、くっきり表示）
 */
function drawSymbolShape(ctx, typeId, cx, cy, radius, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (typeId) {
    case 'R': {
      // 丸 (●)
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.82, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'G': {
      // 三角 (▲)
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 0.88);
      ctx.lineTo(cx + radius * 0.9, cy + radius * 0.72);
      ctx.lineTo(cx - radius * 0.9, cy + radius * 0.72);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'B': {
      // 四角 (■)
      const s = radius * 1.44;
      const r = radius * 0.18;
      const x = cx - s / 2;
      const y = cy - s / 2;
      ctx.beginPath();
      ctx.roundRect(x, y, s, s, r);
      ctx.fill();
      break;
    }
    case 'Y': {
      // 星 (★)
      const spikes = 5;
      const outerR = radius * 0.95;
      const innerR = radius * 0.44;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const angle = (i * Math.PI) / spikes - Math.PI / 2;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'P': {
      // ひし形 (◆)
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 0.95);
      ctx.lineTo(cx + radius * 0.84, cy);
      ctx.lineTo(cx, cy + radius * 0.95);
      ctx.lineTo(cx - radius * 0.84, cy);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'K': {
      // バツ印 (✕)
      const d = radius * 0.68;
      ctx.lineWidth = radius * 0.34;
      ctx.beginPath();
      ctx.moveTo(cx - d, cy - d);
      ctx.lineTo(cx + d, cy + d);
      ctx.moveTo(cx + d, cy - d);
      ctx.lineTo(cx - d, cy + d);
      ctx.stroke();
      break;
    }
    default:
      break;
  }

  ctx.restore();
}

/**
 * 箱の1面分のテクスチャを生成する
 */
function createBoxTexture(boxDef) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // ベース塗りつぶし
  ctx.fillStyle = boxDef.color;
  ctx.fillRect(0, 0, size, size);

  // さりげない立体感（上左ハイライト・下右シャドウ）
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, 0, size, 14);
  ctx.fillRect(0, 0, 14, size);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, size - 14, size, 14);
  ctx.fillRect(size - 14, 0, 14, size);

  // 内側の枠線（同色の箱が並んでも1個ずつ数えやすくする）
  ctx.strokeStyle = boxDef.border;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  // 黒い箱は的らしい二重枠
  if (boxDef.id === 'K') {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, size - 48, size - 48);
  }

  // 中央に記号を描画
  drawSymbolShape(ctx, boxDef.id, size / 2, size / 2, 62, boxDef.symbolColor);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * 床面や側面のグリッド線を作るヘルパー
 */
function createGridLinesGeometry(segments, size) {
  const positions = [];
  const half = size / 2;
  const step = size / segments;

  for (let i = 0; i <= segments; i++) {
    const p = -half + i * step;
    // X方向ライン
    positions.push(-half, 0, p, half, 0, p);
    // Z方向ライン
    positions.push(p, 0, -half, p, 0, half);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

/**
 * 側面1枚分の縦横グリッド線を作る（幅size × 高さsize、XY平面）
 */
function createWallGridGeometry(segments, size) {
  const positions = [];
  const half = size / 2;
  const step = size / segments;

  for (let i = 1; i < segments; i++) {
    const p = -half + i * step;
    // 縦線
    positions.push(p, -half, 0, p, half, 0);
    // 横線
    positions.push(-half, p, 0, half, p, 0);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

export class GlassBoxRenderer3D {
  constructor(mountEl) {
    this.mountEl = mountEl;
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.mountEl.appendChild(this.renderer.domElement);

    // 回転対象（ガラス容器＋台座＋中の箱）
    this.containerGroup = new THREE.Group();
    this.scene.add(this.containerGroup);

    // 中の箱だけをまとめるグループ
    this.boxesGroup = new THREE.Group();
    this.containerGroup.add(this.boxesGroup);

    // 回転アニメーション用（0に向かって滑らかに戻る）
    this.animAngle = 0;
    this.rotationStepCount = 0;
    this.lastTime = performance.now();

    // 共通ジオメトリ・マテリアル
    this.boxGeometry = new THREE.BoxGeometry(
      BOX_VISUAL_SIZE,
      BOX_VISUAL_SIZE,
      BOX_VISUAL_SIZE
    );
    this.boxMaterials = {};
    for (const [id, def] of Object.entries(BOX_TYPES)) {
      const texture = createBoxTexture(def);
      this.boxMaterials[id] = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: id === 'K' ? 0.42 : 0.34,
        metalness: id === 'K' ? 0.18 : 0.04,
      });
    }

    this._setupLights();
    this._setupStationaryStage();
    this._setupGlassContainer();

    this.resize();
    this._boundAnimate = this._animate.bind(this);
    this._rafId = requestAnimationFrame(this._boundAnimate);
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0xffffff, 0xc7d9e8, 1.05);
    hemi.position.set(0, 18, 0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
    keyLight.position.set(6, 16, 10);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeeff, 0.45);
    fillLight.position.set(-9, 8, -6);
    this.scene.add(fillLight);
  }

  /**
   * 回転しない固定の地面・手前（飛び込み台側）ガイド
   */
  _setupStationaryStage() {
    // 容器の下にある固定の土台リング（わずかに影の役割）
    const floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(5.1, 5.3, 0.14, 48),
      new THREE.MeshStandardMaterial({
        color: 0xd9e6f2,
        roughness: 0.78,
        metalness: 0.02,
      })
    );
    floorDisc.position.set(0, -0.32, 0);
    this.scene.add(floorDisc);

    // 手前側を示す固定の帯（次の段階で飛び込み台・おじさんが来る手前側）
    const frontDeck = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 0.16, 0.7),
      new THREE.MeshStandardMaterial({
        color: 0xc29363,
        roughness: 0.65,
        metalness: 0.05,
      })
    );
    frontDeck.position.set(0, -0.17, HALF_GRID + 0.95);
    this.scene.add(frontDeck);

    // 手前帯の細い縁取り
    const deckEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(6.2, 0.16, 0.7)),
      new THREE.LineBasicMaterial({ color: 0x8f663d, transparent: true, opacity: 0.6 })
    );
    deckEdges.position.copy(frontDeck.position);
    this.scene.add(deckEdges);
  }

  /**
   * 6×6×6 の透明なガラス容器と回転台座を構築
   */
  _setupGlassContainer() {
    const size = GRID_SIZE;

    // 回転する台座プレート
    const basePlate = new THREE.Mesh(
      new THREE.BoxGeometry(size + 0.24, 0.22, size + 0.24),
      new THREE.MeshStandardMaterial({
        color: 0xeaf4fc,
        roughness: 0.3,
        metalness: 0.08,
      })
    );
    basePlate.position.set(0, -0.11, 0);
    this.containerGroup.add(basePlate);

    // 回転した向きが目で見て分かる目印（初期状態で手前側にあるタブ）
    this.orientationTab = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.24, 0.22),
      new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        roughness: 0.3,
        metalness: 0.1,
      })
    );
    this.orientationTab.position.set(0, -0.1, HALF_GRID + 0.16);
    this.containerGroup.add(this.orientationTab);

    // 床の6×6マス目
    const floorGrid = new THREE.LineSegments(
      createGridLinesGeometry(GRID_SIZE, size),
      new THREE.LineBasicMaterial({
        color: 0x4b779b,
        transparent: true,
        opacity: 0.55,
      })
    );
    floorGrid.position.set(0, 0.008, 0);
    this.containerGroup.add(floorGrid);

    // 透明なガラス壁（4側面＋底の薄ガラス、上面は箱を投げ入れるため開放）
    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xccecff,
      transparent: true,
      opacity: 0.13,
      roughness: 0.1,
      metalness: 0.0,
      reflectivity: 0.7,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const wallGeo = new THREE.PlaneGeometry(size, size);
    const wallConfigs = [
      { pos: [0, HALF_GRID, -HALF_GRID], rotY: 0 }, // 奥
      { pos: [0, HALF_GRID, HALF_GRID], rotY: Math.PI }, // 手前
      { pos: [-HALF_GRID, HALF_GRID, 0], rotY: Math.PI / 2 }, // 左
      { pos: [HALF_GRID, HALF_GRID, 0], rotY: -Math.PI / 2 }, // 右
    ];

    const wallGridGeo = createWallGridGeometry(GRID_SIZE, size);
    const wallGridMat = new THREE.LineBasicMaterial({
      color: 0x5c8eb5,
      transparent: true,
      opacity: 0.18,
    });

    for (const cfg of wallConfigs) {
      const wall = new THREE.Mesh(wallGeo, glassMaterial);
      wall.position.set(...cfg.pos);
      wall.rotation.y = cfg.rotY;
      wall.renderOrder = 2;
      this.containerGroup.add(wall);

      const wallGrid = new THREE.LineSegments(wallGridGeo, wallGridMat);
      wallGrid.position.set(...cfg.pos);
      wallGrid.rotation.y = cfg.rotY;
      this.containerGroup.add(wallGrid);
    }

    // 外枠のエッジ（立方体全体をはっきり見せる）
    const outerFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(size, size, size)),
      new THREE.LineBasicMaterial({
        color: 0x2c628c,
        transparent: true,
        opacity: 0.82,
      })
    );
    outerFrame.position.set(0, HALF_GRID, 0);
    this.containerGroup.add(outerFrame);

    // 上部開口部のリム（入れ口が分かりやすいように少し太めの枠）
    const rimRadius = 0.045;
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x5d95bf,
      roughness: 0.25,
      metalness: 0.2,
    });
    const rimLong = new THREE.BoxGeometry(size + rimRadius * 2, rimRadius * 2, rimRadius * 2);
    const rimSide = new THREE.BoxGeometry(rimRadius * 2, rimRadius * 2, size);

    const rimPositions = [
      { geo: rimLong, pos: [0, size, -HALF_GRID] },
      { geo: rimLong, pos: [0, size, HALF_GRID] },
      { geo: rimSide, pos: [-HALF_GRID, size, 0] },
      { geo: rimSide, pos: [HALF_GRID, size, 0] },
    ];
    for (const r of rimPositions) {
      const bar = new THREE.Mesh(r.geo, rimMat);
      bar.position.set(...r.pos);
      this.containerGroup.add(bar);
    }
  }

  /**
   * 盤面の箱を3Dメッシュとして反映する
   */
  renderGrid(grid) {
    // 既存の箱メッシュをクリア
    while (this.boxesGroup.children.length > 0) {
      this.boxesGroup.remove(this.boxesGroup.children[0]);
    }

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let z = 0; z < GRID_SIZE; z++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const type = grid[y][z][x];
          if (!type) continue;

          const material = this.boxMaterials[type];
          if (!material) continue;

          const mesh = new THREE.Mesh(this.boxGeometry, material);
          mesh.position.set(
            x - HALF_GRID + 0.5,
            y + 0.5,
            z - HALF_GRID + 0.5
          );
          mesh.renderOrder = 1;
          this.boxesGroup.add(mesh);
        }
      }
    }
  }

  /**
   * 論理盤面を時計回りに90度回転した直後に呼び出し、見た目を滑らかに回転させる
   * （新しい配置を +90度 戻した位置から 0度 へ時計回りに回す）
   */
  triggerClockwiseRotationAnimation() {
    this.rotationStepCount = (this.rotationStepCount + 1) % 4;
    this._updateOrientationTabTransform();
    this.animAngle += Math.PI / 2;
  }

  /**
   * 容器本体の目印タブを、論理的な累積回転に合わせる
   */
  _updateOrientationTabTransform() {
    const angle = -this.rotationStepCount * (Math.PI / 2);
    const radius = HALF_GRID + 0.16;
    // 初期位置 (0, -0.1, +radius) を Y軸まわりに angle 回転
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    this.orientationTab.position.set(x, -0.1, z);
    this.orientationTab.rotation.y = angle;
  }

  /**
   * 画面サイズに合わせてカメラ位置を自動調整（iPhone縦画面でも見切れない）
   */
  resize() {
    const width = Math.max(this.mountEl.clientWidth, 1);
    const height = Math.max(this.mountEl.clientHeight, 1);
    const aspect = width / height;

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);

    // 回転中の対角幅も含めて余裕をもって収まる距離を計算
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfV = Math.tan(vFovRad / 2);
    const tanHalfH = tanHalfV * aspect;

    const requiredHalfWidth = 4.9;
    const requiredHalfHeight = 5.4;

    const distForW = requiredHalfWidth / tanHalfH;
    const distForH = requiredHalfHeight / tanHalfV;
    const distance = Math.max(distForW, distForH);

    // 上部隅の正面図と重なりにくいよう、縦長画面では注視点を少し上にずらして容器を中央やや下に配置
    const targetY = aspect < 0.85 ? 3.25 : 2.55;
    const target = new THREE.Vector3(0, targetY, 0.35);

    // 飛び込み台の上から見下ろす角度（手前斜め上・仰角約46度）
    const viewDir = new THREE.Vector3(0, 0.72, 0.694).normalize();
    this.camera.position.copy(target).addScaledVector(viewDir, distance);
    this.camera.lookAt(target);
  }

  _animate(now) {
    this._rafId = requestAnimationFrame(this._boundAnimate);
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (Math.abs(this.animAngle) > 0.001) {
      // 指数減衰で軽快かつ滑らかに 0 へ収束（約0.25秒でほぼ完了）
      const factor = 1 - Math.exp(-15 * dt);
      this.animAngle *= 1 - factor;
      if (Math.abs(this.animAngle) < 0.002) {
        this.animAngle = 0;
      }
      this.containerGroup.rotation.y = this.animAngle;
    } else if (this.containerGroup.rotation.y !== 0) {
      this.containerGroup.rotation.y = 0;
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._rafId);
    this.renderer.dispose();
  }
}
