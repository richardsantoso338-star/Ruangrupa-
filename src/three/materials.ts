import * as THREE from 'three';

export type WoodFinishId = 'oak' | 'walnut' | 'birch' | 'charcoal';

export interface WoodFinishPreset {
  id: WoodFinishId;
  label: string;
  swatchHex: string;
  baseHex: string;
  grainHex: string;
  roughness: number;
  metalness: number;
  fabricHex: string;
}

export const WOOD_FINISH_PRESETS: Record<WoodFinishId, WoodFinishPreset> = {
  oak: {
    id: 'oak',
    label: 'Oak Hangat',
    swatchHex: '#C2935B',
    baseHex: '#C89B64',
    grainHex: '#9C6D3B',
    roughness: 0.48,
    metalness: 0.04,
    fabricHex: '#E5DDD0',
  },
  walnut: {
    id: 'walnut',
    label: 'Walnut Espresso',
    swatchHex: '#5B3E2A',
    baseHex: '#5E402B',
    grainHex: '#3B2517',
    roughness: 0.42,
    metalness: 0.05,
    fabricHex: '#D5C7B6',
  },
  birch: {
    id: 'birch',
    label: 'Birch Krem',
    swatchHex: '#E4CFAF',
    baseHex: '#E7D4B6',
    grainHex: '#C7AE88',
    roughness: 0.54,
    metalness: 0.02,
    fabricHex: '#968B7D',
  },
  charcoal: {
    id: 'charcoal',
    label: 'Arang Matte',
    swatchHex: '#33302C',
    baseHex: '#35322E',
    grainHex: '#1F1D1A',
    roughness: 0.58,
    metalness: 0.08,
    fabricHex: '#C8BFB2',
  },
};

function createWoodCanvasTexture(
  baseHex: string,
  grainHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle organic wood grain lines
    ctx.strokeStyle = grainHex;
    for (let i = 0; i < 110; i++) {
      const yBase = (i / 110) * size;
      ctx.globalAlpha = 0.08 + ((i * 17) % 10) * 0.015;
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const wave = Math.sin(x * 0.018 + i * 0.45) * 3.5 + Math.cos(x * 0.008 - i) * 1.8;
        if (x === 0) ctx.moveTo(x, yBase + wave);
        else ctx.lineTo(x, yBase + wave);
      }
      ctx.stroke();
    }

    // Fine pores / flecks
    ctx.globalAlpha = 0.06;
    ctx.fillStyle = grainHex;
    for (let i = 0; i < 420; i++) {
      const rx = ((i * 97) % size);
      const ry = ((i * 53) % size);
      const rw = 8 + (i % 24);
      ctx.fillRect(rx, ry, rw, 1);
    }
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

