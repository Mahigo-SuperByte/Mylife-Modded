import React, { useRef, useState } from 'react';
import {
  Bone,
  Upload,
  Sparkles,
  Trash2,
  Eye,
  EyeOff,
  Download,
  Play,
  Archive,
  FolderUp,
} from 'lucide-react';
import {
  BUILDING_ZONE_OPTIONS,
  MAX_GLB_BYTES,
  MAX_SKELETAL_ZIP_BYTES,
  SKELETAL_MII_POSES,
  deleteGlbBlob,
  formatBytesCompact,
  loadGlbBlob,
  mergeSkeletalMiiLists,
  packSkeletalMiisZip,
  saveGlbBlob,
  unpackSkeletalMiisZip,
  validateGlbHeader,
  type CustomSkeletalMiiSpec,
  type SkeletalMiiAnimationMode,
  type SkeletalMiiBehaviorMode,
  type SkeletalMiiPoseId,
} from '../game/skeletalMiiStore';
import type { WorldZone } from '../game/types';
import {
  generateSampleRiggedMiiGlb,
  parseSkeletalMiiGlb,
} from '../three/skeletalMiiLoader';
import type { DeveloperModState } from '../game/modManager';
import { switchAudio } from '../audio/switchAudio';

interface SkeletalMiiTabProps {
  devState: DeveloperModState;
  onChangeDevState: (next: DeveloperModState) => void;
  onNotify: (message: string) => void;
}

