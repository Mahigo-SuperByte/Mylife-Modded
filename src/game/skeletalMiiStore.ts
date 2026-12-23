export const SKELETAL_MII_DB_NAME = 'mahigo_skeletal_mii_glb_v1';
export const SKELETAL_MII_STORE_NAME = 'glb_blobs';
export const MAX_GLB_BYTES = 15 * 1024 * 1024; // 15 MB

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
