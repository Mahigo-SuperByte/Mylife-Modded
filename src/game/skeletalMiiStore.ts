import { readZipArchive, writeZipArchive, type ZipInputFile } from './mljArchive';
import type { WorldZone } from './types';

export const SKELETAL_MII_DB_NAME = 'mahigo_skeletal_mii_glb_v1';
export const SKELETAL_MII_STORE_NAME = 'glb_blobs';
export const MAX_GLB_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_SKELETAL_ZIP_BYTES = 64 * 1024 * 1024; // 64 MB
export const SKELETAL_ZIP_FORMAT = 'mahigo-rigged-npcs-zip-v1';

export type SkeletalMiiBehaviorMode =
  | 'auto'
  | 'wander'
  | 'follow'
  | 'dance'
  | 'wave'
  | 'jump'
  | 'sit'
  | 'stay';

export type SkeletalMiiAnimationMode = 'auto' | 'clip' | 'procedural';

export type SkeletalMiiPoseId =
  | 'auto'
  | 'idle'
  | 'wave'
  | 'peace'
  | 'dance'
  | 'jump'
  | 'sit'
  | 'dab'
  | 'salute'
  | 'point'
  | 'think'
  | 'cheer'
  | 'bow'
  | 'tpose';

export const SKELETAL_MII_POSES: ReadonlyArray<{
  id: SkeletalMiiPoseId;
  label: string;
  emoji: string;
}> = [
  { id: 'auto', label: 'Auto (Live AI)', emoji: '🤖' },
  { id: 'idle', label: 'Calm Stand', emoji: '🧍' },
  { id: 'wave', label: 'Wave Hello', emoji: '👋' },
  { id: 'peace', label: 'Peace Sign', emoji: '✌️' },
  { id: 'dance', label: 'Dance Groove', emoji: '💃' },
  { id: 'jump', label: 'Jump Cheer', emoji: '⭐' },
  { id: 'sit', label: 'Sit & Chill', emoji: '🪑' },
  { id: 'dab', label: 'Dab Pose', emoji: '🙅' },
  { id: 'salute', label: 'Salute', emoji: '🫡' },
  { id: 'point', label: 'Point Ahead', emoji: '👉' },
  { id: 'think', label: 'Thinking', emoji: '🤔' },
  { id: 'cheer', label: 'Hands Up Cheer', emoji: '🙌' },
  { id: 'bow', label: 'Polite Bow', emoji: '🙇' },
  { id: 'tpose', label: 'T-Pose (Rig)', emoji: '✝️' },
];

