import React, { useEffect, useState } from 'react';
import {
  Bone,
  Building2,
  DoorOpen,
  Eye,
  EyeOff,
  Footprints,
  HeartHandshake,
  Music,
  Play,
  Sparkles,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import {
  BUILDING_ZONE_OPTIONS,
  SKELETAL_MII_POSES,
  type CustomSkeletalMiiSpec,
  type SkeletalMiiAnimationMode,
  type SkeletalMiiBehaviorMode,
  type SkeletalMiiPoseId,
} from '../game/skeletalMiiStore';
import type { WorldZone } from '../game/types';
import { pickTtsVoiceForNpc, speakMiiText, stopMiiSpeech } from '../services/miiTts';
import { switchAudio } from '../audio/switchAudio';

interface SkeletalMiiModalProps {
  mii: CustomSkeletalMiiSpec | null;
  onUpdateMii: (id: string, patch: Partial<CustomSkeletalMiiSpec>) => void;
  onClose: () => void;
}

const BEHAVIOR_ACTIONS: Array<{
  mode: SkeletalMiiBehaviorMode;
  label: string;
  emoji: string;
}> = [
  { mode: 'auto', label: 'Wander & Do Everything', emoji: '🌍' },
  { mode: 'follow', label: 'Follow Me!', emoji: '🏃' },
  { mode: 'dance', label: 'Dance Party', emoji: '💃' },
  { mode: 'wave', label: 'Wave Hello', emoji: '👋' },
  { mode: 'jump', label: 'Jump & Cheer', emoji: '⭐' },
  { mode: 'sit', label: 'Sit & Chill', emoji: '🪑' },
  { mode: 'stay', label: 'Stay Here', emoji: '📍' },
];

export const SkeletalMiiModal: React.FC<SkeletalMiiModalProps> = ({
  mii,
  onUpdateMii,
  onClose,
}) => {
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (!mii) {
      setIsSpeaking(false);
      return;
    }
    let cancelled = false;
    const voice = pickTtsVoiceForNpc({ name: mii.name, country: 'Bangladesh', role: mii.role });
    void speakMiiText(mii.greeting, voice, (speaking) => {
      if (!cancelled) setIsSpeaking(speaking);
    });
    return () => {
      cancelled = true;
      setIsSpeaking(false);
      stopMiiSpeech();
    };
  }, [mii?.id, mii?.greeting, mii?.name, mii?.role]);

  if (!mii) return null;

  const setCommand = (mode: SkeletalMiiBehaviorMode, label: string) => {
    switchAudio.playUiClick();
    const shouldWander = mode === 'auto' || mode === 'wander';
    onUpdateMii(mii.id, {
      behaviorMode: mode,
      pose: 'auto',
      wanderEnabled: mode === 'stay' ? false : shouldWander ? true : mii.wanderEnabled,
    });
    const voice = pickTtsVoiceForNpc({ name: mii.name, country: 'Bangladesh', role: mii.role });
    void speakMiiText(`Okay! ${label}!`, voice, setIsSpeaking);
  };

  const setPose = (poseId: SkeletalMiiPoseId, label: string) => {
    switchAudio.playUiClick();
    onUpdateMii(mii.id, {
      pose: poseId,
      ...(poseId !== 'auto' && mii.animationMode === 'clip'
        ? { animationMode: 'auto' as const }
        : {}),
    });
    if (poseId !== 'auto') {
      const voice = pickTtsVoiceForNpc({ name: mii.name, country: 'Bangladesh', role: mii.role });
      void speakMiiText(`Striking ${label}!`, voice, setIsSpeaking);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center bg-slate-950/55 p-4">
      <div
        role="dialog"
        aria-label={`Rigged Mii Companion ${mii.name}`}
        data-testid="skeletal-mii-modal"
        className="w-full max-w-xl bg-slate-900 text-white rounded-2xl border border-emerald-400/35 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="px-5 py-4 bg-slate-950 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Bone className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold text-emerald-300">{mii.role}</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-semibold text-emerald-200">
                {mii.hasSkeleton ? `${mii.boneCount} bones` : 'GLB Model'}
              </span>
              <span
                data-testid="skeletal-modal-location-badge"
                className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                  mii.zone && mii.zone !== 'plaza'
                    ? 'bg-amber-500/25 border-amber-400/40 text-amber-200'
                    : 'bg-sky-500/25 border-sky-400/40 text-sky-200'
                }`}
              >
                📍 {BUILDING_ZONE_OPTIONS.find((o) => o.value === (mii.zone ?? 'plaza'))?.label ?? 'Mahigo Plaza'}
              </span>
            </div>
            <h2 className="font-display text-lg font-bold text-white mt-0.5">{mii.name}</h2>
          </div>

          <button
            type="button"
            aria-label="Close Rigged Mii Panel"
            onClick={() => {
              switchAudio.playUiBack();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3.5 bg-slate-900/90 border-b border-white/10 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-200 leading-relaxed">{mii.greeting}</p>
          <button
            type="button"
            onClick={() => {
              const voice = pickTtsVoiceForNpc({
                name: mii.name,
                country: 'Bangladesh',
                role: mii.role,
              });
              void speakMiiText(mii.greeting, voice, setIsSpeaking);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold shrink-0 ${
              isSpeaking
                ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                : 'bg-slate-800 hover:bg-slate-700 border-white/15 text-emerald-200'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{isSpeaking ? 'Speaking...' : 'Speak'}</span>
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto mahigo-scroll">
          {/* Location & Building Travel */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Go Inside Any Home or Building</span>
              </h3>
              {mii.zone && mii.zone !== 'plaza' && (
                <button
                  type="button"
                  data-testid="exit-to-plaza-btn"
                  onClick={() => {
                    switchAudio.playUiClick();
                    onUpdateMii(mii.id, { zone: 'plaza', x: 0, z: 10, yaw: 0 });
                    const voice = pickTtsVoiceForNpc({
                      name: mii.name,
                      country: 'Bangladesh',
                      role: mii.role,
                    });
                    void speakMiiText("I'm heading outside to the Plaza!", voice, setIsSpeaking);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold"
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  <span>Exit to Plaza Outside 🚪</span>
                </button>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-slate-400">
                Send {mii.name} to explore, visit, or live in:
              </label>
              <select
                data-testid="modal-zone-select"
                value={mii.zone ?? 'plaza'}
                onChange={(e) => {
                  const nextZone = e.target.value as WorldZone;
                  switchAudio.playUiClick();
                  const isNextPlaza = nextZone === 'plaza';
                  onUpdateMii(mii.id, {
                    zone: nextZone,
                    x: isNextPlaza ? 0 : 0,
                    z: isNextPlaza ? 10 : 5.0,
                    yaw: isNextPlaza ? 0 : Math.PI,
                  });
                  const label =
                    BUILDING_ZONE_OPTIONS.find((o) => o.value === nextZone)?.label ?? nextZone;
                  const voice = pickTtsVoiceForNpc({
                    name: mii.name,
                    country: 'Bangladesh',
                    role: mii.role,
                  });
                  void speakMiiText(
                    isNextPlaza
                      ? "I'm heading outside to the Plaza!"
                      : `I'm going inside ${label}!`,
                    voice,
                    setIsSpeaking,
                  );
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/20 text-xs text-white font-medium"
              >
                {BUILDING_ZONE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.emoji} {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Command {mii.name} (Do Anything!)</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {BEHAVIOR_ACTIONS.map((act) => {
                const active = mii.behaviorMode === act.mode;
                return (
                  <button
                    key={act.mode}
                    type="button"
                    data-testid={`skeletal-cmd-${act.mode}`}
                    onClick={() => setCommand(act.mode, act.label)}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold text-left flex items-center gap-2 transition ${
                      active
                        ? 'bg-emerald-600/35 border-emerald-400 text-white'
                        : 'bg-slate-800/80 hover:bg-slate-700 border-white/10 text-slate-200'
                    }`}
                  >
                    <span>{act.emoji}</span>
                    <span className="truncate">{act.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-sky-400" />
              <span>Change Pose (Strike Any Pose)</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {SKELETAL_MII_POSES.map((p) => {
                const active = (mii.pose ?? 'auto') === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`skeletal-pose-${p.id}`}
                    onClick={() => setPose(p.id, p.label)}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold text-left flex items-center gap-1.5 transition ${
                      active
                        ? 'bg-sky-600/35 border-sky-400 text-white'
                        : 'bg-slate-800/80 hover:bg-slate-700 border-white/10 text-slate-200'
                    }`}
                  >
                    <span>{p.emoji}</span>
                    <span className="truncate">{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="space-y-1 text-xs">
              <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                <Footprints className="w-3.5 h-3.5 text-sky-400" />
                <span>Animation Driver</span>
              </span>
              <select
                value={mii.animationMode}
                onChange={(e) =>
                  onUpdateMii(mii.id, {
                    animationMode: e.target.value as SkeletalMiiAnimationMode,
                  })
                }
                className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-white/15 text-xs text-white"
              >
                <option value="auto">Auto AI (.glb Clips + Procedural Rig)</option>
                <option value="procedural">Procedural Skeleton Rig Only</option>
                <option value="clip">Embedded .glb Clip Only</option>
              </select>
            </label>

            {mii.animationNames.length > 0 && (
              <label className="space-y-1 text-xs">
                <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                  <Play className="w-3.5 h-3.5 text-violet-400" />
                  <span>Embedded .glb Clip ({mii.animationNames.length})</span>
                </span>
                <select
                  value={mii.animationName}
                  onChange={(e) =>
                    onUpdateMii(mii.id, {
                      animationName: e.target.value,
                      animationMode: 'clip',
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-white/15 text-xs text-white"
                >
                  {mii.animationNames.map((clip) => (
                    <option key={clip} value={clip}>
                      {clip}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex-1 min-w-[160px] space-y-1 text-xs">
              <span className="text-[11px] text-slate-300">
                Animation Speed ({mii.playSpeed.toFixed(1)}×)
              </span>
              <input
                type="range"
                min={0.2}
                max={2.5}
                step={0.1}
                value={mii.playSpeed}
                onChange={(e) => onUpdateMii(mii.id, { playSpeed: Number(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </label>

            {mii.hasSkeleton && (
              <button
                type="button"
                data-testid="skeletal-modal-toggle-bones"
                onClick={() =>
                  onUpdateMii(mii.id, {
                    showSkeletonHelper: !mii.showSkeletonHelper,
                    skeletonHelperExplicit: true,
                  })
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border ${
                  mii.showSkeletonHelper
                    ? 'bg-emerald-600/30 border-emerald-400/60 text-emerald-100'
                    : 'bg-slate-800 border-white/10 text-slate-300'
                }`}
              >
                {mii.showSkeletonHelper ? (
                  <Eye className="w-4 h-4" />
                ) : (
                  <EyeOff className="w-4 h-4" />
                )}
                <span>{mii.showSkeletonHelper ? 'Bones Visible' : 'Show Bones'}</span>
              </button>
            )}
          </div>

          {mii.mappedRoles && mii.mappedRoles.length > 0 && (
            <div className="pt-1 border-t border-white/10 flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-semibold text-emerald-300 mr-1 flex items-center gap-1">
                <UserCheck className="w-3 h-3" /> Auto-Mapped Limbs:
              </span>
              {mii.mappedRoles.map((role) => (
                <span
                  key={role}
                  className="px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/30 text-[10px] font-mono text-emerald-200"
                >
                  {role}
                </span>
              ))}
            </div>
          )}

          <div className="pt-1 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <Music className="w-3 h-3 text-sky-400" />
              <span>File: {mii.fileName}</span>
            </span>
            <span className="flex items-center gap-1">
              <HeartHandshake className="w-3 h-3 text-emerald-400" />
              <span>Auto-wanders plaza &amp; greets visitors</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
