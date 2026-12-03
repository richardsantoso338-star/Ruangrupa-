import * as THREE from 'three';
import { FurnitureMaterialBundle } from './materials';

export interface BuiltFurnitureModel {
  group: THREE.Group;
  productId: number;
  dimensionsLabel: string;
  partCount: number;
  lampLight?: THREE.SpotLight;
}

function createRoundedBoxShape(width: number, depth: number, radius: number): THREE.Shape {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(radius, hw * 0.45, hd * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return shape;
}

function createBeveledSlab(
  width: number,
  height: number,
  depth: number,
  bevel = 0.014,
  radius = 0.03
): THREE.ExtrudeGeometry {
  const shape = createRoundedBoxShape(
    Math.max(0.02, width - bevel * 2),
    Math.max(0.02, depth - bevel * 2),
    radius
  );
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.008, height - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

function addPart(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  pos: [number, number, number],
  partLabel: string,
  explodeDir: [number, number, number],
  productId: number,
  rot: [number, number, number] = [0, 0, 0]
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.layers.enable(1); // Raycast inspection layer
  mesh.userData = {
    partLabel,
    productId,
    basePos: new THREE.Vector3(pos[0], pos[1], pos[2]),
    explodeOffset: new THREE.Vector3(explodeDir[0], explodeDir[1], explodeDir[2]),
  };
  parent.add(mesh);
  return mesh;
}

/**
 * 1. RAKA — Rak Buku Modular Raka 3-Susun (0.80m W x 1.18m H x 0.30m D)
 */
function buildRakaBookshelf(mats: FurnitureMaterialBundle, productId: number): BuiltFurnitureModel {
  const group = new THREE.Group();
  const w = 0.82;
  const h = 1.18;
  const d = 0.3;
  const t = 0.026;

  // Base plinth
  addPart(group, new THREE.BoxGeometry(w, 0.06, d - 0.02), mats.woodAccent, [0, 0.03, 0], 'Plinth Penopang Bawah', [0, -0.22, 0], productId);
  // Left & right upright panels
  addPart(group, new THREE.BoxGeometry(t, h - 0.06, d), mats.woodPrimary, [-w / 2 + t / 2, h / 2 + 0.03, 0], 'Panel Samping Kiri', [-0.38, 0.08, 0], productId);
  addPart(group, new THREE.BoxGeometry(t, h - 0.06, d), mats.woodPrimary, [w / 2 - t / 2, h / 2 + 0.03, 0], 'Panel Samping Kanan', [0.38, 0.08, 0], productId);
  // Back panel
  addPart(group, new THREE.BoxGeometry(w - t * 2, h - 0.09, 0.012), mats.woodAccent, [0, h / 2 + 0.03, -d / 2 + 0.01], 'Panel Belakang Pelindung', [0, 0.1, -0.4], productId);

  // 4 horizontal shelves (bottom, mid 1, mid 2, top)
  const shelfY = [0.075, 0.42, 0.78, 1.16];
  shelfY.forEach((y, idx) => {
    addPart(
      group,
      createBeveledSlab(w - t * 2 + 0.004, 0.024, d - 0.014, 0.004, 0.008),
      mats.woodPrimary,
      [0, y, 0.004],
      idx === 3 ? 'Papan Penutup Atas' : `Ambalan Rak Tingkat ${idx + 1}`,
      [0, (idx - 1) * 0.16, 0.25],
      productId
    );
  });

  // Curated ceramic vase on top shelf (LatheGeometry)
  const vasePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.045, 0),
    new THREE.Vector2(0.058, 0.06),
    new THREE.Vector2(0.035, 0.14),
    new THREE.Vector2(0.025, 0.18),
    new THREE.Vector2(0.032, 0.21),
    new THREE.Vector2(0, 0.21),
  ];
  addPart(group, new THREE.LatheGeometry(vasePts, 24), mats.ceramic, [0.21, 1.175, 0.02], 'Vas Keramik Dekoratif', [0.18, 0.42, 0.15], productId);

  // Books cluster on middle shelf
  addPart(group, new THREE.BoxGeometry(0.032, 0.21, 0.16), mats.bookAccentA, [-0.24, 0.54, 0.02], 'Koleksi Buku Arsitektur', [-0.15, 0.18, 0.3], productId);
  addPart(group, new THREE.BoxGeometry(0.028, 0.19, 0.15), mats.bookAccentB, [-0.2, 0.53, 0.02], 'Monografi Interior', [-0.12, 0.2, 0.34], productId, [0, 0, -0.08]);

  // Modular woven storage bin on lower shelf
  addPart(group, createBeveledSlab(0.28, 0.22, 0.24, 0.008, 0.02), mats.fabricMain, [0.18, 0.2, 0.01], 'Kotak Penyimpanan Modular', [0.18, -0.05, 0.38], productId);

  return { group, productId, dimensionsLabel: '82 × 30 × 118 cm', partCount: group.children.length };
}