export const BUILDING_ZONE_OPTIONS: ReadonlyArray<{
  value: WorldZone;
  label: string;
  emoji: string;
  isHomeLike?: boolean;
}> = [
  { value: 'plaza', label: 'Mahigo Plaza (Outdoor)', emoji: '🏙️' },
  { value: 'home', label: 'Mahigo Home', emoji: '🏠', isHomeLike: true },
  { value: 'apartment_2a', label: 'NPC Apartments (Suite 2A)', emoji: '🏢', isHomeLike: true },
  { value: 'shwapno', label: 'Shwapno Food Mart', emoji: '🛒' },
  { value: 'artisan', label: 'Artisan Dress Shop', emoji: '👗' },
  { value: 'tilottoma', label: 'Tilottoma Sanitary', emoji: '🚿' },
  { value: 'kfc', label: 'KFC Diner', emoji: '🍗' },
  { value: 'muji', label: 'Muji Minimal Store', emoji: '📓' },
  { value: 'bigc', label: 'BigC Superstore', emoji: '🏬' },
  { value: 'krungsri', label: 'Krungsri Lounge', emoji: '🏦' },
  { value: 'cafe_amazon', label: 'Café Amazon', emoji: '☕' },
  { value: 'hospital', label: 'Mahigo Hospital', emoji: '🏥' },
  { value: 'mosque', label: 'Baitul Noor Mosque', emoji: '🕌' },
  { value: 'mandir', label: 'Mandir Sanctuary', emoji: '🛕' },
  { value: 'shinto', label: 'Aozora Shinto Temple', emoji: '⛩️' },
  { value: 'church', label: 'St. Thomas Church', emoji: '⛪' },
  { value: 'bengali_store', label: 'Bengali Street Store', emoji: '🏪' },
  { value: 'fuchkawala', label: 'Dhaka Fuchkawala', emoji: '🥘' },
  { value: 'chai_stall', label: 'Tong Dokan Chai', emoji: '☕' },
  { value: 'book_bazaar', label: 'Banglabazar Books', emoji: '📚' },
  { value: 'mishti_ghar', label: 'Mishti Ghar Sweets', emoji: '🍬' },
  { value: 'bakery', label: 'Morning Bakery', emoji: '🥖' },
  { value: 'cinema', label: 'Star Cineplex Theater', emoji: '🎬' },
  { value: 'mylife_tv', label: 'MyLife TV Studio', emoji: '📺' },
  { value: 'tech_hub', label: 'Mahigo Tech Hub', emoji: '💻' },
  { value: 'music_cafe', label: 'Melody Café', emoji: '🎵' },
  { value: 'police_station', label: 'Metro Police Station', emoji: '🚓' },
  { value: 'school', label: 'Mahigo Academy Classroom', emoji: '🏫' },
  { value: 'photo_booth', label: 'Photo Studio Booth', emoji: '📸' },
  { value: 'home_maple', label: 'Maple Cottage Home', emoji: '🏡', isHomeLike: true },
  { value: 'home_bluebell', label: 'Bluebell Villa Home', emoji: '🏡', isHomeLike: true },
  { value: 'home_rose', label: 'Rose Garden Home', emoji: '🏡', isHomeLike: true },
];

export const ALL_WORLD_ZONES: ReadonlySet<string> = new Set<WorldZone>(
  BUILDING_ZONE_OPTIONS.map((b) => b.value),
);

export interface CustomSkeletalMiiSpec {
  id: string;
  name: string;
  role: string;
  greeting: string;
  fileName: string;
  sizeBytes: number;
  x: number;
  z: number;
  yaw: number;
  scale: number;
  zone?: WorldZone;
  animationName: string;
  animationMode: SkeletalMiiAnimationMode;
  behaviorMode: SkeletalMiiBehaviorMode;
  pose?: SkeletalMiiPoseId;
  wanderEnabled: boolean;
  playSpeed: number;
  hasSkeleton: boolean;
  boneCount: number;
  boneNames: string[];
  mappedRoles?: string[];
  animationNames: string[];
  meshCount: number;
  showSkeletonHelper: boolean;
  skeletonHelperExplicit?: boolean;
  createdAt: string;
}

const VALID_BEHAVIOR_MODES: ReadonlySet<string> = new Set<SkeletalMiiBehaviorMode>([
  'auto',
  'wander',
  'follow',
  'dance',
  'wave',
  'jump',
  'sit',
  'stay',
]);

const VALID_ANIM_MODES: ReadonlySet<string> = new Set<SkeletalMiiAnimationMode>([
  'auto',
  'clip',
  'procedural',
]);

const VALID_POSES: ReadonlySet<string> = new Set<SkeletalMiiPoseId>(
  SKELETAL_MII_POSES.map((p) => p.id),
);

/**
 * Validates binary GLB container magic header (`glTF` = 0x46546C67, version 2).
 */
export function validateGlbHeader(bytes: Uint8Array): {
  ok: boolean;
  version?: number;
  declaredLength?: number;
  error?: string;
} {
  if (bytes.byteLength < 12) {
    return { ok: false, error: 'File is too small to be a valid GLB binary.' };
  }
  if (bytes.byteLength > MAX_GLB_BYTES) {
    return { ok: false, error: 'GLB file exceeds the 15 MB limit.' };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) {
    return { ok: false, error: 'Invalid GLB header (expected binary .glb starting with "glTF").' };
  }
  const version = view.getUint32(4, true);
  if (version !== 2) {
    return { ok: false, error: `Unsupported glTF binary version ${version} (expected version 2).` };
  }
  const declaredLength = view.getUint32(8, true);
  return { ok: true, version, declaredLength };
}

