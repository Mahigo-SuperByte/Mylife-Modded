import type { NpcDefinition, ShopItem, WorldZone } from './types';
import type { VehicleKind } from './worldData';

export const GAME_DISPLAY_NAME = 'Mahigo MyLife Modded';
export const MOD_PROVIDER_NAME = 'MLJoshua-Mods';
export const MLJ_FILE_EXTENSION = '.mlj';
export const MLJ_FORMAT_VERSION = 'mlj-v1';

// Hard security limits for untrusted .mlj archive imports
export const MAX_MLJ_ARCHIVE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_MLJ_ENTRY_COUNT = 64;
export const MAX_MLJ_ENTRY_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_MLBC_INSTRUCTIONS = 256;
export const MAX_MLBC_CONSTANTS = 256;
export const MAX_MLBC_COIN_BONUS = 500;

export const MLBC_MAGIC = [0x4d, 0x4c, 0x42, 0x43] as const; // "MLBC"
export const MLBC_VERSION = 1;

export const MLBC_OPCODES = {
  SET_DIALOG: 0x01,
  SET_UI_STRING: 0x02,
  SPAWN_NPC: 0x03,
  SPAWN_VEHICLE: 0x04,
  SET_COINS_BONUS: 0x05,
  LOG: 0x06,
  SET_BANNER: 0x07,
  NOP: 0x08,
  HALT: 0xff,
} as const;

export type MlbcOpcode = (typeof MLBC_OPCODES)[keyof typeof MLBC_OPCODES];

export const MLBC_OPCODE_NAMES: Record<number, string> = {
  0x01: 'SET_DIALOG',
  0x02: 'SET_UI_STRING',
  0x03: 'SPAWN_NPC',
  0x04: 'SPAWN_VEHICLE',
  0x05: 'SET_COINS_BONUS',
  0x06: 'LOG',
  0x07: 'SET_BANNER',
  0x08: 'NOP',
  0xff: 'HALT',
};

export interface MlbcInstruction {
  op: MlbcOpcode;
  argA?: string;
  argB?: string;
}

export interface MlbcDecodedInstruction {
  offset: number;
  op: number;
  mnemonic: string;
  aIdx: number;
  bIdx: number;
  argA: string | null;
  argB: string | null;
}

export interface MlbcProgram {
  version: number;
  constants: string[];
  instructions: MlbcDecodedInstruction[];
  rawByteLength: number;
  hexPreview: string;
}

export interface MlbcExecutionResult {
  ok: boolean;
  error?: string;
  executedCount: number;
  logs: string[];
  dialogs: Record<string, string>;
  uiStrings: Record<string, string>;
  npcs: CustomNpcSpec[];
  vehicles: CustomVehicleSpec[];
  bannerText: string | null;
  coinBonus: number;
}

export interface CustomNpcSpec extends Omit<NpcDefinition, 'miiStoreData' | 'zone'> {
  zone?: WorldZone;
  miiStoreData?: string;
  presetIndex?: number;
  sourceModId?: string;
}

export interface CustomVehicleSpec {
  id: string;
  name: string;
  kind: VehicleKind;
  primaryColor: string;
  accentColor?: string;
  speed: number;
  progress: number;
  radius?: number;
  description?: string;
  sourceModId?: string;
}

export interface CustomShopItemSpec extends ShopItem {
  sourceModId?: string;
}

export interface MljMetadata {
  format: typeof MLJ_FORMAT_VERSION;
  id: string;
  name: string;
  version: string;
  author: string;
  provider: string;
  description: string;
  gameName?: string;
  createdAt: string;
  permissions?: string[];
  tags?: string[];
}

export interface MljDialogData {
  npcGreetings?: Record<string, string>;
  uiStrings?: Record<string, string>;
  phaseGreetings?: {
    dayBubble?: string;
    daySpeech?: string;
    nightBubble?: string;
    nightSpeech?: string;
  };
  bannerText?: string;
}

export interface MljArchiveEntryInfo {
  path: string;
  size: number;
  compressedSize: number;
  method: number;
  crc32: string;
  category: 'metadata' | 'icon' | 'data' | 'bytecode' | 'other';
}

export interface ParsedMljArchive {
  fileName: string;
  sizeBytes: number;
  metadata: MljMetadata;
  iconDataUrl: string | null;
  iconPath: string | null;
  dialogs: MljDialogData;
  npcs: CustomNpcSpec[];
  vehicles: CustomVehicleSpec[];
  shopItems: CustomShopItemSpec[];
  bytecode: MlbcProgram | null;
  bytecodeResult: MlbcExecutionResult | null;
  bytecodeBase64: string | null;
  entries: MljArchiveEntryInfo[];
  rawFormat: 'zip' | 'json-envelope';
}

export const ALLOWED_VEHICLE_KINDS: readonly VehicleKind[] = [
  'bus',
  'cng',
  'tuktuk',
  'rickshaw',
  'car',
  'microbus',
  'shuttlebus',
  'transport_truck',
];

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: false });

// Standard IEEE 802.3 CRC32 lookup table
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function formatHexCrc(value: number): string {
  return value.toString(16).toUpperCase().padStart(8, '0');
}