/**
 * 2. NALA — Meja Tamu Minimalis Nala (0.95m W x 0.45m H x 0.56m D)
 */
function buildNalaCoffeeTable(mats: FurnitureMaterialBundle, productId: number): BuiltFurnitureModel {
  const group = new THREE.Group();
  const w = 0.96;
  const d = 0.56;
  const h = 0.45;

  // Beveled top surface
  addPart(group, createBeveledSlab(w, 0.034, d, 0.01, 0.035), mats.woodPrimary, [0, h - 0.017, 0], 'Daun Meja Bevel Nala', [0, 0.32, 0], productId);
  // Under-apron rail frame
  addPart(group, new THREE.BoxGeometry(w - 0.14, 0.038, d - 0.12), mats.woodAccent, [0, h - 0.05, 0], 'Rangka Apron Bawah', [0, 0.16, 0], productId);
  // Lower magazine shelf
  addPart(group, createBeveledSlab(w - 0.18, 0.02, d - 0.16, 0.005, 0.02), mats.woodPrimary, [0, 0.155, 0], 'Rak Majalah Bawah', [0, -0.08, 0], productId);

  // 4 Tapered angled solid legs + brass ferrules
  const legGeo = new THREE.CylinderGeometry(0.024, 0.016, h - 0.03, 18);
  const ferruleGeo = new THREE.CylinderGeometry(0.017, 0.015, 0.045, 18);
  const legPositions: Array<[number, number, number, number]> = [
    [-w / 2 + 0.09, -d / 2 + 0.08, 0.06, -0.06],
    [w / 2 - 0.09, -d / 2 + 0.08, -0.06, -0.06],
    [-w / 2 + 0.09, d / 2 - 0.08, 0.06, 0.06],
    [w / 2 - 0.09, d / 2 - 0.08, -0.06, 0.06],
  ];
  legPositions.forEach(([lx, lz, rz, rx], i) => {
    addPart(group, legGeo, mats.woodPrimary, [lx, (h - 0.03) / 2, lz], `Kaki Kayu Solid #${i + 1}`, [lx * 0.55, -0.22, lz * 0.55], productId, [rx, 0, rz]);
    addPart(group, ferruleGeo, mats.brass, [lx * 1.03, 0.023, lz * 1.03], 'Sepatu Kaki Kuningan', [lx * 0.65, -0.32, lz * 0.65], productId, [rx, 0, rz]);
  });

  // Ceramic tray accent on top
  addPart(group, new THREE.CylinderGeometry(0.11, 0.095, 0.022, 28), mats.ceramic, [0.16, h + 0.011, 0.04], 'Nampan Keramik Meja', [0.18, 0.48, 0.1], productId);

  return { group, productId, dimensionsLabel: '96 × 56 × 45 cm', partCount: group.children.length };
}

/**
 * 3. KAMA — Rangka Tempat Tidur Kama Queen (1.68m W x 1.02m H x 2.12m D)
 */
