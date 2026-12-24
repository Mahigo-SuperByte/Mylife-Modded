import * as THREE from 'three';
import {
  getTexturePackById,
  type CustomTextureOverrides,
  type TexturePackId,
  type WorldShaderDefinition,
} from '../game/visualPacks';
import { getToonGradientMap } from './toonMaterials';

export type PackSurfaceRole = 'plaza' | 'ground' | 'road' | 'sidewalk' | 'wood';

export interface PackTextureSet {
  id: string;
  pixelated: boolean;
  plaza: THREE.Texture;
  ground: THREE.Texture;
  road: THREE.Texture;
  sidewalk: THREE.Texture;
  wood: THREE.Texture;
  dispose: () => void;
}

function seededNoise(x: number, y: number, seed = 13): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Draws a tileable 2D Canvas preview/texture for any built-in Texture Pack surface.
 * Reused directly by DeveloperToolsModal so preview swatches match the 3D world 1:1.
 */
export function drawPackSurfaceToCanvas(
  canvas: HTMLCanvasElement,
  packId: TexturePackId,
  role: PackSurfaceRole,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.imageSmoothingEnabled = packId !== 'minecraft';

  if (packId === 'minecraft') {
    const grid = 16;
    const cellW = w / grid;
    const cellH = h / grid;

    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        const n = seededNoise(gx, gy, role.charCodeAt(0));
        let col = '#888888';

        if (role === 'plaza') {
          const isMortar =
            gy === 0 ||
            gy === 8 ||
            (gy < 8 && gx === 0) ||
            (gy < 8 && gx === 7) ||
            (gy >= 8 && gx === 4) ||
            (gy >= 8 && gx === 11) ||
            (gy === 4 && gx > 7);
          if (isMortar) {
            col = n > 0.5 ? '#5c5c5e' : '#656568';
          } else {
            const v = Math.round(132 + (n - 0.5) * 44);
            col = `rgb(${v},${v},${v + 2})`;
          }
        } else if (role === 'ground') {
          const g = Math.round(148 + (n - 0.5) * 46);
          const r = Math.round(88 + (n - 0.5) * 28);
          const b = Math.round(52 + (n - 0.5) * 22);
          col = n > 0.88 ? `rgb(${r + 22},${g + 26},${b + 12})` : `rgb(${r},${g},${b})`;
        } else if (role === 'road') {
          const isDash = (gy === 7 || gy === 8) && gx >= 2 && gx <= 6;
          if (isDash) {
            col = n > 0.5 ? '#facc15' : '#eab308';
          } else {
            const v = Math.round(58 + (n - 0.5) * 22);
            col = `rgb(${v},${v},${v + 4})`;
          }
        } else if (role === 'sidewalk') {
          const edge = gx === 0 || gy === 0 || gx === grid - 1 || gy === grid - 1;
          const v = edge ? 132 : Math.round(176 + (n - 0.5) * 20);
          col = `rgb(${v},${v},${v})`;
        } else {
          const seam = gy % 4 === 0 || ((gx + Math.floor(gy / 4) * 5) % 8 === 0 && gy % 4 !== 0);
          if (seam) {
            col = '#7a522e';
          } else {
            const r = Math.round(182 + (n - 0.5) * 28);
            const g = Math.round(134 + (n - 0.5) * 24);
            const b = Math.round(78 + (n - 0.5) * 16);
            col = `rgb(${r},${g},${b})`;
          }
        }

        ctx.fillStyle = col;
        ctx.fillRect(Math.floor(gx * cellW), Math.floor(gy * cellH), Math.ceil(cellW), Math.ceil(cellH));
      }
    }
    return;
  }

  if (packId === 'reallife') {
    if (role === 'plaza') {
      ctx.fillStyle = '#d5cec2';
      ctx.fillRect(0, 0, w, h);
      const tiles = 4;
      const tw = w / tiles;
      for (let ty = 0; ty < tiles; ty++) {
        for (let tx = 0; tx < tiles; tx++) {
          const n = seededNoise(tx, ty, 31);
          const tone = Math.round(212 + (n - 0.5) * 22);
          ctx.fillStyle = `rgb(${tone + 6},${tone + 1},${tone - 9})`;
          ctx.fillRect(tx * tw + 2, ty * tw + 2, tw - 4, tw - 4);
          ctx.strokeStyle = `rgba(148, 134, 114, ${0.12 + n * 0.14})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(tx * tw + 4, ty * tw + tw * (0.3 + n * 0.4));
          ctx.quadraticCurveTo(
            tx * tw + tw * 0.5,
            ty * tw + tw * (0.2 + (1 - n) * 0.5),
            tx * tw + tw - 4,
            ty * tw + tw * (0.45 + n * 0.3),
          );
          ctx.stroke();
        }
      }
      for (let i = 0; i < 650; i++) {
        const px = seededNoise(i, 1, 7) * w;
        const py = seededNoise(i, 2, 19) * h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(90,82,70,0.08)' : 'rgba(255,252,245,0.12)';
        ctx.fillRect(px, py, 2, 2);
      }
      ctx.strokeStyle = 'rgba(110, 102, 88, 0.38)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= w; i += tw) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    } else if (role === 'ground') {
      ctx.fillStyle = '#4e7342';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i++) {
        const px = seededNoise(i, 3, 41) * w;
        const py = seededNoise(i, 7, 53) * h;
        const len = 3 + seededNoise(i, 9, 11) * 7;
        const v = seededNoise(i, 5, 29);
        ctx.strokeStyle = v > 0.55 ? 'rgba(112, 152, 74, 0.55)' : 'rgba(48, 76, 38, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + (v - 0.5) * 4, py - len);
        ctx.stroke();
      }
    } else if (role === 'road') {
      ctx.fillStyle = '#33363a';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) {
        const px = seededNoise(i, 1, 97) * w;
        const py = seededNoise(i, 2, 89) * h;
        const g = Math.round(38 + seededNoise(i, 4, 17) * 46);
        ctx.fillStyle = `rgba(${g},${g},${g + 2},0.55)`;
        ctx.fillRect(px, py, 2, 2);
      }
      ctx.fillStyle = 'rgba(229, 198, 92, 0.72)';
      ctx.fillRect(w * 0.12, h * 0.48, w * 0.34, h * 0.045);
      ctx.fillRect(w * 0.62, h * 0.48, w * 0.3, h * 0.045);
    } else if (role === 'sidewalk') {
      ctx.fillStyle = '#b9b4ac';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 800; i++) {
        const px = seededNoise(i, 8, 61) * w;
        const py = seededNoise(i, 3, 23) * h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(70,68,64,0.1)' : 'rgba(245,242,236,0.12)';
        ctx.fillRect(px, py, 2, 2);
      }
      ctx.strokeStyle = 'rgba(84, 80, 74, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w / 2 - 2, h - 2);
      ctx.strokeRect(w / 2 + 1, 1, w / 2 - 2, h - 2);
    } else {
      ctx.fillStyle = '#7d5638';
      ctx.fillRect(0, 0, w, h);
      const rows = 6;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        const n = seededNoise(r, 2, 71);
        ctx.fillStyle = `rgb(${Math.round(115 + n * 28)},${Math.round(78 + n * 22)},${Math.round(48 + n * 16)})`;
        ctx.fillRect(0, r * rh + 1, w, rh - 2);
        ctx.strokeStyle = 'rgba(52, 30, 14, 0.28)';
        for (let g = 0; g < 6; g++) {
          const gy = r * rh + 4 + (g / 6) * (rh - 8);
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(w * 0.3, gy + (n - 0.5) * 4, w * 0.7, gy - (n - 0.5) * 4, w, gy);
          ctx.stroke();
        }
      }
    }
    return;
  }

  if (packId === 'vaporwave') {
    if (role === 'plaza') {
      ctx.fillStyle = '#181337';
      ctx.fillRect(0, 0, w, h);
      const step = w / 4;
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      for (let i = 0; i <= w; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.65)';
      ctx.lineWidth = 1.5;
      for (let i = step / 2; i < w; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    } else if (role === 'ground') {
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= w; i += w / 4) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    } else if (role === 'road') {
      ctx.fillStyle = '#090d1a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(0, h * 0.48, w, h * 0.04);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(0, 0, w, 4);
      ctx.fillRect(0, h - 4, w, 4);
    } else if (role === 'sidewalk') {
      ctx.fillStyle = '#3b1f63';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    } else {
      ctx.fillStyle = '#2e1065';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(0, i * (h / 6), w, 4);
      }
    }
    return;
  }

  if (packId === 'pastel_cozy') {
    if (role === 'plaza') {
      ctx.fillStyle = '#f5e8d7';
      ctx.fillRect(0, 0, w, h);
      const tiles = 4;
      const tw = w / tiles;
      for (let y = 0; y < tiles; y++) {
        for (let x = 0; x < tiles; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#fdf3e7' : '#eedcc6';
          ctx.beginPath();
          ctx.roundRect(x * tw + 3, y * tw + 3, tw - 6, tw - 6, 8);
          ctx.fill();
        }
      }
      ctx.strokeStyle = 'rgba(180, 140, 110, 0.24)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= w; i += tw) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
      }
    } else if (role === 'ground') {
      ctx.fillStyle = '#a7d7a9';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#bde5bf';
      for (let i = 0; i < 36; i++) {
        const px = seededNoise(i, 1, 13) * w;
        const py = seededNoise(i, 2, 29) * h;
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (role === 'road') {
      ctx.fillStyle = '#8c807a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f5ebe0';
      ctx.fillRect(w * 0.14, h * 0.47, w * 0.3, h * 0.06);
      ctx.fillRect(w * 0.58, h * 0.47, w * 0.3, h * 0.06);
    } else if (role === 'sidewalk') {
      ctx.fillStyle = '#ede0d4';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d5bdaf';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    } else {
      ctx.fillStyle = '#e8c196';
      ctx.fillRect(0, 0, w, h);
      for (let r = 0; r < 6; r++) {
        ctx.fillStyle = r % 2 === 0 ? '#ecc8a0' : '#dfb384';
        ctx.fillRect(0, r * (h / 6) + 1, w, h / 6 - 2);
      }
    }
    return;
  }

  // Default Mahigo Toon
  if (role === 'plaza') {
    ctx.fillStyle = '#e7edf4';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#eef4fa' : '#dce6f2';
        ctx.fillRect(x * (w / 4) + 2, y * (h / 4) + 2, w / 4 - 4, h / 4 - 4);
      }
    }
    ctx.strokeStyle = 'rgba(100, 128, 160, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= w; i += w / 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  } else if (role === 'ground') {
    ctx.fillStyle = '#86efac';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6ee7a0';
    for (let i = 0; i < 24; i++) {
      ctx.fillRect(seededNoise(i, 2, 5) * w, seededNoise(i, 5, 11) * h, 10, 4);
    }
  } else if (role === 'road') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(w * 0.16, h * 0.48, w * 0.28, h * 0.04);
    ctx.fillRect(w * 0.58, h * 0.48, w * 0.28, h * 0.04);
  } else if (role === 'sidewalk') {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(100,116,139,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  } else {
    ctx.fillStyle = '#d4a373';
    ctx.fillRect(0, 0, w, h);
    const plankColors = ['#d8aa7a', '#ca9664', '#dfb688', '#c6905e'];
    const rows = 8;
    for (let row = 0; row < rows; row++) {
      ctx.fillStyle = plankColors[row % plankColors.length];
      ctx.fillRect(0, row * (h / rows) + 1, w, h / rows - 2);
      ctx.fillStyle = 'rgba(92, 58, 28, 0.25)';
      ctx.fillRect(0, row * (h / rows), w, 2);
    }
  }
}

function configureTexture(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  pixelated: boolean,
  renderer: THREE.WebGLRenderer,
): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (pixelated) {
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.anisotropy = 1;
  } else {
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }
  tex.needsUpdate = true;
  return tex;
}

function makePackCanvasTexture(
  packId: TexturePackId,
  role: PackSurfaceRole,
  repeatX: number,
  repeatY: number,
  pixelated: boolean,
  renderer: THREE.WebGLRenderer,
  customDataUrl?: string,
): THREE.CanvasTexture {
  const size = pixelated ? 64 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  drawPackSurfaceToCanvas(canvas, packId === 'custom' ? 'default' : packId, role);

  const tex = new THREE.CanvasTexture(canvas);
  configureTexture(tex, repeatX, repeatY, pixelated, renderer);

  if (customDataUrl) {
    const img = new Image();
    img.onload = () => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = !pixelated;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      configureTexture(tex, repeatX, repeatY, pixelated, renderer);
    };
    img.src = customDataUrl;
  }
  return tex;
}

export function createPackTextureSet(
  packId: TexturePackId,
  overrides: CustomTextureOverrides,
  renderer: THREE.WebGLRenderer,
): PackTextureSet {
  const pack = getTexturePackById(packId);
  const pixelated =
    typeof overrides.pixelated === 'boolean' && packId === 'custom'
      ? overrides.pixelated
      : Boolean(overrides.pixelated || pack.pixelated);

  const plaza = makePackCanvasTexture(
    packId,
    'plaza',
    pixelated ? 28 : 14,
    pixelated ? 28 : 14,
    pixelated,
    renderer,
    packId === 'custom' ? overrides.plazaDataUrl : undefined,
  );
  const ground = makePackCanvasTexture(
    packId,
    'ground',
    pixelated ? 36 : 18,
    pixelated ? 36 : 18,
    pixelated,
    renderer,
    packId === 'custom' ? overrides.groundDataUrl : undefined,
  );
  const road = makePackCanvasTexture(
    packId,
    'road',
    pixelated ? 14 : 7,
    pixelated ? 4 : 2,
    pixelated,
    renderer,
    packId === 'custom' ? overrides.roadDataUrl : undefined,
  );
  const sidewalk = makePackCanvasTexture(
    packId,
    'sidewalk',
    pixelated ? 18 : 9,
    pixelated ? 4 : 2,
    pixelated,
    renderer,
  );
  const wood = makePackCanvasTexture(
    packId,
    'wood',
    pixelated ? 8 : 4,
    pixelated ? 8 : 4,
    pixelated,
    renderer,
    packId === 'custom' ? overrides.woodDataUrl : undefined,
  );

  return {
    id: `${packId}:${pixelated ? 'px' : 'sm'}:${overrides.plazaDataUrl?.length ?? 0}:${overrides.groundDataUrl?.length ?? 0}:${overrides.roadDataUrl?.length ?? 0}:${overrides.woodDataUrl?.length ?? 0}`,
    pixelated,
    plaza,
    ground,
    road,
    sidewalk,
    wood,
    dispose: () => {
      plaza.dispose();
      ground.dispose();
      road.dispose();
      sidewalk.dispose();
      wood.dispose();
    },
  };
}

let cachedComicGradient: THREE.DataTexture | null = null;

export function getGradientForShader(mode: 'toon' | 'comic'): THREE.DataTexture {
  if (mode === 'comic') {
    if (!cachedComicGradient) {
      const bands = new Uint8Array([70, 255]);
      const tex = new THREE.DataTexture(bands, 2, 1, THREE.RedFormat);
      tex.minFilter = THREE.NearestFilter;
      tex.magFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      cachedComicGradient = tex;
    }
    return cachedComicGradient;
  }
  return getToonGradientMap();
}

export interface WorldMaterialBackup {
  originalMaterial: THREE.Material;
  toonMat: THREE.MeshToonMaterial;
  originalGradient: THREE.Texture | null;
  wasStandardOrPhysical?: boolean;
}

const sharedPbrByToonMat = new WeakMap<THREE.MeshToonMaterial, THREE.MeshStandardMaterial>();
const sharedPhongByToonMat = new WeakMap<THREE.MeshToonMaterial, THREE.MeshPhongMaterial>();
const sharedLambertByToonMat = new WeakMap<THREE.MeshToonMaterial, THREE.MeshLambertMaterial>();
const sharedWireframeByToonMat = new WeakMap<THREE.MeshToonMaterial, THREE.MeshBasicMaterial>();

/**
 * Switches world materials (MeshToonMaterial as well as imported GLB MeshStandardMaterial/MeshPhysicalMaterial)
 * between Toon (4-band), Comic (2-band), Standard PBR, Classic Phong, Soft Lambert, and Blueprint Wireframe
 * while preserving material sharing & batching.
 */
export function applyMaterialShaderModeToGroup(
  root: THREE.Object3D,
  shader: WorldShaderDefinition,
  backupMap: WeakMap<THREE.Mesh, WorldMaterialBackup>,
): void {
  const targetGrad =
    shader.materialMode === 'comic'
      ? getGradientForShader('comic')
      : getGradientForShader('toon');

  const updatedToonMats = new Set<THREE.MeshToonMaterial>();
  const updatedPbrMats = new Set<THREE.MeshStandardMaterial>();
  const updatedPhongMats = new Set<THREE.MeshPhongMaterial>();
  const updatedLambertMats = new Set<THREE.MeshLambertMaterial>();
  const updatedWireMats = new Set<THREE.MeshBasicMaterial>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (Array.isArray(mesh.material)) return;
    const mat = mesh.material;

    let entry = backupMap.get(mesh);
    if (!entry) {
      if ((mat as THREE.MeshToonMaterial).isMeshToonMaterial) {
        const tm = mat as THREE.MeshToonMaterial;
        entry = {
          originalMaterial: tm,
          toonMat: tm,
          originalGradient: tm.gradientMap ?? null,
          wasStandardOrPhysical: false,
        };
        backupMap.set(mesh, entry);
      } else if (
        (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial ||
        (mat as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial ||
        (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial ||
        (mat as THREE.MeshPhongMaterial).isMeshPhongMaterial ||
        (mat as THREE.MeshLambertMaterial).isMeshLambertMaterial
      ) {
        const std = mat as THREE.MeshStandardMaterial;
        const color = std.color ? std.color.clone() : new THREE.Color('#ffffff');
        const tm = new THREE.MeshToonMaterial({
          color,
          map: std.map ?? null,
          gradientMap: getGradientForShader('toon'),
          transparent: std.transparent,
          opacity: std.opacity,
          side: std.side,
          emissive: std.emissive ? std.emissive.clone() : new THREE.Color(0),
          emissiveIntensity: typeof std.emissiveIntensity === 'number' ? std.emissiveIntensity : 1,
        });
        entry = {
          originalMaterial: mat,
          toonMat: tm,
          originalGradient: null,
          wasStandardOrPhysical: Boolean(
            (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial ||
              (mat as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial,
          ),
        };
        backupMap.set(mesh, entry);
      } else {
        return;
      }
    }

    if (shader.id === 'default') {
      if (entry.wasStandardOrPhysical && entry.originalMaterial !== entry.toonMat) {
        if (mesh.material !== entry.originalMaterial) {
          mesh.material = entry.originalMaterial;
        }
      } else {
        if (!updatedToonMats.has(entry.toonMat)) {
          updatedToonMats.add(entry.toonMat);
          entry.toonMat.gradientMap = entry.originalGradient ?? targetGrad;
          entry.toonMat.needsUpdate = true;
        }
        if (mesh.material !== entry.toonMat) {
          mesh.material = entry.toonMat;
        }
      }
      return;
    }

    if (shader.materialMode === 'pbr') {
      if (
        entry.wasStandardOrPhysical &&
        (entry.originalMaterial as THREE.MeshStandardMaterial).isMeshStandardMaterial
      ) {
        const origStd = entry.originalMaterial as THREE.MeshStandardMaterial;
        origStd.roughness = shader.defaultRoughness;
        origStd.metalness = shader.defaultMetalness;
        origStd.envMapIntensity = shader.envMapIntensity;
        origStd.needsUpdate = true;
        if (mesh.material !== origStd) {
          mesh.material = origStd;
        }
      } else {
        let pbrMat = sharedPbrByToonMat.get(entry.toonMat);
        if (!pbrMat) {
          pbrMat = new THREE.MeshStandardMaterial({
            color: entry.toonMat.color.clone(),
            map: entry.toonMat.map,
            emissive: entry.toonMat.emissive.clone(),
            emissiveIntensity: entry.toonMat.emissiveIntensity,
            transparent: entry.toonMat.transparent,
            opacity: entry.toonMat.opacity,
            side: entry.toonMat.side,
            roughness: shader.defaultRoughness,
            metalness: shader.defaultMetalness,
            envMapIntensity: shader.envMapIntensity,
          });
          sharedPbrByToonMat.set(entry.toonMat, pbrMat);
          updatedPbrMats.add(pbrMat);
        } else if (!updatedPbrMats.has(pbrMat)) {
          updatedPbrMats.add(pbrMat);
          const mapChanged = pbrMat.map !== entry.toonMat.map;
          pbrMat.color.copy(entry.toonMat.color);
          pbrMat.map = entry.toonMat.map;
          pbrMat.emissive.copy(entry.toonMat.emissive);
          pbrMat.emissiveIntensity = entry.toonMat.emissiveIntensity;
          pbrMat.roughness = shader.defaultRoughness;
          pbrMat.metalness = shader.defaultMetalness;
          pbrMat.envMapIntensity = shader.envMapIntensity;
          if (mapChanged) pbrMat.needsUpdate = true;
        }
        if (mesh.material !== pbrMat) {
          mesh.material = pbrMat;
        }
      }
    } else if (shader.materialMode === 'phong') {
      let phongMat = sharedPhongByToonMat.get(entry.toonMat);
      const specColor = shader.specularColor ?? '#e2e8f0';
      const shininess = shader.shininess ?? 78;
      if (!phongMat) {
        phongMat = new THREE.MeshPhongMaterial({
          color: entry.toonMat.color.clone(),
          map: entry.toonMat.map,
          emissive: entry.toonMat.emissive.clone(),
          emissiveIntensity: entry.toonMat.emissiveIntensity,
          specular: new THREE.Color(specColor),
          shininess,
          transparent: entry.toonMat.transparent,
          opacity: entry.toonMat.opacity,
          side: entry.toonMat.side,
        });
        sharedPhongByToonMat.set(entry.toonMat, phongMat);
        updatedPhongMats.add(phongMat);
      } else if (!updatedPhongMats.has(phongMat)) {
        updatedPhongMats.add(phongMat);
        const mapChanged = phongMat.map !== entry.toonMat.map;
        phongMat.color.copy(entry.toonMat.color);
        phongMat.map = entry.toonMat.map;
        phongMat.emissive.copy(entry.toonMat.emissive);
        phongMat.emissiveIntensity = entry.toonMat.emissiveIntensity;
        phongMat.specular.set(specColor);
        phongMat.shininess = shininess;
        if (mapChanged) phongMat.needsUpdate = true;
      }
      if (mesh.material !== phongMat) {
        mesh.material = phongMat;
      }
    } else if (shader.materialMode === 'lambert') {
      let lambertMat = sharedLambertByToonMat.get(entry.toonMat);
      if (!lambertMat) {
        lambertMat = new THREE.MeshLambertMaterial({
          color: entry.toonMat.color.clone(),
          map: entry.toonMat.map,
          emissive: entry.toonMat.emissive.clone(),
          emissiveIntensity: entry.toonMat.emissiveIntensity,
          transparent: entry.toonMat.transparent,
          opacity: entry.toonMat.opacity,
          side: entry.toonMat.side,
        });
        sharedLambertByToonMat.set(entry.toonMat, lambertMat);
        updatedLambertMats.add(lambertMat);
      } else if (!updatedLambertMats.has(lambertMat)) {
        updatedLambertMats.add(lambertMat);
        const mapChanged = lambertMat.map !== entry.toonMat.map;
        lambertMat.color.copy(entry.toonMat.color);
        lambertMat.map = entry.toonMat.map;
        lambertMat.emissive.copy(entry.toonMat.emissive);
        lambertMat.emissiveIntensity = entry.toonMat.emissiveIntensity;
        if (mapChanged) lambertMat.needsUpdate = true;
      }
      if (mesh.material !== lambertMat) {
        mesh.material = lambertMat;
      }
    } else if (shader.materialMode === 'wireframe') {
      let wireMat = sharedWireframeByToonMat.get(entry.toonMat);
      if (!wireMat) {
        wireMat = new THREE.MeshBasicMaterial({
          color: entry.toonMat.color.clone().lerp(new THREE.Color('#22d3ee'), 0.65),
          wireframe: true,
          transparent: true,
          opacity: 0.9,
          side: entry.toonMat.side,
        });
        sharedWireframeByToonMat.set(entry.toonMat, wireMat);
        updatedWireMats.add(wireMat);
      } else if (!updatedWireMats.has(wireMat)) {
        updatedWireMats.add(wireMat);
      }
      if (mesh.material !== wireMat) {
        mesh.material = wireMat;
      }
    } else {
      if (!updatedToonMats.has(entry.toonMat)) {
        updatedToonMats.add(entry.toonMat);
        if (entry.toonMat.gradientMap !== targetGrad) {
          entry.toonMat.gradientMap = targetGrad;
          entry.toonMat.needsUpdate = true;
        }
      }
      if (mesh.material !== entry.toonMat) {
        mesh.material = entry.toonMat;
      }
    }
  });
}
