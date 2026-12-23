import {
  type CustomNpcSpec,
  type CustomShopItemSpec,
  type CustomVehicleSpec,
  type MljArchiveEntryInfo,
  type MljDialogData,
  type MljMetadata,
  type MlbcExecutionResult,
  type MlbcProgram,
  type ParsedMljArchive,
  decodeMljBytecode,
  base64ToBytes,
} from './mljArchive';
import type { UiStrings } from './i18n';
import type { NpcDefinition, ShopItem } from './types';
import { NPCS } from './worldData';
import { MII_PRESETS } from './miiUtils';
import {
  DEFAULT_SHADER_SETTINGS,
  isValidTexturePackId,
  isValidWorldShaderId,
  sanitizeCustomTextureOverrides,
  sanitizeShaderSettings,
  type CustomTextureOverrides,
  type ShaderSettings,
  type TexturePackId,
  type WorldShaderId,
} from './visualPacks';
import { sanitizeChassisList, type ChassisSpec } from './chassisCreator';
import { sanitizeSkeletalMiiList, type CustomSkeletalMiiSpec } from './skeletalMiiStore';

export const DEV_MOD_STORAGE_KEY = 'mahigo_mylife_modded_dev_state_v1';

export interface InstalledMljMod {
  id: string;
  fileName: string;
  sizeBytes: number;
  enabled: boolean;
  installedAt: string;
  rawFormat: 'zip' | 'json-envelope';
  metadata: MljMetadata;
  iconDataUrl: string | null;
  iconPath: string | null;
  dialogs: MljDialogData;
  npcs: CustomNpcSpec[];
  vehicles: CustomVehicleSpec[];
  shopItems: CustomShopItemSpec[];
  bytecodeBase64: string | null;
  bytecodeSummary: {
    version: number;
    instructionCount: number;
    constantCount: number;
    rawByteLength: number;
    logs: string[];
  } | null;
  entries: MljArchiveEntryInfo[];
}

export interface DeveloperModState {
  /** Direct Developer Tools NPC greeting overrides (npcId -> text) */
  npcGreetingOverrides: Record<string, string>;
  /** Direct Developer Tools UI string overrides (UiStrings key -> text) */
  uiStringOverrides: Partial<Record<keyof UiStrings, string>>;
  /** Direct phase greeting overrides (day/night bubble & speech) */
  phaseGreetingOverrides: {
    dayBubble?: string;
    daySpeech?: string;
    nightBubble?: string;
    nightSpeech?: string;
  };
  /** Custom banner text shown in the modded world */
  bannerText: string;
  /** Custom NPCs created via Developer Tools */
  customNpcs: CustomNpcSpec[];
  /** Custom Vehicles created via Developer Tools */
  customVehicles: CustomVehicleSpec[];
  /** Custom Shop items created via Developer Tools */
  customShopItems: CustomShopItemSpec[];
  /** Imported MLJoshua-Mods .mlj archive packages */
  installedMods: InstalledMljMod[];
  /** Active world Texture Pack / Resource Pack */
  texturePackId: TexturePackId;
  /** Optional custom uploaded PNG/JPG overrides (used when texturePackId === 'custom' or pixelated override) */
  customTextureOverrides: CustomTextureOverrides;
  /** Active World Shader preset */
  worldShaderId: WorldShaderId;
  /** Live shader exposure / fog / saturation / contrast sliders */
  shaderSettings: ShaderSettings;
  /** Custom vehicle chassis built in Chassis Creator */
  customChassis: ChassisSpec[];
  /** Imported full-body skeletal GLB Mii metadata (binary blobs stored in IndexedDB) */
  customSkeletalMiis: CustomSkeletalMiiSpec[];
  /** Minecraft-style double-space Mii flying toggle */
  miiFlyingEnabled: boolean;
}

export const DEFAULT_DEV_MOD_STATE: DeveloperModState = {
  npcGreetingOverrides: {},
  uiStringOverrides: {},
  phaseGreetingOverrides: {},
  bannerText: '',
  customNpcs: [],
  customVehicles: [],
  customShopItems: [],
  installedMods: [],
  texturePackId: 'default',
  customTextureOverrides: {},
  worldShaderId: 'default',
  shaderSettings: { ...DEFAULT_SHADER_SETTINGS },
  customChassis: [],
  customSkeletalMiis: [],
  miiFlyingEnabled: false,
};