function buildKamaBedFrame(mats: FurnitureMaterialBundle, productId: number): BuiltFurnitureModel {
  const group = new THREE.Group();
  const w = 1.66;
  const d = 2.1;

  // Headboard main panel + top cap rail
  addPart(group, createBeveledSlab(w, 0.72, 0.055, 0.01, 0.02), mats.woodPrimary, [0, 0.64, -d / 2 + 0.03], 'Sandaran Kepala Kama', [0, 0.25, -0.48], productId);
  addPart(group, createBeveledSlab(w + 0.04, 0.035, 0.08, 0.008, 0.015), mats.woodAccent, [0, 1.01, -d / 2 + 0.03], 'Rel Mahkota Sandaran', [0, 0.45, -0.48], productId);

  // Side rails & footboard
  addPart(group, new THREE.BoxGeometry(0.045, 0.26, d - 0.08), mats.woodPrimary, [-w / 2 + 0.023, 0.26, 0.02], 'Rangka Sisi Kiri', [-0.4, 0, 0], productId);
  addPart(group, new THREE.BoxGeometry(0.045, 0.26, d - 0.08), mats.woodPrimary, [w / 2 - 0.023, 0.26, 0.02], 'Rangka Sisi Kanan', [0.4, 0, 0], productId);
  addPart(group, createBeveledSlab(w, 0.28, 0.045, 0.008, 0.015), mats.woodPrimary, [0, 0.26, d / 2 - 0.023], 'Panel Kaki Ranjang', [0, 0, 0.45], productId);

  // 4 solid legs
  [
    [-w / 2 + 0.06, -d / 2 + 0.06],
    [w / 2 - 0.06, -d / 2 + 0.06],
    [-w / 2 + 0.06, d / 2 - 0.06],
    [w / 2 - 0.06, d / 2 - 0.06],
  ].forEach(([lx, lz], idx) => {
    addPart(group, new THREE.CylinderGeometry(0.028, 0.022, 0.14, 16), mats.woodAccent, [lx, 0.07, lz], `Kaki Ranjang #${idx + 1}`, [lx * 0.25, -0.25, lz * 0.25], productId);
  });

  // 2 rolling under-bed drawers (right side)
  addPart(group, createBeveledSlab(0.03, 0.18, 0.78, 0.005, 0.01), mats.woodAccent, [w / 2 + 0.006, 0.21, -0.34], 'Laci Ranjang Bawah #1', [0.58, -0.05, -0.1], productId);
  addPart(group, createBeveledSlab(0.03, 0.18, 0.78, 0.005, 0.01), mats.woodAccent, [w / 2 + 0.006, 0.21, 0.48], 'Laci Ranjang Bawah #2', [0.58, -0.05, 0.1], productId);

  // Queen mattress
  addPart(group, createBeveledSlab(w - 0.08, 0.23, d - 0.12, 0.028, 0.05), mats.mattress, [0, 0.41, 0.02], 'Kasur Queen Ergonomis', [0, 0.34, 0], productId);

  // Woven throw blanket & 2 plush pillows
  addPart(group, createBeveledSlab(w - 0.06, 0.045, 0.72, 0.016, 0.03), mats.fabricMain, [0, 0.535, 0.54], 'Selimut Linen Tenun', [0, 0.52, 0.28], productId);
  addPart(group, createBeveledSlab(0.64, 0.11, 0.4, 0.038, 0.06), mats.fabricPillow, [-0.38, 0.58, -0.68], 'Bantal Kepala Kiri', [-0.15, 0.62, -0.15], productId, [0.16, 0, 0]);
  addPart(group, createBeveledSlab(0.64, 0.11, 0.4, 0.038, 0.06), mats.fabricPillow, [0.38, 0.58, -0.68], 'Bantal Kepala Kanan', [0.15, 0.62, -0.15], productId, [0.16, 0, 0]);

  return { group, productId, dimensionsLabel: '166 × 210 × 102 cm', partCount: group.children.length };
}

