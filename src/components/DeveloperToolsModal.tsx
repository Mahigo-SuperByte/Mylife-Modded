import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Wrench,
  Upload,
  Download,
  Package,
  MessageSquare,
  Users,
  Car,
  ShoppingBag,
  Cpu,
  Trash2,
  RotateCcw,
  Check,
  Play,
  Plus,
  FileArchive,
  Eye,
  EyeOff,
  Search,
  Layers,
  Sparkles,
  Bone,
  Feather,
} from 'lucide-react';
import {
  ALLOWED_VEHICLE_KINDS,
  GAME_DISPLAY_NAME,
  MLBC_OPCODES,
  MOD_PROVIDER_NAME,
  buildDefaultModIconSvg,
  bytesToHex,
  createSampleMljArchive,
  disassembleMljBytecode,
  decodeMljBytecode,
  encodeMljBytecode,
  executeMljBytecode,
  packMljArchive,
  sanitizeSafeId,
  unpackMljArchive,
  type CustomNpcSpec,
  type CustomShopItemSpec,
  type CustomVehicleSpec,
  type MlbcInstruction,
  type MlbcOpcode,
} from '../game/mljArchive';
import {
  decodeInstalledModBytecode,
  parsedArchiveToInstalledMod,
  upsertInstalledMod,
  type DeveloperModState,
  type EffectiveModBundle,
  type InstalledMljMod,
} from '../game/modManager';
import { getUiStrings, type UiStrings } from '../game/i18n';
import { NPCS } from '../game/worldData';
import type { AccessoryId, StoreBuildingId } from '../game/types';
import { MII_PRESETS } from '../game/miiUtils';
import { switchAudio } from '../audio/switchAudio';
import { MOD_CREATOR_CREDIT } from '../game/visualPacks';
import { TexturePacksTab, WorldShadersTab } from './VisualPacksTabs';
import { ChassisCreatorTab } from './ChassisCreatorTab';
import { SkeletalMiiTab } from './SkeletalMiiTab';

export type DevToolsTab =
  | 'mods'
  | 'textures'
  | 'shaders'
  | 'chassis'
  | 'glb-mii'
  | 'dialogs'
  | 'npcs'
  | 'vehicles'
  | 'shop'
  | 'bytecode';

interface DeveloperToolsModalProps {
  open: boolean;
  devState: DeveloperModState;
  bundle: EffectiveModBundle;
  language: string;
  onChangeDevState: (next: DeveloperModState) => void;
  onNotify: (message: string) => void;
  onClose: () => void;
}

const EDITABLE_UI_KEYS: Array<{ key: keyof UiStrings; label: string }> = [
  { key: 'play', label: 'Start World Button' },
  { key: 'miiStudio', label: 'Mii Studio Button' },
  { key: 'devTools', label: 'Developer Tools Button' },
  { key: 'settings', label: 'Settings Label' },
  { key: 'buildings', label: 'Buildings & Shops Label' },
  { key: 'travel', label: 'Travel Button Label' },
  { key: 'pausedTitle', label: 'Pause Menu Title' },
  { key: 'resume', label: 'Resume Button' },
  { key: 'returnTitle', label: 'Return to Title Button' },
  { key: 'nintendoDisclaimer', label: 'Footer Disclaimer' },
];

const SHOP_BUILDING_IDS: Array<{ id: StoreBuildingId; label: string }> = [
  { id: 'shwapno', label: 'Shwapno Food Mart' },
  { id: 'artisan', label: 'Artisan Fashion' },
  { id: 'kfc', label: 'KFC Diner' },
  { id: 'cafe_amazon', label: 'Café Amazon' },
  { id: 'bigc', label: 'BigC Superstore' },
  { id: 'muji', label: 'Muji Stationery' },
  { id: 'bakery', label: 'Bakery' },
  { id: 'bengali_store', label: 'Bangabazar' },
  { id: 'tech_hub', label: 'Mahigo Tech Hub' },
];