export function bytesToHex(bytes: Uint8Array, maxBytes = 128): string {
  const slice = bytes.length > maxBytes ? bytes.subarray(0, maxBytes) : bytes;
  const parts: string[] = [];
  for (let i = 0; i < slice.length; i++) {
    parts.push(slice[i].toString(16).toUpperCase().padStart(2, '0'));
  }
  return bytes.length > maxBytes ? `${parts.join(' ')} … (+${bytes.length - maxBytes}B)` : parts.join(' ');
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const sub = bytes.subarray(i, Math.min(i + chunk, bytes.length));
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/** Rejects Zip-Slip traversal, absolute paths, control bytes, and backslashes. */
export function sanitizeArchivePath(rawPath: string): string | null {
  if (typeof rawPath !== 'string' || !rawPath || rawPath.length > 240) return null;
  if (rawPath.includes('\0') || rawPath.includes('\\')) return null;
  const normalized = rawPath.replace(/^\.\//, '');
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) return null;
  const segments = normalized.split('/').filter((seg) => seg.length > 0);
  if (segments.length === 0) return null;
  for (const seg of segments) {
    if (seg === '.' || seg === '..') return null;
  }
  return segments.join('/');
}

/** Parses JSON while dropping prototype-pollution keys (__proto__, constructor, prototype). */
export function safeJsonParse<T = unknown>(raw: string): T {
  return JSON.parse(raw, (key, value) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return undefined;
    }
    return value;
  }) as T;
}

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim().toLowerCase();
  }
  return fallback;
}

export function sanitizeSafeId(raw: unknown, prefix: string): string {
  const base = typeof raw === 'string' ? raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-') : '';
  const cleaned = base.replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  if (cleaned.length >= 2) return cleaned;
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function sanitizeSafeText(raw: unknown, maxLen = 400): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, maxLen);
}

export function sanitizeVehicleSpec(raw: unknown, sourceModId?: string): CustomVehicleSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = sanitizeSafeText(obj.name, 60);
  if (!name) return null;
  const kindRaw = typeof obj.kind === 'string' ? obj.kind : 'car';
  const kind: VehicleKind = (ALLOWED_VEHICLE_KINDS as readonly string[]).includes(kindRaw)
    ? (kindRaw as VehicleKind)
    : 'car';
  const speedNum = Number(obj.speed);
  const speed = Number.isFinite(speedNum) ? Math.max(0.005, Math.min(0.08, speedNum)) : 0.022;
  const progNum = Number(obj.progress);
  const progress = Number.isFinite(progNum) ? ((progNum % 1) + 1) % 1 : 0.12;
  const radiusNum = Number(obj.radius);
  const radius = Number.isFinite(radiusNum) ? Math.max(1.0, Math.min(3.5, radiusNum)) : undefined;

  return {
    id: sanitizeSafeId(obj.id, `veh-${kind}`),
    name,
    kind,
    primaryColor: sanitizeHexColor(obj.primaryColor, '#0284c7'),
    accentColor: obj.accentColor ? sanitizeHexColor(obj.accentColor, '#facc15') : '#facc15',
    speed,
    progress,
    radius,
    description: sanitizeSafeText(obj.description, 180) || undefined,
    sourceModId,
  };
}

export function sanitizeNpcSpec(raw: unknown, sourceModId?: string): CustomNpcSpec | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = sanitizeSafeText(obj.name, 48);
  const greeting = sanitizeSafeText(obj.greeting, 400);
  if (!name || !greeting) return null;
  const xNum = Number(obj.x);
  const zNum = Number(obj.z);
  const yawNum = Number(obj.yaw);
  const scaleNum = Number(obj.scale);
  const expNum = Number(obj.defaultExpression);
  const presetNum = Number(obj.presetIndex);
  const accessoryRaw = typeof obj.accessoryId === 'string' ? obj.accessoryId : 'none';
  const validAccessories = ['none', 'cap', 'headphones', 'crown', 'backpack'];
  const accessoryId = validAccessories.includes(accessoryRaw)
    ? (accessoryRaw as CustomNpcSpec['accessoryId'])
    : 'none';

  return {
    id: sanitizeSafeId(obj.id, 'npc-mod'),
    name,
    role: sanitizeSafeText(obj.role, 64) || 'Modded Citizen',
    country: sanitizeSafeText(obj.country, 40) || 'Bangladesh',
    zone: 'plaza',
    x: Number.isFinite(xNum) ? Math.max(-72, Math.min(72, xNum)) : 6,
    z: Number.isFinite(zNum) ? Math.max(-72, Math.min(72, zNum)) : 8,
    yaw: Number.isFinite(yawNum) ? yawNum : 0,
    shirtColor: sanitizeHexColor(obj.shirtColor, '#7c3aed'),
    pantsColor: sanitizeHexColor(obj.pantsColor, '#1e293b'),
    accessoryId,
    defaultExpression: Number.isFinite(expNum) ? Math.max(0, Math.min(45, Math.round(expNum))) : 1,
    randomWander: typeof obj.randomWander === 'boolean' ? obj.randomWander : false,
    wanderRadius: Number.isFinite(Number(obj.wanderRadius))
      ? Math.max(1, Math.min(18, Number(obj.wanderRadius)))
      : 6,
    greeting,
    isKid: Boolean(obj.isKid),
    scale: Number.isFinite(scaleNum) ? Math.max(0.55, Math.min(1.8, scaleNum)) : 1,
    presetIndex: Number.isFinite(presetNum) ? Math.max(0, Math.min(5, Math.floor(presetNum))) : 0,
    miiStoreData: typeof obj.miiStoreData === 'string' && obj.miiStoreData.length >= 64
      ? obj.miiStoreData.slice(0, 512)
      : undefined,
    sourceModId,
  };
}

function categorizeEntry(path: string): MljArchiveEntryInfo['category'] {
  const lower = path.toLowerCase();
  if (lower === 'metadata.json' || lower === 'manifest.json') return 'metadata';
  if (lower.startsWith('icon.') || lower.startsWith('assets/icon')) return 'icon';
  if (lower.startsWith('bytecode/') || lower.endsWith('.mlbc') || lower.endsWith('.asm.json')) return 'bytecode';
  if (lower.startsWith('data/') || lower.endsWith('.json')) return 'data';
  return 'other';
}

