// Three.js を使った3Dガラス容器・箱・おじさん・影・投げるアニメーションの表示
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
import { BOX_TYPES, GRID_SIZE } from './config.js';

const BOX_VISUAL_SIZE = 0.92;
const HALF_GRID = GRID_SIZE / 2;
const PLATFORM_Z = HALF_GRID + 1.55; // おじさんが立つ飛び込み台のZ座標（手前）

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
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.82, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'G': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 0.88);
      ctx.lineTo(cx + radius * 0.9, cy + radius * 0.72);
      ctx.lineTo(cx - radius * 0.9, cy + radius * 0.72);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'B': {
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

  ctx.fillStyle = boxDef.color;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, 0, size, 14);
  ctx.fillRect(0, 0, 14, size);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, size - 14, size, 14);
  ctx.fillRect(size - 14, 0, 14, size);

  ctx.strokeStyle = boxDef.border;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  if (boxDef.id === 'K') {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, size - 48, size - 48);
  }

  drawSymbolShape(ctx, boxDef.id, size / 2, size / 2, 62, boxDef.symbolColor);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * 床面グリッド線を作る
 */
function createGridLinesGeometry(segments, size) {
  const positions = [];
  const half = size / 2;
  const step = size / segments;

  for (let i = 0; i <= segments; i++) {
    const p = -half + i * step;
    positions.push(-half, 0, p, half, 0, p);
    positions.push(p, 0, -half, p, 0, half);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

/**
 * 側面1枚分の縦横グリッド線を作る
 */
function createWallGridGeometry(segments, size) {
  const positions = [];
  const half = size / 2;
  const step = size / segments;

  for (let i = 1; i < segments; i++) {
    const p = -half + i * step;
    positions.push(p, -half, 0, p, half, 0);
    positions.push(-half, p, 0, half, p, 0);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

/**
 * 仮の形のおじさん1人を作る（丸と四角の組み合わせ）
 */
function createSimpleThrower(shirtColor) {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf7caa2, roughness: 0.6 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.7 });

  // 足（2本の四角柱）
  const legGeo = new THREE.BoxGeometry(0.14, 0.24, 0.16);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.1, 0.12, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.1, 0.12, 0);
  group.add(leftLeg, rightLeg);

  // 胴体（四角）
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.28), shirtMat);
  torso.position.set(0, 0.48, 0);
  group.add(torso);

  // 頭（丸）
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 16), skinMat);
  head.position.set(0, 0.93, 0);
  group.add(head);

  // 髪の帯（後ろから見たときに分かりやすくする）
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.215, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat
  );
  hair.position.set(0, 0.95, 0.02);
  group.add(hair);

  // 腕（容器の方へ前に伸ばして箱を持つ）
  const armGeo = new THREE.BoxGeometry(0.11, 0.11, 0.36);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.26, 0.62, -0.2);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.26, 0.62, -0.2);
  group.add(leftArm, rightArm);

  // 持っている箱（向きは容器側・手前側）
  const heldBoxGeo = new THREE.BoxGeometry(0.68, 0.68, 0.68);
  const heldBox = new THREE.Mesh(heldBoxGeo);
  heldBox.position.set(0, 0.68, -0.46);
  group.add(heldBox);

  group.userData = { heldBox, leftArm, rightArm };
  return group;
}

