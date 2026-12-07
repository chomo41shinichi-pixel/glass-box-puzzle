// Three.js を使った3Dガラス容器・箱・奥側の高い飛び込み台・おじさん2人・影・投げ下ろし表示
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
import { BOX_TYPES, GRID_SIZE } from './config.js';

const BOX_VISUAL_SIZE = 0.92;
const HALF_GRID = GRID_SIZE / 2;

// 飛び込み台はガラス容器の奥側の外・上の縁(y=6.0)より高い位置に配置
// 手前からの見下ろし視点で容器の中の箱を一切隠さない
const PLATFORM_TOP_Y = GRID_SIZE + 0.32; // y = 6.32（容器の上の縁 6.0 より高い）
const PLATFORM_Z = -HALF_GRID - 1.25; // z = -4.25（容器の奥壁 -3.0 の外）
const HELD_BOX_SIZE = 0.80;
const HELD_BOX_OFFSET_X = HELD_BOX_SIZE / 2 + 0.006; // 2個の箱がくっついた1組
const MAN_OUTSIDE_OFFSET_X = HELD_BOX_SIZE + 0.30; // 左の人は組の左側、右の人は組の右側
const OFF_SCREEN_OFFSET_X = 8.4; // 画面の右外から運んで来る開始距離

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
 * 手前(+Z)を向いて立ち、組の外側から箱を挟んで持つ仮の形のおじさん1人
 * side: -1（組の左側に立ち右へ腕を伸ばす） / +1（組の右側に立ち左へ腕を伸ばす）
 */
function createForwardSideHolderMan(shirtColor, side) {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf7caa2, roughness: 0.6 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.7 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

  // 足（2本の四角柱）
  const legGeo = new THREE.BoxGeometry(0.14, 0.26, 0.16);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.09, 0.13, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.09, 0.13, 0);
  group.add(leftLeg, rightLeg);

  // 胴体（四角）
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.50, 0.28), shirtMat);
  torso.position.set(0, 0.51, 0);
  group.add(torso);

  // 頭（丸）
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 16), skinMat);
  head.position.set(0, 0.97, 0);
  group.add(head);

  // 髪の帽子部分（上〜後ろ側）
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.215, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
    hairMat
  );
  hair.position.set(0, 0.99, -0.02);
  group.add(hair);

  // 手前(+Z)向きのシンプルな目（手前を向いていることが一目で分かる）
  const eyeGeo = new THREE.SphereGeometry(0.026, 10, 10);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.068, 0.98, 0.19);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.068, 0.98, 0.19);
  group.add(leftEye, rightEye);

  // 腕（組の中心方向＝内側へ2本伸ばして箱を横から挟み込む）
  const inwardDir = -side;
  const armGeo = new THREE.BoxGeometry(0.36, 0.11, 0.11);
  const frontArm = new THREE.Mesh(armGeo, shirtMat);
  frontArm.position.set(inwardDir * 0.25, 0.59, 0.14);
  const backArm = new THREE.Mesh(armGeo, shirtMat);
  backArm.position.set(inwardDir * 0.25, 0.59, -0.10);
  group.add(frontArm, backArm);

  // 手前を向きつつ、少しだけ組の内側へ体を傾ける
  group.rotation.y = -side * 0.22;

  group.userData = { shirtMat };
  return group;
}

export class GlassBoxRenderer3D {
  constructor(mountEl) {
    this.mountEl = mountEl;
    this.scene = new THREE.Scene();

    // 段階1と同じ見下ろし角度を保ち、奥側の飛び込み台と容器がくっきり収まる視野角
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 140);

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

