import React from 'react';
import { IPodSkin, EQSettings, DeviceConfig, DeviceTargetMode } from '../types';
import { 
  Palette, 
  Sliders, 
  Smartphone, 
  Laptop, 
  Radio, 
  Sun, 
  Moon, 
  Volume2, 
  Sparkles, 
  Maximize, 
  Check, 
  Tv, 
  Music,
  ZoomIn,
  ZoomOut,
  Layers
} from 'lucide-react';

interface DeviceCustomizerBarProps {
  skin: IPodSkin;
  onChangeSkin: (skin: IPodSkin) => void;
  displayTheme: 'system' | 'light' | 'dark';
  onChangeDisplayTheme: (mode: 'system' | 'light' | 'dark') => void;
  eq: EQSettings;
  onChangeEQ: (eq: EQSettings) => void;
  deviceConfig: DeviceConfig | null;
  onUpdateDeviceProfile: (mode: DeviceTargetMode) => void;
  zoomScale: number;
  onChangeZoomScale: (scale: number) => void;
  onToggleFullscreen: () => void;
  isLandscapeTabletOrLaptop: boolean;
}

export const DeviceCustomizerBar: React.FC<DeviceCustomizerBarProps> = ({
  skin,
  onChangeSkin,
  displayTheme,
  onChangeDisplayTheme,
  eq,
  onChangeEQ,
  deviceConfig,
  onUpdateDeviceProfile,
  zoomScale,
  onChangeZoomScale,
  onToggleFullscreen,
  isLandscapeTabletOrLaptop,
}) => {
  const skins: { id: IPodSkin; name: string; color: string; ring: string }[] = [
    { id: 'classic-silver', name: 'Classic Silver (5th Gen)', color: 'bg-zinc-300', ring: 'ring-zinc-400' },
    { id: 'glossy-white', name: 'Glossy White (4th Gen)', color: 'bg-white', ring: 'ring-zinc-300' },
    { id: 'piano-black', name: 'Piano Black (Video)', color: 'bg-zinc-900', ring: 'ring-zinc-600' },
    { id: 'u2-edition', name: 'U2 Special Edition', color: 'bg-red-700', ring: 'ring-red-500' },
    { id: 'ipod-mini-blue', name: 'iPod Mini Electric Blue', color: 'bg-sky-500', ring: 'ring-sky-400' },
    { id: 'ipod-mini-pink', name: 'iPod Mini Hot Pink', color: 'bg-pink-500', ring: 'ring-pink-400' },
  ];

  const profiles: { id: DeviceTargetMode; name: string; icon: React.ReactNode; desc: string }[] = [
    { id: 'old-android', name: 'Android Phone', icon: <Smartphone className="w-3.5 h-3.5" />, desc: 'Haptic Click' },
    { id: 'old-ios', name: 'iPhone / iPad', icon: <Smartphone className="w-3.5 h-3.5" />, desc: 'Retina Display' },
    { id: 'dock-station', name: 'Stereo Dock', icon: <Radio className="w-3.5 h-3.5" />, desc: 'Always Awake' },
    { id: 'desktop-audiophile', name: 'Desktop Audiophile', icon: <Laptop className="w-3.5 h-3.5" />, desc: 'DAC Flat EQ' },
  ];

  const currentTargetMode = deviceConfig?.targetMode || 'old-android';

  return (
    <aside
      aria-label="iPod Studio Customizer"
      className={`bg-zinc-900/90 backdrop-blur-md border border-zinc-800 rounded-2xl p-3 shadow-2xl text-zinc-200 transition-all ${
        isLandscapeTabletOrLaptop
          ? 'w-72 lg:w-80 flex flex-col justify-between max-h-[94vh] overflow-y-auto custom-scrollbar'
          : 'w-full max-w-md'
      }`}
    >
      <div className="space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
          <div className="flex items-center gap-1.5 font-mono text-xs font-bold tracking-wider text-sky-400">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>STUDIO CUSTOMIZER</span>
          </div>
          <button
            onClick={onToggleFullscreen}
            className="p-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition text-[10px] font-mono flex items-center gap-1 cursor-pointer"
            title="Toggle Fullscreen Mode"
          >
            <Maximize className="w-3 h-3" />
            <span className="hidden sm:inline">Fullscreen</span>
          </button>
        </div>

        {/* 1. Chassis Skin Selector */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-bold flex items-center gap-1">
            <Palette className="w-3 h-3 text-pink-400" />
            <span>Chassis Skin</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {skins.map((s) => {
              const isSelected = skin === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => onChangeSkin(s.id)}
                  className={`p-1.5 rounded-xl border text-[10px] font-bold flex flex-col items-center gap-1 transition cursor-pointer ${
                    isSelected
                      ? 'bg-zinc-800 border-sky-500 shadow-md ring-1 ring-sky-500 text-white'
                      : 'bg-zinc-950/60 border-zinc-800 hover:bg-zinc-800/80 text-zinc-400'
                  }`}
                  title={s.name}
                >
                  <span className={`w-4 h-4 rounded-full border shadow-inner ${s.color} ${s.ring} relative flex items-center justify-center`}>
                    {isSelected && <Check className="w-2.5 h-2.5 text-zinc-900 stroke-[3]" />}
                  </span>
                  <span className="truncate w-full text-center leading-tight">
                    {s.id === 'classic-silver' && 'Silver'}
                    {s.id === 'glossy-white' && 'White'}
                    {s.id === 'piano-black' && 'Black'}
                    {s.id === 'u2-edition' && 'U2 Red'}
                    {s.id === 'ipod-mini-blue' && 'Mini Blue'}
                    {s.id === 'ipod-mini-pink' && 'Mini Pink'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Device Repurposing Profile */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-bold flex items-center gap-1">
            <Tv className="w-3 h-3 text-emerald-400" />
            <span>Target Device Profile</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {profiles.map((p) => {
              const isSelected = currentTargetMode === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => onUpdateDeviceProfile(p.id)}
                  className={`p-1.5 rounded-xl border text-[10px] text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500 text-emerald-200'
                      : 'bg-zinc-950/60 border-zinc-800 hover:bg-zinc-800/80 text-zinc-400'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1">
                    {p.icon}
                    <span className="truncate">{p.name}</span>
                  </div>
                  <div className="text-[9px] opacity-70 truncate font-mono mt-0.5">{p.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Screen Display Theme */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-bold flex items-center gap-1">
            <Sun className="w-3 h-3 text-amber-400" />
            <span>LCD Backlight Theme</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {[
              { id: 'system', label: 'Auto System', icon: <Sun className="w-3 h-3" /> },
              { id: 'light', label: 'Light Screen', icon: <Sun className="w-3 h-3 text-amber-400" /> },
              { id: 'dark', label: 'Dark Mode', icon: <Moon className="w-3 h-3 text-indigo-400" /> },
            ].map((t) => {
              const isSelected = displayTheme === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => onChangeDisplayTheme(t.id as 'system' | 'light' | 'dark')}
                  className={`py-1 px-1.5 rounded-lg border text-[10px] font-mono font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-sm'
                      : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
                  }`}
                >
                  {t.icon}
                  <span>{t.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Dolby Atmos 3D Spatial Audio & Equalizer */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-bold flex items-center gap-1">
            <Volume2 className="w-3 h-3 text-sky-400" />
            <span>Dolby Atmos & Audio Engine</span>
          </div>
          <div className="space-y-1">
            {/* Dolby Atmos Toggle */}
            <div className="flex items-center justify-between p-2 rounded-xl bg-zinc-950/60 border border-zinc-800">
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-sky-400" />
                <div>
                  <div className="text-[11px] font-bold text-zinc-200">Dolby Atmos 3D Spatial</div>
                  <div className="text-[9px] font-mono text-zinc-400">Binaural 3D Surround Sound</div>
                </div>
              </div>
              <button
                onClick={() =>
                  onChangeEQ({
                    ...eq,
                    dolbyAtmos: !eq.dolbyAtmos,
                    preset: !eq.dolbyAtmos ? 'dolby-atmos' : 'flat-studio',
                  })
                }
                className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-extrabold transition border cursor-pointer ${
                  eq.dolbyAtmos
                    ? 'bg-sky-500 text-zinc-950 border-sky-400 shadow-sm shadow-sky-500/30'
                    : 'bg-zinc-800 text-zinc-400 border-zinc-700 hover:bg-zinc-700'
                }`}
              >
                {eq.dolbyAtmos ? 'ATMOS ON' : 'STEREO'}
              </button>
            </div>

            {/* Bass Boost Toggle */}
            <div className="flex items-center justify-between p-2 rounded-xl bg-zinc-950/60 border border-zinc-800">
              <div className="flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-amber-400" />
                <div>
                  <div className="text-[11px] font-bold text-zinc-200">Bass Boost / Club</div>
                  <div className="text-[9px] font-mono text-zinc-400">+6dB Low-End Analog Drive</div>
                </div>
              </div>
              <button
                onClick={() => onChangeEQ({ ...eq, bassBoost: !eq.bassBoost })}
                className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-extrabold transition border cursor-pointer ${
                  eq.bassBoost
                    ? 'bg-amber-500 text-zinc-950 border-amber-400 shadow-sm shadow-amber-500/30'
                    : 'bg-zinc-800 text-zinc-400 border-zinc-700 hover:bg-zinc-700'
                }`}
              >
                {eq.bassBoost ? 'BOOST ON' : 'FLAT'}
              </button>
            </div>
          </div>
        </div>

        {/* 5. Laptop & Desktop Scale Controller */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-bold flex items-center justify-between">
            <span className="flex items-center gap-1">
              <Laptop className="w-3 h-3 text-purple-400" />
              <span>Chassis Viewport Scale</span>
            </span>
            <span className="font-mono text-purple-400">{Math.round(zoomScale * 100)}%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onChangeZoomScale(Math.max(0.75, zoomScale - 0.05))}
              className="p-1.5 rounded-lg bg-zinc-950/60 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition active:scale-95 cursor-pointer"
              title="Scale Down"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min="0.75"
              max="1.15"
              step="0.05"
              value={zoomScale}
              onChange={(e) => onChangeZoomScale(parseFloat(e.target.value))}
              className="flex-1 accent-purple-500 cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
            />
            <button
              onClick={() => onChangeZoomScale(Math.min(1.15, zoomScale + 0.05))}
              className="p-1.5 rounded-lg bg-zinc-950/60 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition active:scale-95 cursor-pointer"
              title="Scale Up"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onChangeZoomScale(1.0)}
              className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[9px] font-mono font-bold text-zinc-300 transition cursor-pointer"
              title="Reset Zoom to 100%"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      <div className="pt-2 mt-2 border-t border-zinc-800 text-[9px] font-mono text-zinc-500 text-center">
        iPod Repurposed Audio Engine • WebAudio DSP • Dolby Atmos 3D
      </div>
    </aside>
  );
};