export interface EffectiveModBundle {
  npcGreetingOverrides: Record<string, string>;
  uiStringOverrides: Partial<Record<keyof UiStrings, string>>;
  phaseGreetingOverrides: DeveloperModState['phaseGreetingOverrides'];
  bannerText: string;
  customNpcs: CustomNpcSpec[];
  customNpcDefs: NpcDefinition[];
  customVehicles: CustomVehicleSpec[];
  customShopItems: ShopItem[];
  activeModCount: number;
  bytecodeLogs: Array<{ modName: string; logs: string[] }>;
}

const VALID_UI_STRING_KEYS: ReadonlySet<string> = new Set<keyof UiStrings>([
  'play',
  'miiStudio',
  'settings',
  'expressions',
  'emote',
  'buildings',
  'travel',
  'chatCloud',
  'drop',
  'resume',
  'returnTitle',
  'pausedTitle',
  'music',
  'musicOn',
  'musicOff',
  'language',
  'worldCode',
  'account',
  'livingCountry',
  'nintendoDisclaimer',
  'joinFriend',
  'copy',
  'copied',
]);

export function loadDevModState(): DeveloperModState {
  try {
    const raw = localStorage.getItem(DEV_MOD_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DEV_MOD_STATE };
    const parsed = JSON.parse(raw) as Partial<DeveloperModState>;
    return {
      npcGreetingOverrides:
        parsed.npcGreetingOverrides && typeof parsed.npcGreetingOverrides === 'object'
          ? parsed.npcGreetingOverrides
          : {},
      uiStringOverrides:
        parsed.uiStringOverrides && typeof parsed.uiStringOverrides === 'object'
          ? parsed.uiStringOverrides
          : {},
      phaseGreetingOverrides:
        parsed.phaseGreetingOverrides && typeof parsed.phaseGreetingOverrides === 'object'
          ? parsed.phaseGreetingOverrides
          : {},
      bannerText: typeof parsed.bannerText === 'string' ? parsed.bannerText : '',
      customNpcs: Array.isArray(parsed.customNpcs) ? parsed.customNpcs : [],
      customVehicles: Array.isArray(parsed.customVehicles) ? parsed.customVehicles : [],
      customShopItems: Array.isArray(parsed.customShopItems) ? parsed.customShopItems : [],
      installedMods: Array.isArray(parsed.installedMods) ? parsed.installedMods : [],
      texturePackId: isValidTexturePackId(parsed.texturePackId) ? parsed.texturePackId : 'default',
      customTextureOverrides: sanitizeCustomTextureOverrides(parsed.customTextureOverrides),
      worldShaderId: isValidWorldShaderId(parsed.worldShaderId) ? parsed.worldShaderId : 'default',
      shaderSettings: sanitizeShaderSettings(parsed.shaderSettings),
      customChassis: sanitizeChassisList(parsed.customChassis),
      customSkeletalMiis: sanitizeSkeletalMiiList(parsed.customSkeletalMiis),
      miiFlyingEnabled: Boolean(parsed.miiFlyingEnabled),
    };
  } catch {
    return { ...DEFAULT_DEV_MOD_STATE };
  }
}