/**
 * 4. BIRKA — Kursi Santai Birka & Ottoman (0.70m W x 0.98m H x 1.18m D total)
 */
function buildBirkaArmchair(mats: FurnitureMaterialBundle, productId: number): BuiltFurnitureModel {
  const group = new THREE.Group();

  // Bentwood side cantilever frames (curved profile via TubeGeometry)
  const buildSideFrame = (xPos: number, sideName: string, xExplode: number) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xPos, 0.022, 0.28),
      new THREE.Vector3(xPos, 0.022, -0.26),
      new THREE.Vector3(xPos, 0.38, -0.28),
      new THREE.Vector3(xPos, 0.56, 0.16),
      new THREE.Vector3(xPos, 0.54, 0.27),
      new THREE.Vector3(xPos, 0.24, 0.28),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.024, 12, false);
    addPart(group, tubeGeo, mats.woodPrimary, [0, 0, 0], `Rangka Kayu Lengkung ${sideName}`, [xExplode, 0.08, 0], productId);
  };

  buildSideFrame(-0.31, 'Kiri', -0.38);
  buildSideFrame(0.31, 'Kanan', 0.38);

  // Structural crossbars
  addPart(group, new THREE.CylinderGeometry(0.016, 0.016, 0.6, 12), mats.woodAccent, [0, 0.34, 0.18], 'Palang Penyangga Depan', [0, -0.1, 0.2], productId, [0, 0, Math.PI / 2]);
  addPart(group, new THREE.CylinderGeometry(0.016, 0.016, 0.6, 12), mats.woodAccent, [0, 0.28, -0.22], 'Palang Penyangga Belakang', [0, -0.1, -0.2], productId, [0, 0, Math.PI / 2]);

  // Ergonomic seat & angled backrest cushions
  addPart(group, createBeveledSlab(0.56, 0.095, 0.54, 0.028, 0.05), mats.fabricMain, [0, 0.38, 0.02], 'Bantalan Duduk Empuk', [0, 0.26, 0.12], productId, [-0.14, 0, 0]);
  addPart(group, createBeveledSlab(0.56, 0.62, 0.095, 0.028, 0.05), mats.fabricMain, [0, 0.67, -0.28], 'Sandaran Punggung Ergonomis', [0, 0.32, -0.28], productId, [-0.24, 0, 0]);
  // Headrest cushion
  addPart(group, createBeveledSlab(0.38, 0.14, 0.085, 0.026, 0.04), mats.fabricPillow, [0, 0.91, -0.32], 'Bantal Sandaran Kepala', [0, 0.5, -0.28], productId, [-0.22, 0, 0]);

  // Matching Ottoman footrest placed in front
  const ottoZ = 0.72;
  addPart(group, new THREE.BoxGeometry(0.032, 0.32, 0.38), mats.woodPrimary, [-0.23, 0.16, ottoZ], 'Rangka Ottoman Kiri', [-0.22, 0, 0.42], productId);
  addPart(group, new THREE.BoxGeometry(0.032, 0.32, 0.38), mats.woodPrimary, [0.23, 0.16, ottoZ], 'Rangka Ottoman Kanan', [0.22, 0, 0.42], productId);
  addPart(group, createBeveledSlab(0.49, 0.09, 0.4, 0.025, 0.045), mats.fabricMain, [0, 0.34, ottoZ], 'Bantalan Pijakan Ottoman', [0, 0.28, 0.45], productId, [0.1, 0, 0]);

  return { group, productId, dimensionsLabel: '70 × 118 × 98 cm', partCount: group.children.length };
}

/**
 * 5. KARYA — Meja Kerja Studio Karya 105 cm (1.05m W x 0.75m H x 0.52m D)
 */