export class GlassBoxRenderer3D {
  constructor(mountEl) {
    this.mountEl = mountEl;
    this.scene = new THREE.Scene();

    // 段階1と同じ見下ろし角度・視野角を維持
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

    // 影（着地予測）グループ（回転しない固定座標系）
    this.shadowGroup = new THREE.Group();
    this.scene.add(this.shadowGroup);

    // 投げている途中の箱グループ
    this.flyingGroup = new THREE.Group();
    this.scene.add(this.flyingGroup);

    // 回転アニメーション用
    this.animAngle = 0;
    this.rotationStepCount = 0;
    this.lastTime = performance.now();

    // 指定段以上の半透明化（null = なし、2〜6 = その段以上を半透明）
    this.translucentMinLayer = null;

    // おじさん2人の表示状態
    this.targetLeftCol = 2;
    this.visualLeftCol = 2;
    this.swapAnim = null; // { elapsed, duration }
    this.throwAnim = null; // 投げ・落下アニメーション状態

    // 共通ジオメトリ・マテリアル
    this.boxGeometry = new THREE.BoxGeometry(
      BOX_VISUAL_SIZE,
      BOX_VISUAL_SIZE,
      BOX_VISUAL_SIZE
    );
    this.boxEdgeGeometry = new THREE.EdgesGeometry(this.boxGeometry);

    this.boxMaterials = {};
    this.translucentBoxMaterials = {};
    this.translucentEdgeMaterials = {};
    this.shadowFillMaterials = {};
    this.shadowEdgeMaterials = {};
    this.shadowGuideMaterials = {};

    for (const [id, def] of Object.entries(BOX_TYPES)) {
      const texture = createBoxTexture(def);
      this.boxMaterials[id] = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: id === 'K' ? 0.42 : 0.34,
        metalness: id === 'K' ? 0.18 : 0.04,
      });

      // 中を確かめる表示用（上段を半透明にして下を見せる）
      this.translucentBoxMaterials[id] = new THREE.MeshStandardMaterial({
        map: texture,
        transparent: true,
        opacity: 0.17,
        roughness: 0.4,
        metalness: 0.0,
        depthWrite: false,
      });
      this.translucentEdgeMaterials[id] = new THREE.LineBasicMaterial({
        color: def.color,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      });

      // 着地影用マテリアル
      this.shadowFillMaterials[id] = new THREE.MeshBasicMaterial({
        color: def.color,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      });
      this.shadowEdgeMaterials[id] = new THREE.LineBasicMaterial({
        color: def.border,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      this.shadowGuideMaterials[id] = new THREE.LineBasicMaterial({
        color: def.color,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
    }

    this.overflowFillMaterial = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.overflowEdgeMaterial = new THREE.LineBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });

    this._setupLights();
    this._setupStationaryStage();
    this._setupGlassContainer();
    this._setupThrowers();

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
   * 回転しない固定の地面と手前の飛び込み台
   */
  _setupStationaryStage() {
    const floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 5.4, 0.14, 48),
      new THREE.MeshStandardMaterial({
        color: 0xd9e6f2,
        roughness: 0.78,
        metalness: 0.02,
      })
    );
    floorDisc.position.set(0, -0.32, 0.2);
    this.scene.add(floorDisc);

    // 飛び込み台（手前に固定、6列ぶんの幅）
    const deckWidth = GRID_SIZE + 0.36;
    const deckDepth = 1.25;
    const frontDeck = new THREE.Mesh(
      new THREE.BoxGeometry(deckWidth, 0.22, deckDepth),
      new THREE.MeshStandardMaterial({
        color: 0xc69666,
        roughness: 0.65,
        metalness: 0.04,
      })
    );
    frontDeck.position.set(0, -0.11, PLATFORM_Z);
    this.scene.add(frontDeck);