export function saveDevModState(state: DeveloperModState): void {
  try {
    localStorage.setItem(DEV_MOD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded — ignore safely
  }
}

export function parsedArchiveToInstalledMod(parsed: ParsedMljArchive): InstalledMljMod {
  return {
    id: parsed.metadata.id,
    fileName: parsed.fileName,
    sizeBytes: parsed.sizeBytes,
    enabled: true,
    installedAt: new Date().toISOString(),
    rawFormat: parsed.rawFormat,
    metadata: parsed.metadata,
    iconDataUrl: parsed.iconDataUrl,
    iconPath: parsed.iconPath,
    dialogs: parsed.dialogs,
    npcs: parsed.npcs,
    vehicles: parsed.vehicles,
    shopItems: parsed.shopItems,
    bytecodeBase64: parsed.bytecodeBase64,
    bytecodeSummary: parsed.bytecode
      ? {
          version: parsed.bytecode.version,
          instructionCount: parsed.bytecode.instructions.length,
          constantCount: parsed.bytecode.constants.length,
          rawByteLength: parsed.bytecode.rawByteLength,
          logs: parsed.bytecodeResult?.logs ?? [],
        }
      : null,
    entries: parsed.entries,
  };
}

export function decodeInstalledModBytecode(mod: InstalledMljMod): {
  program: MlbcProgram | null;
  error?: string;
} {
  if (!mod.bytecodeBase64) return { program: null };
  try {
    const bytes = base64ToBytes(mod.bytecodeBase64);
    return { program: decodeMljBytecode(bytes) };
  } catch (err) {
    return { program: null, error: err instanceof Error ? err.message : 'Invalid bytecode' };
  }
}

export function toNpcDefinition(spec: CustomNpcSpec): NpcDefinition {
  const preset = MII_PRESETS[Math.abs(spec.presetIndex ?? 0) % MII_PRESETS.length] ?? MII_PRESETS[0];
  return {
    id: spec.id,
    name: spec.name,
    role: spec.role,
    country: spec.country ?? 'Bangladesh',
    zone: 'plaza',
    x: spec.x,
    z: spec.z,
    yaw: spec.yaw ?? 0,
    miiStoreData: spec.miiStoreData || preset.storeData,
    shirtColor: spec.shirtColor,
    pantsColor: spec.pantsColor,
    accessoryId: spec.accessoryId ?? 'none',
    defaultExpression: spec.defaultExpression ?? 1,
    randomWander: spec.randomWander ?? false,
    wanderRadius: spec.wanderRadius ?? 6,
    greeting: spec.greeting,
    isKid: spec.isKid ?? false,
    scale: spec.scale ?? 1,
  };
}

/**
 * Merges enabled .mlj archive mods (data + safe bytecode outputs) and direct
 * Developer Tools overrides into one deterministic runtime bundle.
 * Priority: direct Developer Tools edits > later enabled mods > earlier enabled mods > base game.
 */
export function computeEffectiveModBundle(
  state: DeveloperModState,
  bytecodeOutputsByModId?: Record<string, MlbcExecutionResult>,
): EffectiveModBundle {
  const npcGreetingOverrides: Record<string, string> = {};
  const uiStringOverrides: Partial<Record<keyof UiStrings, string>> = {};
  const phaseGreetingOverrides: DeveloperModState['phaseGreetingOverrides'] = {};
  let bannerText = '';

  const npcMap = new Map<string, CustomNpcSpec>();
  const vehicleMap = new Map<string, CustomVehicleSpec>();
  const shopMap = new Map<string, ShopItem>();
  const bytecodeLogs: Array<{ modName: string; logs: string[] }> = [];
  let activeModCount = 0;

  for (const mod of state.installedMods) {
    if (!mod.enabled) continue;
    activeModCount++;

    if (mod.dialogs.npcGreetings) {
      for (const [k, v] of Object.entries(mod.dialogs.npcGreetings)) {
        npcGreetingOverrides[k] = v;
      }
    }
    if (mod.dialogs.uiStrings) {
      for (const [k, v] of Object.entries(mod.dialogs.uiStrings)) {
        if (VALID_UI_STRING_KEYS.has(k)) {
          uiStringOverrides[k as keyof UiStrings] = v;
        }
      }
    }
    if (mod.dialogs.phaseGreetings) {
      Object.assign(phaseGreetingOverrides, mod.dialogs.phaseGreetings);
    }
    if (mod.dialogs.bannerText) {
      bannerText = mod.dialogs.bannerText;
    }

    for (const npc of mod.npcs) {
      npcMap.set(npc.id, { ...npc, sourceModId: mod.id });
    }
    for (const veh of mod.vehicles) {
      vehicleMap.set(veh.id, { ...veh, sourceModId: mod.id });
    }
    for (const item of mod.shopItems) {
      shopMap.set(item.id, { ...item });
    }

    const bcRes = bytecodeOutputsByModId?.[mod.id];
    if (bcRes && bcRes.ok) {
      for (const [k, v] of Object.entries(bcRes.dialogs)) {
        npcGreetingOverrides[k] = v;
      }
      for (const [k, v] of Object.entries(bcRes.uiStrings)) {
        if (VALID_UI_STRING_KEYS.has(k)) {
          uiStringOverrides[k as keyof UiStrings] = v;
        }
      }
      for (const npc of bcRes.npcs) {
        npcMap.set(npc.id, { ...npc, sourceModId: mod.id });
      }
      for (const veh of bcRes.vehicles) {
        vehicleMap.set(veh.id, { ...veh, sourceModId: mod.id });
      }
      if (bcRes.bannerText) {
        bannerText = bcRes.bannerText;
      }
      if (bcRes.logs.length > 0) {
        bytecodeLogs.push({ modName: mod.metadata.name, logs: bcRes.logs });
      }
    } else if (mod.bytecodeSummary && mod.bytecodeSummary.logs.length > 0) {
      bytecodeLogs.push({ modName: mod.metadata.name, logs: mod.bytecodeSummary.logs });
    }
  }

  // Apply direct Developer Tools edits last (highest priority)
  for (const npc of state.customNpcs) {
    npcMap.set(npc.id, npc);
  }
  for (const veh of state.customVehicles) {
    vehicleMap.set(veh.id, veh);
  }
  for (const item of state.customShopItems) {
    shopMap.set(item.id, item);
  }

  for (const [k, v] of Object.entries(state.npcGreetingOverrides)) {
    if (typeof v === 'string' && v.trim().length > 0) {
      npcGreetingOverrides[k] = v;
    }
  }
  for (const [k, v] of Object.entries(state.uiStringOverrides)) {
    if (VALID_UI_STRING_KEYS.has(k) && typeof v === 'string' && v.trim().length > 0) {
      uiStringOverrides[k as keyof UiStrings] = v;
    }
  }
  Object.assign(phaseGreetingOverrides, state.phaseGreetingOverrides);
  if (state.bannerText.trim().length > 0) {
    bannerText = state.bannerText.trim();
  }

  const customNpcs = Array.from(npcMap.values());
  const customNpcDefs = customNpcs.map(toNpcDefinition);

  return {
    npcGreetingOverrides,
    uiStringOverrides,
    phaseGreetingOverrides,
    bannerText,
    customNpcs,
    customNpcDefs,
    customVehicles: Array.from(vehicleMap.values()),
    customShopItems: Array.from(shopMap.values()),
    activeModCount,
    bytecodeLogs,
  };
}

export function resolveEffectiveNpcGreeting(
  npcId: string,
  defaultGreeting: string,
  overrides: Record<string, string>,
): string {
  return overrides[npcId]?.trim() ? overrides[npcId] : defaultGreeting;
}

export function resolveEffectiveUiStrings(
  base: UiStrings,
  overrides: Partial<Record<keyof UiStrings, string>>,
): UiStrings {
  const merged = { ...base };
  for (const [k, v] of Object.entries(overrides)) {
    if (VALID_UI_STRING_KEYS.has(k) && typeof v === 'string' && v.trim().length > 0) {
      merged[k as keyof UiStrings] = v;
    }
  }
  return merged;
}

export function getAllEffectiveNpcs(bundle: EffectiveModBundle): NpcDefinition[] {
  const overriddenBase = NPCS.map((n) => ({
    ...n,
    greeting: resolveEffectiveNpcGreeting(n.id, n.greeting, bundle.npcGreetingOverrides),
  }));
  return [
    ...overriddenBase,
    ...bundle.customNpcDefs.map((n) => ({
      ...n,
      greeting: resolveEffectiveNpcGreeting(n.id, n.greeting, bundle.npcGreetingOverrides),
    })),
  ];
}

export function upsertInstalledMod(
  state: DeveloperModState,
  mod: InstalledMljMod,
): DeveloperModState {
  const idx = state.installedMods.findIndex((m) => m.id === mod.id);
  const next =
    idx >= 0
      ? state.installedMods.map((m, i) => (i === idx ? mod : m))
      : [mod, ...state.installedMods];
  return { ...state, installedMods: next };
}