function buildKaryaWorkDesk(mats: FurnitureMaterialBundle, productId: number): BuiltFurnitureModel {
  const group = new THREE.Group();
  const w = 1.05;
  const d = 0.52;
  const h = 0.75;

  // Desktop slab
  addPart(group, createBeveledSlab(w, 0.034, d, 0.008, 0.02), mats.woodPrimary, [0, h - 0.017, 0], 'Permukaan Meja Kerja 105 cm', [0, 0.34, 0], productId);
  // Cable management grommet ring
  addPart(group, new THREE.CylinderGeometry(0.035, 0.035, 0.01, 20), mats.darkSteel, [-0.36, h + 0.002, -0.16], 'Lubang Manajemen Kabel', [-0.1, 0.46, -0.1], productId);

  // Left upright legs & side tie
  addPart(group, new THREE.BoxGeometry(0.042, h - 0.034, 0.045), mats.darkSteel, [-w / 2 + 0.04, (h - 0.034) / 2, -d / 2 + 0.04], 'Kaki Besi Kiri Belakang', [-0.35, -0.12, -0.2], productId);
  addPart(group, new THREE.BoxGeometry(0.042, h - 0.034, 0.045), mats.darkSteel, [-w / 2 + 0.04, (h - 0.034) / 2, d / 2 - 0.04], 'Kaki Besi Kiri Depan', [-0.35, -0.12, 0.2], productId);
  addPart(group, new THREE.BoxGeometry(0.036, 0.04, d - 0.08), mats.darkSteel, [-w / 2 + 0.04, 0.14, 0], 'Penghubung Kaki Kiri', [-0.35, -0.22, 0], productId);

  // Right 2-drawer storage pedestal cabinet
  const pedW = 0.34;
  const pedH = 0.44;
  const pedX = w / 2 - pedW / 2 - 0.03;
  addPart(group, new THREE.BoxGeometry(pedW, pedH, d - 0.05), mats.woodAccent, [pedX, h - 0.034 - pedH / 2, -0.01], 'Kabinet Pedestal Kanan', [0.32, 0, 0], productId);

  // Two drawer fronts + brass handles
  addPart(group, createBeveledSlab(pedW - 0.02, 0.18, 0.022, 0.004, 0.006), mats.woodPrimary, [pedX, h - 0.14, d / 2 - 0.02], 'Laci Alat Tulis Atas', [0.32, 0.08, 0.34], productId);
  addPart(group, createBeveledSlab(pedW - 0.02, 0.22, 0.022, 0.004, 0.006), mats.woodPrimary, [pedX, h - 0.35, d / 2 - 0.02], 'Laci Arsip Bawah', [0.32, -0.06, 0.34], productId);

  addPart(group, new THREE.BoxGeometry(0.11, 0.014, 0.018), mats.brass, [pedX, h - 0.14, d / 2 - 0.002], 'Pegangan Laci Atas', [0.32, 0.08, 0.48], productId);
  addPart(group, new THREE.BoxGeometry(0.11, 0.014, 0.018), mats.brass, [pedX, h - 0.35, d / 2 - 0.002], 'Pegangan Laci Bawah', [0.32, -0.06, 0.48], productId);

  // Right lower support leg frame beneath pedestal
  addPart(group, new THREE.BoxGeometry(0.04, 0.28, d - 0.08), mats.darkSteel, [pedX + pedW / 2 - 0.03, 0.14, 0], 'Penopang Bawah Pedestal', [0.35, -0.2, 0], productId);

  return { group, productId, dimensionsLabel: '105 × 52 × 75 cm', partCount: group.children.length };
}

/**
 * 6. ARSA — Kabinet Laci 6-Susun Arsa (0.46m W x 1.18m H x 0.48m D)
 */