function triggerBinaryDownload(fileName: string, bytes: Uint8Array, mime = 'application/octet-stream') {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const DeveloperToolsModal: React.FC<DeveloperToolsModalProps> = ({
  open,
  devState,
  bundle,
  language,
  onChangeDevState,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<DevToolsTab>('mods');
  const [importError, setImportError] = useState<string | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [inspectModId, setInspectModId] = useState<string | null>(null);
  const [dialogSearch, setDialogSearch] = useState('');
  const [exportName, setExportName] = useState('My MLJoshua Mod');
  const [exportAuthor, setExportAuthor] = useState(MOD_PROVIDER_NAME);
  const [exportVersion, setExportVersion] = useState('1.0.0');
  const [exportDesc, setExportDesc] = useState(
    'Custom dialog overrides, NPCs, and vehicles exported from Mahigo MyLife Modded.',
  );

  // Add NPC form
  const [npcName, setNpcName] = useState('');
  const [npcRole, setNpcRole] = useState('Custom Citizen');
  const [npcCountry, setNpcCountry] = useState('Bangladesh');
  const [npcGreeting, setNpcGreeting] = useState('');
  const [npcX, setNpcX] = useState('6');
  const [npcZ, setNpcZ] = useState('12');
  const [npcShirt, setNpcShirt] = useState('#7c3aed');
  const [npcPants, setNpcPants] = useState('#1e293b');
  const [npcAccessory, setNpcAccessory] = useState<AccessoryId>('cap');
  const [npcPreset, setNpcPreset] = useState(0);
  const [npcWander, setNpcWander] = useState(true);
  const [npcError, setNpcError] = useState<string | null>(null);

  // Add Vehicle form
  const [vehName, setVehName] = useState('');
  const [vehKind, setVehKind] = useState<(typeof ALLOWED_VEHICLE_KINDS)[number]>('car');
  const [vehPrimary, setVehPrimary] = useState('#7c3aed');
  const [vehAccent, setVehAccent] = useState('#fde047');
  const [vehSpeed, setVehSpeed] = useState('0.025');
  const [vehProgress, setVehProgress] = useState('0.10');
  const [vehDesc, setVehDesc] = useState('');
  const [vehError, setVehError] = useState<string | null>(null);

  // Add Shop Item form
  const [itemName, setItemName] = useState('');
  const [itemBuilding, setItemBuilding] = useState<StoreBuildingId>('shwapno');
  const [itemPrice, setItemPrice] = useState('25');
  const [itemDesc, setItemDesc] = useState('');
  const [itemError, setItemError] = useState<string | null>(null);

  // Bytecode composer
  const [bcOp, setBcOp] = useState<MlbcOpcode>(MLBC_OPCODES.SET_DIALOG);
  const [bcArgA, setBcArgA] = useState('npc-guide');
  const [bcArgB, setBcArgB] = useState('Hello from safe MLBC bytecode!');
  const [bcQueue, setBcQueue] = useState<MlbcInstruction[]>([
    { op: MLBC_OPCODES.LOG, argA: 'MLJoshua-Mods bytecode session ready' },
  ]);
  const [bcRunOutput, setBcRunOutput] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        switchAudio.playUiBack();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const baseUiStrings = useMemo(() => getUiStrings(language), [language]);

  const filteredNpcs = useMemo(() => {
    const q = dialogSearch.trim().toLowerCase();
    const list = [...NPCS, ...devState.customNpcs];
    if (!q) return list;
    return list.filter(
      (n) =>
        n.name.toLowerCase().includes(q) ||
        n.id.toLowerCase().includes(q) ||
        n.role.toLowerCase().includes(q),
    );
  }, [dialogSearch, devState.customNpcs]);

  const inspectedMod = useMemo<InstalledMljMod | null>(
    () => devState.installedMods.find((m) => m.id === inspectModId) ?? null,
    [devState.installedMods, inspectModId],
  );

  const compiledComposer = useMemo(() => {
    try {
      const full: MlbcInstruction[] = [...bcQueue, { op: MLBC_OPCODES.HALT }];
      const bytes = encodeMljBytecode(full);
      const program = decodeMljBytecode(bytes);
      return {
        bytes,
        hex: bytesToHex(bytes, 160),
        asm: disassembleMljBytecode(program),
        program,
        error: null as string | null,
      };
    } catch (err) {
      return {
        bytes: null,
        hex: '',
        asm: '',
        program: null,
        error: err instanceof Error ? err.message : 'Compile failed',
      };
    }
  }, [bcQueue]);

  if (!open) return null;

  const handleImportBytes = async (fileName: string, bytes: Uint8Array) => {
    setImportError(null);
    setImportBusy(true);
    try {
      const parsed = await unpackMljArchive(fileName, bytes);
      const mod = parsedArchiveToInstalledMod(parsed);
      const next = upsertInstalledMod(devState, mod);
      onChangeDevState(next);
      setInspectModId(mod.id);
      switchAudio.playPurchaseFanfare();
      onNotify(
        `Imported ${mod.metadata.name} v${mod.metadata.version} (${mod.entries.length} entries, ${mod.npcs.length} NPCs, ${mod.vehicles.length} vehicles)`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not parse .mlj archive.';
      setImportError(msg);
      switchAudio.playUiBack();
    } finally {
      setImportBusy(false);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    const ab = await file.arrayBuffer();
    await handleImportBytes(file.name, new Uint8Array(ab));
  };

  const handleLoadStarterPack = async () => {
    const sample = createSampleMljArchive();
    await handleImportBytes(sample.fileName, sample.bytes);
  };

  const handleExportWorkspace = () => {
    const safeId = sanitizeSafeId(exportName, 'mlj-workspace');
    const instructions: MlbcInstruction[] = [
      { op: MLBC_OPCODES.LOG, argA: `Exported from ${GAME_DISPLAY_NAME} Developer Tools` },
    ];
    if (devState.bannerText.trim()) {
      instructions.push({ op: MLBC_OPCODES.SET_BANNER, argA: devState.bannerText.trim() });
    }
    for (const [k, v] of Object.entries(devState.npcGreetingOverrides)) {
      if (v.trim()) {
        instructions.push({ op: MLBC_OPCODES.SET_DIALOG, argA: k, argB: v.trim() });
      }
    }
    instructions.push(...bcQueue);
    instructions.push({ op: MLBC_OPCODES.HALT });

    const bytes = packMljArchive({
      metadata: {
        id: safeId,
        name: exportName.trim() || 'My MLJoshua Mod',
        version: exportVersion.trim() || '1.0.0',
        author: exportAuthor.trim() || MOD_PROVIDER_NAME,
        provider: MOD_PROVIDER_NAME,
        description: exportDesc.trim(),
      },
      iconSvg: buildDefaultModIconSvg('#7c3aed', (exportName || 'MLJ').slice(0, 3)),
      dialogs: {
        npcGreetings: devState.npcGreetingOverrides,
        uiStrings: devState.uiStringOverrides as Record<string, string>,
        phaseGreetings: devState.phaseGreetingOverrides,
        bannerText: devState.bannerText.trim() || undefined,
      },
      npcs: devState.customNpcs,
      vehicles: devState.customVehicles,
      shopItems: devState.customShopItems,
      bytecodeInstructions: instructions.slice(0, 250),
    });

    const outName = `${safeId}.mlj`;
    triggerBinaryDownload(outName, bytes);
    switchAudio.playInteractChime();
    onNotify(`Exported ${outName} (${bytes.length} bytes)`);
  };

  const handleAddNpc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!npcName.trim()) {
      setNpcError('NPC name is required.');
      return;
    }
    if (!npcGreeting.trim()) {
      setNpcError('Greeting dialog text is required.');
      return;
    }
    setNpcError(null);
    const xNum = Number(npcX);
    const zNum = Number(npcZ);
    const newNpc: CustomNpcSpec = {
      id: sanitizeSafeId(`npc-${npcName}-${Date.now().toString(36).slice(-3)}`, 'npc-custom'),
      name: npcName.trim().slice(0, 48),
      role: npcRole.trim().slice(0, 64) || 'Custom Citizen',
      country: npcCountry.trim().slice(0, 40) || 'Bangladesh',
      zone: 'plaza',
      x: Number.isFinite(xNum) ? Math.max(-72, Math.min(72, xNum)) : 6,
      z: Number.isFinite(zNum) ? Math.max(-72, Math.min(72, zNum)) : 12,
      yaw: 0,
      shirtColor: npcShirt,
      pantsColor: npcPants,
      accessoryId: npcAccessory,
      defaultExpression: 1,
      randomWander: npcWander,
      wanderRadius: 7,
      greeting: npcGreeting.trim().slice(0, 400),
      presetIndex: npcPreset,
    };
    onChangeDevState({
      ...devState,
      customNpcs: [newNpc, ...devState.customNpcs],
    });
    setNpcName('');
    setNpcGreeting('');
    switchAudio.playInteractChime();
    onNotify(`Added custom NPC "${newNpc.name}" to the Plaza!`);
  };

  const handleAddVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehName.trim()) {
      setVehError('Vehicle name is required.');
      return;
    }
    setVehError(null);
    const speedNum = Number(vehSpeed);
    const progNum = Number(vehProgress);
    const newVeh: CustomVehicleSpec = {
      id: sanitizeSafeId(`veh-${vehName}-${Date.now().toString(36).slice(-3)}`, 'veh-custom'),
      name: vehName.trim().slice(0, 60),
      kind: vehKind,
      primaryColor: vehPrimary,
      accentColor: vehAccent,
      speed: Number.isFinite(speedNum) ? Math.max(0.005, Math.min(0.08, speedNum)) : 0.025,
      progress: Number.isFinite(progNum) ? ((progNum % 1) + 1) % 1 : 0.1,
      description: vehDesc.trim().slice(0, 180) || undefined,
    };
    onChangeDevState({
      ...devState,
      customVehicles: [newVeh, ...devState.customVehicles],
    });
    setVehName('');
    setVehDesc('');
    switchAudio.playInteractChime();
    onNotify(`Added custom vehicle "${newVeh.name}" to the Ring Road!`);
  };

  const handleAddShopItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) {
      setItemError('Item name is required.');
      return;
    }
    const priceNum = Number(itemPrice);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setItemError('Enter a valid non-negative coin price.');
      return;
    }
    setItemError(null);
    const newItem: CustomShopItemSpec = {
      id: sanitizeSafeId(`item-${itemName}-${Date.now().toString(36).slice(-3)}`, 'item-custom'),
      buildingId: itemBuilding,
      name: itemName.trim().slice(0, 60),
      price: Math.min(5000, Math.round(priceNum)),
      category: 'food',
      description: itemDesc.trim().slice(0, 180) || 'Custom item added via MLJoshua-Mods.',
    };
    onChangeDevState({
      ...devState,
      customShopItems: [newItem, ...devState.customShopItems],
    });
    setItemName('');
    setItemDesc('');
    switchAudio.playInteractChime();
    onNotify(`Added custom shop item "${newItem.name}"!`);
  };

  const handleRunComposerBytecode = () => {
    if (!compiledComposer.program) {
      setBcRunOutput(`Error: ${compiledComposer.error ?? 'Cannot compile bytecode'}`);
      return;
    }
    const res = executeMljBytecode(compiledComposer.program, 'dev-composer');
    if (!res.ok) {
      setBcRunOutput(`Halted with error: ${res.error}`);
      return;
    }
    onChangeDevState({
      ...devState,
      npcGreetingOverrides: { ...devState.npcGreetingOverrides, ...res.dialogs },
      uiStringOverrides: { ...devState.uiStringOverrides, ...(res.uiStrings as Partial<Record<keyof UiStrings, string>>) },
      bannerText: res.bannerText ?? devState.bannerText,
    });
    setBcRunOutput(`Executed ${res.executedCount} instruction(s):\n${res.logs.join('\n')}`);
    switchAudio.playPurchaseFanfare();
    onNotify(`Ran safe MLBC bytecode (${res.executedCount} ops)`);
  };

  const tabs: Array<{ id: DevToolsTab; label: string; icon: React.ReactNode }> = [
    { id: 'mods', label: '.mlj Mods', icon: <Package className="w-4 h-4" /> },
    { id: 'textures', label: 'Texture Packs', icon: <Layers className="w-4 h-4" /> },
    { id: 'shaders', label: 'World Shaders', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'chassis', label: 'Chassis Creator', icon: <Car className="w-4 h-4" /> },
    { id: 'glb-mii', label: 'GLB Mii Rig', icon: <Bone className="w-4 h-4" /> },
    { id: 'dialogs', label: 'Dialogs', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'npcs', label: 'NPCs', icon: <Users className="w-4 h-4" /> },
    { id: 'vehicles', label: 'Vehicles', icon: <Car className="w-4 h-4" /> },
    { id: 'shop', label: 'Shop', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'bytecode', label: 'Bytecode', icon: <Cpu className="w-4 h-4" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          switchAudio.playUiBack();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Developer Tools"
        data-testid="dev-tools-dialog"
        className="w-full max-w-5xl bg-slate-900 text-slate-100 rounded-2xl border border-violet-400/35 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-violet-950 via-slate-900 to-slate-900 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-violet-600/30 border border-violet-400/45 flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5 text-violet-200" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                Developer Tools
              </h2>
              <p className="text-xs text-slate-300 truncate">
                {GAME_DISPLAY_NAME} · {MOD_CREATOR_CREDIT} · {bundle.activeModCount} active .mlj · {bundle.customNpcs.length} NPCs · {bundle.customVehicles.length} vehicles
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="mii-flying-toggle"
              aria-pressed={devState.miiFlyingEnabled}
              onClick={() => {
                const next = !devState.miiFlyingEnabled;
                switchAudio.playUiClick();
                onChangeDevState({ ...devState, miiFlyingEnabled: next });
                onNotify(
                  next
                    ? 'Mii Flying ENABLED — Press Space twice in-game to fly!'
                    : 'Mii Flying disabled',
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap ${
                devState.miiFlyingEnabled
                  ? 'bg-sky-500 border-sky-300 text-slate-950 shadow'
                  : 'bg-slate-800 border-white/15 text-slate-200 hover:bg-slate-700'
              }`}
              title="Enable Minecraft-style double-space flying for your Mii"
            >
              <Feather className="w-3.5 h-3.5" />
              <span>Mii Flying: {devState.miiFlyingEnabled ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              aria-label="Close Developer Tools"
              data-testid="dev-tools-close-btn"
              onClick={() => {
                switchAudio.playUiBack();
                onClose();
              }}
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Developer Tools sections"
          className="px-4 py-2.5 bg-slate-950/70 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto"
        >
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`dev-tab-${t.id}`}
                onClick={() => {
                  switchAudio.playUiClick();
                  setTab(t.id);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto mahigo-scroll p-5 space-y-5">
          {/* ── TEXTURE PACKS TAB ─────────────────────────────────────────── */}
          {tab === 'textures' && (
            <TexturePacksTab
              devState={devState}
              onChangeDevState={onChangeDevState}
              onNotify={onNotify}
            />
          )}

          {/* ── WORLD SHADERS TAB ─────────────────────────────────────────── */}
          {tab === 'shaders' && (
            <WorldShadersTab
              devState={devState}
              onChangeDevState={onChangeDevState}
              onNotify={onNotify}
            />
          )}

          {/* ── CHASSIS CREATOR TAB ───────────────────────────────────────── */}
          {tab === 'chassis' && (
            <ChassisCreatorTab
              devState={devState}
              onChangeDevState={onChangeDevState}
              onNotify={onNotify}
            />
          )}

          {/* ── GLB SKELETAL MII IMPORTER TAB ─────────────────────────────── */}
          {tab === 'glb-mii' && (
            <SkeletalMiiTab
              devState={devState}
              onChangeDevState={onChangeDevState}
              onNotify={onNotify}
            />
          )}

          {/* ── TAB 1: .mlj MOD ARCHIVES ──────────────────────────────────── */}
          {tab === 'mods' && (
            <div className="space-y-5">
              {/* Dropzone & Import */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  void handleFileSelected(file);
                }}
                className={`p-5 rounded-xl border-2 border-dashed transition-colors ${
                  isDragging
                    ? 'border-violet-400 bg-violet-950/40'
                    : 'border-slate-700 bg-slate-950/50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mlj,.zip,.json"
                  className="hidden"
                  data-testid="mlj-file-input"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void handleFileSelected(f);
                  }}
                />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <FileArchive className="w-4 h-4 text-violet-300" />
                      <span>Import MLJoshua-Mods Archive (.mlj)</span>
                    </div>
                    <p className="text-xs text-slate-400 max-w-xl">
                      Drop or choose a <span className="font-mono text-slate-200">.mlj</span> archive containing{' '}
                      <span className="font-mono text-slate-200">metadata.json</span>,{' '}
                      <span className="font-mono text-slate-200">icon.svg/png</span>,{' '}
                      <span className="font-mono text-slate-200">data/*.json</span>, and safe{' '}
                      <span className="font-mono text-slate-200">bytecode/mod.mlbc</span>.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={importBusy}
                      data-testid="import-mlj-btn"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold whitespace-nowrap disabled:opacity-50"
                    >
                      <Upload className="w-4 h-4" />
                      <span>{importBusy ? 'Reading...' : 'Import .mlj File'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={importBusy}
                      data-testid="load-sample-mlj-btn"
                      onClick={() => void handleLoadStarterPack()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 text-xs font-semibold whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4 text-amber-300" />
                      <span>Load Starter .mlj</span>
                    </button>
                  </div>
                </div>
                {importError && (
                  <p role="alert" className="mt-3 text-xs font-medium text-rose-300">
                    {importError}
                  </p>
                )}
              </div>

              {/* Installed Mods List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    Installed .mlj Archives ({devState.installedMods.length})
                  </h3>
                  {devState.installedMods.length > 0 && (
                    <span className="text-xs text-slate-400 tabular-nums">
                      {bundle.activeModCount} enabled
                    </span>
                  )}
                </div>

                {devState.installedMods.length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-950/40 border border-slate-800 text-center space-y-1">
                    <p className="text-sm font-semibold text-slate-300">No .mlj mods imported yet</p>
                    <p className="text-xs text-slate-500">
                      Import a .mlj file above or click "Load Starter .mlj" to try an official MLJoshua-Mods package.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {devState.installedMods.map((mod) => {
                      const isInspected = inspectModId === mod.id;
                      return (
                        <div
                          key={mod.id}
                          data-testid={`installed-mod-${mod.id}`}
                          className={`p-4 rounded-xl border transition-colors ${
                            mod.enabled
                              ? 'bg-slate-800/80 border-violet-400/35'
                              : 'bg-slate-950/60 border-slate-800 opacity-75'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                              {mod.iconDataUrl ? (
                                <img
                                  src={mod.iconDataUrl}
                                  alt={`${mod.metadata.name} icon`}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Package className="w-6 h-6 text-violet-300" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <h4 className="text-sm font-bold text-white truncate">
                                  {mod.metadata.name}
                                </h4>
                                <span className="text-xs font-mono-num text-slate-400 shrink-0">
                                  v{mod.metadata.version}
                                </span>
                              </div>
                              <p className="text-xs text-violet-300/90 truncate">
                                {mod.metadata.provider} · {mod.metadata.author}
                              </p>
                              <p className="text-xs text-slate-300 mt-1 line-clamp-2">
                                {mod.metadata.description || 'No description provided.'}
                              </p>
                              <div className="mt-2 text-[11px] text-slate-400 tabular-nums">
                                {mod.entries.length} entries · {mod.npcs.length} NPCs · {mod.vehicles.length} vehicles · {mod.bytecodeSummary ? `${mod.bytecodeSummary.instructionCount} ops` : 'no bytecode'}
                              </div>
                            </div>
                          </div>
                          <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  switchAudio.playUiClick();
                                  onChangeDevState({
                                    ...devState,
                                    installedMods: devState.installedMods.map((m) =>
                                      m.id === mod.id ? { ...m, enabled: !m.enabled } : m,
                                    ),
                                  });
                                }}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                                  mod.enabled
                                    ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white'
                                    : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                                }`}
                              >
                                {mod.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                <span>{mod.enabled ? 'Enabled' : 'Disabled'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  switchAudio.playUiClick();
                                  setInspectModId(isInspected ? null : mod.id);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-semibold"
                              >
                                {isInspected ? 'Hide Files' : 'Inspect Archive'}
                              </button>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${mod.metadata.name}`}
                              onClick={() => {
                                switchAudio.playUiBack();
                                onChangeDevState({
                                  ...devState,
                                  installedMods: devState.installedMods.filter((m) => m.id !== mod.id),
                                });
                                if (inspectModId === mod.id) setInspectModId(null);
                                onNotify(`Removed mod "${mod.metadata.name}"`);
                              }}
                              className="p-1.5 rounded-lg text-rose-300 hover:text-rose-200 hover:bg-rose-950/60"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Archive Entry Inspector */}
              {inspectedMod && (
                <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-white">
                      Archive Contents: {inspectedMod.fileName}
                    </h4>
                    <span className="text-xs font-mono-num text-slate-400">
                      {inspectedMod.sizeBytes} bytes · {inspectedMod.rawFormat}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-slate-400 border-b border-slate-800">
                          <th className="py-1.5 pr-4 font-semibold">Path</th>
                          <th className="py-1.5 pr-4 font-semibold">Section</th>
                          <th className="py-1.5 pr-4 font-semibold text-right">Size</th>
                          <th className="py-1.5 font-semibold text-right">CRC32</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inspectedMod.entries.map((entry) => (
                          <tr key={entry.path} className="border-b border-slate-800/60 text-slate-200">
                            <td className="py-1.5 pr-4 font-mono">{entry.path}</td>
                            <td className="py-1.5 pr-4 capitalize text-violet-300">{entry.category}</td>
                            <td className="py-1.5 pr-4 text-right font-mono-num">{entry.size} B</td>
                            <td className="py-1.5 text-right font-mono-num text-slate-400">{entry.crc32}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Export Current Workspace as .mlj */}
              <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 space-y-3">
                <h3 className="text-sm font-bold text-white">Export Workspace as .mlj Archive</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Mod Name</label>
                    <input
                      type="text"
                      value={exportName}
                      onChange={(e) => setExportName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Author</label>
                    <input
                      type="text"
                      value={exportAuthor}
                      onChange={(e) => setExportAuthor(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Version</label>
                    <input
                      type="text"
                      value={exportVersion}
                      onChange={(e) => setExportVersion(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Description</label>
                  <input
                    type="text"
                    value={exportDesc}
                    onChange={(e) => setExportDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">
                    Bundles metadata.json, icon.svg, data/*.json &amp; bytecode/mod.mlbc
                  </span>
                  <button
                    type="button"
                    data-testid="export-mlj-btn"
                    onClick={handleExportWorkspace}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download .mlj Archive</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 2: DIALOG STRINGS ──────────────────────────────────────── */}
          {tab === 'dialogs' && (
            <div className="space-y-5">
              {/* Banner text */}
              <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2">
                <label htmlFor="dev-banner-input" className="block text-sm font-bold text-white">
                  Title Screen Mod Banner Text
                </label>
                <div className="flex gap-2">
                  <input
                    id="dev-banner-input"
                    type="text"
                    placeholder="e.g. MLJoshua-Mods Edition · Custom Plaza Event!"
                    value={devState.bannerText}
                    onChange={(e) =>
                      onChangeDevState({ ...devState, bannerText: e.target.value })
                    }
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-violet-400"
                  />
                  {devState.bannerText && (
                    <button
                      type="button"
                      onClick={() => onChangeDevState({ ...devState, bannerText: '' })}
                      className="px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* UI Strings */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-white">Interface &amp; Title Strings</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {EDITABLE_UI_KEYS.map(({ key, label }) => {
                    const current = devState.uiStringOverrides[key] ?? '';
                    const baseVal = baseUiStrings[key];
                    return (
                      <div key={key} className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-slate-200">{label}</label>
                          {current && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = { ...devState.uiStringOverrides };
                                delete next[key];
                                onChangeDevState({ ...devState, uiStringOverrides: next });
                              }}
                              className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:text-amber-200"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reset</span>
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          data-testid={`ui-string-input-${key}`}
                          placeholder={baseVal}
                          value={current}
                          onChange={(e) =>
                            onChangeDevState({
                              ...devState,
                              uiStringOverrides: {
                                ...devState.uiStringOverrides,
                                [key]: e.target.value,
                              },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* NPC Greeting Strings */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">NPC Dialog Strings</h3>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Filter NPC name or ID..."
                      value={dialogSearch}
                      onChange={(e) => setDialogSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  {filteredNpcs.slice(0, 40).map((npc) => {
                    const directOverride = devState.npcGreetingOverrides[npc.id];
                    const hasModOverride = Boolean(bundle.npcGreetingOverrides[npc.id]);
                    return (
                      <div
                        key={npc.id}
                        className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs">
                            <span className="font-bold text-white">{npc.name}</span>
                            <span className="text-slate-400"> · {npc.role} · </span>
                            <span className="font-mono text-slate-500">{npc.id}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {hasModOverride && (
                              <span className="text-[11px] font-semibold text-violet-300">
                                Modified
                              </span>
                            )}
                            {directOverride && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = { ...devState.npcGreetingOverrides };
                                  delete next[npc.id];
                                  onChangeDevState({ ...devState, npcGreetingOverrides: next });
                                }}
                                className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:text-amber-200"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Reset</span>
                              </button>
                            )}
                          </div>
                        </div>
                        <textarea
                          rows={2}
                          data-testid={`npc-dialog-input-${npc.id}`}
                          placeholder={npc.greeting}
                          value={directOverride ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            const next = { ...devState.npcGreetingOverrides };
                            if (val) next[npc.id] = val;
                            else delete next[npc.id];
                            onChangeDevState({ ...devState, npcGreetingOverrides: next });
                          }}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400 resize-y"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 3: CUSTOM NPCs ─────────────────────────────────────────── */}
          {tab === 'npcs' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddNpc}
                className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 space-y-3"
              >
                <h3 className="text-sm font-bold text-white">Add New Custom NPC</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">NPC Name *</label>
                    <input
                      type="text"
                      data-testid="new-npc-name"
                      value={npcName}
                      onChange={(e) => setNpcName(e.target.value)}
                      placeholder="e.g. Captain Joshua"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Role / Title</label>
                    <input
                      type="text"
                      value={npcRole}
                      onChange={(e) => setNpcRole(e.target.value)}
                      placeholder="Plaza Guide"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Country</label>
                    <input
                      type="text"
                      value={npcCountry}
                      onChange={(e) => setNpcCountry(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Greeting Dialog Text *</label>
                  <textarea
                    rows={2}
                    data-testid="new-npc-greeting"
                    value={npcGreeting}
                    onChange={(e) => setNpcGreeting(e.target.value)}
                    placeholder="Hello! Welcome to my modded corner of Mahigo Plaza!"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">X Pos</label>
                    <input
                      type="number"
                      step="0.5"
                      value={npcX}
                      onChange={(e) => setNpcX(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Z Pos</label>
                    <input
                      type="number"
                      step="0.5"
                      value={npcZ}
                      onChange={(e) => setNpcZ(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Shirt</label>
                    <input
                      type="color"
                      value={npcShirt}
                      onChange={(e) => setNpcShirt(e.target.value)}
                      className="w-full h-9 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Pants</label>
                    <input
                      type="color"
                      value={npcPants}
                      onChange={(e) => setNpcPants(e.target.value)}
                      className="w-full h-9 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Accessory</label>
                    <select
                      value={npcAccessory}
                      onChange={(e) => setNpcAccessory(e.target.value as AccessoryId)}
                      className="w-full px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                    >
                      <option value="none">None</option>
                      <option value="cap">Cap</option>
                      <option value="headphones">Headphones</option>
                      <option value="crown">Crown</option>
                      <option value="backpack">Backpack</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Mii Face</label>
                    <select
                      value={npcPreset}
                      onChange={(e) => setNpcPreset(Number(e.target.value))}
                      className="w-full px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                    >
                      {MII_PRESETS.slice(0, 6).map((p, idx) => (
                        <option key={p.id} value={idx}>
                          {p.miiName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={npcWander}
                      onChange={(e) => setNpcWander(e.target.checked)}
                      className="rounded border-slate-600"
                    />
                    <span>Wander freely across the plaza</span>
                  </label>
                  <button
                    type="submit"
                    data-testid="add-npc-submit-btn"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add NPC to World</span>
                  </button>
                </div>
                {npcError && (
                  <p role="alert" className="text-xs text-rose-300 font-medium">
                    {npcError}
                  </p>
                )}
              </form>

              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-white">
                  Active Custom NPCs ({bundle.customNpcs.length})
                </h3>
                {bundle.customNpcs.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No custom NPCs added yet. Add one above or import a .mlj archive containing data/npcs.json.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {bundle.customNpcs.map((npc) => {
                      const isDirect = devState.customNpcs.some((c) => c.id === npc.id);
                      return (
                        <div
                          key={npc.id}
                          className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-3 h-3 rounded-sm border border-white/30 shrink-0"
                                style={{ backgroundColor: npc.shirtColor }}
                                aria-hidden="true"
                              />
                              <span className="text-sm font-bold text-white truncate">{npc.name}</span>
                            </div>
                            <div className="text-xs text-slate-400">
                              {npc.role} · ({npc.x}, {npc.z}) · {isDirect ? 'Dev Tools' : `.mlj (${npc.sourceModId})`}
                            </div>
                            <p className="text-xs text-slate-300 mt-1 line-clamp-2">
                              “{npc.greeting}”
                            </p>
                          </div>
                          {isDirect && (
                            <button
                              type="button"
                              aria-label={`Delete NPC ${npc.name}`}
                              onClick={() =>
                                onChangeDevState({
                                  ...devState,
                                  customNpcs: devState.customNpcs.filter((c) => c.id !== npc.id),
                                })
                              }
                              className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-950/60 shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TAB 4: CUSTOM VEHICLES ─────────────────────────────────────── */}
          {tab === 'vehicles' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddVehicle}
                className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 space-y-3"
              >
                <h3 className="text-sm font-bold text-white">Add New Custom Vehicle</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Vehicle Name *</label>
                    <input
                      type="text"
                      data-testid="new-vehicle-name"
                      value={vehName}
                      onChange={(e) => setVehName(e.target.value)}
                      placeholder="e.g. MLJ Hyper Shuttle"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Chassis Type</label>
                    <select
                      value={vehKind}
                      onChange={(e) =>
                        setVehKind(e.target.value as (typeof ALLOWED_VEHICLE_KINDS)[number])
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                    >
                      {ALLOWED_VEHICLE_KINDS.map((k) => (
                        <option key={k} value={k}>
                          {k.replace('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Primary Color</label>
                    <input
                      type="color"
                      value={vehPrimary}
                      onChange={(e) => setVehPrimary(e.target.value)}
                      className="w-full h-9 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Accent Color</label>
                    <input
                      type="color"
                      value={vehAccent}
                      onChange={(e) => setVehAccent(e.target.value)}
                      className="w-full h-9 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Speed (0.01–0.06)</label>
                    <input
                      type="number"
                      step="0.002"
                      min="0.005"
                      max="0.08"
                      value={vehSpeed}
                      onChange={(e) => setVehSpeed(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Start Loop (0–1)</label>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="0.99"
                      value={vehProgress}
                      onChange={(e) => setVehProgress(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-mono-num"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Description (optional)</label>
                  <input
                    type="text"
                    value={vehDesc}
                    onChange={(e) => setVehDesc(e.target.value)}
                    placeholder="Custom rideable Ring Road cruiser"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-violet-400"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    data-testid="add-vehicle-submit-btn"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Vehicle to Ring Road</span>
                  </button>
                </div>
                {vehError && (
                  <p role="alert" className="text-xs text-rose-300 font-medium">
                    {vehError}
                  </p>
                )}
              </form>

              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-white">
                  Active Custom Vehicles ({bundle.customVehicles.length})
                </h3>
                {bundle.customVehicles.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No custom vehicles added yet. Create one above or import a .mlj archive containing data/vehicles.json.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {bundle.customVehicles.map((v) => {
                      const isDirect = devState.customVehicles.some((c) => c.id === v.id);
                      return (
                        <div
                          key={v.id}
                          className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-3.5 h-3.5 rounded-sm border border-white/30 shrink-0"
                                style={{ backgroundColor: v.primaryColor }}
                                aria-hidden="true"
                              />
                              <span className="text-sm font-bold text-white truncate">{v.name}</span>
                            </div>
                            <div className="text-xs text-slate-400 tabular-nums">
                              {v.kind.replace('_', ' ')} · speed {v.speed.toFixed(3)} · {isDirect ? 'Dev Tools' : `.mlj (${v.sourceModId})`}
                            </div>
                          </div>
                          {isDirect && (
                            <button
                              type="button"
                              aria-label={`Delete vehicle ${v.name}`}
                              onClick={() =>
                                onChangeDevState({
                                  ...devState,
                                  customVehicles: devState.customVehicles.filter((c) => c.id !== v.id),
                                })
                              }
                              className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-950/60 shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TAB 5: CUSTOM SHOP ITEMS ───────────────────────────────────── */}
          {tab === 'shop' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddShopItem}
                className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 space-y-3"
              >
                <h3 className="text-sm font-bold text-white">Add Custom Shop Item</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Item Name *</label>
                    <input
                      type="text"
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="e.g. MLJ Cosmic Tea"
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Store</label>
                    <select
                      value={itemBuilding}
                      onChange={(e) => setItemBuilding(e.target.value as StoreBuildingId)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                    >
                      {SHOP_BUILDING_IDS.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Price (MhAC)</label>
                    <input
                      type="number"
                      min="0"
                      max="5000"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-mono-num"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Description</label>
                  <input
                    type="text"
                    value={itemDesc}
                    onChange={(e) => setItemDesc(e.target.value)}
                    placeholder="Limited edition modded drink."
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Shop Item</span>
                  </button>
                </div>
                {itemError && <p role="alert" className="text-xs text-rose-300">{itemError}</p>}
              </form>

              <div className="space-y-2">
                <h3 className="text-sm font-bold text-white">
                  Custom Shop Items ({bundle.customShopItems.length})
                </h3>
                {bundle.customShopItems.length === 0 ? (
                  <p className="text-xs text-slate-400">No custom shop items added yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {bundle.customShopItems.map((it) => {
                      const isDirect = devState.customShopItems.some((c) => c.id === it.id);
                      return (
                        <div
                          key={it.id}
                          className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-2"
                        >
                          <div>
                            <div className="text-sm font-bold text-white">
                              {it.name} · <span className="font-mono-num text-sky-300">{it.price} MhAC</span>
                            </div>
                            <div className="text-xs text-slate-400">
                              Store: {it.buildingId} · {it.description}
                            </div>
                          </div>
                          {isDirect && (
                            <button
                              type="button"
                              aria-label={`Delete item ${it.name}`}
                              onClick={() =>
                                onChangeDevState({
                                  ...devState,
                                  customShopItems: devState.customShopItems.filter((c) => c.id !== it.id),
                                })
                              }
                              className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-950/60"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TAB 6: SAFE MLBC BYTECODE INSPECTOR & COMPOSER ────────────── */}
          {tab === 'bytecode' && (
            <div className="space-y-5">
              {/* Installed mod bytecode disassembly */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white">
                  Installed .mlj Bytecode Inspector (Safe Declarative MLBC VM)
                </h3>
                {devState.installedMods.filter((m) => m.bytecodeBase64).length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No .mlj archives with bytecode/mod.mlbc loaded yet. Load the Starter .mlj pack or compose below.
                  </p>
                ) : (
                  devState.installedMods
                    .filter((m) => m.bytecodeBase64)
                    .map((mod) => {
                      const decoded = decodeInstalledModBytecode(mod);
                      return (
                        <div
                          key={mod.id}
                          className="p-4 rounded-xl bg-slate-950/80 border border-slate-700 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-white">
                              {mod.metadata.name} · bytecode/mod.mlbc
                            </span>
                            {decoded.program && (
                              <span className="text-xs font-mono-num text-violet-300">
                                {decoded.program.rawByteLength} bytes · {decoded.program.instructions.length} ops
                              </span>
                            )}
                          </div>
                          {decoded.error ? (
                            <p className="text-xs text-rose-300">{decoded.error}</p>
                          ) : decoded.program ? (
                            <>
                              <pre className="p-3 rounded-lg bg-slate-900 text-[11px] font-mono text-emerald-300 overflow-x-auto">
                                {disassembleMljBytecode(decoded.program)}
                              </pre>
                              <div className="text-[11px] font-mono text-slate-400 break-all">
                                HEX: {decoded.program.hexPreview}
                              </div>
                            </>
                          ) : null}
                        </div>
                      );
                    })
                )}
              </div>

              {/* Safe Bytecode Composer */}
              <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 space-y-3">
                <h3 className="text-sm font-bold text-white">MLBC Bytecode Composer</h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <select
                    value={bcOp}
                    onChange={(e) => setBcOp(Number(e.target.value) as MlbcOpcode)}
                    className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-mono"
                  >
                    <option value={MLBC_OPCODES.SET_DIALOG}>SET_DIALOG</option>
                    <option value={MLBC_OPCODES.SET_UI_STRING}>SET_UI_STRING</option>
                    <option value={MLBC_OPCODES.SET_BANNER}>SET_BANNER</option>
                    <option value={MLBC_OPCODES.LOG}>LOG</option>
                  </select>
                  <input
                    type="text"
                    value={bcArgA}
                    onChange={(e) => setBcArgA(e.target.value)}
                    placeholder="Arg A (key / message)"
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                  <input
                    type="text"
                    value={bcArgB}
                    onChange={(e) => setBcArgB(e.target.value)}
                    disabled={bcOp === MLBC_OPCODES.LOG || bcOp === MLBC_OPCODES.SET_BANNER}
                    placeholder="Arg B (text value)"
                    className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white disabled:opacity-40"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const ins: MlbcInstruction =
                        bcOp === MLBC_OPCODES.LOG || bcOp === MLBC_OPCODES.SET_BANNER
                          ? { op: bcOp, argA: bcArgA }
                          : { op: bcOp, argA: bcArgA, argB: bcArgB };
                      setBcQueue((prev) => [...prev, ins]);
                    }}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Append Op</span>
                  </button>
                </div>

                {compiledComposer.asm && (
                  <pre className="p-3 rounded-lg bg-slate-950 text-[11px] font-mono text-sky-300 overflow-x-auto">
                    {compiledComposer.asm}
                  </pre>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setBcQueue([])}
                    className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs text-slate-200"
                  >
                    Clear Queue
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!compiledComposer.bytes}
                      onClick={() => {
                        if (compiledComposer.bytes) {
                          triggerBinaryDownload('mod.mlbc', compiledComposer.bytes);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download .mlbc</span>
                    </button>
                    <button
                      type="button"
                      data-testid="run-bytecode-btn"
                      onClick={handleRunComposerBytecode}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Run in Safe VM</span>
                    </button>
                  </div>
                </div>

                {bcRunOutput && (
                  <pre className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-[11px] font-mono text-emerald-200 whitespace-pre-wrap">
                    {bcRunOutput}
                  </pre>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-950/85 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>{MOD_CREATOR_CREDIT} · Changes auto-save locally and apply live to the 3D world</span>
          </div>
          <button
            type="button"
            onClick={() => {
              switchAudio.playUiBack();
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