function createFabricCanvasTexture(
  baseHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    // Woven bouclé / linen crosshatch
    ctx.fillStyle = 'rgba(36, 33, 29, 0.055)';
    for (let y = 0; y < size; y += 4) {
      ctx.fillRect(0, y, size, 1);
    }
    ctx.fillStyle = 'rgba(255, 250, 242, 0.07)';
    for (let x = 0; x < size; x += 4) {
      ctx.fillRect(x, 0, 1, size);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createTravertineFloorTexture(maxAnisotropy: number, dark: boolean): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = dark ? '#24201C' : '#EAE3D6';
    ctx.fillRect(0, 0, size, size);

    // Architectural tile seams
    ctx.strokeStyle = dark ? 'rgba(214, 174, 128, 0.09)' : 'rgba(120, 102, 82, 0.12)';
    ctx.lineWidth = 2;
    const step = 128;
    for (let p = 0; p <= size; p += step) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    // Subtle stone mineral grain
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.025)' : 'rgba(80,68,54,0.03)';
    for (let i = 0; i < 650; i++) {
      const rx = (i * 131) % size;
      const ry = (i * 73) % size;
      ctx.fillRect(rx, ry, 2 + (i % 5), 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.08,
      size / 2,
      size / 2,
      size * 0.48
    );
    grad.addColorStop(0, 'rgba(20, 16, 12, 0.46)');
    grad.addColorStop(0.55, 'rgba(20, 16, 12, 0.18)');
    grad.addColorStop(1, 'rgba(20, 16, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface FurnitureMaterialBundle {
  woodPrimary: THREE.MeshStandardMaterial;
  woodAccent: THREE.MeshStandardMaterial;
  fabricMain: THREE.MeshPhysicalMaterial;
  fabricPillow: THREE.MeshPhysicalMaterial;
  mattress: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshPhysicalMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  ceramic: THREE.MeshPhysicalMaterial;
  lampShadeMat: THREE.MeshStandardMaterial;
  bulbGlowMat: THREE.MeshStandardMaterial;
  bookAccentA: THREE.MeshStandardMaterial;
  bookAccentB: THREE.MeshStandardMaterial;
  woodTexture: THREE.CanvasTexture;
  fabricTexture: THREE.CanvasTexture;
  applyFinish: (finish: WoodFinishId) => void;
  setLampLit: (lit: boolean) => void;
  dispose: () => void;
}

export function createFurnitureMaterialBundle(
  initialFinish: WoodFinishId,
  maxAnisotropy: number
): FurnitureMaterialBundle {
  const preset = WOOD_FINISH_PRESETS[initialFinish];
  let woodTexture = createWoodCanvasTexture(preset.baseHex, preset.grainHex, maxAnisotropy);
  let fabricTexture = createFabricCanvasTexture(preset.fabricHex, maxAnisotropy);

  const woodPrimary = new THREE.MeshStandardMaterial({
    map: woodTexture,
    roughness: preset.roughness,
    metalness: preset.metalness,
  });

  const woodAccent = new THREE.MeshStandardMaterial({
    map: woodTexture,
    color: new THREE.Color('#E8DFD2'),
    roughness: Math.min(0.85, preset.roughness + 0.14),
    metalness: preset.metalness,
  });

  const fabricMain = new THREE.MeshPhysicalMaterial({
    map: fabricTexture,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.55,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#FAF5EC'),
  });

  const fabricPillow = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#A67546'),
    roughness: 0.84,
    metalness: 0.0,
    sheen: 0.65,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#EAD7C0'),
  });

  const mattress = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#F3EFE6'),
    roughness: 0.9,
    metalness: 0.0,
    sheen: 0.35,
  });

  const brass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#C79B5B'),
    metalness: 0.92,
    roughness: 0.2,
    anisotropy: 0.75,
    clearcoat: 0.35,
  });

  const darkSteel = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2B2825'),
    metalness: 0.82,
    roughness: 0.28,
  });

  const ceramic = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#DCD2C3'),
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#EAE4D8'),
    roughness: 0.34,
    metalness: 0.45,
    side: THREE.DoubleSide,
  });

  const bulbGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FFF5DF'),
    emissive: new THREE.Color('#FFCA7A'),
    emissiveIntensity: 2.2,
    roughness: 0.15,
    metalness: 0.0,
  });

  const bookAccentA = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7C5432'),
    roughness: 0.76,
    metalness: 0.04,
  });

  const bookAccentB = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#47524A'),
    roughness: 0.78,
    metalness: 0.04,
  });

  const applyFinish = (nextFinish: WoodFinishId) => {
    const next = WOOD_FINISH_PRESETS[nextFinish];
    const nextWoodTex = createWoodCanvasTexture(next.baseHex, next.grainHex, maxAnisotropy);
    const nextFabTex = createFabricCanvasTexture(next.fabricHex, maxAnisotropy);

    woodTexture.dispose();
    fabricTexture.dispose();
    woodTexture = nextWoodTex;
    fabricTexture = nextFabTex;

    woodPrimary.map = woodTexture;
    woodPrimary.roughness = next.roughness;
    woodPrimary.metalness = next.metalness;
    woodPrimary.needsUpdate = true;

    woodAccent.map = woodTexture;
    woodAccent.roughness = Math.min(0.85, next.roughness + 0.14);
    woodAccent.needsUpdate = true;

    fabricMain.map = fabricTexture;
    fabricMain.needsUpdate = true;
  };

  const setLampLit = (lit: boolean) => {
    bulbGlowMat.emissiveIntensity = lit ? 2.4 : 0.15;
    bulbGlowMat.needsUpdate = true;
  };

  const dispose = () => {
    woodTexture.dispose();
    fabricTexture.dispose();
    [
      woodPrimary,
      woodAccent,
      fabricMain,
      fabricPillow,
      mattress,
      brass,
      darkSteel,
      ceramic,
      lampShadeMat,
      bulbGlowMat,
      bookAccentA,
      bookAccentB,
    ].forEach((m) => m.dispose());
  };

  return {
    woodPrimary,
    woodAccent,
    fabricMain,
    fabricPillow,
    mattress,
    brass,
    darkSteel,
    ceramic,
    lampShadeMat,
    bulbGlowMat,
    bookAccentA,
    bookAccentB,
    woodTexture,
    fabricTexture,
    applyFinish,
    setLampLit,
    dispose,
  };
}