function buildArsaDrawerChest(mats: FurnitureMaterialBundle, productId: number): BuiltFurnitureModel {
  const group = new THREE.Group();
  const w = 0.48;
  const d = 0.48;
  const h = 1.18;

  // Main carcass body + top beveled cap + plinth
  addPart(group, new THREE.BoxGeometry(w, h - 0.1, d - 0.03), mats.woodPrimary, [0, (h - 0.1) / 2 + 0.06, -0.01], 'Rangka Utama Kabinet Arsa', [0, 0, -0.25], productId);
  addPart(group, createBeveledSlab(w + 0.02, 0.032, d, 0.008, 0.015), mats.woodAccent, [0, h - 0.016, 0], 'Papan Atas Kabinet', [0, 0.32, 0], productId);
  addPart(group, new THREE.BoxGeometry(w - 0.03, 0.06, d - 0.06), mats.woodAccent, [0, 0.03, -0.01], 'Plinth Dasar Kabinet', [0, -0.22, 0], productId);

  // 6 graduated drawers (top 2 shallow, bottom 4 deeper)
  const drawers = [
    { y: 1.07, h: 0.115, label: 'Laci Susun #1 (Atas)' },
    { y: 0.94, h: 0.115, label: 'Laci Susun #2' },
    { y: 0.77, h: 0.18, label: 'Laci Susun #3' },
    { y: 0.57, h: 0.18, label: 'Laci Susun #4' },
    { y: 0.37, h: 0.18, label: 'Laci Susun #5' },
    { y: 0.17, h: 0.18, label: 'Laci Susun #6 (Bawah)' },
  ];

  drawers.forEach((dr, idx) => {
    addPart(
      group,
      createBeveledSlab(w - 0.035, dr.h, 0.024, 0.004, 0.006),
      mats.woodAccent,
      [0, dr.y, d / 2 - 0.01],
      dr.label,
      [0, (2.5 - idx) * 0.05, 0.34 + idx * 0.04],
      productId
    );
    // Brass recessed pull bar
    addPart(
      group,
      new THREE.BoxGeometry(0.14, 0.014, 0.012),
      mats.brass,
      [0, dr.y + dr.h * 0.25, d / 2 + 0.006],
      `Handle Laci #${idx + 1}`,
      [0, (2.5 - idx) * 0.05, 0.48 + idx * 0.04],
      productId
    );
  });

  return { group, productId, dimensionsLabel: '48 × 48 × 118 cm', partCount: group.children.length };
}

/**
 * 7. SENJA — Lampu Kerja Arsitek Senja (0.24m W x 0.68m H x 0.38m D)
 */