function buildSafeIconDataUrl(path: string, bytes: Uint8Array): string | null {
  if (bytes.length === 0 || bytes.length > 512 * 1024) return null;
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) {
    return `data:image/png;base64,${bytesToBase64(bytes)}`;
  }
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return `data:image/jpeg;base64,${bytesToBase64(bytes)}`;
  }
  if (lower.endsWith('.webp')) {
    return `data:image/webp;base64,${bytesToBase64(bytes)}`;
  }
  if (lower.endsWith('.svg')) {
    // Strip any <script> tags or on* event handlers even though <img> blocks script execution
    const svgText = textDecoder
      .decode(bytes)
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
      .replace(/javascript:/gi, '');
    if (!svgText.toLowerCase().includes('<svg')) return null;
    return `data:image/svg+xml;base64,${bytesToBase64(textEncoder.encode(svgText))}`;
  }
  return null;
}

// ── MLBC Binary Bytecode Encoder / Decoder / Safe VM ─────────────────────────

/**
 * Encodes safe declarative mod instructions into the binary MLBC v1 format:
 *   [0..3] Magic "MLBC"
 *   [4]    Version uint8 (1)
 *   [5..6] Constant pool count uint16 LE
 *   [...]  Constants: uint16 byteLen LE + UTF-8 bytes
 *   [...]  Instruction count uint16 LE
 *   [...]  Instructions: uint8 opcode + uint16 argAIdx LE + uint16 argBIdx LE (0xFFFF = none)
 */
export function encodeMljBytecode(instructions: MlbcInstruction[]): Uint8Array {
  const constPool: string[] = [];
  const constMap = new Map<string, number>();

  const intern = (value?: string): number => {
    if (value === undefined) return 0xffff;
    const existing = constMap.get(value);
    if (existing !== undefined) return existing;
    if (constPool.length >= MAX_MLBC_CONSTANTS) {
      throw new Error(`MLBC constant pool limit (${MAX_MLBC_CONSTANTS}) exceeded.`);
    }
    const idx = constPool.length;
    constPool.push(value);
    constMap.set(value, idx);
    return idx;
  };

  if (instructions.length > MAX_MLBC_INSTRUCTIONS) {
    throw new Error(`MLBC instruction limit (${MAX_MLBC_INSTRUCTIONS}) exceeded.`);
  }

  const encodedInstrs = instructions.map((ins) => ({
    op: ins.op,
    a: intern(ins.argA),
    b: intern(ins.argB),
  }));

  const encodedConsts = constPool.map((s) => textEncoder.encode(s));
  const constBytesTotal = encodedConsts.reduce((sum, b) => sum + 2 + b.length, 0);
  const totalBytes = 4 + 1 + 2 + constBytesTotal + 2 + encodedInstrs.length * 5;

  const out = new Uint8Array(totalBytes);
  const view = new DataView(out.buffer);
  let ptr = 0;

  out[ptr++] = MLBC_MAGIC[0];
  out[ptr++] = MLBC_MAGIC[1];
  out[ptr++] = MLBC_MAGIC[2];
  out[ptr++] = MLBC_MAGIC[3];
  out[ptr++] = MLBC_VERSION;

  view.setUint16(ptr, encodedConsts.length, true);
  ptr += 2;
  for (const c of encodedConsts) {
    view.setUint16(ptr, c.length, true);
    ptr += 2;
    out.set(c, ptr);
    ptr += c.length;
  }

  view.setUint16(ptr, encodedInstrs.length, true);
  ptr += 2;
  for (const ins of encodedInstrs) {
    out[ptr++] = ins.op;
    view.setUint16(ptr, ins.a, true);
    ptr += 2;
    view.setUint16(ptr, ins.b, true);
    ptr += 2;
  }

  return out;
}

