import React, { useEffect, useRef, useState } from 'react';
import {
  Car,
  Plus,
  Trash2,
  Copy,
  Download,
  RotateCcw,
  Pencil,
  Check,
} from 'lucide-react';
import {
  CHASSIS_BASE_SHAPES,
  CHASSIS_PRESETS,
  createChassisFromPreset,
  sanitizeChassisSpec,
  type ChassisBaseShape,
  type ChassisSpec,
} from '../game/chassisCreator';
import type { DeveloperModState } from '../game/modManager';
import { switchAudio } from '../audio/switchAudio';

interface ChassisCreatorTabProps {
  devState: DeveloperModState;
  onChangeDevState: (next: DeveloperModState) => void;
  onNotify: (message: string) => void;
}

type PreviewAngle = 'side' | 'top' | 'iso';

/**
 * Lightweight Canvas2D blueprint & isometric preview for any ChassisSpec.
 * Uses zero extra WebGL contexts so it runs smoothly at 60fps on every GPU & SwiftShader.
 */
const ChassisBlueprintPreview: React.FC<{
  spec: ChassisSpec;
  view: PreviewAngle;
}> = ({ spec, view }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle CAD blueprint grid background
    ctx.fillStyle = '#071324';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const scale = 42;
    const cx = w * 0.5;
    const cy = view === 'top' ? h * 0.5 : h * 0.72;

    if (view === 'side') {
      // Ground line
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, cy);
      ctx.lineTo(w - 24, cy);
      ctx.stroke();

      const L = spec.length * scale;
      const bH = spec.bodyHeight * scale;
      const cH = spec.cabinHeight * scale;
      const gc = spec.groundClearance * scale;
      const wr = spec.wheelRadius * scale;

      const bodyY = cy - gc - bH;
      const bodyX = cx - L * 0.5;

      // Exhaust pipes
      if (spec.hasExhaustPipes) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(bodyX - 10, cy - gc - 12, 12, 7);
      }

      // Main body
      ctx.fillStyle = spec.bodyColor;
      ctx.fillRect(bodyX, bodyY, L, bH);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bodyX, bodyY, L, bH);

      // Stripe along beltline
      if (spec.hasStripe) {
        ctx.fillStyle = spec.accentColor;
        ctx.fillRect(bodyX, bodyY + bH * 0.42, L, Math.max(4, bH * 0.14));
      }

      // Side skirts
      if (spec.hasSideSkirts) {
        ctx.fillStyle = spec.accentColor;
        ctx.fillRect(cx - L * 0.28, cy - gc - 6, L * 0.56, 7);
      }

      // Bumpers
      if (spec.hasFrontBumper) {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(bodyX + L - 2, cy - gc - 14, 9, 12);
        ctx.fillRect(bodyX - 7, cy - gc - 13, 8, 11);
      }

      // Cabin
      const cabLen = L * spec.cabinLengthRatio;
      const cabZ =
        spec.baseShape === 'pickup'
          ? L * 0.09
          : spec.baseShape === 'coupe'
            ? -L * 0.06
            : spec.baseShape === 'bus' || spec.baseShape === 'van'
              ? 0
              : -L * 0.02;
      const cabX = cx + cabZ - cabLen * 0.5;

      if (cH > 4) {
        if (spec.baseShape === 'cybertruck') {
          ctx.fillStyle = spec.cabinColor;
          ctx.beginPath();
          ctx.moveTo(bodyX, bodyY);
          ctx.lineTo(bodyX + L, bodyY);
          ctx.lineTo(cx + L * 0.08, bodyY - cH * 1.2);
          ctx.lineTo(bodyX, bodyY - cH * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (spec.baseShape !== 'buggy' && spec.baseShape !== 'kart') {
          ctx.fillStyle = spec.cabinColor;
          ctx.fillRect(cabX, bodyY - cH, cabLen, cH);
          ctx.strokeRect(cabX, bodyY - cH, cabLen, cH);
          ctx.fillStyle = spec.glassColor;
          ctx.fillRect(cabX + 8, bodyY - cH + 6, Math.max(8, cabLen - 16), Math.max(6, cH * 0.58));
        } else {
          ctx.fillStyle = spec.accentColor;
          ctx.fillRect(cx + cabZ - 14, bodyY - cH - 12, 8, cH + 12);
        }
      }

      // Optional spoiler
      if (spec.hasSpoiler) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bodyX + 10, bodyY - 18, 5, 18);
        ctx.fillStyle = spec.accentColor;
        ctx.fillRect(bodyX + 2, bodyY - 22, 24, 6);
      }

      // Optional hood scoop
      if (spec.hasHoodScoop) {
        ctx.fillStyle = spec.accentColor;
        ctx.fillRect(bodyX + L * 0.72, bodyY - 7, L * 0.14, 7);
      }

      // Optional roof rack
      if (spec.hasRoofRack && cH > 4) {
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(cabX + 10, bodyY - cH - 7, Math.max(12, cabLen - 20), 6);
      }

      // Optional roll cage
      if (spec.hasRollCage) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cabX + 6, bodyY);
        ctx.lineTo(cabX + 6, bodyY - Math.max(22, cH + 8));
        ctx.lineTo(cabX + cabLen - 6, bodyY - Math.max(22, cH + 8));
        ctx.lineTo(cabX + cabLen - 6, bodyY);
        ctx.stroke();
      }

      // Optional light bar
      if (spec.hasLightBar) {
        ctx.fillStyle = spec.accentColor;
        ctx.fillRect(cx + cabZ - 12, bodyY - Math.max(14, cH) - 10, 24, 6);
      }

      // Headlight & taillight
      ctx.fillStyle = spec.headlightColor;
      ctx.fillRect(bodyX + L - 4, bodyY + 6, 6, 9);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(bodyX - 2, bodyY + 6, 5, 9);

      // Wheels (4 or 6)
      const xs =
        spec.wheelCount === 6
          ? [cx - L * 0.32, cx - L * 0.06, cx + L * 0.32]
          : [cx - L * 0.32, cx + L * 0.32];
      for (const wx of xs) {
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(wx, cy - wr, wr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = spec.rimColor;
        ctx.beginPath();
        ctx.arc(wx, cy - wr, wr * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    } else if (view === 'top') {
      const L = spec.length * scale;
      const W = spec.width * scale;
      const x = cx - L * 0.5;
      const y = cy - W * 0.5;

      // Wheels sticking out sides
      const xs =
        spec.wheelCount === 6
          ? [cx - L * 0.32, cx - L * 0.06, cx + L * 0.32]
          : [cx - L * 0.32, cx + L * 0.32];
      const ww = spec.wheelWidth * scale * 1.1;
      const wr = spec.wheelRadius * scale * 1.9;
      ctx.fillStyle = '#0f172a';
      for (const wx of xs) {
        ctx.fillRect(wx - wr * 0.5, y - ww * 0.7, wr, ww);
        ctx.fillRect(wx - wr * 0.5, y + W - ww * 0.3, wr, ww);
      }

      // Main body
      ctx.fillStyle = spec.bodyColor;
      ctx.fillRect(x, y, L, W);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, L, W);

      // Racing stripe
      if (spec.hasStripe) {
        ctx.fillStyle = spec.accentColor;
        ctx.fillRect(x, cy - W * 0.12, L, W * 0.24);
      }

      // Cabin roof
      const cabLen = L * spec.cabinLengthRatio;
      ctx.fillStyle = spec.cabinColor;
      ctx.fillRect(cx - cabLen * 0.5, y + W * 0.08, cabLen, W * 0.84);
      ctx.fillStyle = spec.glassColor;
      ctx.fillRect(cx + cabLen * 0.34, y + W * 0.12, Math.max(8, cabLen * 0.14), W * 0.76);

      // Spoiler
      if (spec.hasSpoiler) {
        ctx.fillStyle = spec.accentColor;
        ctx.fillRect(x - 2, y + 2, 12, W - 4);
      }

      // Headlights
      ctx.fillStyle = spec.headlightColor;
      ctx.fillRect(x + L - 5, y + 6, 6, 14);
      ctx.fillRect(x + L - 5, y + W - 20, 6, 14);
    } else {
      // Isometric 3/4 view
      const proj = (px: number, py: number, pz: number) => ({
        x: cx + (pz * 0.88 - px * 0.78) * 34,
        y: cy - (py * 0.92 - pz * 0.28 - px * 0.32) * 34,
      });

      const drawBox = (
        bx: number,
        by: number,
        bz: number,
        bw: number,
        bh: number,
        bl: number,
        topCol: string,
        sideCol: string,
        frontCol: string,
      ) => {
        const hw = bw * 0.5;
        const hl = bl * 0.5;
        const p000 = proj(bx - hw, by, bz - hl);
        const p100 = proj(bx + hw, by, bz - hl);
        const p101 = proj(bx + hw, by, bz + hl);
        const p001 = proj(bx - hw, by, bz + hl);
        const p010 = proj(bx - hw, by + bh, bz - hl);
        const p110 = proj(bx + hw, by + bh, bz - hl);
        const p111 = proj(bx + hw, by + bh, bz + hl);
        const p011 = proj(bx - hw, by + bh, bz + hl);

        const poly = (pts: Array<{ x: number; y: number }>, col: string) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          pts.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(15,23,42,0.75)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        };

        poly([p100, p101, p111, p110], sideCol); // right
        poly([p001, p101, p111, p011], frontCol); // front
        poly([p010, p110, p111, p011], topCol); // top
        void p000;
      };

      // Body
      drawBox(
        0,
        spec.groundClearance,
        0,
        spec.width,
        spec.bodyHeight,
        spec.length,
        spec.bodyColor,
        spec.bodyColor,
        spec.bodyColor,
      );

      // Cabin
      if (spec.cabinHeight > 0.08) {
        drawBox(
          0,
          spec.groundClearance + spec.bodyHeight,
          spec.baseShape === 'pickup' ? spec.length * 0.08 : -spec.length * 0.02,
          spec.width * 0.9,
          spec.cabinHeight,
          spec.length * spec.cabinLengthRatio,
          spec.cabinColor,
          spec.glassColor,
          spec.glassColor,
        );
      }

      // Spoiler
      if (spec.hasSpoiler) {
        drawBox(
          0,
          spec.groundClearance + spec.bodyHeight + 0.34,
          -spec.length * 0.44,
          spec.width * 0.96,
          0.08,
          0.3,
          spec.accentColor,
          spec.accentColor,
          spec.accentColor,
        );
      }

      // Wheels
      const zs =
        spec.wheelCount === 6
          ? [-spec.length * 0.32, -spec.length * 0.06, spec.length * 0.32]
          : [-spec.length * 0.32, spec.length * 0.32];
      for (const wz of zs) {
        drawBox(spec.width * 0.54, 0, wz, spec.wheelWidth, spec.wheelRadius * 2, spec.wheelRadius * 1.9, '#1f2937', '#0f172a', '#111827');
      }
    }

    // Spec readout label
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(
      `${spec.baseShape.toUpperCase()} · ${spec.length.toFixed(1)}m × ${spec.width.toFixed(1)}m · ${spec.wheelCount}W`,
      12,
      18,
    );
  }, [spec, view]);

  return (
    <canvas
      ref={canvasRef}
      width={460}
      height={210}
      className="w-full h-auto rounded-xl border border-sky-400/30 bg-slate-950"
    />
  );
};