function buildSenjaTaskLamp(mats: FurnitureMaterialBundle, productId: number): BuiltFurnitureModel {
  const group = new THREE.Group();

  // Weighted stepped base (LatheGeometry)
  const basePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.115, 0),
    new THREE.Vector2(0.115, 0.024),
    new THREE.Vector2(0.088, 0.038),
    new THREE.Vector2(0.022, 0.048),
    new THREE.Vector2(0, 0.048),
  ];
  addPart(group, new THREE.LatheGeometry(basePts, 32), mats.lampShadeMat, [0, 0, 0], 'Dasar Pemberat Besi', [0, -0.25, 0], productId);

  // Lower stem & brass swivel joint
  addPart(group, new THREE.CylinderGeometry(0.01, 0.011, 0.32, 16), mats.darkSteel, [0, 0.19, -0.05], 'Tiang Penopang Bawah', [0, 0.08, -0.2], productId, [-0.28, 0, 0]);
  addPart(group, new THREE.CylinderGeometry(0.018, 0.018, 0.036, 18), mats.brass, [0, 0.33, -0.1], 'Engsel Putar Kuningan', [0, 0.18, -0.24], productId, [0, 0, Math.PI / 2]);

  // Upper articulated arm + tension knob
  addPart(group, new THREE.CylinderGeometry(0.009, 0.01, 0.32, 16), mats.darkSteel, [0, 0.45, 0.01], 'Lengan Ayun Atas', [0, 0.28, 0.05], productId, [0.75, 0, 0]);
  addPart(group, new THREE.CylinderGeometry(0.016, 0.016, 0.034, 18), mats.brass, [0, 0.56, 0.12], 'Kunci Sudut Kap Lampu', [0, 0.38, 0.2], productId, [0, 0, Math.PI / 2]);

  // Spun bell lamp shade (LatheGeometry)
  const shadePts = [
    new THREE.Vector2(0.025, 0.09),
    new THREE.Vector2(0.035, 0.075),
    new THREE.Vector2(0.068, 0.035),
    new THREE.Vector2(0.092, -0.02),
    new THREE.Vector2(0.096, -0.035),
  ];
  addPart(group, new THREE.LatheGeometry(shadePts, 32), mats.lampShadeMat, [0, 0.51, 0.14], 'Kap Lampu Lonceng Senja', [0, 0.44, 0.32], productId, [0.35, 0, 0]);

  // Glowing LED bulb inside shade
  addPart(group, new THREE.SphereGeometry(0.028, 18, 16), mats.bulbGlowMat, [0, 0.48, 0.155], 'Bohlam LED Hangat', [0, 0.36, 0.36], productId);

  // Decorative brass collar
  addPart(group, new THREE.CylinderGeometry(0.024, 0.024, 0.03, 20), mats.brass, [0, 0.58, 0.11], 'Cincin Aksen Kuningan', [0, 0.5, 0.28], productId, [0.35, 0, 0]);

  // Real warm SpotLight pointing down onto the table surface
  const lampLight = new THREE.SpotLight(0xffdca8, 2.2, 4.5, Math.PI / 4, 0.6, 1.4);
  lampLight.position.set(0, 0.5, 0.15);
  lampLight.target.position.set(0, 0, 0.25);
  group.add(lampLight);
  group.add(lampLight.target);

  return { group, productId, dimensionsLabel: '24 × 38 × 68 cm', partCount: group.children.length, lampLight };
}

export function buildFurnitureModelByProductId(
  productId: number,
  mats: FurnitureMaterialBundle
): BuiltFurnitureModel {
  switch (productId) {
    case 1:
      return buildRakaBookshelf(mats, 1);
    case 2:
      return buildNalaCoffeeTable(mats, 2);
    case 3:
      return buildKamaBedFrame(mats, 3);
    case 4:
      return buildBirkaArmchair(mats, 4);
    case 5:
      return buildKaryaWorkDesk(mats, 5);
    case 6:
      return buildArsaDrawerChest(mats, 6);
    case 7:
      return buildSenjaTaskLamp(mats, 7);
    default: {
      // Custom added furniture uses modular silhouette rotation
      const mapped = ((Math.max(1, productId) - 1) % 7) + 1;
      const built = buildFurnitureModelByProductId(mapped, mats);
      built.productId = productId;
      built.group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.productId = productId;
        }
      });
      return built;
    }
  }
}

export interface RoomPlacement {
  productId: number;
  position: [number, number, number];
  rotationY: number;
}

export const FULL_ROOM_PLACEMENTS: RoomPlacement[] = [
  // Living & Reading Corner (Left + Center)
  { productId: 1, position: [-2.05, 0, -1.65], rotationY: 0 }, // Rak Raka against back wall
  { productId: 2, position: [-0.25, 0, -0.35], rotationY: 0 }, // Meja Nala center
  { productId: 4, position: [-1.42, 0, -0.15], rotationY: 0.72 }, // Kursi Birka angled toward coffee table
  // Study Corner (Right Back)
  { productId: 5, position: [1.55, 0, -1.48], rotationY: -0.25 }, // Meja Karya
  { productId: 7, position: [1.22, 0.75, -1.56], rotationY: 0.4 }, // Lampu Senja on top of Meja Karya
  { productId: 6, position: [2.42, 0, -0.35], rotationY: -Math.PI / 2 }, // Kabinet Arsa right wall
  // Bedroom Zone (Back Left/Far or foreground showcase)
  { productId: 3, position: [0.25, 0, 1.55], rotationY: Math.PI }, // Ranjang Kama
];
