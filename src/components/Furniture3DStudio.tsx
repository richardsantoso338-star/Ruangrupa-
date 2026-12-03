import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  Layers,
  LayoutGrid,
  Lightbulb,
  RotateCw,
  ShoppingCart,
} from 'lucide-react';
import { StoreProduct, ThemeTokens } from '../types/crm';
import { formatIdr, getEffectivePrice } from '../data/seedData';
import {
  createContactShadowTexture,
  createFurnitureMaterialBundle,
  createTravertineFloorTexture,
  FurnitureMaterialBundle,
  WOOD_FINISH_PRESETS,
  WoodFinishId,
} from '../three/materials';
import {
  buildFurnitureModelByProductId,
  FULL_ROOM_PLACEMENTS,
} from '../three/furnitureModels';

export type StudioViewMode = 'single' | 'room';
export type CameraPresetId = 'perspektif' | 'depan' | 'samping' | 'atas';

interface Furniture3DStudioProps {
  t: ThemeTokens;
  darkTheme: boolean;
  products: StoreProduct[];
  initialProductId?: number;
  onSelectProductId?: (productId: number) => void;
  onAddToCart?: (product: StoreProduct, qty?: number) => void;
  onOpenCart?: () => void;
  showToast?: (msg: string) => void;
}

// Pre-allocated scratch vectors/boxes (zero per-frame GC allocations)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _box = new THREE.Box3();
const _boxSize = new THREE.Vector3();
const _boxCenter = new THREE.Vector3();

function detectSoftwareWebGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return /swiftshader|llvmpipe|softpipe|mesa|software/i.test(rendererStr);
  } catch {
    return false;
  }
}

function getModelCameraFraming(
  productId: number,
  viewMode: StudioViewMode,
  preset: CameraPresetId
): { pos: [number, number, number]; target: [number, number, number] } {
  if (viewMode === 'room') {
    switch (preset) {
      case 'depan':
        return { pos: [0, 2.35, 6.4], target: [0.1, 0.65, -0.35] };
      case 'samping':
        return { pos: [6.2, 2.4, 0.2], target: [0.05, 0.6, -0.3] };
      case 'atas':
        return { pos: [0.1, 6.8, 1.35], target: [0.05, 0.2, -0.25] };
      case 'perspektif':
      default:
        return { pos: [4.6, 3.15, 5.1], target: [0.05, 0.55, -0.25] };
    }
  }

  // Framing tailored to each furniture piece silhouette
  const radius =
    productId === 3
      ? 2.85
      : productId === 7
      ? 1.12
      : productId === 4
      ? 2.15
      : 1.95;
  const targetY =
    productId === 3
      ? 0.45
      : productId === 2
      ? 0.28
      : productId === 7
      ? 0.34
      : 0.55;

  switch (preset) {
    case 'depan':
      return { pos: [0, targetY + radius * 0.25, radius * 1.15], target: [0, targetY, 0] };
    case 'samping':
      return { pos: [radius * 1.15, targetY + radius * 0.25, 0], target: [0, targetY, 0] };
    case 'atas':
      return { pos: [0.01, radius * 1.45, radius * 0.35], target: [0, targetY * 0.6, 0] };
    case 'perspektif':
    default:
      return {
        pos: [radius * 0.92, targetY + radius * 0.58, radius * 0.98],
        target: [0, targetY, 0],
      };
  }
}