    const deckEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(deckWidth, 0.22, deckDepth)),
      new THREE.LineBasicMaterial({ color: 0x8f663d, transparent: true, opacity: 0.65 })
    );
    deckEdges.position.copy(frontDeck.position);
    this.scene.add(deckEdges);

    // 飛び込み台の上の6列ガイド線（どの列に立っているか分かりやすくする）
    const lanePositions = [];
    for (let i = 0; i <= GRID_SIZE; i++) {
      const x = -HALF_GRID + i;
      lanePositions.push(x, 0.006, PLATFORM_Z - deckDepth / 2 + 0.08);
      lanePositions.push(x, 0.006, PLATFORM_Z + deckDepth / 2 - 0.08);
    }
    const laneGeo = new THREE.BufferGeometry();
    laneGeo.setAttribute('position', new THREE.Float32BufferAttribute(lanePositions, 3));
    const laneLines = new THREE.LineSegments(
      laneGeo,
      new THREE.LineBasicMaterial({ color: 0x7c532c, transparent: true, opacity: 0.32 })
    );
    this.scene.add(laneLines);

    // 狙っている距離（手前から1〜3マス目）を示す床のうっすらハイライト帯
    this.distanceHighlight = new THREE.Mesh(
      new THREE.PlaneGeometry(GRID_SIZE - 0.06, 0.96),
      new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      })
    );
    this.distanceHighlight.rotation.x = -Math.PI / 2;
    this.distanceHighlight.position.set(0, 0.015, 2.5);
    this.distanceHighlight.renderOrder = 1;
    this.scene.add(this.distanceHighlight);
  }

  /**
   * 6×6×6 の透明なガラス容器と回転台座を構築
   */
  _setupGlassContainer() {
    const size = GRID_SIZE;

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

    // 回転した向きが目で見て分かる青い目印タブ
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

    // 透明なガラス壁（4側面）
    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xccecff,
      transparent: true,
      opacity: 0.12,
      roughness: 0.1,
      metalness: 0.0,
      reflectivity: 0.7,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const wallGeo = new THREE.PlaneGeometry(size, size);
    const wallConfigs = [
      { pos: [0, HALF_GRID, -HALF_GRID], rotY: 0 },
      { pos: [0, HALF_GRID, HALF_GRID], rotY: Math.PI },
      { pos: [-HALF_GRID, HALF_GRID, 0], rotY: Math.PI / 2 },
      { pos: [HALF_GRID, HALF_GRID, 0], rotY: -Math.PI / 2 },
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

    // 外枠のエッジ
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

    // 上部開口部のリム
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
   * 飛び込み台の上のおじさん2人（仮の形）を配置
   */
  _setupThrowers() {
    this.throwersGroup = new THREE.Group();
    this.scene.add(this.throwersGroup);

    this.leftThrower = createSimpleThrower(0x2563eb); // 左のおじさん（青シャツ）
    this.rightThrower = createSimpleThrower(0xea580c); // 右のおじさん（オレンジシャツ）

    this.throwersGroup.add(this.leftThrower, this.rightThrower);
    this._applyThrowerPositions();
  }

  /**
   * おじさん2人の位置と持っている箱の色を更新
   */
  setThrowerState(leftCol, leftType, rightType, targetZ, showHeldBoxes = true) {
    this.targetLeftCol = leftCol;
    this.distanceHighlight.position.z = targetZ - HALF_GRID + 0.5;

    if (this.boxMaterials[leftType]) {
      this.leftThrower.userData.heldBox.material = this.boxMaterials[leftType];
    }
    if (this.boxMaterials[rightType]) {
      this.rightThrower.userData.heldBox.material = this.boxMaterials[rightType];
    }
    this.leftThrower.userData.heldBox.visible = showHeldBoxes;
    this.rightThrower.userData.heldBox.visible = showHeldBoxes;
  }

  /**
   * 2人がくるっと入れ替わるアニメーションを開始
   * 左右のおじさん本体も入れ替えることで、シャツの色と箱が自然なまま半回転する
   */
  triggerSwapAnimation() {
    const tmp = this.leftThrower;
    this.leftThrower = this.rightThrower;
    this.rightThrower = tmp;
    this.swapAnim = { elapsed: 0, duration: 0.2 };
  }

  /**
   * 着地予定の影（半透明の色）を更新
   */
  renderLandingShadows(preview, visible = true) {
    while (this.shadowGroup.children.length > 0) {
      this.shadowGroup.remove(this.shadowGroup.children[0]);
    }
    this.shadowGroup.visible = visible;
    if (!visible || !preview) return;

    for (const item of [preview.left, preview.right]) {
      const worldX = item.x - HALF_GRID + 0.5;
      const worldZ = item.z - HALF_GRID + 0.5;

      if (item.overflow) {
        // 6段目まで埋まっている列は赤い警告枠を上に表示
        const warnMesh = new THREE.Mesh(this.boxGeometry, this.overflowFillMaterial);
        warnMesh.position.set(worldX, GRID_SIZE + 0.5, worldZ);
        warnMesh.renderOrder = 4;
        this.shadowGroup.add(warnMesh);

        const warnEdges = new THREE.LineSegments(this.boxEdgeGeometry, this.overflowEdgeMaterial);
        warnEdges.position.copy(warnMesh.position);
        warnEdges.renderOrder = 4;
        this.shadowGroup.add(warnEdges);
        continue;
      }

      const worldY = item.y + 0.5;
      const fillMat = this.shadowFillMaterials[item.type];
      const edgeMat = this.shadowEdgeMaterials[item.type];
      const guideMat = this.shadowGuideMaterials[item.type];
      if (!fillMat || !edgeMat) continue;

      // 着地先の半透明キューブ
      const ghostMesh = new THREE.Mesh(this.boxGeometry, fillMat);
      ghostMesh.position.set(worldX, worldY, worldZ);
      ghostMesh.renderOrder = 4;
      this.shadowGroup.add(ghostMesh);

      // くっきりした輪郭線
      const ghostEdges = new THREE.LineSegments(this.boxEdgeGeometry, edgeMat);
      ghostEdges.position.copy(ghostMesh.position);
      ghostEdges.renderOrder = 4;
      this.shadowGroup.add(ghostEdges);

      // 容器上端から着地先までの細い落下ガイド線
      const topY = GRID_SIZE + 0.05;
      const bottomY = worldY + BOX_VISUAL_SIZE / 2;
      if (topY > bottomY + 0.05) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(worldX, topY, worldZ),
          new THREE.Vector3(worldX, bottomY, worldZ),
        ]);
        const guideLine = new THREE.Line(lineGeo, guideMat);
        guideLine.renderOrder = 4;
        this.shadowGroup.add(guideLine);
      }
    }
  }

  /**
   * 2個の箱を同時に投げ入れ、それぞれ独立して真下に落ちるアニメーション
   */
  animateThrowAndFall(preview, onComplete) {
    // すでにアニメーション中なら即完了扱いにはせず無視
    if (this.throwAnim) return;

    while (this.flyingGroup.children.length > 0) {
      this.flyingGroup.remove(this.flyingGroup.children[0]);
    }

    // 手持ち箱と影を一時的に隠す
    this.leftThrower.userData.heldBox.visible = false;
    this.rightThrower.userData.heldBox.visible = false;
    this.shadowGroup.visible = false;

    const createFlyingEntry = (placement, startX) => {
      const mesh = new THREE.Mesh(this.boxGeometry, this.boxMaterials[placement.type]);
      const startPos = new THREE.Vector3(startX, 0.72, PLATFORM_Z - 0.45);
      const targetX = placement.x - HALF_GRID + 0.5;
      const targetZ = placement.z - HALF_GRID + 0.5;
      const entryY = GRID_SIZE + 0.45;
      const landY = placement.y + 0.5;

      mesh.position.copy(startPos);
      mesh.scale.setScalar(0.75);
      mesh.renderOrder = 5;
      this.flyingGroup.add(mesh);

      return {
        mesh,
        startPos,
        targetX,
        targetZ,
        entryY,
        landY,
        phase: 'arc', // 'arc' -> 'fall' -> 'landed'
        fallVel: 2.2,
      };
    };

    const leftStartX = this.visualLeftCol - HALF_GRID + 0.5;
    const rightStartX = this.visualLeftCol + 1 - HALF_GRID + 0.5;

    this.throwAnim = {
      elapsed: 0,
      arcDuration: 0.24,
      entries: [
        createFlyingEntry(preview.left, leftStartX),
        createFlyingEntry(preview.right, rightStartX),
      ],
      onComplete,
    };
  }

  /**
   * 中を確かめる表示：指定段以上を半透明にする（nullで解除）
   */
  setTranslucentMinLayer(minLayer) {
    this.translucentMinLayer = minLayer;
  }

  /**
   * 盤面の箱を3Dメッシュとして反映する
   */
  renderGrid(grid) {
    while (this.boxesGroup.children.length > 0) {
      this.boxesGroup.remove(this.boxesGroup.children[0]);
    }

    for (let y = 0; y < GRID_SIZE; y++) {
      const layerNumber = y + 1; // 1段目〜6段目
      const isTranslucent =
        this.translucentMinLayer !== null && layerNumber >= this.translucentMinLayer;

      for (let z = 0; z < GRID_SIZE; z++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const type = grid[y][z][x];
          if (!type) continue;

          const material = isTranslucent
            ? this.translucentBoxMaterials[type]
            : this.boxMaterials[type];
          if (!material) continue;

          const px = x - HALF_GRID + 0.5;
          const py = y + 0.5;
          const pz = z - HALF_GRID + 0.5;

          const mesh = new THREE.Mesh(this.boxGeometry, material);
          mesh.position.set(px, py, pz);
          mesh.renderOrder = isTranslucent ? 3 : 1;
          this.boxesGroup.add(mesh);

          if (isTranslucent) {
            const edgeMat = this.translucentEdgeMaterials[type];
            if (edgeMat) {
              const edges = new THREE.LineSegments(this.boxEdgeGeometry, edgeMat);
              edges.position.set(px, py, pz);
              edges.renderOrder = 3;
              this.boxesGroup.add(edges);
            }
          }
        }
      }
    }
  }

  /**
   * 論理盤面を時計回りに90度回転した直後に呼び出し、見た目を滑らかに回転させる
   */
  triggerClockwiseRotationAnimation() {
    this.rotationStepCount = (this.rotationStepCount + 1) % 4;
    this._updateOrientationTabTransform();
    this.animAngle += Math.PI / 2;
  }

  _updateOrientationTabTransform() {
    const angle = -this.rotationStepCount * (Math.PI / 2);
    const radius = HALF_GRID + 0.16;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    this.orientationTab.position.set(x, -0.1, z);
    this.orientationTab.rotation.y = angle;
  }

  _applyThrowerPositions() {
    const leftX = this.visualLeftCol - HALF_GRID + 0.5;
    const rightX = this.visualLeftCol + 1 - HALF_GRID + 0.5;
    const midX = (leftX + rightX) / 2;

    if (this.swapAnim) {
      // くるっと180度入れ替わる軌道（アニメーション終了時に新しい左右へ収まる）
      const t = Math.min(this.swapAnim.elapsed / this.swapAnim.duration, 1);
      // t: 0 -> 1 で、前の位置（逆側）から新しい位置へ半円を描いて移動
      const angle = (1 - t) * Math.PI;
      const offsetX = Math.cos(angle) * 0.5;
      const offsetZ = Math.sin(angle) * 0.42;

      this.leftThrower.position.set(midX - offsetX, 0, PLATFORM_Z - offsetZ);
      this.rightThrower.position.set(midX + offsetX, 0, PLATFORM_Z + offsetZ);
    } else {
      this.leftThrower.position.set(leftX, 0, PLATFORM_Z);
      this.rightThrower.position.set(rightX, 0, PLATFORM_Z);
    }
  }

  /**
   * 画面サイズに合わせてカメラ位置を自動調整（容器＋飛び込み台＋おじさんが収まる）
   */
  resize() {
    const width = Math.max(this.mountEl.clientWidth, 1);
    const height = Math.max(this.mountEl.clientHeight, 1);
    const aspect = width / height;

    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);

    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfV = Math.tan(vFovRad / 2);
    const tanHalfH = tanHalfV * aspect;

    // 回転中の対角幅と、手前の飛び込み台＋おじさんまで余裕をもって収める
    const requiredHalfWidth = 4.95;
    const requiredHalfHeight = 5.75;

    const distForW = requiredHalfWidth / tanHalfH;
    const distForH = requiredHalfHeight / tanHalfV;
    const distance = Math.max(distForW, distForH);

    // 段階1と同じ見下ろし角度を保ちつつ、飛び込み台側も含めて中央に収める
    const target = new THREE.Vector3(0, 2.35, 0.85);
    const viewDir = new THREE.Vector3(0, 0.72, 0.694).normalize();
    this.camera.position.copy(target).addScaledVector(viewDir, distance);
    this.camera.lookAt(target);
  }

  _updateThrowAnimation(dt) {
    if (!this.throwAnim) return;

    this.throwAnim.elapsed += dt;
    const { elapsed, arcDuration, entries } = this.throwAnim;
    const gravity = 46;
    let allLanded = true;

    for (const entry of entries) {
      if (entry.phase === 'arc') {
        const t = Math.min(elapsed / arcDuration, 1);
        const x = THREE.MathUtils.lerp(entry.startPos.x, entry.targetX, t);
        const z = THREE.MathUtils.lerp(entry.startPos.z, entry.targetZ, t);
        // 放物線（ガラス容器の上縁 y=6 を余裕で越える高さ）
        const linearY = THREE.MathUtils.lerp(entry.startPos.y, entry.entryY, t);
        const arcLift = Math.sin(t * Math.PI) * 2.4;
        entry.mesh.position.set(x, linearY + arcLift, z);
        entry.mesh.scale.setScalar(THREE.MathUtils.lerp(0.75, 1.0, t));

        if (t >= 1) {
          entry.phase = 'fall';
          entry.mesh.position.set(entry.targetX, entry.entryY, entry.targetZ);
          entry.mesh.scale.setScalar(1.0);
        }
        allLanded = false;
      } else if (entry.phase === 'fall') {
        entry.fallVel += gravity * dt;
        const nextY = entry.mesh.position.y - entry.fallVel * dt;
        if (nextY <= entry.landY) {
          entry.mesh.position.y = entry.landY;
          entry.phase = 'landed';
        } else {
          entry.mesh.position.y = nextY;
          allLanded = false;
        }
      }
    }

    if (allLanded) {
      const done = this.throwAnim.onComplete;
      this.throwAnim = null;
      while (this.flyingGroup.children.length > 0) {
        this.flyingGroup.remove(this.flyingGroup.children[0]);
      }
      if (done) done();
    }
  }

  _animate(now) {
    this._rafId = requestAnimationFrame(this._boundAnimate);
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    // 容器の回転アニメーション
    if (Math.abs(this.animAngle) > 0.001) {
      const factor = 1 - Math.exp(-15 * dt);
      this.animAngle *= 1 - factor;
      if (Math.abs(this.animAngle) < 0.002) {
        this.animAngle = 0;
      }
      this.containerGroup.rotation.y = this.animAngle;
    } else if (this.containerGroup.rotation.y !== 0) {
      this.containerGroup.rotation.y = 0;
    }

    // おじさんの横移動イージング
    if (Math.abs(this.targetLeftCol - this.visualLeftCol) > 0.002) {
      const moveFactor = 1 - Math.exp(-20 * dt);
      this.visualLeftCol += (this.targetLeftCol - this.visualLeftCol) * moveFactor;
    } else {
      this.visualLeftCol = this.targetLeftCol;
    }

    // 入れ替えアニメーション
    if (this.swapAnim) {
      this.swapAnim.elapsed += dt;
      if (this.swapAnim.elapsed >= this.swapAnim.duration) {
        this.swapAnim = null;
      }
    }
    this._applyThrowerPositions();

    // 投げる・落下アニメーション
    this._updateThrowAnimation(dt);

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._rafId);
    this.renderer.dispose();
  }
}