export function decodeMljBytecode(bytes: Uint8Array): MlbcProgram {
  if (bytes.length < 9) {
    throw new Error('Bytecode is too short to be a valid MLBC file.');
  }
  if (
    bytes[0] !== MLBC_MAGIC[0] ||
    bytes[1] !== MLBC_MAGIC[1] ||
    bytes[2] !== MLBC_MAGIC[2] ||
    bytes[3] !== MLBC_MAGIC[3]
  ) {
    throw new Error('Invalid MLBC magic header (expected "MLBC").');
  }
  const version = bytes[4];
  if (version !== MLBC_VERSION) {
    throw new Error(`Unsupported MLBC bytecode version: ${version}.`);
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let ptr = 5;

  const constCount = view.getUint16(ptr, true);
  ptr += 2;
  if (constCount > MAX_MLBC_CONSTANTS) {
    throw new Error(`MLBC constant pool exceeds limit (${constCount}).`);
  }

  const constants: string[] = [];
  for (let i = 0; i < constCount; i++) {
    if (ptr + 2 > bytes.length) {
      throw new Error('Truncated MLBC constant pool length.');
    }
    const len = view.getUint16(ptr, true);
    ptr += 2;
    if (ptr + len > bytes.length) {
      throw new Error('Truncated MLBC constant pool string.');
    }
    constants.push(textDecoder.decode(bytes.subarray(ptr, ptr + len)));
    ptr += len;
  }

  if (ptr + 2 > bytes.length) {
    throw new Error('Truncated MLBC instruction count.');
  }
  const instrCount = view.getUint16(ptr, true);
  ptr += 2;
  if (instrCount > MAX_MLBC_INSTRUCTIONS) {
    throw new Error(`MLBC instruction count exceeds limit (${instrCount}).`);
  }

  const instructions: MlbcDecodedInstruction[] = [];
  for (let i = 0; i < instrCount; i++) {
    const offset = ptr;
    if (ptr + 5 > bytes.length) {
      throw new Error('Truncated MLBC instruction payload.');
    }
    const op = bytes[ptr++];
    const aIdx = view.getUint16(ptr, true);
    ptr += 2;
    const bIdx = view.getUint16(ptr, true);
    ptr += 2;
    const argA = aIdx === 0xffff ? null : (constants[aIdx] ?? null);
    const argB = bIdx === 0xffff ? null : (constants[bIdx] ?? null);
    instructions.push({
      offset,
      op,
      mnemonic: MLBC_OPCODE_NAMES[op] ?? `UNKNOWN_0x${op.toString(16).toUpperCase()}`,
      aIdx,
      bIdx,
      argA,
      argB,
    });
  }

  return {
    version,
    constants,
    instructions,
    rawByteLength: bytes.length,
    hexPreview: bytesToHex(bytes, 160),
  };
}

export function disassembleMljBytecode(program: MlbcProgram): string {
  const lines: string[] = [
    `; MLBC v${program.version} Disassembly (${program.rawByteLength} bytes, ${program.constants.length} consts, ${program.instructions.length} ops)`,
  ];
  for (const ins of program.instructions) {
    const addr = ins.offset.toString(16).toUpperCase().padStart(4, '0');
    const a = ins.argA !== null ? JSON.stringify(ins.argA.slice(0, 72)) : '';
    const b = ins.argB !== null ? `, ${JSON.stringify(ins.argB.slice(0, 72))}` : '';
    lines.push(`${addr}  ${ins.mnemonic.padEnd(16)} ${a}${b}`.trimEnd());
  }
  return lines.join('\n');
}

/**
 * Safely executes decoded MLBC bytecode inside a strictly declarative sandbox.
 * No JS eval/Function is ever used. Only whitelisted mod mutations are emitted.
 */
export function executeMljBytecode(program: MlbcProgram, sourceModId?: string): MlbcExecutionResult {
  const logs: string[] = [];
  const dialogs: Record<string, string> = {};
  const uiStrings: Record<string, string> = {};
  const npcs: CustomNpcSpec[] = [];
  const vehicles: CustomVehicleSpec[] = [];
  let bannerText: string | null = null;
  let coinBonus = 0;
  let executedCount = 0;

  for (const ins of program.instructions) {
    if (executedCount >= MAX_MLBC_INSTRUCTIONS) {
      return {
        ok: false,
        error: 'Execution halted: instruction budget exceeded.',
        executedCount,
        logs,
        dialogs,
        uiStrings,
        npcs,
        vehicles,
        bannerText,
        coinBonus,
      };
    }
    executedCount++;

    switch (ins.op) {
      case MLBC_OPCODES.SET_DIALOG: {
        const key = sanitizeSafeText(ins.argA, 80);
        const text = sanitizeSafeText(ins.argB, 400);
        if (key && text) {
          dialogs[key] = text;
          logs.push(`SET_DIALOG ${key} -> "${text.slice(0, 48)}${text.length > 48 ? '…' : ''}"`);
        }
        break;
      }
      case MLBC_OPCODES.SET_UI_STRING: {
        const key = sanitizeSafeText(ins.argA, 64);
        const text = sanitizeSafeText(ins.argB, 140);
        if (key && text) {
          uiStrings[key] = text;
          logs.push(`SET_UI_STRING ${key} -> "${text}"`);
        }
        break;
      }
      case MLBC_OPCODES.SPAWN_NPC: {
        if (ins.argA) {
          try {
            const parsed = safeJsonParse(ins.argA);
            const npc = sanitizeNpcSpec(parsed, sourceModId);
            if (npc) {
              npcs.push(npc);
              logs.push(`SPAWN_NPC ${npc.name} (${npc.x}, ${npc.z})`);
            }
          } catch {
            logs.push('SPAWN_NPC skipped (invalid JSON spec)');
          }
        }
        break;
      }
      case MLBC_OPCODES.SPAWN_VEHICLE: {
        if (ins.argA) {
          try {
            const parsed = safeJsonParse(ins.argA);
            const veh = sanitizeVehicleSpec(parsed, sourceModId);
            if (veh) {
              vehicles.push(veh);
              logs.push(`SPAWN_VEHICLE ${veh.name} [${veh.kind}]`);
            }
          } catch {
            logs.push('SPAWN_VEHICLE skipped (invalid JSON spec)');
          }
        }
        break;
      }
      case MLBC_OPCODES.SET_COINS_BONUS: {
        const raw = Number(ins.argA);
        if (Number.isFinite(raw)) {
          coinBonus = Math.max(0, Math.min(MAX_MLBC_COIN_BONUS, Math.round(raw)));
          logs.push(`SET_COINS_BONUS +${coinBonus} MhAC (capped)`);
        }
        break;
      }
      case MLBC_OPCODES.LOG: {
        const msg = sanitizeSafeText(ins.argA, 200);
        if (msg) logs.push(`LOG: ${msg}`);
        break;
      }
      case MLBC_OPCODES.SET_BANNER: {
        const text = sanitizeSafeText(ins.argA, 160);
        if (text) {
          bannerText = text;
          logs.push(`SET_BANNER "${text}"`);
        }
        break;
      }
      case MLBC_OPCODES.NOP:
        break;
      case MLBC_OPCODES.HALT:
        logs.push('HALT');
        return {
          ok: true,
          executedCount,
          logs,
          dialogs,
          uiStrings,
          npcs,
          vehicles,
          bannerText,
          coinBonus,
        };
      default:
        logs.push(`Ignored unknown opcode 0x${ins.op.toString(16).toUpperCase()}`);
    }
  }

  return {
    ok: true,
    executedCount,
    logs,
    dialogs,
    uiStrings,
    npcs,
    vehicles,
    bannerText,
    coinBonus,
  };
}

// ── Standard ZIP Reader / Writer for .mlj Archives (Zero Dependencies) ──────

export interface ZipInputFile {
  path: string;
  data: Uint8Array;
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

/**
 * Writes a standard ZIP archive (STORE method 0) so .mlj files are genuine binary
 * archives readable by both our parser and standard ZIP tools.
 */
export function writeZipArchive(files: ZipInputFile[]): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const file of files) {
    const safePath = sanitizeArchivePath(file.path);
    if (!safePath) continue;
    const nameBytes = textEncoder.encode(safePath);
    const data = file.data;
    const crc = crc32(data);

    // Local file header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression: STORE
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5c97, true); // mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, data);

    // Central directory header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 filename flag
    cv.setUint16(10, 0, true); // compression: STORE
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5c97, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, localOffset, true);
    ch.set(nameBytes, 46);
    centralParts.push(ch);

    localOffset += lh.length + data.length;
  }

  const centralDirSize = centralParts.reduce((s, c) => s + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, centralParts.length, true);
  ev.setUint16(10, centralParts.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, localOffset, true);
  ev.setUint16(20, 0, true);

  return concatUint8Arrays([...localParts, ...centralParts, eocd]);
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('DEFLATE-compressed .mlj entry is not supported in this runtime.');
  }
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  await writer.write(copy);
  await writer.close();
  const ab = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(ab);
}