export const SkeletalMiiTab: React.FC<SkeletalMiiTabProps> = ({
  devState,
  onChangeDevState,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const zipFileRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [spawnName, setSpawnName] = useState('Rigged Mii');
  const [spawnZone, setSpawnZone] = useState<WorldZone>('plaza');
  const [spawnX, setSpawnX] = useState(3.5);
  const [spawnZ, setSpawnZ] = useState(6.5);
  const [spawnScale, setSpawnScale] = useState(1.0);
  const [showBonesDefault, setShowBonesDefault] = useState(false);

  const importGlbBuffer = async (buffer: ArrayBuffer, fileName: string, overrideName?: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const check = validateGlbHeader(new Uint8Array(buffer));
      if (!check.ok) {
        throw new Error(check.error || 'Invalid GLB binary.');
      }
      const parsed = await parseSkeletalMiiGlb(buffer);
      const id = `skeletal-mii-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const saved = await saveGlbBlob(id, buffer);
      if (!saved) {
        throw new Error('Could not save GLB binary to browser IndexedDB storage.');
      }

      const isSpawnPlaza = spawnZone === 'plaza';
      const buildingLabel =
        BUILDING_ZONE_OPTIONS.find((o) => o.value === spawnZone)?.label ?? spawnZone;
      const spec: CustomSkeletalMiiSpec = {
        id,
        name: (overrideName ?? spawnName).trim() || fileName.replace(/\.glb$/i, ''),
        role: parsed.hasSkeleton ? `Rigged Mii (${parsed.boneCount} bones)` : 'Full-Body GLB Mii',
        greeting: isSpawnPlaza
          ? 'Hey! I am an imported rigged Mii exploring Mahigo Plaza!'
          : `Hey! Welcome to my place inside ${buildingLabel}!`,
        fileName,
        sizeBytes: buffer.byteLength,
        zone: spawnZone,
        x: isSpawnPlaza ? spawnX : 0,
        z: isSpawnPlaza ? spawnZ : 5.0,
        yaw: isSpawnPlaza ? 0 : Math.PI,
        scale: spawnScale,
        animationName: parsed.animationNames[0] ?? '',
        animationMode: 'auto',
        behaviorMode: 'auto',
        pose: 'auto',
        wanderEnabled: true,
        playSpeed: 1.0,
        hasSkeleton: parsed.hasSkeleton,
        boneCount: parsed.boneCount,
        boneNames: parsed.boneNames,
        mappedRoles: parsed.mappedRoles,
        animationNames: parsed.animationNames,
        meshCount: parsed.meshCount,
        showSkeletonHelper: showBonesDefault && parsed.hasSkeleton,
        skeletonHelperExplicit: showBonesDefault,
        createdAt: new Date().toISOString(),
      };

      onChangeDevState({
        ...devState,
        customSkeletalMiis: [spec, ...devState.customSkeletalMiis],
      });
      switchAudio.playPurchaseFanfare();
      onNotify(
        isSpawnPlaza
          ? `Added "${spec.name}" (${parsed.boneCount} bones, ${parsed.mappedRoles.length} mapped limbs, ${parsed.animationNames.length} clips) — wandering Mahigo Plaza!`
          : `Added "${spec.name}" inside ${buildingLabel}!`,
      );
    } catch (err) {
      switchAudio.playUiBack();
      setErrorMsg(err instanceof Error ? err.message : 'Failed to import GLB file.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.glb')) {
      setErrorMsg('Please select a binary .glb model file containing your Mii skeleton.');
      return;
    }
    if (file.size > MAX_GLB_BYTES) {
      setErrorMsg('GLB file is larger than 15 MB.');
      return;
    }
    const buf = await file.arrayBuffer();
    await importGlbBuffer(buf, file.name, file.name.replace(/\.glb$/i, ''));
  };

  const handleGenerateSample = async (downloadOnly = false) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const palette = ['#0284c7', '#7c3aed', '#10b981', '#f97316', '#ec4899'];
      const color = palette[devState.customSkeletalMiis.length % palette.length];
      const buf = await generateSampleRiggedMiiGlb(color);
      if (downloadOnly) {
        const blob = new Blob([buf], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'sample_rigged_mii.glb';
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        onNotify('Downloaded sample_rigged_mii.glb (9 bones + 2 animations)');
      } else {
        await importGlbBuffer(buf, 'sample_rigged_mii.glb', `Rigged Mii #${devState.customSkeletalMiis.length + 1}`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not build sample GLB.');
    } finally {
      setBusy(false);
    }
  };

  const updateMii = (id: string, patch: Partial<CustomSkeletalMiiSpec>) => {
    onChangeDevState({
      ...devState,
      customSkeletalMiis: devState.customSkeletalMiis.map((m) =>
        m.id === id ? { ...m, ...patch } : m,
      ),
    });
  };

  const removeMii = async (spec: CustomSkeletalMiiSpec) => {
    await deleteGlbBlob(spec.id);
    onChangeDevState({
      ...devState,
      customSkeletalMiis: devState.customSkeletalMiis.filter((m) => m.id !== spec.id),
    });
    switchAudio.playUiBack();
    onNotify(`Removed GLB Mii "${spec.name}"`);
  };

  const handleSaveAllAsZip = async () => {
    if (devState.customSkeletalMiis.length === 0) {
      setErrorMsg('Add or import at least one Rigged GLB NPC before saving a .zip bundle.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const { zipBytes, packedCount, skippedNames } = await packSkeletalMiisZip(
        devState.customSkeletalMiis,
      );
      const copy = new Uint8Array(zipBytes.byteLength);
      copy.set(zipBytes);
      const blob = new Blob([copy], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mahigo-rigged-npcs-${packedCount}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      switchAudio.playPurchaseFanfare();
      const skipNote =
        skippedNames.length > 0 ? ` (${skippedNames.length} missing blob skipped)` : '';
      onNotify(`Saved ${packedCount} Rigged NPC(s) as .zip!${skipNote}`);
    } catch (err) {
      switchAudio.playUiBack();
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save Rigged NPCs as .zip.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportZipFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setErrorMsg('Please choose a valid .zip bundle created by Save All as .zip (or containing .glb rigs).');
      return;
    }
    if (file.size > MAX_SKELETAL_ZIP_BYTES) {
      setErrorMsg('Selected .zip bundle exceeds 64 MB limit.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const buf = await file.arrayBuffer();
      const { specs, skippedNames } = await unpackSkeletalMiisZip(new Uint8Array(buf));
      const enrichedSpecs: CustomSkeletalMiiSpec[] = [];
      for (const s of specs) {
        if (s.boneCount === 0) {
          const rawBuf = await loadGlbBlob(s.id);
          if (rawBuf) {
            try {
              const parsed = await parseSkeletalMiiGlb(rawBuf);
              enrichedSpecs.push({
                ...s,
                role: parsed.hasSkeleton
                  ? `Rigged Mii (${parsed.boneCount} bones)`
                  : 'Full-Body GLB Mii',
                hasSkeleton: parsed.hasSkeleton,
                boneCount: parsed.boneCount,
                boneNames: parsed.boneNames,
                mappedRoles: parsed.mappedRoles,
                animationNames: parsed.animationNames,
                animationName: parsed.animationNames[0] ?? '',
                meshCount: parsed.meshCount,
              });
              continue;
            } catch {
              // Keep base spec if scene metadata parse is skipped
            }
          }
        }
        enrichedSpecs.push(s);
      }
      const merged = mergeSkeletalMiiLists(devState.customSkeletalMiis, enrichedSpecs);
      onChangeDevState({
        ...devState,
        customSkeletalMiis: merged,
      });
      switchAudio.playPurchaseFanfare();
      const skipNote = skippedNames.length > 0 ? ` (${skippedNames.length} skipped)` : '';
      onNotify(`Imported ${specs.length} Rigged NPC(s) from ${file.name}!${skipNote}`);
    } catch (err) {
      switchAudio.playUiBack();
      setErrorMsg(err instanceof Error ? err.message : 'Failed to import Rigged NPCs .zip.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Bone className="w-4 h-4 text-emerald-300" />
            <span>GLB Full-Body Skeletal Mii Importer</span>
          </h3>
          <p className="text-xs text-slate-400">
            Import rigged binary <strong className="text-white">.glb</strong> Mii models containing bones, SkinnedMeshes, and animations (stored in IndexedDB so large rigs persist across reloads).
          </p>
        </div>
      </div>

      {/* Placement defaults + Upload zone */}
      <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-300">Display Name</span>
            <input
              type="text"
              value={spawnName}
              onChange={(e) => setSpawnName(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-300">Spawn Zone / Building</span>
            <select
              data-testid="spawn-zone-select"
              value={spawnZone}
              onChange={(e) => setSpawnZone(e.target.value as WorldZone)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white font-medium"
            >
              {BUILDING_ZONE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.emoji} {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-300">Plaza X ({spawnX.toFixed(1)}m)</span>
            <input
              type="range"
              min={-30}
              max={30}
              step={0.5}
              disabled={spawnZone !== 'plaza'}
              value={spawnX}
              onChange={(e) => setSpawnX(Number(e.target.value))}
              className="w-full accent-emerald-500 mt-1.5 disabled:opacity-40"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-300">Plaza Z ({spawnZ.toFixed(1)}m)</span>
            <input
              type="range"
              min={-30}
              max={30}
              step={0.5}
              disabled={spawnZone !== 'plaza'}
              value={spawnZ}
              onChange={(e) => setSpawnZ(Number(e.target.value))}
              className="w-full accent-emerald-500 mt-1.5 disabled:opacity-40"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-300">Scale ({spawnScale.toFixed(2)}×)</span>
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.1}
              value={spawnScale}
              onChange={(e) => setSpawnScale(Number(e.target.value))}
              className="w-full accent-emerald-500 mt-1.5"
            />
          </label>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showBonesDefault}
            onChange={(e) => setShowBonesDefault(e.target.checked)}
            className="rounded border-slate-600 bg-slate-800 text-emerald-500"
          />
          <span>Show Debug Skeleton Bones Overlay on Spawn (Blue/Green Lines)</span>
        </label>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileRef}
            type="file"
            accept=".glb,model/gltf-binary"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              void handleFileChange(f);
            }}
          />
          <button
            type="button"
            disabled={busy}
            data-testid="upload-glb-mii-btn"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
          >
            <Upload className="w-4 h-4" />
            <span>{busy ? 'Importing GLB...' : 'Import .glb Mii'}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            data-testid="spawn-sample-glb-btn"
            onClick={() => void handleGenerateSample(false)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-bold"
          >
            <Sparkles className="w-4 h-4" />
            <span>Spawn Sample Rigged Mii (9 Bones)</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGenerateSample(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Sample .glb</span>
          </button>

          <input
            ref={zipFileRef}
            type="file"
            accept=".zip,application/zip"
            data-testid="import-skeletal-zip-input"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              void handleImportZipFile(f);
            }}
          />

          <button
            type="button"
            disabled={busy || devState.customSkeletalMiis.length === 0}
            data-testid="export-skeletal-zip-btn"
            onClick={() => void handleSaveAllAsZip()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white text-xs font-bold"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Save All as .zip ({devState.customSkeletalMiis.length})</span>
          </button>

          <button
            type="button"
            disabled={busy}
            data-testid="import-skeletal-zip-btn"
            onClick={() => zipFileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold"
          >
            <FolderUp className="w-3.5 h-3.5" />
            <span>Import .zip</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Imported Skeletal Mii List & Bone Inspector */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold text-slate-300">
          Imported Skeletal Miis ({devState.customSkeletalMiis.length})
        </h4>
        {devState.customSkeletalMiis.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-950/40 border border-dashed border-white/15 text-xs text-slate-400 text-center">
            No GLB Mii rigs imported yet. Upload your own rigged <strong className="text-white">.glb</strong> or click &ldquo;Spawn Sample Rigged Mii&rdquo; to add an animated skeletal Mii to the plaza!
          </div>
        ) : (
          devState.customSkeletalMiis.map((m) => (
            <div
              key={m.id}
              className="p-4 rounded-xl bg-slate-950/65 border border-white/10 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-white">{m.name}</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 text-[10px] font-bold text-emerald-200">
                      {m.hasSkeleton ? `${m.boneCount} bones` : 'Static GLB'}
                    </span>
                    {m.zone && m.zone !== 'plaza' ? (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-[10px] font-bold text-amber-200">
                        Inside {BUILDING_ZONE_OPTIONS.find((o) => o.value === m.zone)?.label ?? m.zone}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/35 text-[10px] font-bold text-sky-200">
                        Plaza
                      </span>
                    )}
                    <span className="text-[11px] font-mono-num text-slate-400">
                      {formatBytesCompact(m.sizeBytes)} · {m.meshCount} mesh(es)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{m.fileName}</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid={`toggle-wander-${m.id}`}
                    onClick={() => updateMii(m.id, { wanderEnabled: !m.wanderEnabled })}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                      m.wanderEnabled
                        ? 'bg-sky-600/35 border-sky-400/60 text-sky-100'
                        : 'bg-slate-800 border-white/10 text-slate-300'
                    }`}
                  >
                    <span>{m.wanderEnabled ? 'Wander: ON' : 'Wander: OFF'}</span>
                  </button>
                  {m.hasSkeleton && (
                    <button
                      type="button"
                      data-testid={`toggle-bones-${m.id}`}
                      onClick={() =>
                        updateMii(m.id, {
                          showSkeletonHelper: !m.showSkeletonHelper,
                          skeletonHelperExplicit: true,
                        })
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                        m.showSkeletonHelper
                          ? 'bg-emerald-600/30 border-emerald-400/60 text-emerald-100'
                          : 'bg-slate-800 border-white/10 text-slate-300'
                      }`}
                    >
                      {m.showSkeletonHelper ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>Bones</span>
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Delete ${m.name}`}
                    onClick={() => void removeMii(m)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Behavior, Pose, Animation Driver, Location & Position controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Location / Building</span>
                  <select
                    data-testid={`zone-select-${m.id}`}
                    value={m.zone ?? 'plaza'}
                    onChange={(e) => {
                      const nextZone = e.target.value as WorldZone;
                      switchAudio.playUiClick();
                      const isNextPlaza = nextZone === 'plaza';
                      updateMii(m.id, {
                        zone: nextZone,
                        x: isNextPlaza ? 0 : 0,
                        z: isNextPlaza ? 10 : 5.0,
                        yaw: isNextPlaza ? 0 : Math.PI,
                      });
                      const label =
                        BUILDING_ZONE_OPTIONS.find((o) => o.value === nextZone)?.label ?? nextZone;
                      onNotify(
                        isNextPlaza
                          ? `Moved "${m.name}" to Mahigo Plaza Outside`
                          : `Moved "${m.name}" inside ${label}`,
                      );
                    }}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white font-medium"
                  >
                    {BUILDING_ZONE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.emoji} {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Behavior Mode</span>
                  <select
                    data-testid={`behavior-mode-${m.id}`}
                    value={m.behaviorMode}
                    onChange={(e) => {
                      const nextMode = e.target.value as SkeletalMiiBehaviorMode;
                      updateMii(m.id, {
                        behaviorMode: nextMode,
                        pose: 'auto',
                        wanderEnabled: nextMode === 'stay' ? false : m.wanderEnabled,
                      });
                    }}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white"
                  >
                    <option value="auto">Wander &amp; Do Everything</option>
                    <option value="wander">Explore Landmarks</option>
                    <option value="follow">Follow Player</option>
                    <option value="dance">Dance Party</option>
                    <option value="wave">Wave Hello</option>
                    <option value="jump">Jump &amp; Cheer</option>
                    <option value="sit">Sit &amp; Chill</option>
                    <option value="stay">Stay Here</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Pose Override</span>
                  <select
                    data-testid={`pose-select-${m.id}`}
                    value={m.pose ?? 'auto'}
                    onChange={(e) => {
                      const nextPose = e.target.value as SkeletalMiiPoseId;
                      switchAudio.playUiClick();
                      updateMii(m.id, {
                        pose: nextPose,
                        ...(nextPose !== 'auto' && m.animationMode === 'clip'
                          ? { animationMode: 'auto' as const }
                          : {}),
                      });
                    }}
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white"
                  >
                    {SKELETAL_MII_POSES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.emoji} {p.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Animation Driver</span>
                  <select
                    data-testid={`animation-mode-${m.id}`}
                    value={m.animationMode}
                    onChange={(e) =>
                      updateMii(m.id, { animationMode: e.target.value as SkeletalMiiAnimationMode })
                    }
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white"
                  >
                    <option value="auto">Auto AI (.glb Clips + Procedural Rig)</option>
                    <option value="procedural">Procedural Skeleton Rig</option>
                    <option value="clip">Embedded .glb Clip Only</option>
                  </select>
                </label>

                {m.animationNames.length > 0 && (
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Play className="w-3 h-3" /> Embedded Clip
                    </span>
                    <select
                      value={m.animationName}
                      onChange={(e) => updateMii(m.id, { animationName: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white"
                    >
                      {m.animationNames.map((clip) => (
                        <option key={clip} value={clip}>
                          {clip}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Speed ({m.playSpeed.toFixed(1)}×)</span>
                  <input
                    type="range"
                    min={0}
                    max={2.5}
                    step={0.1}
                    value={m.playSpeed}
                    onChange={(e) => updateMii(m.id, { playSpeed: Number(e.target.value) })}
                    className="w-full accent-emerald-500 mt-1"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">X ({m.x.toFixed(0)}m)</span>
                    <input
                      type="range"
                      min={-30}
                      max={30}
                      step={0.5}
                      value={m.x}
                      onChange={(e) => updateMii(m.id, { x: Number(e.target.value) })}
                      className="w-full accent-sky-500 mt-1"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Z ({m.z.toFixed(0)}m)</span>
                    <input
                      type="range"
                      min={-30}
                      max={30}
                      step={0.5}
                      value={m.z}
                      onChange={(e) => updateMii(m.id, { z: Number(e.target.value) })}
                      className="w-full accent-sky-500 mt-1"
                    />
                  </label>
                </div>
              </div>

              {m.mappedRoles && m.mappedRoles.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 pt-1">
                  <span className="text-[10px] font-semibold text-emerald-300 mr-1">
                    Mapped Limbs ({m.mappedRoles.length}):
                  </span>
                  {m.mappedRoles.map((role) => (
                    <span
                      key={role}
                      className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-mono text-emerald-200"
                    >
                      {role}
                    </span>
                  ))}
                </div>
              )}

              {m.boneNames.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {m.boneNames.slice(0, 18).map((bn) => (
                    <span
                      key={bn}
                      className="px-1.5 py-0.5 rounded bg-slate-900 border border-white/10 text-[10px] font-mono text-slate-300"
                    >
                      {bn}
                    </span>
                  ))}
                  {m.boneNames.length > 18 && (
                    <span className="text-[10px] text-slate-400 px-1">
                      +{m.boneNames.length - 18} more
                    </span>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