    // おじさん2人＋組の表示・運び込み・入れ替え状態
    this.targetLeftCol = 2;
    this.visualLeftCol = 2;
    this.swapAngle = 0;
    this.shirtsSwapped = false;
    this.carryAnim = null; // { mode: 'walkIn' | 'walkOut', elapsed, duration, onComplete }
    this.carryOffsetX = 0;
    this.carryBobY = 0;
    this.throwAnim = null;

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
    hemi.position.set(0, 20, 0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
    keyLight.position.set(6, 18, 12);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeeff, 0.45);
    fillLight.position.set(-9, 10, -6);
    this.scene.add(fillLight);
  }

  /**
   * 回転しない固定の地面と、容器の奥側の外（上の縁より高い位置）の飛び込み台
   */
  _setupStationaryStage() {
    // 容器の下の床円盤
    const floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(4.9, 5.1, 0.14, 48),
      new THREE.MeshStandardMaterial({
        color: 0xd9e6f2,
        roughness: 0.78,
        metalness: 0.02,
      })
    );
    floorDisc.position.set(0, -0.32, 0);
    this.scene.add(floorDisc);

    // 奥側の高い飛び込み台（容器の上の縁 y=6.0 より高い y=6.32）
    const deckWidth = 7.5; // 両端列でも外側のおじさんが余裕で立てる幅
    const deckThickness = 0.24;
    const deckDepth = 1.35;
    const deckY = PLATFORM_TOP_Y - deckThickness / 2;

    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xc99a6b,
      roughness: 0.62,
      metalness: 0.04,
    });
    const divingDeck = new THREE.Mesh(
      new THREE.BoxGeometry(deckWidth, deckThickness, deckDepth),
      deckMat
    );
    divingDeck.position.set(0, deckY, PLATFORM_Z);
    this.scene.add(divingDeck);

    // 飛び込み台の縁取り
    const deckEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(deckWidth, deckThickness, deckDepth)),
      new THREE.LineBasicMaterial({ color: 0x8a6139, transparent: true, opacity: 0.7 })
    );
    deckEdges.position.copy(divingDeck.position);
    this.scene.add(deckEdges);

    // 右の画面外へ続く通路（おじさんが画面の外から箱を運んで来る道）
    const walkwayLength = 10.5;
    const walkwayDepth = 1.05;
    const walkway = new THREE.Mesh(
      new THREE.BoxGeometry(walkwayLength, deckThickness * 0.85, walkwayDepth),
      new THREE.MeshStandardMaterial({
        color: 0xd6ae84,
        roughness: 0.68,
        metalness: 0.02,
      })
    );
    walkway.position.set(
      deckWidth / 2 + walkwayLength / 2 - 0.02,
      deckY - 0.015,
      PLATFORM_Z - 0.04
    );
    this.scene.add(walkway);

    // 容器側（手前の先端）の白い滑り止め帯
    const lipStrip = new THREE.Mesh(
      new THREE.BoxGeometry(deckWidth + 0.02, 0.06, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    lipStrip.position.set(0, PLATFORM_TOP_Y - 0.02, PLATFORM_Z + deckDepth / 2 - 0.07);
    this.scene.add(lipStrip);

    // 飛び込み台の上の6列目盛り線（容器の6列とそのまま対応）
    const lanePositions = [];
    for (let i = 0; i <= GRID_SIZE; i++) {
      const x = -HALF_GRID + i;
      lanePositions.push(x, PLATFORM_TOP_Y + 0.006, PLATFORM_Z - deckDepth / 2 + 0.12);
      lanePositions.push(x, PLATFORM_TOP_Y + 0.006, PLATFORM_Z + deckDepth / 2 - 0.16);
    }
    const laneGeo = new THREE.BufferGeometry();
    laneGeo.setAttribute('position', new THREE.Float32BufferAttribute(lanePositions, 3));
    const laneLines = new THREE.LineSegments(
      laneGeo,
      new THREE.LineBasicMaterial({ color: 0x7c532c, transparent: true, opacity: 0.34 })
    );
    this.scene.add(laneLines);

    // 容器の外側（左右端）に立つ支柱：高さをひと目で示しつつ容器の中の見通しを邪魔しない
    const pillarHeight = PLATFORM_TOP_Y - deckThickness + 0.35;
    const pillarGeo = new THREE.BoxGeometry(0.24, pillarHeight, 0.24);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.45,
      metalness: 0.25,
    });
    const pillarY = -0.35 + pillarHeight / 2;
    for (const sx of [-deckWidth / 2 + 0.24, deckWidth / 2 - 0.24]) {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(sx, pillarY, PLATFORM_Z - 0.15);
      this.scene.add(pillar);
    }

    // 狙っている距離（奥の縁から1〜3マス目：z=0, 1, 2）を示す容器の床ハイライト帯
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
    this.distanceHighlight.position.set(0, 0.015, -2.5);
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
   * 奥側の高い飛び込み台の上で、手前を向いてくっついた2個の箱を左右から挟むおじさん2人
   */
  _setupThrowers() {
    this.pairRig = new THREE.Group();
    this.scene.add(this.pairRig);

    // 2個の箱がくっついた1組
    this.heldPairGroup = new THREE.Group();
    const heldGeo = new THREE.BoxGeometry(HELD_BOX_SIZE, HELD_BOX_SIZE, HELD_BOX_SIZE);

    this.leftHeldBox = new THREE.Mesh(heldGeo);
    this.leftHeldBox.position.set(-HELD_BOX_OFFSET_X, 0.58, 0.12);

    this.rightHeldBox = new THREE.Mesh(heldGeo);
    this.rightHeldBox.position.set(HELD_BOX_OFFSET_X, 0.58, 0.12);

    this.heldPairGroup.add(this.leftHeldBox, this.rightHeldBox);
    this.pairRig.add(this.heldPairGroup);

    // 左右の外側から挟んで手前を向くおじさん2人
    this.leftMan = createForwardSideHolderMan(0x2563eb, -1); // 左側のおじさん
    this.leftMan.position.set(-MAN_OUTSIDE_OFFSET_X, 0, -0.02);

    this.rightMan = createForwardSideHolderMan(0xea580c, 1); // 右側のおじさん
    this.rightMan.position.set(MAN_OUTSIDE_OFFSET_X, 0, -0.02);

    this.pairRig.add(this.leftMan, this.rightMan);
    this._applyThrowerPositions();
  }

  /**
   * おじさん2人の位置と持っている箱（1組）の色を更新
   */
  setThrowerState(leftCol, leftType, rightType, targetZ, showHeldBoxes = true) {
    this.targetLeftCol = leftCol;
    this.distanceHighlight.position.z = targetZ - HALF_GRID + 0.5;

    if (this.boxMaterials[leftType]) {
      this.leftHeldBox.material = this.boxMaterials[leftType];
    }
    if (this.boxMaterials[rightType]) {
      this.rightHeldBox.material = this.boxMaterials[rightType];
    }
    this.heldPairGroup.visible = showHeldBoxes;
  }

  /**
   * 画面の右外から箱を運んで来るアニメーションを開始
   */
  triggerCarryIn(onComplete = null) {
    this.visualLeftCol = this.targetLeftCol;
    this.carryOffsetX = OFF_SCREEN_OFFSET_X;
    this.carryBobY = 0;
    this.heldPairGroup.visible = true;
    this.carryAnim = {
      mode: 'walkIn',
      elapsed: 0,
      duration: 0.38,
      onComplete,
    };
    this._applyThrowerPositions();
  }

  /**
   * 2人と組ごとくるっと180度入れ替わるアニメーションを開始
   */
  triggerSwapAnimation() {
    this.shirtsSwapped = !this.shirtsSwapped;
    const leftShirtHex = this.shirtsSwapped ? 0xea580c : 0x2563eb;
    const rightShirtHex = this.shirtsSwapped ? 0x2563eb : 0xea580c;
    this.leftMan.userData.shirtMat.color.setHex(leftShirtHex);
    this.rightMan.userData.shirtMat.color.setHex(rightShirtHex);

    this.swapAngle += Math.PI;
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

      const ghostMesh = new THREE.Mesh(this.boxGeometry, fillMat);
      ghostMesh.position.set(worldX, worldY, worldZ);
      ghostMesh.renderOrder = 4;
      this.shadowGroup.add(ghostMesh);

      const ghostEdges = new THREE.LineSegments(this.boxEdgeGeometry, edgeMat);
      ghostEdges.position.copy(ghostMesh.position);
      ghostEdges.renderOrder = 4;
      this.shadowGroup.add(ghostEdges);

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
   * 奥側の高い飛び込み台から容器の中へ投げ下ろし、2個の箱がそれぞれ真下に落ちるアニメーション
   * 投げた直後に、手ぶらになったおじさん2人は画面の右外へ次の箱を取りに戻る
   */
  animateThrowAndFall(preview, onComplete) {
    if (this.throwAnim) return;

    while (this.flyingGroup.children.length > 0) {
      this.flyingGroup.remove(this.flyingGroup.children[0]);
    }

    this.heldPairGroup.visible = false;
    this.shadowGroup.visible = false;

    const midX = this.visualLeftCol - HALF_GRID + 1.0;
    const startY = PLATFORM_TOP_Y + 0.58;
    const startZ = PLATFORM_Z + 0.12;

    const createFlyingEntry = (placement, startOffsetX) => {
      const mesh = new THREE.Mesh(this.boxGeometry, this.boxMaterials[placement.type]);
      const startPos = new THREE.Vector3(midX + startOffsetX, startY, startZ);
      const targetX = placement.x - HALF_GRID + 0.5;
      const targetZ = placement.z - HALF_GRID + 0.5;
      const entryY = GRID_SIZE + 0.18;
      const landY = placement.y + 0.5;

      mesh.position.copy(startPos);
      mesh.scale.setScalar(HELD_BOX_SIZE / BOX_VISUAL_SIZE);
      mesh.renderOrder = 5;
      this.flyingGroup.add(mesh);

      return {
        mesh,
        startPos,
        targetX,
        targetZ,
        entryY,
        landY,
        phase: 'toss',
        fallVel: 3.4,
      };
    };

    this.throwAnim = {
      elapsed: 0,
      tossDuration: 0.24,
      walkOutStarted: false,
      entries: [
        createFlyingEntry(preview.left, -HELD_BOX_OFFSET_X),
        createFlyingEntry(preview.right, HELD_BOX_OFFSET_X),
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
      const layerNumber = y + 1;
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
    const midX = this.visualLeftCol - HALF_GRID + 1.0;
    this.pairRig.position.set(
      midX + this.carryOffsetX,
      PLATFORM_TOP_Y + this.carryBobY,
      PLATFORM_Z
    );
    this.pairRig.rotation.y = this.swapAngle;
  }

  /**
   * 段階1と同じ見下ろし角度を保ち、
   * 奥側の高い飛び込み台＋おじさん2人とガラス容器全体が余裕をもって収まる距離を計算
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

    // 手前から見下ろす角度は段階1と同じ（仰角約46度）
    const target = new THREE.Vector3(0, 3.45, -0.55);
    const viewDir = new THREE.Vector3(0, 0.72, 0.694).normalize();

    // 容器の回転対角幅(±4.75)と奥の飛び込み台(±3.85)が左右に収まり、
    // 容器の下端〜奥のおじさんの頭上まで縦にも余裕をもって収まる距離
    const distForWidth = 4.8 / tanHalfH;
    const distForHeight = 6.2 / tanHalfV;
    const distance = Math.max(distForWidth, distForHeight);

    this.camera.position.copy(target).addScaledVector(viewDir, distance);
    this.camera.lookAt(target);
  }

  _updateCarryAnimation(dt) {
    if (!this.carryAnim) {
      this.carryBobY = 0;
      return;
    }

    this.carryAnim.elapsed += dt;
    const t = Math.min(this.carryAnim.elapsed / this.carryAnim.duration, 1);

    if (this.carryAnim.mode === 'walkIn') {
      // 画面の右外から軽快に運んで来る（イーズアウト＋軽い上下ステップ）
      const eased = 1 - Math.pow(1 - t, 3);
      this.carryOffsetX = OFF_SCREEN_OFFSET_X * (1 - eased);
      this.carryBobY = Math.abs(Math.sin(t * Math.PI * 3.5)) * 0.12 * (1 - t * 0.6);

      if (t >= 1) {
        this.carryOffsetX = 0;
        this.carryBobY = 0;
        const done = this.carryAnim.onComplete;
        this.carryAnim = null;
        if (done) done();
      }
    } else if (this.carryAnim.mode === 'walkOut') {
      // 投げ終えたおじさん2人が次の箱を取りに画面の右外へ小走りで戻る
      const eased = t * t;
      this.carryOffsetX = OFF_SCREEN_OFFSET_X * eased;
      this.carryBobY = Math.abs(Math.sin(t * Math.PI * 3)) * 0.1;

      if (t >= 1) {
        this.carryOffsetX = OFF_SCREEN_OFFSET_X;
        this.carryBobY = 0;
        this.carryAnim = null;
      }
    }
  }

  _updateThrowAnimation(dt) {
    if (!this.throwAnim) return;

    this.throwAnim.elapsed += dt;
    const { elapsed, tossDuration, entries } = this.throwAnim;
    const gravity = 46;
    let allLanded = true;

    for (const entry of entries) {
      if (entry.phase === 'toss') {
        const t = Math.min(elapsed / tossDuration, 1);
        const x = THREE.MathUtils.lerp(entry.startPos.x, entry.targetX, t);
        const z = THREE.MathUtils.lerp(entry.startPos.z, entry.targetZ, t);
        // 奥側の高い台(y=6.9)から手前へ軽く放って容器の上口(y=6.18)へ投げ下ろす
        const linearY = THREE.MathUtils.lerp(entry.startPos.y, entry.entryY, t);
        const gentleLift = Math.sin(t * Math.PI) * 0.82;
        entry.mesh.position.set(x, linearY + gentleLift, z);
        entry.mesh.scale.setScalar(
          THREE.MathUtils.lerp(HELD_BOX_SIZE / BOX_VISUAL_SIZE, 1.0, t)
        );

        if (t >= 1) {
          entry.phase = 'fall';
          entry.mesh.position.set(entry.targetX, entry.entryY, entry.targetZ);
          entry.mesh.scale.setScalar(1.0);
        }
        allLanded = false;
      } else if (entry.phase === 'fall') {
        if (!this.throwAnim.walkOutStarted) {
          this.throwAnim.walkOutStarted = true;
          this.carryAnim = {
            mode: 'walkOut',
            elapsed: 0,
            duration: 0.28,
            onComplete: null,
          };
        }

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

    // おじさん＋組の横移動イージング
    if (Math.abs(this.targetLeftCol - this.visualLeftCol) > 0.002) {
      const moveFactor = 1 - Math.exp(-20 * dt);
      this.visualLeftCol += (this.targetLeftCol - this.visualLeftCol) * moveFactor;
    } else {
      this.visualLeftCol = this.targetLeftCol;
    }

    // 入れ替えの180度回転イージング
    if (Math.abs(this.swapAngle) > 0.002) {
      const swapFactor = 1 - Math.exp(-18 * dt);
      this.swapAngle *= 1 - swapFactor;
      if (Math.abs(this.swapAngle) < 0.003) {
        this.swapAngle = 0;
      }
    } else {
      this.swapAngle = 0;
    }

    this._updateCarryAnimation(dt);
    this._applyThrowerPositions();
    this._updateThrowAnimation(dt);

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._rafId);
    this.renderer.dispose();
  }
}