export default function Furniture3DStudio({
  t,
  darkTheme,
  products,
  initialProductId,
  onSelectProductId,
  onAddToCart,
  onOpenCart,
  showToast,
}: Furniture3DStudioProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [activeProductId, setActiveProductId] = useState<number>(
    () => initialProductId || products[0]?.id || 1
  );
  const [viewMode, setViewMode] = useState<StudioViewMode>('single');
  const [woodFinish, setWoodFinish] = useState<WoodFinishId>('oak');
  const [explodePct, setExplodePct] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [lampLit, setLampLit] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [inspectedPart, setInspectedPart] = useState<string | null>(null);
  const [dimensionsLabel, setDimensionsLabel] = useState<string>('82 × 30 × 118 cm');
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('perspektif');
  const [webglError, setWebglError] = useState<string | null>(null);

  // Sync external initialProductId prop if caller navigates to a specific product's 3D view
  useEffect(() => {
    if (initialProductId && initialProductId !== activeProductId) {
      setActiveProductId(initialProductId);
      setViewMode('single');
      setInspectedPart(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialProductId]);

  const activeProduct = useMemo(
    () => products.find((p) => p.id === activeProductId) || products[0] || null,
    [products, activeProductId]
  );

  // Refs bridging React state into the persistent Three.js loop without context recreation
  const sceneCtxRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    mats: FurnitureMaterialBundle;
    modelHolder: THREE.Group;
    floorMat: THREE.MeshStandardMaterial;
    floorTex: THREE.CanvasTexture | null;
    rugMesh: THREE.Mesh;
    shadowMesh: THREE.Mesh;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    lampLights: THREE.SpotLight[];
    requestRender: () => void;
    targetExplode: number;
    currentExplode: number;
    targetAutoRotate: boolean;
    camTween: {
      active: boolean;
      goalPos: THREE.Vector3;
      goalTarget: THREE.Vector3;
    };
  } | null>(null);

  const viewModeRef = useRef<StudioViewMode>(viewMode);
  viewModeRef.current = viewMode;
  const activeProductIdRef = useRef<number>(activeProductId);
  activeProductIdRef.current = activeProductId;
  const onSelectProductIdRef = useRef(onSelectProductId);
  onSelectProductIdRef.current = onSelectProductId;

  const triggerCameraTween = useCallback(
    (pos: [number, number, number], target: [number, number, number]) => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;
      ctx.camTween.goalPos.set(pos[0], pos[1], pos[2]);
      ctx.camTween.goalTarget.set(target[0], target[1], target[2]);
      ctx.camTween.active = true;
      ctx.requestRender();
    },
    []
  );

  // Mount Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGl();
    const bgHex = darkTheme ? 0x1a1714 : 0xebe4d8;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('Peramban tidak dapat menginisialisasi konteks WebGL 3D.');
      return;
    }

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 420);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 10, 24);

    // PMREM procedural studio environment for natural wood/brass speculars
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(1.85, 1.55, 1.95);
    camera.layers.enable(1);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.075;
    controls.maxPolarAngle = Math.PI / 2 - 0.035;
    controls.minDistance = 0.65;
    controls.maxDistance = 10.5;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.35;
    controls.target.set(0, 0.55, 0);
    controls.update();

    // Three-point studio lighting
    const hemiLight = new THREE.HemisphereLight(0xe6ecf5, 0x8a6f54, darkTheme ? 0.68 : 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, darkTheme ? 2.15 : 2.35);
    keyLight.position.set(4.2, 6.8, 3.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -4.2;
    keyLight.shadow.camera.right = 4.2;
    keyLight.shadow.camera.top = 4.2;
    keyLight.shadow.camera.bottom = -4.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc9dbf5, 0.85);
    rimLight.position.set(-4.5, 3.2, -3.8);
    scene.add(rimLight);

    // Architectural travertine floor & showroom rug
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const floorTex = createTravertineFloorTexture(maxAnisotropy, darkTheme);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.78,
      metalness: 0.03,
    });
    const floorGeo = new THREE.CircleGeometry(15, 64);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const rugMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#D5CABB'),
      roughness: 0.94,
      metalness: 0,
      sheen: 0.45,
    });
    const rugGeo = new THREE.CylinderGeometry(1.52, 1.52, 0.012, 48);
    const rugMesh = new THREE.Mesh(rugGeo, rugMat);
    rugMesh.position.set(-0.78, 0.018, -0.22); // >= 0.012 separation from y=0 floor
    rugMesh.receiveShadow = true;
    rugMesh.visible = false;
    scene.add(rugMesh);

    // Soft radial contact shadow decal below active single furniture item
    const contactShadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const shadowGeo = new THREE.PlaneGeometry(1.6, 1.6);
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.006;
    scene.add(shadowMesh);

    const mats = createFurnitureMaterialBundle(woodFinish, maxAnisotropy);
    const modelHolder = new THREE.Group();
    scene.add(modelHolder);

    let rafId = 0;
    let swTimerId: number | null = null;
    let dirty = true;
    let disposed = false;
    let lastTime = performance.now();

    const gl = renderer.getContext();
    const hasFence =
      typeof WebGL2RenderingContext !== 'undefined' &&
      gl instanceof WebGL2RenderingContext &&
      typeof gl.fenceSync === 'function';

    const afterDraw = (nextCb: () => void) => {
      if (disposed) return;
      if (isSoftwareGl && hasFence) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        if (sync) gl.deleteSync(sync);
        swTimerId = window.setTimeout(() => {
          if (!disposed) nextCb();
        }, 80);
      } else {
        rafId = window.requestAnimationFrame(nextCb);
      }
    };

    const scheduleFrame = () => {
      if (disposed || rafId !== 0 || swTimerId !== null) return;
      afterDraw(tick);
    };

    const requestRender = () => {
      dirty = true;
      scheduleFrame();
    };

    const state = {
      renderer,
      scene,
      camera,
      controls,
      mats,
      modelHolder,
      floorMat,
      floorTex,
      rugMesh,
      shadowMesh,
      keyLight,
      rimLight,
      hemiLight,
      lampLights: [] as THREE.SpotLight[],
      requestRender,
      targetExplode: 0,
      currentExplode: 0,
      targetAutoRotate: false,
      camTween: {
        active: false,
        goalPos: new THREE.Vector3(1.85, 1.55, 1.95),
        goalTarget: new THREE.Vector3(0, 0.55, 0),
      },
    };
    sceneCtxRef.current = state;

    const tick = () => {
      rafId = 0;
      swTimerId = null;
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let needsMore = false;

      // Smooth exploded assembly transition
      if (Math.abs(state.currentExplode - state.targetExplode) > 0.002) {
        state.currentExplode = THREE.MathUtils.damp(
          state.currentExplode,
          state.targetExplode,
          8,
          dt
        );
        state.modelHolder.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (
            mesh.isMesh &&
            mesh.userData?.basePos instanceof THREE.Vector3 &&
            mesh.userData?.explodeOffset instanceof THREE.Vector3
          ) {
            _v3A
              .copy(mesh.userData.basePos)
              .addScaledVector(mesh.userData.explodeOffset, state.currentExplode);
            mesh.position.copy(_v3A);
          }
        });
        needsMore = true;
      } else if (state.currentExplode !== state.targetExplode) {
        state.currentExplode = state.targetExplode;
      }

      // Smooth scripted camera preset transition (yields immediately on OrbitControls drag)
      if (state.camTween.active) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, state.camTween.goalPos.x, 7, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, state.camTween.goalPos.y, 7, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, state.camTween.goalPos.z, 7, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, state.camTween.goalTarget.x, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, state.camTween.goalTarget.y, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, state.camTween.goalTarget.z, 7, dt);

        const posDist = camera.position.distanceTo(state.camTween.goalPos);
        const tgtDist = controls.target.distanceTo(state.camTween.goalTarget);
        if (posDist < 0.015 && tgtDist < 0.015) {
          camera.position.copy(state.camTween.goalPos);
          controls.target.copy(state.camTween.goalTarget);
          state.camTween.active = false;
        } else {
          needsMore = true;
        }
      }

      controls.autoRotate = state.targetAutoRotate;
      if (controls.update() || state.targetAutoRotate) {
        needsMore = true;
      }

      if (dirty || needsMore) {
        dirty = false;
        renderer.render(scene, camera);
      }

      if (needsMore || state.targetAutoRotate) {
        scheduleFrame();
      }
    };

    const handleControlsStart = () => {
      state.camTween.active = false;
      requestRender();
    };
    const handleControlsChange = () => {
      dirty = true;
      scheduleFrame();
    };
    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);

    // Throttled pointer raycast hover + click-to-inspect
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheckMs = 0;

    const pickHit = (clientX: number, clientY: number): THREE.Intersection | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(modelHolder.children, true);
      return hits.length > 0 ? hits[0] : null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheckMs < 55) return;
      lastHoverCheckMs = now;
      const hit = pickHit(e.clientX, e.clientY);
      const label = (hit?.object?.userData?.partLabel as string | undefined) || null;
      renderer.domElement.style.cursor = label ? 'pointer' : 'grab';
      setHoveredPart(label);
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return; // Ignore orbit drags
      const hit = pickHit(e.clientX, e.clientY);
      if (!hit) {
        setInspectedPart(null);
        return;
      }
      const partLabel = hit.object.userData?.partLabel as string | undefined;
      const hitProductId = Number(hit.object.userData?.productId || 0);
      if (partLabel) {
        setInspectedPart(partLabel);
      }
      if (hitProductId > 0 && hitProductId !== activeProductIdRef.current) {
        setActiveProductId(hitProductId);
        onSelectProductIdRef.current?.(hitProductId);
      }
      // In full-room mode, subtly pan target onto clicked piece
      if (viewModeRef.current === 'room' && hit.object) {
        hit.object.getWorldPosition(_v3B);
        triggerCameraTween(
          [camera.position.x, Math.max(1.25, camera.position.y), camera.position.z],
          [_v3B.x, Math.max(0.45, _v3B.y * 0.7), _v3B.z]
        );
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver updates camera aspect cleanly
    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    resizeObserver.observe(container);

    // Initial render
    scheduleFrame();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (swTimerId !== null) window.clearTimeout(swTimerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();

      // Dispose all geometries cleanly
      modelHolder.traverse((child) => {
        const m = child as THREE.Mesh;
        if (m.isMesh && m.geometry) m.geometry.dispose();
      });
      floorGeo.dispose();
      floorMat.dispose();
      floorTex.dispose();
      rugGeo.dispose();
      rugMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      contactShadowTex.dispose();
      mats.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneCtxRef.current = null;
    };
    // Mount once for the lifetime of the Studio panel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update dark/light scene palette dynamically without recreating WebGL context
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const bgHex = darkTheme ? 0x1a1714 : 0xebe4d8;
    ctx.scene.background = new THREE.Color(bgHex);
    if (ctx.scene.fog instanceof THREE.Fog) {
      ctx.scene.fog.color.setHex(bgHex);
    }
    ctx.hemiLight.intensity = darkTheme ? 0.68 : 0.92;
    ctx.keyLight.intensity = darkTheme ? 2.15 : 2.35;

    const maxAniso = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
    const nextFloorTex = createTravertineFloorTexture(maxAniso, darkTheme);
    ctx.floorTex?.dispose();
    ctx.floorTex = nextFloorTex;
    ctx.floorMat.map = nextFloorTex;
    ctx.floorMat.needsUpdate = true;
    ctx.requestRender();
  }, [darkTheme]);

  // Swap furniture geometries cleanly when activeProductId or viewMode changes
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    // Dispose previous meshes' geometries
    const oldChildren = ctx.modelHolder.children.slice();
    for (const child of oldChildren) {
      child.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh && mesh.geometry) {
          mesh.geometry.dispose();
        }
      });
      ctx.modelHolder.remove(child);
    }
    ctx.lampLights = [];
    ctx.currentExplode = 0;

    if (viewMode === 'room') {
      ctx.rugMesh.visible = true;
      ctx.shadowMesh.visible = false;
      ctx.targetExplode = 0;
      setExplodePct(0);

      for (const placement of FULL_ROOM_PLACEMENTS) {
        const built = buildFurnitureModelByProductId(placement.productId, ctx.mats);
        // Slightly elevate pieces sitting on top of the showroom rug so they never clip it
        const sitsOnRug = placement.productId === 2 || placement.productId === 4;
        built.group.position.set(
          placement.position[0],
          sitsOnRug ? 0.026 : placement.position[1],
          placement.position[2]
        );
        built.group.rotation.y = placement.rotationY;
        ctx.modelHolder.add(built.group);
        if (built.lampLight) {
          built.lampLight.intensity = lampLit ? 2.3 : 0;
          ctx.lampLights.push(built.lampLight);
        }
      }
      setDimensionsLabel('Tata Ruang 520 × 440 cm (7 Produk)');
    } else {
      ctx.rugMesh.visible = false;
      ctx.shadowMesh.visible = true;

      const built = buildFurnitureModelByProductId(activeProductId, ctx.mats);
      ctx.modelHolder.add(built.group);
      if (built.lampLight) {
        built.lampLight.intensity = lampLit ? 2.3 : 0;
        ctx.lampLights.push(built.lampLight);
      }

      // Fit radial contact shadow under the single item footprint
      _box.setFromObject(built.group);
      _box.getSize(_boxSize);
      _box.getCenter(_boxCenter);
      const sx = Math.max(0.75, _boxSize.x * 1.48);
      const sz = Math.max(0.75, _boxSize.z * 1.48);
      ctx.shadowMesh.scale.set(sx / 1.6, sz / 1.6, 1);
      ctx.shadowMesh.position.set(_boxCenter.x, 0.006, _boxCenter.z);

      setDimensionsLabel(built.dimensionsLabel);
    }

    const framing = getModelCameraFraming(activeProductId, viewMode, activePreset);
    triggerCameraTween(framing.pos, framing.target);
    ctx.requestRender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProductId, viewMode]);

  // Update finish material preset
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.mats.applyFinish(woodFinish);
    ctx.requestRender();
  }, [woodFinish]);

  // Update exploded amount target
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.targetExplode = viewMode === 'single' ? explodePct / 100 : 0;
    ctx.requestRender();
  }, [explodePct, viewMode]);

  // Update autoRotate flag
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.targetAutoRotate = autoRotate;
    ctx.requestRender();
  }, [autoRotate]);

  // Update studio lamp state
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.mats.setLampLit(lampLit);
    for (const spot of ctx.lampLights) {
      spot.intensity = lampLit ? 2.3 : 0;
    }
    ctx.requestRender();
  }, [lampLit]);

  // Keyboard shortcut 'H' to toggle HUD dock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectCameraPreset = (preset: CameraPresetId) => {
    setActivePreset(preset);
    const framing = getModelCameraFraming(activeProductId, viewMode, preset);
    triggerCameraTween(framing.pos, framing.target);
  };

  const handleSelectProduct = (productId: number) => {
    setActiveProductId(productId);
    setInspectedPart(null);
    onSelectProductId?.(productId);
  };

  const handleTakeSnapshot = () => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.renderer.render(ctx.scene, ctx.camera);
    try {
      const dataUrl = ctx.renderer.domElement.toDataURL('image/png');
      const link = document.createElement('a');
      const sku = activeProduct?.sku || 'SHOWROOM-3D';
      link.download = `ruangrupa-living-${viewMode === 'room' ? 'room-3d' : sku.toLowerCase()}.png`;
      link.href = dataUrl;
      link.click();
      showToast?.('Foto render 3D berhasil diunduh (PNG).');
    } catch {
      showToast?.('Gagal mengambil snapshot 3D.');
    }
  };

  const dockBg = darkTheme
    ? 'bg-[#211D18]/95 border-[#453B30] text-[#F5F1E8]'
    : 'bg-[#FAF8F4]/95 border-[#D7CDBB] text-[#24211D]';
  const subtlePill = darkTheme
    ? 'bg-[#2C2620] border-[#453B30] text-[#D7CFC2]'
    : 'bg-[#EFEAE0] border-[#D7CDBB] text-[#5B5349]';

  return (
    <div
      className={`relative w-full h-[calc(100dvh-132px)] min-h-[540px] max-h-[820px] rounded-2xl border ${t.border} overflow-hidden select-none shadow-lg`}
    >
      {/* Isolated WebGL canvas mount point */}
      <div ref={mountRef} className="absolute inset-0" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#EFEAE0] dark:bg-[#1E1A16]">
          <div className={`max-w-sm p-5 rounded-2xl border ${t.border} ${t.surface} text-center space-y-2`}>
            <Box className="w-8 h-8 mx-auto text-[#9A6B3F]" />
            <p className="text-sm font-extrabold">Tampilan 3D Tidak Tersedia</p>
            <p className={`text-xs ${t.textSec}`}>{webglError}</p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Corner Spec Badge (Zero backdrop-filter over WebGL) */}
      <div
        className={`absolute top-4 left-4 z-10 max-w-[330px] rounded-2xl border px-3.5 py-3 shadow-md ${dockBg}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#9A6B3F] dark:text-[#D6AE80]">
              {viewMode === 'room'
                ? 'SHOWROOM TATA RUANG 3D'
                : `${activeProduct?.sku || 'RRL'} · ${activeProduct?.category || 'Furnitur'}`}
            </p>
            <h2 className="text-xs sm:text-sm font-extrabold leading-snug truncate mt-0.5">
              {viewMode === 'room'
                ? 'Studio 7 Koleksi Ruangrupa'
                : activeProduct?.name || 'Furnitur Ruangrupa Living'}
            </h2>
          </div>
          {activeProduct && viewMode === 'single' && (
            <span className="shrink-0 text-xs font-extrabold font-mono tabular-nums text-[#9A6B3F] dark:text-[#D6AE80]">
              {formatIdr(getEffectivePrice(activeProduct))}
            </span>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
          <span className={`px-2 py-0.5 rounded-md border font-mono ${subtlePill}`}>
            {dimensionsLabel}
          </span>
          <span className={`px-2 py-0.5 rounded-md border font-semibold ${subtlePill}`}>
            {WOOD_FINISH_PRESETS[woodFinish].label}
          </span>
        </div>

        <p className={`mt-2 text-[11px] leading-snug ${darkTheme ? 'text-[#C6BEB2]' : 'text-[#61594E]'}`}>
          {inspectedPart ? (
            <>
              Bagian dipilih:{' '}
              <strong className={darkTheme ? 'text-[#FAF8F4]' : 'text-[#24211D]'}>
                {inspectedPart}
              </strong>
            </>
          ) : hoveredPart ? (
            <>Inspeksi: {hoveredPart}</>
          ) : (
            'Seret memutar · Scroll zoom · Klik bagian untuk inspeksi'
          )}
        </p>

        {onAddToCart && activeProduct && (
          <div className="mt-2.5 pt-2.5 border-t border-black/10 dark:border-white/10 flex items-center gap-2">
            <button
              type="button"
              disabled={activeProduct.stock <= 0}
              onClick={() => onAddToCart(activeProduct, 1)}
              className="flex-1 py-1.5 px-3 rounded-xl bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              {activeProduct.stock <= 0 ? 'Stok Habis' : '+ Keranjang'}
            </button>
            {onOpenCart && (
              <button
                type="button"
                onClick={onOpenCart}
                className={`py-1.5 px-2.5 rounded-xl border text-[11px] font-bold ${subtlePill}`}
              >
                Buka
              </button>
            )}
          </div>
        )}
      </div>

      {/* Single Collapsible Bottom Control Dock (Centered, Bottom 16px, Zero backdrop-filter) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(900px,calc(100%-24px))] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className={`px-3 py-1 rounded-t-xl border border-b-0 text-[10px] font-bold inline-flex items-center gap-1.5 shadow-sm ${dockBg}`}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-[#9A6B3F]" />
              Tampilkan Kontrol 3D (H)
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-[#9A6B3F]" />
              Sembunyikan Kontrol (H)
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className={`w-full rounded-2xl border p-3 shadow-xl space-y-2.5 ${dockBg}`}>
            {/* Row 1: View Mode + 7 Product Selector Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className={`inline-flex rounded-xl border p-0.5 ${subtlePill}`}>
                <button
                  type="button"
                  onClick={() => setViewMode('single')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors ${
                    viewMode === 'single'
                      ? 'bg-[#9A6B3F] text-[#FAF8F4]'
                      : 'hover:text-[#9A6B3F]'
                  }`}
                >
                  <Box className="w-3 h-3" />
                  Produk
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('room')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors ${
                    viewMode === 'room'
                      ? 'bg-[#9A6B3F] text-[#FAF8F4]'
                      : 'hover:text-[#9A6B3F]'
                  }`}
                >
                  <LayoutGrid className="w-3 h-3" />
                  Tata Ruang 3D
                </button>
              </div>

              <div className="h-4 w-px bg-black/10 dark:bg-white/10 mx-0.5 hidden sm:block" />

              <div className="flex flex-1 items-center gap-1 overflow-x-auto pb-0.5">
                {products.map((prod) => {
                  const selected = prod.id === activeProductId;
                  const shortLabel = prod.modelName || prod.sku;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => {
                        handleSelectProduct(prod.id);
                        if (viewMode === 'room') setViewMode('single');
                      }}
                      title={prod.name}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-colors ${
                        selected && viewMode === 'single'
                          ? 'bg-[#9A6B3F] border-[#9A6B3F] text-[#FAF8F4]'
                          : subtlePill
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 2: Material Finishes + Explode Slider + Camera Presets + Utilities */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-black/10 dark:border-white/10">
              {/* Material Finish Swatches */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-75 mr-0.5">
                  Material
                </span>
                {(Object.keys(WOOD_FINISH_PRESETS) as WoodFinishId[]).map((fid) => {
                  const preset = WOOD_FINISH_PRESETS[fid];
                  const active = woodFinish === fid;
                  return (
                    <button
                      key={fid}
                      type="button"
                      onClick={() => setWoodFinish(fid)}
                      title={preset.label}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                        active
                          ? 'border-[#9A6B3F] bg-[#9A6B3F]/15 text-[#9A6B3F] dark:text-[#D6AE80]'
                          : subtlePill
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: preset.swatchHex }}
                      />
                      <span className="hidden md:inline">{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Explode Slider (Single item mode) */}
              {viewMode === 'single' && (
                <div className="flex items-center gap-2 min-w-[165px]">
                  <Layers className="w-3.5 h-3.5 text-[#9A6B3F] shrink-0" />
                  <span className="text-[10px] font-bold whitespace-nowrap">
                    Terurai <span className="font-mono">{explodePct}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={explodePct}
                    onChange={(e) => setExplodePct(Number(e.target.value))}
                    aria-label="Tampilan Terurai Komponen Furnitur"
                    className="w-24 accent-[#9A6B3F] cursor-pointer"
                  />
                </div>
              )}

              {/* Camera Presets & Scene Controls */}
              <div className="flex flex-wrap items-center gap-1">
                {(['perspektif', 'depan', 'samping', 'atas'] as CameraPresetId[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSelectCameraPreset(preset)}
                    className={`px-2 py-1 rounded-lg border text-[10px] font-bold capitalize transition-colors ${
                      activePreset === preset
                        ? 'bg-[#9A6B3F] border-[#9A6B3F] text-[#FAF8F4]'
                        : subtlePill
                    }`}
                  >
                    {preset}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setAutoRotate((r) => !r)}
                  title="Putar Otomatis 360°"
                  className={`p-1.5 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 ${
                    autoRotate
                      ? 'bg-[#9A6B3F] border-[#9A6B3F] text-[#FAF8F4]'
                      : subtlePill
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setLampLit((l) => !l)}
                  title={lampLit ? 'Matikan Lampu Studio' : 'Nyalakan Lampu Studio'}
                  className={`p-1.5 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 ${
                    lampLit
                      ? 'bg-[#9A6B3F] border-[#9A6B3F] text-[#FAF8F4]'
                      : subtlePill
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleTakeSnapshot}
                  title="Simpan Foto 3D (PNG)"
                  className={`px-2 py-1 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 ${subtlePill} hover:border-[#9A6B3F]`}
                >
                  <Camera className="w-3.5 h-3.5 text-[#9A6B3F]" />
                  <span className="hidden sm:inline">Foto</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