interface RawZipEntry {
  path: string;
  data: Uint8Array;
  compressedSize: number;
  method: number;
  crc32: number;
}

export interface ZipReadLimits {
  maxArchiveBytes?: number;
  maxEntryBytes?: number;
  maxEntryCount?: number;
}

export async function readZipArchive(
  bytes: Uint8Array,
  limits?: ZipReadLimits,
): Promise<RawZipEntry[]> {
  const maxArchiveBytes = limits?.maxArchiveBytes ?? MAX_MLJ_ARCHIVE_BYTES;
  const maxEntryBytes = limits?.maxEntryBytes ?? MAX_MLJ_ENTRY_BYTES;
  const maxEntryCount = limits?.maxEntryCount ?? MAX_MLJ_ENTRY_COUNT;

  if (bytes.length > maxArchiveBytes) {
    throw new Error(`Archive exceeds ${Math.round(maxArchiveBytes / (1024 * 1024))} MB limit.`);
  }
  if (bytes.length < 22) {
    throw new Error('File is too small to be a valid ZIP archive.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Scan backwards for End of Central Directory (0x06054b50)
  const minPos = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Missing ZIP End-of-Central-Directory signature in archive.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const centralOffset = view.getUint32(eocdOffset + 16, true);
  if (totalEntries > maxEntryCount) {
    throw new Error(`Archive contains too many entries (${totalEntries} > ${maxEntryCount}).`);
  }

  const entries: RawZipEntry[] = [];
  let ptr = centralOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (ptr + 46 > bytes.length || view.getUint32(ptr, true) !== 0x02014b50) {
      throw new Error('Corrupted ZIP central directory header in archive.');
    }
    const method = view.getUint16(ptr + 10, true);
    const expectedCrc = view.getUint32(ptr + 16, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const uncompressedSize = view.getUint32(ptr + 24, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);

    if (ptr + 46 + nameLen > bytes.length) {
      throw new Error('Truncated filename in archive.');
    }
    const rawName = textDecoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    // Skip directory entries
    if (rawName.endsWith('/')) continue;

    const safePath = sanitizeArchivePath(rawName);
    if (!safePath) {
      throw new Error(`Unsafe archive path rejected: "${rawName}"`);
    }
    if (uncompressedSize > maxEntryBytes || compressedSize > maxArchiveBytes) {
      throw new Error(`Archive entry "${safePath}" exceeds size limit.`);
    }

    if (localHeaderOffset + 30 > bytes.length || view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
      throw new Error(`Invalid local header for "${safePath}".`);
    }
    const lNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    if (dataStart + compressedSize > bytes.length) {
      throw new Error(`Truncated payload for "${safePath}".`);
    }

    const slice = bytes.subarray(dataStart, dataStart + compressedSize);
    let data: Uint8Array;
    if (method === 0) {
      data = slice.slice();
    } else if (method === 8) {
      data = await inflateRawBytes(slice);
      if (data.length > maxEntryBytes) {
        throw new Error(`Decompressed entry "${safePath}" exceeds size limit.`);
      }
    } else {
      throw new Error(`Unsupported compression method ${method} for "${safePath}".`);
    }

    entries.push({
      path: safePath,
      data,
      compressedSize,
      method,
      crc32: expectedCrc,
    });
  }

  return entries;
}

// ── High-Level .mlj Archive Pack / Unpack ─────────────────────────────────────

export interface PackMljOptions {
  metadata: Omit<MljMetadata, 'format' | 'createdAt'> & { createdAt?: string };
  iconSvg?: string;
  iconBytes?: { path: string; data: Uint8Array };
  dialogs?: MljDialogData;
  npcs?: CustomNpcSpec[];
  vehicles?: CustomVehicleSpec[];
  shopItems?: CustomShopItemSpec[];
  bytecodeInstructions?: MlbcInstruction[];
}

export function buildDefaultModIconSvg(accent = '#38bdf8', label = 'MLJ'): string {
  const safeAccent = sanitizeHexColor(accent, '#38bdf8');
  const safeLabel = sanitizeSafeText(label, 4).toUpperCase() || 'MLJ';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="mljBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="28" fill="url(#mljBg)" stroke="${safeAccent}" stroke-width="6"/>
  <path d="M28 92 L46 36 L64 72 L82 36 L100 92" fill="none" stroke="${safeAccent}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="20" y="94" width="88" height="20" rx="6" fill="${safeAccent}"/>
  <text x="64" y="109" text-anchor="middle" fill="#0f172a" font-family="sans-serif" font-weight="900" font-size="13">${safeLabel}</text>
</svg>`;
}

export function packMljArchive(options: PackMljOptions): Uint8Array {
  const meta: MljMetadata = {
    format: MLJ_FORMAT_VERSION,
    id: sanitizeSafeId(options.metadata.id, 'mlj-mod'),
    name: sanitizeSafeText(options.metadata.name, 72) || 'Untitled MLJ Mod',
    version: sanitizeSafeText(options.metadata.version, 24) || '1.0.0',
    author: sanitizeSafeText(options.metadata.author, 48) || MOD_PROVIDER_NAME,
    provider: sanitizeSafeText(options.metadata.provider, 48) || MOD_PROVIDER_NAME,
    description: sanitizeSafeText(options.metadata.description, 320),
    gameName: GAME_DISPLAY_NAME,
    createdAt: options.metadata.createdAt ?? new Date().toISOString(),
    permissions: options.metadata.permissions ?? ['dialogs', 'npcs', 'vehicles', 'bytecode-safe'],
    tags: options.metadata.tags ?? ['mljoshua-mods'],
  };

  const files: ZipInputFile[] = [
    {
      path: 'metadata.json',
      data: textEncoder.encode(JSON.stringify(meta, null, 2)),
    },
  ];

  if (options.iconBytes) {
    files.push({
      path: options.iconBytes.path,
      data: options.iconBytes.data,
    });
  } else {
    const svg = options.iconSvg ?? buildDefaultModIconSvg('#f59e0b', meta.name.slice(0, 3));
    files.push({
      path: 'icon.svg',
      data: textEncoder.encode(svg),
    });
  }

  if (options.dialogs) {
    files.push({
      path: 'data/dialogs.json',
      data: textEncoder.encode(JSON.stringify(options.dialogs, null, 2)),
    });
  }

  if (options.npcs && options.npcs.length > 0) {
    files.push({
      path: 'data/npcs.json',
      data: textEncoder.encode(JSON.stringify(options.npcs, null, 2)),
    });
  }

  if (options.vehicles && options.vehicles.length > 0) {
    files.push({
      path: 'data/vehicles.json',
      data: textEncoder.encode(JSON.stringify(options.vehicles, null, 2)),
    });
  }

  if (options.shopItems && options.shopItems.length > 0) {
    files.push({
      path: 'data/shop_items.json',
      data: textEncoder.encode(JSON.stringify(options.shopItems, null, 2)),
    });
  }

  const instructions: MlbcInstruction[] = options.bytecodeInstructions ?? [
    { op: MLBC_OPCODES.LOG, argA: `Loaded ${meta.name} v${meta.version} by ${meta.provider}` },
    ...(options.dialogs?.bannerText
      ? [{ op: MLBC_OPCODES.SET_BANNER, argA: options.dialogs.bannerText }]
      : []),
    { op: MLBC_OPCODES.HALT },
  ];

  const mlbcBytes = encodeMljBytecode(instructions);
  files.push({
    path: 'bytecode/mod.mlbc',
    data: mlbcBytes,
  });
  files.push({
    path: 'bytecode/mod.asm.json',
    data: textEncoder.encode(JSON.stringify(instructions, null, 2)),
  });

  return writeZipArchive(files);
}

export async function unpackMljArchive(
  fileName: string,
  bytes: Uint8Array,
): Promise<ParsedMljArchive> {
  if (bytes.length > MAX_MLJ_ARCHIVE_BYTES) {
    throw new Error(`.mlj file is too large (max ${Math.round(MAX_MLJ_ARCHIVE_BYTES / (1024 * 1024))} MB).`);
  }

  const isZip =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05);

  if (!isZip) {
    // Support JSON-envelope .mlj packs (format: "mlj-json-v1" or plain metadata object)
    const text = textDecoder.decode(bytes).trim();
    if (!text.startsWith('{')) {
      throw new Error('Invalid .mlj archive: expected a ZIP-structured .mlj file or MLJ JSON envelope.');
    }
    const env = safeJsonParse<Record<string, unknown>>(text);
    const metaRaw = (env.metadata && typeof env.metadata === 'object' ? env.metadata : env) as Record<string, unknown>;
    const id = sanitizeSafeId(metaRaw.id ?? fileName.replace(/\.mlj$/i, ''), 'mlj-json');
    const metadata: MljMetadata = {
      format: MLJ_FORMAT_VERSION,
      id,
      name: sanitizeSafeText(metaRaw.name, 72) || fileName.replace(/\.mlj$/i, ''),
      version: sanitizeSafeText(metaRaw.version, 24) || '1.0.0',
      author: sanitizeSafeText(metaRaw.author, 48) || MOD_PROVIDER_NAME,
      provider: sanitizeSafeText(metaRaw.provider, 48) || MOD_PROVIDER_NAME,
      description: sanitizeSafeText(metaRaw.description, 320),
      gameName: GAME_DISPLAY_NAME,
      createdAt: sanitizeSafeText(metaRaw.createdAt, 40) || new Date().toISOString(),
      permissions: Array.isArray(metaRaw.permissions) ? metaRaw.permissions.map((p) => String(p)).slice(0, 8) : [],
    };
    const dialogs = (env.data && typeof env.data === 'object'
      ? (env.data as Record<string, unknown>).dialogs
      : env.dialogs) as MljDialogData | undefined;
    const rawNpcs = Array.isArray(env.npcs) ? env.npcs : [];
    const rawVehicles = Array.isArray(env.vehicles) ? env.vehicles : [];
    const npcs = rawNpcs.map((n) => sanitizeNpcSpec(n, id)).filter((x): x is CustomNpcSpec => Boolean(x));
    const vehicles = rawVehicles
      .map((v) => sanitizeVehicleSpec(v, id))
      .filter((x): x is CustomVehicleSpec => Boolean(x));

    let bytecode: MlbcProgram | null = null;
    let bytecodeResult: MlbcExecutionResult | null = null;
    let bytecodeBase64: string | null = null;
    if (typeof env.bytecodeBase64 === 'string' && env.bytecodeBase64.length > 0) {
      const bcBytes = base64ToBytes(env.bytecodeBase64);
      bytecode = decodeMljBytecode(bcBytes);
      bytecodeResult = executeMljBytecode(bytecode, id);
      bytecodeBase64 = env.bytecodeBase64;
    }

    return {
      fileName,
      sizeBytes: bytes.length,
      metadata,
      iconDataUrl: typeof env.iconDataUrl === 'string' && env.iconDataUrl.startsWith('data:image/')
        ? env.iconDataUrl
        : null,
      iconPath: typeof env.iconDataUrl === 'string' ? 'icon (embedded)' : null,
      dialogs: sanitizeDialogData(dialogs),
      npcs,
      vehicles,
      shopItems: [],
      bytecode,
      bytecodeResult,
      bytecodeBase64,
      entries: [
        {
          path: 'metadata.json',
          size: bytes.length,
          compressedSize: bytes.length,
          method: 0,
          crc32: formatHexCrc(crc32(bytes)),
          category: 'metadata',
        },
      ],
      rawFormat: 'json-envelope',
    };
  }

  const zipEntries = await readZipArchive(bytes);
  const byPath = new Map<string, RawZipEntry>();
  const entryInfos: MljArchiveEntryInfo[] = [];

  for (const e of zipEntries) {
    byPath.set(e.path.toLowerCase(), e);
    entryInfos.push({
      path: e.path,
      size: e.data.length,
      compressedSize: e.compressedSize,
      method: e.method,
      crc32: formatHexCrc(e.crc32 || crc32(e.data)),
      category: categorizeEntry(e.path),
    });
  }

  // Metadata
  const metaEntry = byPath.get('metadata.json') ?? byPath.get('manifest.json');
  if (!metaEntry) {
    throw new Error('Missing metadata.json inside .mlj archive.');
  }
  const metaRaw = safeJsonParse<Record<string, unknown>>(textDecoder.decode(metaEntry.data));
  const id = sanitizeSafeId(metaRaw.id ?? fileName.replace(/\.mlj$/i, ''), 'mlj-mod');
  const metadata: MljMetadata = {
    format: MLJ_FORMAT_VERSION,
    id,
    name: sanitizeSafeText(metaRaw.name, 72) || fileName.replace(/\.mlj$/i, ''),
    version: sanitizeSafeText(metaRaw.version, 24) || '1.0.0',
    author: sanitizeSafeText(metaRaw.author, 48) || MOD_PROVIDER_NAME,
    provider: sanitizeSafeText(metaRaw.provider, 48) || MOD_PROVIDER_NAME,
    description: sanitizeSafeText(metaRaw.description, 320),
    gameName: sanitizeSafeText(metaRaw.gameName, 64) || GAME_DISPLAY_NAME,
    createdAt: sanitizeSafeText(metaRaw.createdAt, 48) || new Date().toISOString(),
    permissions: Array.isArray(metaRaw.permissions)
      ? metaRaw.permissions.map((p) => sanitizeSafeText(p, 32)).filter(Boolean).slice(0, 12)
      : [],
    tags: Array.isArray(metaRaw.tags)
      ? metaRaw.tags.map((t) => sanitizeSafeText(t, 24)).filter(Boolean).slice(0, 8)
      : [],
  };

  // Icon
  let iconDataUrl: string | null = null;
  let iconPath: string | null = null;
  for (const e of zipEntries) {
    if (categorizeEntry(e.path) === 'icon') {
      const url = buildSafeIconDataUrl(e.path, e.data);
      if (url) {
        iconDataUrl = url;
        iconPath = e.path;
        break;
      }
    }
  }

  // Dialogs
  const dialogEntry = byPath.get('data/dialogs.json') ?? byPath.get('dialogs.json');
  const dialogs: MljDialogData = dialogEntry
    ? sanitizeDialogData(safeJsonParse(textDecoder.decode(dialogEntry.data)))
    : {};

  // NPCs
  const npcEntry = byPath.get('data/npcs.json') ?? byPath.get('npcs.json');
  const npcs: CustomNpcSpec[] = [];
  if (npcEntry) {
    const rawList = safeJsonParse<unknown>(textDecoder.decode(npcEntry.data));
    if (Array.isArray(rawList)) {
      for (const item of rawList.slice(0, 32)) {
        const clean = sanitizeNpcSpec(item, id);
        if (clean) npcs.push(clean);
      }
    }
  }

  // Vehicles
  const vehEntry = byPath.get('data/vehicles.json') ?? byPath.get('vehicles.json');
  const vehicles: CustomVehicleSpec[] = [];
  if (vehEntry) {
    const rawList = safeJsonParse<unknown>(textDecoder.decode(vehEntry.data));
    if (Array.isArray(rawList)) {
      for (const item of rawList.slice(0, 24)) {
        const clean = sanitizeVehicleSpec(item, id);
        if (clean) vehicles.push(clean);
      }
    }
  }

  // Shop items (optional)
  const shopEntry = byPath.get('data/shop_items.json') ?? byPath.get('shop_items.json');
  const shopItems: CustomShopItemSpec[] = [];
  if (shopEntry) {
    const rawList = safeJsonParse<unknown>(textDecoder.decode(shopEntry.data));
    if (Array.isArray(rawList)) {
      for (const item of rawList.slice(0, 32)) {
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          const name = sanitizeSafeText(obj.name, 60);
          const price = Number(obj.price);
          if (name && Number.isFinite(price) && price >= 0) {
            shopItems.push({
              id: sanitizeSafeId(obj.id, 'shop-mod'),
              buildingId: (typeof obj.buildingId === 'string' ? obj.buildingId : 'shwapno') as ShopItem['buildingId'],
              name,
              price: Math.min(5000, Math.round(price)),
              category: 'food',
              description: sanitizeSafeText(obj.description, 180) || 'Modded item',
              sourceModId: id,
            });
          }
        }
      }
    }
  }

  // Bytecode (bytecode/mod.mlbc or any .mlbc)
  let bytecode: MlbcProgram | null = null;
  let bytecodeResult: MlbcExecutionResult | null = null;
  let bytecodeBase64: string | null = null;
  const bcEntry =
    byPath.get('bytecode/mod.mlbc') ??
    zipEntries.find((e) => e.path.toLowerCase().endsWith('.mlbc'));
  if (bcEntry) {
    bytecode = decodeMljBytecode(bcEntry.data);
    bytecodeResult = executeMljBytecode(bytecode, id);
    bytecodeBase64 = bytesToBase64(bcEntry.data);
  }

  return {
    fileName,
    sizeBytes: bytes.length,
    metadata,
    iconDataUrl,
    iconPath,
    dialogs,
    npcs,
    vehicles,
    shopItems,
    bytecode,
    bytecodeResult,
    bytecodeBase64,
    entries: entryInfos,
    rawFormat: 'zip',
  };
}

function sanitizeDialogData(raw: unknown): MljDialogData {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: MljDialogData = {};

  if (obj.npcGreetings && typeof obj.npcGreetings === 'object') {
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj.npcGreetings as Record<string, unknown>)) {
      const sk = sanitizeSafeText(k, 64);
      const sv = sanitizeSafeText(v, 400);
      if (sk && sv) map[sk] = sv;
    }
    if (Object.keys(map).length > 0) out.npcGreetings = map;
  }

  if (obj.uiStrings && typeof obj.uiStrings === 'object') {
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj.uiStrings as Record<string, unknown>)) {
      const sk = sanitizeSafeText(k, 64);
      const sv = sanitizeSafeText(v, 140);
      if (sk && sv) map[sk] = sv;
    }
    if (Object.keys(map).length > 0) out.uiStrings = map;
  }

  if (obj.phaseGreetings && typeof obj.phaseGreetings === 'object') {
    const pg = obj.phaseGreetings as Record<string, unknown>;
    out.phaseGreetings = {
      dayBubble: sanitizeSafeText(pg.dayBubble, 120) || undefined,
      daySpeech: sanitizeSafeText(pg.daySpeech, 260) || undefined,
      nightBubble: sanitizeSafeText(pg.nightBubble, 120) || undefined,
      nightSpeech: sanitizeSafeText(pg.nightSpeech, 260) || undefined,
    };
  }

  if (typeof obj.bannerText === 'string') {
    const b = sanitizeSafeText(obj.bannerText, 160);
    if (b) out.bannerText = b;
  }

  return out;
}

/** Creates a genuine, ready-to-import MLJoshua-Mods sample .mlj archive binary. */
export function createSampleMljArchive(): { fileName: string; bytes: Uint8Array } {
  const sampleNpc: CustomNpcSpec = {
    id: 'npc-mljoshua-host',
    name: 'Joshua (Mod Host)',
    role: 'MLJoshua-Mods Curator',
    country: 'Bangladesh',
    zone: 'plaza',
    x: 7.5,
    z: 9.5,
    yaw: -0.6,
    shirtColor: '#7c3aed',
    pantsColor: '#0f172a',
    accessoryId: 'crown',
    defaultExpression: 1,
    randomWander: false,
    greeting:
      'Welcome to Mahigo MyLife Modded! This NPC, the Turbo Express Bus, and custom dialogs were loaded from an MLJoshua-Mods .mlj archive!',
    presetIndex: 0,
  };

  const sampleVehicle: CustomVehicleSpec = {
    id: 'mlj-turbo-bus',
    name: 'MLJ Turbo Cruiser',
    kind: 'bus',
    primaryColor: '#7c3aed',
    accentColor: '#fde047',
    speed: 0.025,
    progress: 0.24,
    description: 'Custom violet express bus added via MLJoshua-Mods .mlj package.',
  };

  const bytecodeInstructions: MlbcInstruction[] = [
    { op: MLBC_OPCODES.LOG, argA: 'Initializing MLJoshua-Mods Starter Pack bytecode...' },
    {
      op: MLBC_OPCODES.SET_BANNER,
      argA: 'MLJoshua-Mods Starter Pack Active · Custom NPC & Turbo Cruiser Deployed',
    },
    {
      op: MLBC_OPCODES.SET_DIALOG,
      argA: 'npc-guide',
      argB:
        'Welcome to Mahigo MyLife Modded! Powered by MLJoshua-Mods. Open Developer Tools on the Title Screen to edit dialogs or import .mlj archives!',
    },
    { op: MLBC_OPCODES.LOG, argA: 'Applied dialog override for npc-guide' },
    { op: MLBC_OPCODES.HALT },
  ];

  const bytes = packMljArchive({
    metadata: {
      id: 'mljoshua-starter-pack',
      name: 'MLJoshua Starter Pack',
      version: '1.0.0',
      author: 'Joshua',
      provider: MOD_PROVIDER_NAME,
      description:
        'Official starter .mlj archive demonstrating metadata, icon, dialog overrides, custom NPC, custom Ring Road vehicle, and safe MLBC bytecode.',
      permissions: ['dialogs', 'npcs', 'vehicles', 'bytecode-safe'],
      tags: ['starter', 'official', 'showcase'],
    },
    iconSvg: buildDefaultModIconSvg('#a855f7', 'MLJ'),
    dialogs: {
      npcGreetings: {
        'npc-jasmine':
          'Hey! Try out the new MLJ Turbo Cruiser circling the Ring Road — added by the MLJoshua-Mods .mlj archive!',
      },
      uiStrings: {
        play: 'Enter Modded World',
      },
      bannerText: 'MLJoshua-Mods Starter Pack Active',
    },
    npcs: [sampleNpc],
    vehicles: [sampleVehicle],
    bytecodeInstructions,
  });

  return { fileName: 'mljoshua-starter-pack.mlj', bytes };
}