function clamp(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeSkeletalMiiSpec(
  raw: Partial<CustomSkeletalMiiSpec> | null | undefined,
): CustomSkeletalMiiSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;

  const cleanId = raw.id
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .slice(0, 56);
  if (!cleanId) return null;

  const behaviorMode: SkeletalMiiBehaviorMode =
    typeof raw.behaviorMode === 'string' && VALID_BEHAVIOR_MODES.has(raw.behaviorMode)
      ? (raw.behaviorMode as SkeletalMiiBehaviorMode)
      : 'auto';

  const animationMode: SkeletalMiiAnimationMode =
    typeof raw.animationMode === 'string' && VALID_ANIM_MODES.has(raw.animationMode)
      ? (raw.animationMode as SkeletalMiiAnimationMode)
      : 'auto';

  const pose: SkeletalMiiPoseId =
    typeof raw.pose === 'string' && VALID_POSES.has(raw.pose)
      ? (raw.pose as SkeletalMiiPoseId)
      : 'auto';

  // Ensure legacy specs saved before the default-off fix don't keep debug bone lines stuck ON
  const skeletonHelperExplicit = Boolean(raw.skeletonHelperExplicit);
  const showSkeletonHelper = skeletonHelperExplicit ? Boolean(raw.showSkeletonHelper) : false;

  return {
    id: cleanId,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 36) : 'GLB Mii',
    role:
      typeof raw.role === 'string' && raw.role.trim()
        ? raw.role.trim().slice(0, 40)
        : 'Custom Rigged Mii',
    greeting:
      typeof raw.greeting === 'string' && raw.greeting.trim()
        ? raw.greeting.trim().slice(0, 220)
        : 'Hey! I am an imported rigged Mii exploring Mahigo Plaza!',
    fileName: typeof raw.fileName === 'string' ? raw.fileName.slice(0, 80) : 'mii.glb',
    sizeBytes: Math.max(0, Math.floor(clamp(raw.sizeBytes, 0, MAX_GLB_BYTES, 0))),
    x: clamp(raw.x, -90, 90, 4),
    z: clamp(raw.z, -90, 90, 6),
    yaw: clamp(raw.yaw, -Math.PI * 2, Math.PI * 2, 0),
    scale: clamp(raw.scale, 0.25, 4.0, 1.0),
    zone: typeof raw.zone === 'string' && ALL_WORLD_ZONES.has(raw.zone) ? (raw.zone as WorldZone) : 'plaza',
    animationName: typeof raw.animationName === 'string' ? raw.animationName.slice(0, 64) : '',
    animationMode,
    behaviorMode,
    pose,
    wanderEnabled: typeof raw.wanderEnabled === 'boolean' ? raw.wanderEnabled : true,
    playSpeed: clamp(raw.playSpeed, 0, 3.0, 1.0),
    hasSkeleton: Boolean(raw.hasSkeleton),
    boneCount: Math.max(0, Math.floor(clamp(raw.boneCount, 0, 512, 0))),
    boneNames: Array.isArray(raw.boneNames)
      ? raw.boneNames.filter((b): b is string => typeof b === 'string').slice(0, 64)
      : [],
    mappedRoles: Array.isArray(raw.mappedRoles)
      ? raw.mappedRoles.filter((r): r is string => typeof r === 'string').slice(0, 20)
      : undefined,
    animationNames: Array.isArray(raw.animationNames)
      ? raw.animationNames.filter((a): a is string => typeof a === 'string').slice(0, 32)
      : [],
    meshCount: Math.max(0, Math.floor(clamp(raw.meshCount, 0, 512, 0))),
    showSkeletonHelper,
    skeletonHelperExplicit,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
  };
}