export const ChassisCreatorTab: React.FC<ChassisCreatorTabProps> = ({
  devState,
  onChangeDevState,
  onNotify,
}) => {
  const [draft, setDraft] = useState<ChassisSpec>(() => createChassisFromPreset(0));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewView, setPreviewView] = useState<PreviewAngle>('side');

  const updateDraft = <K extends keyof ChassisSpec>(key: K, value: ChassisSpec[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveToWorld = () => {
    const clean = sanitizeChassisSpec({
      ...draft,
      id: editingId ?? `chassis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    });
    const exists = devState.customChassis.some((c) => c.id === clean.id);
    const nextList = exists
      ? devState.customChassis.map((c) => (c.id === clean.id ? clean : c))
      : [clean, ...devState.customChassis];
    onChangeDevState({ ...devState, customChassis: nextList });
    switchAudio.playPurchaseFanfare();
    onNotify(
      exists
        ? `Updated chassis "${clean.name}" on Ring Road!`
        : `Spawned "${clean.name}" chassis onto Ring Road!`,
    );
    setEditingId(null);
    setDraft(createChassisFromPreset(0));
  };

  const handleLoadPreset = (idx: number) => {
    switchAudio.playUiClick();
    setEditingId(null);
    setDraft(createChassisFromPreset(idx));
  };

  const handleExportJson = (spec: ChassisSpec) => {
    const blob = new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${spec.id}.chassis.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(`Exported ${spec.name} chassis JSON`);
  };

  const partToggles: Array<{
    key: keyof Pick<
      ChassisSpec,
      | 'hasSpoiler'
      | 'hasRoofRack'
      | 'hasRollCage'
      | 'hasExhaustPipes'
      | 'hasLightBar'
      | 'hasFrontBumper'
      | 'hasSideSkirts'
      | 'hasHoodScoop'
      | 'hasStripe'
    >;
    label: string;
  }> = [
    { key: 'hasSpoiler', label: 'Rear Spoiler' },
    { key: 'hasRoofRack', label: 'Roof Rack' },
    { key: 'hasRollCage', label: 'Roll Cage' },
    { key: 'hasExhaustPipes', label: 'Dual Exhaust' },
    { key: 'hasLightBar', label: 'LED Light Bar' },
    { key: 'hasFrontBumper', label: 'Steel Bumpers' },
    { key: 'hasSideSkirts', label: 'Side Skirts' },
    { key: 'hasHoodScoop', label: 'Hood Scoop' },
    { key: 'hasStripe', label: 'Racing Stripe' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Car className="w-4 h-4 text-sky-300" />
            <span>Chassis Creator — Custom Rideable Vehicles</span>
          </h3>
          <p className="text-xs text-slate-400">
            Design custom 4-wheel or 6-wheel vehicle frames with colors, dimensions, and attachments, then spawn them live onto the Ring Road!
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleLoadPreset(0)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-white/10"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>New Draft</span>
        </button>
      </div>

      {/* Presets Strip */}
      <div className="flex flex-wrap items-center gap-2">
        {CHASSIS_PRESETS.map((p, idx) => (
          <button
            key={p.name}
            type="button"
            data-testid={`chassis-preset-${idx}`}
            onClick={() => handleLoadPreset(idx)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 hover:bg-slate-800 border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
          >
            <span
              className="w-2.5 h-2.5 rounded-full border border-white/40"
              style={{ backgroundColor: p.bodyColor }}
            />
            <span>{p.name}</span>
          </button>
        ))}
      </div>

      {/* Blueprint Preview + Core Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">Live Blueprint Preview</span>
            <div className="flex items-center gap-1">
              {(['side', 'top', 'iso'] as PreviewAngle[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setPreviewView(v)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase ${
                    previewView === v
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <ChassisBlueprintPreview spec={draft} view={previewView} />

          {/* Name & Base Shape */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">Chassis Name</span>
              <input
                type="text"
                data-testid="chassis-name-input"
                value={draft.name}
                onChange={(e) => updateDraft('name', e.target.value)}
                maxLength={42}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-white/15 text-xs text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">Frame Shape</span>
              <select
                value={draft.baseShape}
                onChange={(e) => updateDraft('baseShape', e.target.value as ChassisBaseShape)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-white/15 text-xs text-white"
              >
                {CHASSIS_BASE_SHAPES.map((sh) => (
                  <option key={sh.id} value={sh.id}>
                    {sh.label} — {sh.desc}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Colors */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
            {(
              [
                ['bodyColor', 'Body'],
                ['cabinColor', 'Cabin'],
                ['accentColor', 'Accent'],
                ['rimColor', 'Rims'],
                ['glassColor', 'Glass'],
                ['headlightColor', 'Lights'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex flex-col items-center gap-1 p-1.5 rounded-lg bg-slate-950/60 border border-white/10"
              >
                <input
                  type="color"
                  value={draft[key]}
                  onChange={(e) => updateDraft(key, e.target.value)}
                  className="w-7 h-6 rounded cursor-pointer border-0 bg-transparent"
                />
                <span className="text-[10px] text-slate-300">{label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Dimensions, Wheels & Part Toggles */}
        <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ['length', 'Length', 2.0, 7.2, 0.1, 'm'],
                ['width', 'Width', 1.2, 2.6, 0.05, 'm'],
                ['bodyHeight', 'Body Height', 0.35, 1.65, 0.05, 'm'],
                ['cabinHeight', 'Cabin Height', 0.0, 1.55, 0.05, 'm'],
                ['groundClearance', 'Clearance', 0.16, 0.72, 0.02, 'm'],
                ['wheelRadius', 'Wheel Size', 0.24, 0.75, 0.02, 'm'],
                ['cabinLengthRatio', 'Cabin Ratio', 0.25, 0.9, 0.02, '×'],
                ['speed', 'Drive Speed', 0.006, 0.055, 0.002, ''],
              ] as const
            ).map(([key, label, min, max, step, unit]) => (
              <label key={key} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300 font-semibold">{label}</span>
                  <span className="font-mono-num text-sky-300">
                    {draft[key].toFixed(key === 'speed' ? 3 : 2)}
                    {unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={draft[key]}
                  onChange={(e) => updateDraft(key, Number(e.target.value))}
                  className="w-full accent-sky-500"
                />
              </label>
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-semibold text-slate-300">Wheel Configuration</span>
            <div className="inline-flex items-center gap-1.5">
              {([4, 6] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => updateDraft('wheelCount', cnt)}
                  className={`px-3 py-1 rounded-md text-xs font-bold ${
                    draft.wheelCount === cnt
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {cnt} Wheels
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            {partToggles.map((pt) => (
              <label
                key={pt.key}
                className="flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={draft[pt.key]}
                  onChange={(e) => updateDraft(pt.key, e.target.checked)}
                  className="rounded border-slate-600 bg-slate-800 text-sky-500"
                />
                <span>{pt.label}</span>
              </label>
            ))}
          </div>

          <button
            type="button"
            data-testid="spawn-chassis-btn"
            onClick={handleSaveToWorld}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs shadow"
          >
            {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{editingId ? 'Save Changes to World' : 'Add Chassis to World'}</span>
          </button>
        </div>
      </div>

      {/* Saved / Live Spawned Chassis List */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-bold text-slate-300">
          Spawned Custom Chassis ({devState.customChassis.length})
        </h4>
        {devState.customChassis.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-950/40 border border-dashed border-white/15 text-xs text-slate-400 text-center">
            No custom chassis spawned yet. Pick a preset or customize above and click &ldquo;Add Chassis to World&rdquo; — it drives live on the Ring Road and can be ridden with [E]!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {devState.customChassis.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-xl bg-slate-950/60 border border-white/10 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-5 h-5 rounded-md border border-white/25 shrink-0"
                    style={{ backgroundColor: c.bodyColor }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{c.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {c.baseShape} · {c.wheelCount}W · {c.length.toFixed(1)}m
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Edit ${c.name}`}
                    onClick={() => {
                      setDraft(c);
                      setEditingId(c.id);
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Duplicate ${c.name}`}
                    onClick={() => {
                      const dup: ChassisSpec = {
                        ...c,
                        id: `chassis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
                        name: `${c.name} Copy`,
                        progress: (c.progress + 0.15) % 1,
                      };
                      onChangeDevState({
                        ...devState,
                        customChassis: [dup, ...devState.customChassis],
                      });
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Export ${c.name}`}
                    onClick={() => handleExportJson(c)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${c.name}`}
                    onClick={() => {
                      onChangeDevState({
                        ...devState,
                        customChassis: devState.customChassis.filter((x) => x.id !== c.id),
                      });
                      onNotify(`Removed chassis "${c.name}"`);
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