export function sanitizeSkeletalMiiList(raw: unknown): CustomSkeletalMiiSpec[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: CustomSkeletalMiiSpec[] = [];
  for (const item of raw) {
    const clean = sanitizeSkeletalMiiSpec(item as Partial<CustomSkeletalMiiSpec>);
    if (clean && !seen.has(clean.id)) {
      seen.add(clean.id);
      out.push(clean);
    }
    if (out.length >= 16) break;
  }
  return out;
}

export function formatBytesCompact(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ── IndexedDB Binary Persistence (keeps large .glb files out of localStorage) ─

function openGlbDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(SKELETAL_MII_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SKELETAL_MII_STORE_NAME)) {
          db.createObjectStore(SKELETAL_MII_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveGlbBlob(id: string, buffer: ArrayBuffer): Promise<boolean> {
  const db = await openGlbDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SKELETAL_MII_STORE_NAME, 'readwrite');
      tx.objectStore(SKELETAL_MII_STORE_NAME).put(buffer.slice(0), id);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadGlbBlob(id: string): Promise<ArrayBuffer | null> {
  const db = await openGlbDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SKELETAL_MII_STORE_NAME, 'readonly');
      const req = tx.objectStore(SKELETAL_MII_STORE_NAME).get(id);
      req.onsuccess = () => {
        db.close();
        resolve(req.result instanceof ArrayBuffer ? req.result : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteGlbBlob(id: string): Promise<void> {
  const db = await openGlbDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SKELETAL_MII_STORE_NAME, 'readwrite');
      tx.objectStore(SKELETAL_MII_STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

// ── .zip Export / Import Bundle for All Rigged GLB NPCs ─────────────────────

export interface SkeletalMiisZipManifestEntry {
  spec: CustomSkeletalMiiSpec;
  glbPath: string;
}

export interface SkeletalMiisZipManifest {
  format: typeof SKELETAL_ZIP_FORMAT;
  exportedAt: string;
  count: number;
  entries: SkeletalMiisZipManifestEntry[];
}

const zipTextEncoder = new TextEncoder();
const zipTextDecoder = new TextDecoder();

export async function packSkeletalMiisZip(
  specs: readonly CustomSkeletalMiiSpec[],
  loadBlobFn: (id: string) => Promise<ArrayBuffer | null> = loadGlbBlob,
): Promise<{
  zipBytes: Uint8Array;
  packedCount: number;
  skippedNames: string[];
}> {
  const files: ZipInputFile[] = [];
  const manifestEntries: SkeletalMiisZipManifestEntry[] = [];
  const skippedNames: string[] = [];

  for (const raw of specs) {
    const spec = sanitizeSkeletalMiiSpec(raw);
    if (!spec) continue;
    const buf = await loadBlobFn(spec.id);
    if (!buf || buf.byteLength < 12) {
      skippedNames.push(spec.name);
      continue;
    }
    const check = validateGlbHeader(new Uint8Array(buf));
    if (!check.ok) {
      skippedNames.push(spec.name);
      continue;
    }
    const glbPath = `models/${spec.id}.glb`;
    manifestEntries.push({ spec, glbPath });
    files.push({
      path: glbPath,
      data: new Uint8Array(buf.slice(0)),
    });
  }

  if (manifestEntries.length === 0) {
    throw new Error('No valid Rigged GLB models were found in storage to save.');
  }

  const manifest: SkeletalMiisZipManifest = {
    format: SKELETAL_ZIP_FORMAT,
    exportedAt: new Date().toISOString(),
    count: manifestEntries.length,
    entries: manifestEntries,
  };

  files.unshift({
    path: 'manifest.json',
    data: zipTextEncoder.encode(JSON.stringify(manifest, null, 2)),
  });

  return {
    zipBytes: writeZipArchive(files),
    packedCount: manifestEntries.length,
    skippedNames,
  };
}

export async function unpackSkeletalMiisZip(
  zipBytes: Uint8Array,
  saveBlobFn: (id: string, buffer: ArrayBuffer) => Promise<boolean> = saveGlbBlob,
): Promise<{
  specs: CustomSkeletalMiiSpec[];
  skippedNames: string[];
}> {
  const entries = await readZipArchive(zipBytes, {
    maxArchiveBytes: MAX_SKELETAL_ZIP_BYTES,
    maxEntryBytes: MAX_GLB_BYTES + 65536,
    maxEntryCount: 64,
  });

  const entryByPath = new Map<string, Uint8Array>();
  for (const e of entries) {
    entryByPath.set(e.path.toLowerCase(), e.data);
  }

  const restored: CustomSkeletalMiiSpec[] = [];
  const skippedNames: string[] = [];

  const manifestBytes = entryByPath.get('manifest.json');
  if (manifestBytes) {
    let parsed: Partial<SkeletalMiisZipManifest> | null = null;
    try {
      parsed = JSON.parse(zipTextDecoder.decode(manifestBytes)) as Partial<SkeletalMiisZipManifest>;
    } catch {
      throw new Error('manifest.json inside Rigged NPCs .zip is corrupted.');
    }
    if (parsed?.format && parsed.format !== SKELETAL_ZIP_FORMAT) {
      throw new Error(`Unsupported Rigged NPC archive format: ${String(parsed.format)}`);
    }
    const list = Array.isArray(parsed?.entries) ? parsed.entries : [];
    for (const item of list) {
      const cleanSpec = sanitizeSkeletalMiiSpec(item?.spec);
      const glbPath = typeof item?.glbPath === 'string' ? item.glbPath.toLowerCase() : '';
      const rawGlb = glbPath ? entryByPath.get(glbPath) : undefined;
      if (!cleanSpec || !rawGlb) {
        if (item?.spec?.name) skippedNames.push(String(item.spec.name));
        continue;
      }
      const check = validateGlbHeader(rawGlb);
      if (!check.ok) {
        skippedNames.push(cleanSpec.name);
        continue;
      }
      const buf = rawGlb.buffer.slice(rawGlb.byteOffset, rawGlb.byteOffset + rawGlb.byteLength) as ArrayBuffer;
      const saved = await saveBlobFn(cleanSpec.id, buf);
      if (!saved) {
        skippedNames.push(cleanSpec.name);
        continue;
      }
      restored.push({ ...cleanSpec, sizeBytes: buf.byteLength });
      if (restored.length >= 16) break;
    }
  } else {
    // Also accept plain .zip folders containing standalone .glb files
    for (const e of entries) {
      if (!e.path.toLowerCase().endsWith('.glb')) continue;
      const check = validateGlbHeader(e.data);
      if (!check.ok) {
        skippedNames.push(e.path);
        continue;
      }
      const baseName = e.path.split('/').pop()?.replace(/\.glb$/i, '') || 'Rigged Mii';
      const id = `skeletal-zip-${baseName.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 32)}-${restored.length + 1}`;
      const buf = e.data.buffer.slice(e.data.byteOffset, e.data.byteOffset + e.data.byteLength) as ArrayBuffer;
      const saved = await saveBlobFn(id, buf);
      if (!saved) {
        skippedNames.push(baseName);
        continue;
      }
      const clean = sanitizeSkeletalMiiSpec({
        id,
        name: baseName,
        fileName: e.path.split('/').pop() || `${baseName}.glb`,
        sizeBytes: buf.byteLength,
        hasSkeleton: true,
        showSkeletonHelper: false,
        skeletonHelperExplicit: false,
      });
      if (clean) restored.push(clean);
      if (restored.length >= 16) break;
    }
  }

  if (restored.length === 0) {
    throw new Error('No valid Rigged GLB NPCs found in this .zip file.');
  }

  return { specs: restored, skippedNames };
}

export function mergeSkeletalMiiLists(
  existing: readonly CustomSkeletalMiiSpec[],
  incoming: readonly CustomSkeletalMiiSpec[],
): CustomSkeletalMiiSpec[] {
  const byId = new Map<string, CustomSkeletalMiiSpec>();
  for (const item of existing) {
    byId.set(item.id, item);
  }
  for (const item of incoming) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values()).slice(0, 16);
}

