import React, { useEffect, useState, useRef } from 'react';
import { Track, IPodView, EQSettings, IPodSkin, BatteryState, HudNotification, MAX_STORAGE_GB, EQPreset } from '../types';
import { audioEngine } from '../utils/audioEngine';
import { 
  Music, 
  Upload, 
  HardDrive, 
  Sliders, 
  Play, 
  Pause, 
  ChevronRight, 
  Lock, 
  Battery, 
  BatteryCharging, 
  Trash2, 
  Check, 
  Sparkles, 
  Sun, 
  Zap, 
  ChevronUp, 
  ChevronDown, 
  Power,
  RotateCcw,
  Moon,
  Clock,
  Radio,
  Vibrate,
  Loader2,
  Volume2
} from 'lucide-react';

interface IPodScreenProps {
  view: IPodView;
  tracks: Track[];
  currentTrack: Track | null;
  isPlaying: boolean;
  isPaused: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  eq: EQSettings;
  skin: IPodSkin;
  displayTheme: 'system' | 'light' | 'dark';
  battery: BatteryState;
  backlightLevel: number;
  selectedIndex: number;
  isLocked: boolean;
  isPoweredOn: boolean;
  isBooting?: boolean;
  hudNotification: HudNotification | null;
  storageCapacityGB?: number;
  deviceName?: string;
  setupStep?: number;
  setupFormatProgress?: number;
  setupLogs?: string[];
  sleepTimerMinutes: number | null; // null = off, -1 = end of song, >0 = minutes remaining
  onUploadTracks: (files: FileList) => void;
  onDeleteTrack: (trackId: string) => void;
  onUpdateEQ: (eq: EQSettings) => void;
  onChangeSkin: (skin: IPodSkin) => void;
  onChangeDisplayTheme: (mode: 'system' | 'light' | 'dark') => void;
  onChangeBacklight: (level: number) => void;
  onSelectSetupOption?: (step: number, optionIdx: number) => void;
  onSelectResetOption?: (optionIdx: number) => void;
  onSetSleepTimer?: (minutes: number | null) => void;
}

export const IPodScreen: React.FC<IPodScreenProps> = ({
  view,
  tracks,
  currentTrack,
  isPlaying,
  isPaused,
  currentTime,
  duration,
  volume,
  eq,
  skin,
  displayTheme,
  battery,
  backlightLevel,
  selectedIndex,
  isLocked,
  isPoweredOn,
  isBooting = false,
  hudNotification,
  storageCapacityGB = 20,
  deviceName = 'iPod',
  setupStep = 1,
  setupFormatProgress = 0,
  setupLogs = [],
  sleepTimerMinutes = null,
  onUploadTracks,
  onDeleteTrack,
  onUpdateEQ,
  onChangeSkin,
  onChangeDisplayTheme,
  onChangeBacklight,
  onSelectSetupOption,
  onSelectResetOption,
  onSetSleepTimer,
}) => {
  const [dragActive, setDragActive] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const [trackProgress, setTrackProgress] = useState<number>(0);

  // Keep selected list item in viewport when scrolling via click wheel
  useEffect(() => {
    if (listContainerRef.current) {
      const selectedEl = listContainerRef.current.children[selectedIndex] as HTMLElement;
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [selectedIndex, view, setupStep]);

  useEffect(() => {
    if (duration > 0) {
      setTrackProgress((currentTime / duration) * 100);
    } else {
      setTrackProgress(0);
    }
  }, [currentTime, duration]);

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const getBrightnessLabel = (level: number) => {
    if (level <= 25) return 'LOW (25%) • Battery Saver';
    if (level <= 50) return 'MEDIUM (50%) • Balanced';
    return 'HIGH (100%) • Sunlight Crisp';
  };

  const backlightGlow =
    backlightLevel > 75
      ? '0 0 25px rgba(56, 189, 248, 0.45), inset 0 0 15px rgba(255, 255, 255, 0.35)'
      : backlightLevel > 40
      ? '0 0 15px rgba(56, 189, 248, 0.25), inset 0 0 10px rgba(255, 255, 255, 0.2)'
      : '0 0 6px rgba(0, 0, 0, 0.6)';

  // Calculate used storage in MB
  const totalUsedMB = tracks.reduce((acc, t) => acc + (t.sizeMB || 4.2), 0);
  const maxStorageMB = storageCapacityGB * 1024;
  const usedPercent = Math.min(100, Math.max(0.1, (totalUsedMB / maxStorageMB) * 100));
  const freeStorageGB = Math.max(0, (maxStorageMB - totalUsedMB) / 1024);

  // Drag & Drop event handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadTracks(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadTracks(e.target.files);
    }
  };

  // Main menu items list
  const menuItems = [
    { id: 'now_playing', label: 'Now Playing', icon: <Play className="w-3.5 h-3.5" /> },
    { id: 'songs', label: `Songs (${tracks.length})`, icon: <Music className="w-3.5 h-3.5" /> },
    { id: 'delete_songs', label: `Delete Songs (${tracks.length})`, icon: <Trash2 className="w-3.5 h-3.5 text-rose-500" /> },
    { id: 'upload', label: `Upload Music (${storageCapacityGB}GB)`, icon: <Upload className="w-3.5 h-3.5" /> },
    { id: 'storage', label: `${storageCapacityGB}GB Storage Bank`, icon: <HardDrive className="w-3.5 h-3.5" /> },
    { id: 'equalizer', label: eq.dolbyAtmos ? 'EQ (Dolby Atmos 3D)' : 'Equalizer & Audio', icon: <Sliders className="w-3.5 h-3.5 text-sky-400" /> },
    { id: 'sleep_timer', label: sleepTimerMinutes ? `Sleep Timer (${sleepTimerMinutes}m)` : 'Sleep Timer', icon: <Moon className="w-3.5 h-3.5 text-indigo-400" /> },
    { id: 'backlight', label: `LCD Backlight (${backlightLevel}%)`, icon: <Sun className="w-3.5 h-3.5" /> },
    { id: 'settings', label: 'iPod Color Themes', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'reset', label: 'Restart & Reset System', icon: <Power className="w-3.5 h-3.5 text-rose-400" /> },
  ];

  // Calculate battery bar color and style
  const getBatteryColor = () => {
    if (battery.isCharging) return 'text-emerald-600 fill-emerald-600';
    if (battery.level > 40) return 'text-zinc-800';
    if (battery.level > 20) return 'text-amber-600';
    return 'text-red-600 animate-pulse';
  };

  const isDarkMode =
    displayTheme === 'dark' ||
    (displayTheme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const screenBgClass = isDarkMode
    ? 'bg-gradient-to-b from-zinc-900 via-zinc-950 to-black text-zinc-100'
    : 'bg-gradient-to-b from-sky-100 via-sky-50 to-white text-zinc-900';

  const statusBarClass = isDarkMode
    ? 'bg-gradient-to-b from-zinc-800 via-zinc-900 to-zinc-950 border-b border-zinc-700 text-zinc-200'
    : 'bg-gradient-to-b from-zinc-200 via-zinc-100 to-zinc-300 border-b border-zinc-400 text-zinc-800';

  const textPrimaryClass = isDarkMode ? 'text-zinc-100' : 'text-zinc-900';
  const textSecondaryClass = isDarkMode ? 'text-zinc-400' : 'text-zinc-600';
  const cardBgClass = isDarkMode ? 'bg-zinc-800/80 border-zinc-700 text-zinc-200' : 'bg-white/80 border-zinc-300 text-zinc-800';

  return (
    <div
      className={`w-full flex-1 min-h-0 h-full ${screenBgClass} border-4 border-zinc-700 rounded-xl font-sans flex flex-col justify-between overflow-hidden relative select-none transition-all duration-300`}
      style={{
        filter: `brightness(${Math.max(40, backlightLevel)}%) contrast(${backlightLevel >= 95 ? '108%' : '100%'})`,
        boxShadow: backlightGlow,
      }}
    >
      {/* iPod Glass Reflection Line */}
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-transparent via-white/10 to-transparent z-20" />

      {/* FLOATING HUD OVERLAY NOTIFICATION */}
      {hudNotification && (
        <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 bg-zinc-900/95 text-white rounded-xl p-3 shadow-2xl border border-zinc-700 flex flex-col items-center justify-center gap-1 z-50 backdrop-blur-md animate-in fade-in zoom-in duration-150">
          <div className="text-[10px] font-bold uppercase tracking-widest text-sky-400 font-mono">
            {hudNotification.type}
          </div>
          <div className="text-sm font-black font-mono text-zinc-100 text-center">
            {hudNotification.text}
          </div>
          {hudNotification.subtext && (
            <div className="text-[10px] text-zinc-400 font-mono text-center">
              {hudNotification.subtext}
            </div>
          )}
        </div>
      )}

      {/* TOP STATUS BAR */}
      <div className={`h-7 ${statusBarClass} px-2 flex items-center justify-between text-xs font-bold shrink-0 z-10 shadow-sm`}>
        <div className="flex items-center gap-1.5 truncate">
          {isLocked && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
          {isPlaying ? (
            <Play className="w-3 h-3 text-emerald-500 fill-emerald-500 shrink-0" />
          ) : isPaused ? (
            <Pause className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
          ) : (
            <div className="w-2.5 h-2.5 rounded-sm bg-zinc-500 shrink-0" />
          )}

          {/* Sleep Timer Indicator */}
          {sleepTimerMinutes !== null && (
            <span className="flex items-center gap-0.5 px-1 py-0.2 rounded bg-indigo-500/20 text-indigo-400 font-mono text-[9px] font-extrabold shrink-0">
              <Moon className="w-2.5 h-2.5" />
              <span>{sleepTimerMinutes === -1 ? 'Song End' : `${sleepTimerMinutes}m`}</span>
            </span>
          )}

          {/* Dolby Atmos Indicator */}
          {eq.dolbyAtmos && (
            <span className="hidden sm:inline-block px-1 py-0.2 rounded bg-sky-500 text-white font-mono text-[8px] font-black tracking-tighter shrink-0">
              ATMOS
            </span>
          )}

          <span className="truncate max-w-[90px] sm:max-w-[120px] uppercase font-semibold text-[11px]">
            {view === 'menu'
              ? deviceName || 'iPod'
              : view === 'now_playing'
              ? 'Now Playing'
              : view === 'songs'
              ? 'Songs'
              : view === 'delete_songs'
              ? 'Delete Songs'
              : view === 'upload'
              ? 'Upload Music'
              : view === 'storage'
              ? `${storageCapacityGB}GB Memory`
              : view === 'equalizer'
              ? 'Dolby Atmos EQ'
              : view === 'sleep_timer'
              ? 'Sleep Timer'
              : view === 'backlight'
              ? 'Brightness'
              : view === 'reset'
              ? 'System Reset'
              : view === 'setup'
              ? `Setup (Step ${setupStep}/6)`
              : 'Settings'}
          </span>
        </div>

        {/* Real Life Battery & Status */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`text-[9px] px-1 py-0.5 rounded font-mono font-bold hidden sm:inline ${isDarkMode ? 'bg-zinc-800 text-sky-300' : 'bg-sky-200/80 text-sky-700'}`}>
            {backlightLevel}%
          </span>

          <div className="flex items-center gap-1 font-mono text-[10px] font-bold">
            <span>{Math.round(battery.level)}%</span>
            {battery.isCharging ? (
              <BatteryCharging className="w-4 h-4 text-emerald-500 animate-pulse" />
            ) : (
              <Battery className={`w-4 h-4 ${getBatteryColor()}`} />
            )}
          </div>
        </div>
      </div>

      {/* LOW BATTERY WARNING OVERLAY */}
      {battery.level <= 10 && !battery.isCharging && (
        <div className="bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 text-center flex items-center justify-center gap-1 z-30 animate-pulse">
          <span>⚠️ Very Low Battery ({battery.level}%) - Plug in device</span>
        </div>
      )}

      {/* VINTAGE POWERED OFF SCREEN */}
      {!isPoweredOn && (
        <div className="absolute inset-0 bg-black z-40 flex flex-col items-center justify-center text-zinc-600 select-none">
          <div className="w-10 h-10 rounded-full border border-zinc-800 flex items-center justify-center mb-2">
            <span className="text-sm font-bold">⏻</span>
          </div>
          <span className="text-xs font-mono tracking-widest uppercase">iPod Offline</span>
          <span className="text-[10px] font-mono text-zinc-700 mt-1">Tap Power button to Turn On</span>
        </div>
      )}

      {/* AUTHENTIC VINTAGE APPLE BOOT SCREEN */}
      {isBooting && isPoweredOn && (
        <div className="absolute inset-0 bg-black z-40 flex flex-col items-center justify-center text-white select-none animate-in fade-in duration-300">
          {/* Classic Vintage Monochrome Apple Logo with Lucite Sheen */}
          <div className="relative mb-6">
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-b from-zinc-100 via-zinc-300 to-zinc-400 rounded-3xl flex items-center justify-center shadow-[0_0_40px_rgba(255,255,255,0.3),inset_0_2px_4px_rgba(255,255,255,0.9),inset_0_-4px_8px_rgba(0,0,0,0.4)] border border-white/40">
              <span className="text-4xl sm:text-5xl font-black text-zinc-950 drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]"></span>
            </div>
            {/* Subtle Metallic Highlight */}
            <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-white/60 blur-[1px]" />
          </div>

          {/* Classic iPod Progress Bar */}
          <div className="w-40 sm:w-48 space-y-2 flex flex-col items-center">
            <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden border border-zinc-700/80 p-0.5 shadow-inner">
              <div className="h-full bg-gradient-to-r from-zinc-300 via-white to-zinc-200 rounded-full animate-[progress_1.6s_ease-in-out_infinite] shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
            </div>
            <div className="text-[10px] font-mono tracking-widest text-zinc-400 font-bold uppercase animate-pulse">
              APPLE COMPUTER, INC.
            </div>
          </div>
        </div>
      )}

      {/* SCREEN CONTENT AREA */}
      <div className="flex-1 min-h-0 relative overflow-hidden flex flex-col">
        
        {/* VIEW 0: ON-SCREEN SETUP ASSISTANT */}
        {view === 'setup' && (
          <div className="flex flex-col h-full justify-between p-2">
            <div className={`flex justify-between items-center text-xs font-bold border-b pb-1 ${isDarkMode ? 'border-zinc-800' : 'border-zinc-300'}`}>
              <span className="font-mono text-sky-400 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                <span>
                  {setupStep === 1 && 'STEP 1: TARGET DEVICE'}
                  {setupStep === 2 && 'STEP 2: STORAGE CAPACITY'}
                  {setupStep === 3 && 'STEP 3: HAPTICS & SOUND'}
                  {setupStep === 4 && 'STEP 4: CHASSIS SKIN'}
                  {setupStep === 5 && 'STEP 5: MUSIC LIBRARY'}
                  {setupStep === 6 && 'STEP 6: FLASHING FIRMWARE'}
                </span>
              </span>
              <span className="text-[10px] font-mono opacity-70">Step {setupStep}/6</span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 custom-scrollbar my-1 space-y-1.5" ref={listContainerRef}>
              {setupStep === 1 && (
                [
                  { title: '📱 Old Android Phone Repurpose', desc: 'Optimized tactile click haptics & fullscreen portrait kiosk' },
                  { title: '🍏 Old iPhone / iPod Touch', desc: 'Retina LCD high-contrast display with vintage Apple DAC' },
                  { title: '📻 Stereo Dock Station', desc: 'Audio line-out dock configuration with punchy analog output' },
                  { title: '💻 Desktop Audiophile DAC', desc: 'Bit-perfect neutral frequency curve with master studio EQ' },
                  { title: '⚡ 1-Click Express Auto-Setup', desc: 'Instantly configures default 20GB Apple iPod settings' },
                ].map((item, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <div
                      key={idx}
                      onClick={() => onSelectSetupOption?.(1, idx)}
                      className={`p-2 rounded text-xs font-bold transition cursor-pointer flex flex-col ${
                        isSelected
                          ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow ring-1 ring-blue-300'
                          : `${cardBgClass} hover:bg-zinc-500/20`
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between">
                        <span>{item.title}</span>
                        {isSelected && <ChevronRight className="w-3.5 h-3.5" />}
                      </div>
                      <div className="text-[9px] opacity-80 font-normal mt-0.5">{item.desc}</div>
                    </div>
                  );
                })
              )}

              {setupStep === 2 && (
                [
                  { title: '💾 20GB Flash Partition', desc: 'Holds ~5,000 Songs (Original 4th Gen Classic)' },
                  { title: '💾 30GB Flash Partition', desc: 'Holds ~7,500 Songs (iPod 5th Gen Video Slim)' },
                  { title: '💾 60GB Flash Partition', desc: 'Holds ~15,000 Songs (iPod 5th Gen Video Thick)' },
                  { title: '💾 80GB Flash Partition', desc: 'Holds ~20,000 Songs (iPod 6th Gen Classic)' },
                  { title: '💾 160GB SSD Mod Partition', desc: 'Holds ~40,000 Songs (Ultimate Lossless Storage)' },
                ].map((item, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <div
                      key={idx}
                      onClick={() => onSelectSetupOption?.(2, idx)}
                      className={`p-2 rounded text-xs font-bold transition cursor-pointer flex flex-col ${
                        isSelected
                          ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow ring-1 ring-blue-300'
                          : `${cardBgClass} hover:bg-zinc-500/20`
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between">
                        <span>{item.title}</span>
                        {isSelected && <ChevronRight className="w-3.5 h-3.5" />}
                      </div>
                      <div className="text-[9px] opacity-80 font-normal mt-0.5">{item.desc}</div>
                    </div>
                  );
                })
              )}

              {setupStep === 3 && (
                [
                  { title: '📳 Strong Haptic Click Feedback', desc: 'Deep haptic pulse on every wheel tick and button press' },
                  { title: '📳 Subtle Gentle Haptics', desc: 'Soft micro-haptic clicks for quiet listening' },
                  { title: '🔇 Muted Haptics (Audio Click Only)', desc: 'Speaker click sound without physical vibration' },
                  { title: '🔊 Toggle Wheel Audio Sound Click', desc: 'Enables or disables mechanical click sound' },
                ].map((item, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <div
                      key={idx}
                      onClick={() => onSelectSetupOption?.(3, idx)}
                      className={`p-2 rounded text-xs font-bold transition cursor-pointer flex flex-col ${
                        isSelected
                          ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow ring-1 ring-blue-300'
                          : `${cardBgClass} hover:bg-zinc-500/20`
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between">
                        <span>{item.title}</span>
                        {isSelected && <ChevronRight className="w-3.5 h-3.5" />}
                      </div>
                      <div className="text-[9px] opacity-80 font-normal mt-0.5">{item.desc}</div>
                    </div>
                  );
                })
              )}

              {setupStep === 4 && (
                [
                  { title: '⚙️ Classic Silver (5th Gen)', desc: 'Iconic brushed metallic aluminum finish' },
                  { title: '⚪ Glossy White (4th Gen)', desc: 'Vintage Lucite acrylic mirror finish' },
                  { title: '⚫ Piano Black (Video Edition)', desc: 'Sleek dark high-gloss obsidian casing' },
                  { title: '🌸 iPod Mini Hot Pink', desc: 'Anodized vibrant pink retro chassis' },
                  { title: '🔴 U2 Special Edition Red', desc: 'Matte black body with crimson click wheel' },
                  { title: '🔵 iPod Mini Electric Blue', desc: 'Anodized cool blue metallic enclosure' },
                ].map((item, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <div
                      key={idx}
                      onClick={() => onSelectSetupOption?.(4, idx)}
                      className={`p-2 rounded text-xs font-bold transition cursor-pointer flex flex-col ${
                        isSelected
                          ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow ring-1 ring-blue-300'
                          : `${cardBgClass} hover:bg-zinc-500/20`
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between">
                        <span>{item.title}</span>
                        {isSelected && <ChevronRight className="w-3.5 h-3.5" />}
                      </div>
                      <div className="text-[9px] opacity-80 font-normal mt-0.5">{item.desc}</div>
                    </div>
                  );
                })
              )}

              {setupStep === 5 && (
                [
                  { title: '🧹 Empty Clean Slate Library (0 Songs)', desc: 'Start completely empty • Upload your personal MP3s' },
                  { title: '🎵 Preload 3 Demo Synth Tracks', desc: 'Includes offline sample audio synth tracks for immediate playback' },
                ].map((item, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <div
                      key={idx}
                      onClick={() => onSelectSetupOption?.(5, idx)}
                      className={`p-2 rounded text-xs font-bold transition cursor-pointer flex flex-col ${
                        isSelected
                          ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow ring-1 ring-blue-300'
                          : `${cardBgClass} hover:bg-zinc-500/20`
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between">
                        <span>{item.title}</span>
                        {isSelected && <ChevronRight className="w-3.5 h-3.5" />}
                      </div>
                      <div className="text-[9px] opacity-80 font-normal mt-0.5">{item.desc}</div>
                    </div>
                  );
                })
              )}

              {setupStep === 6 && (
                <div className="space-y-2 py-1">
                  <div className="flex items-center justify-between text-xs font-bold font-mono">
                    <span>{setupFormatProgress < 100 ? 'PARTITIONING DISK...' : 'PARTITION COMPLETE!'}</span>
                    <span className="text-sky-400">{setupFormatProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden border border-zinc-700">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-150"
                      style={{ width: `${setupFormatProgress}%` }}
                    />
                  </div>

                  <div className="bg-black/40 rounded p-2 text-[9px] font-mono space-y-1 max-h-24 overflow-y-auto text-zinc-300 border border-white/5">
                    {setupLogs.map((log, i) => (
                      <div key={i} className="flex items-center gap-1 text-emerald-400">
                        <span>✓</span>
                        <span>{log}</span>
                      </div>
                    ))}
                    {setupFormatProgress < 100 && (
                      <div className="flex items-center gap-1 text-sky-400 animate-pulse">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        <span>Applying Apple iPod partition tables...</span>
                      </div>
                    )}
                  </div>

                  {setupFormatProgress >= 100 && (
                    <div
                      onClick={() => onSelectSetupOption?.(6, 0)}
                      className="mt-2 p-2.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-500 text-white text-center font-bold text-xs shadow-lg animate-pulse cursor-pointer"
                    >
                      <span>▶ PRESS SELECT TO LAUNCH IPOD</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="text-[9px] font-mono opacity-70 text-center pt-1 border-t border-black/10 flex justify-between px-1">
              <span>{setupStep > 1 && setupStep < 6 ? 'MENU: Back' : 'iPod Setup Wizard'}</span>
              <span className="font-bold">Scroll Wheel • Press SELECT</span>
            </div>
          </div>
        )}

        {/* VIEW 1: MAIN MENU */}
        {view === 'menu' && (
          <div className="flex h-full">
            <div className="w-1/2 flex flex-col justify-between border-r border-black/15 pr-0.5">
              <div className="overflow-y-auto custom-scrollbar flex-1 space-y-0.5" ref={listContainerRef}>
                {menuItems.map((item, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between px-2 py-1 text-xs font-semibold rounded cursor-pointer transition ${
                        isSelected
                          ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow'
                          : `${textPrimaryClass} hover:bg-zinc-500/10`
                      }`}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span className={isSelected ? 'text-white' : 'text-zinc-500'}>{item.icon}</span>
                        <span className="truncate">{item.label}</span>
                      </div>
                      {isSelected && <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
                    </div>
                  );
                })}
              </div>

              <div className="text-[9px] font-mono opacity-50 px-2 py-0.5 border-t border-black/10 flex justify-between">
                <span>{tracks.length} Songs</span>
                <span>{storageCapacityGB}GB Flash</span>
              </div>
            </div>

            <div className="w-1/2 flex flex-col items-center justify-center p-2 text-center relative overflow-hidden">
              {currentTrack ? (
                <div className="flex flex-col items-center w-full">
                  <div
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg shadow-md flex items-center justify-center mb-1.5 border border-black/10 relative overflow-hidden"
                    style={{ backgroundColor: currentTrack.coverColor || '#3b82f6' }}
                  >
                    <Music className="w-8 h-8 text-white/90" />
                    {isPlaying && (
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                        <div className="flex gap-0.5 items-end h-5">
                          <span className="w-1 bg-white animate-[bounce_0.6s_infinite] h-3" />
                          <span className="w-1 bg-white animate-[bounce_0.8s_infinite] h-5" />
                          <span className="w-1 bg-white animate-[bounce_0.5s_infinite] h-2" />
                          <span className="w-1 bg-white animate-[bounce_0.7s_infinite] h-4" />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="text-xs font-bold truncate max-w-[130px]">{currentTrack.title}</div>
                  <div className={`text-[10px] truncate max-w-[120px] ${textSecondaryClass}`}>{currentTrack.artist}</div>
                </div>
              ) : (
                <div className="flex flex-col items-center text-center opacity-60">
                  <div className="w-14 h-14 rounded-full border-2 border-dashed border-zinc-400 flex items-center justify-center mb-1">
                    <Music className="w-6 h-6 text-zinc-500" />
                  </div>
                  <span className="text-[11px] font-bold">Library Ready</span>
                  <span className="text-[9px]">Select Upload Music</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: NOW PLAYING */}
        {view === 'now_playing' && (
          <div className="flex flex-col h-full justify-between p-2">
            {currentTrack ? (
              <>
                <div className="flex items-center gap-3">
                  <div
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg shadow-lg flex items-center justify-center shrink-0 border border-black/10 relative"
                    style={{ backgroundColor: currentTrack.coverColor || '#3b82f6' }}
                  >
                    <Music className="w-8 h-8 text-white/90" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-extrabold truncate">{currentTrack.title}</div>
                    <div className={`text-[11px] font-medium truncate ${textSecondaryClass}`}>{currentTrack.artist}</div>
                    <div className="text-[9px] font-mono opacity-60 truncate mt-0.5">{currentTrack.album || 'iPod Audio Bank'}</div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[9px] font-mono px-1 rounded bg-black/10 font-bold">
                        {currentTrack.sizeMB?.toFixed(1) || '4.2'} MB
                      </span>
                      {eq.dolbyAtmos && (
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-sky-500 text-white font-bold">
                          DOLBY ATMOS 3D
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-1 my-auto">
                  <div className="w-full h-2 bg-zinc-300 dark:bg-zinc-800 rounded-full overflow-hidden border border-black/10">
                    <div
                      className="h-full bg-gradient-to-r from-blue-600 to-sky-400 transition-all duration-200"
                      style={{ width: `${Math.min(100, Math.max(0, trackProgress))}%` }}
                    />
                  </div>
                  <div className={`flex justify-between text-[10px] font-mono font-bold ${textSecondaryClass}`}>
                    <span>{formatTime(currentTime)}</span>
                    <span>-{formatTime(Math.max(0, duration - currentTime))}</span>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-1 h-6">
                  {[...Array(16)].map((_, i) => (
                    <span
                      key={i}
                      className={`w-1 rounded-full transition-all duration-150 ${
                        isPlaying ? 'bg-gradient-to-t from-blue-600 to-sky-400' : 'bg-zinc-400 dark:bg-zinc-700'
                      }`}
                      style={{
                        height: isPlaying ? `${Math.max(4, Math.sin(currentTime * 4 + i) * 18 + 8)}px` : '4px',
                      }}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center opacity-60">
                <Music className="w-10 h-10 mb-2" />
                <span className="text-xs font-bold">No Track Selected</span>
                <span className="text-[10px]">Go to Songs or Upload Music to play</span>
              </div>
            )}
          </div>
        )}

        {/* VIEW 3: SONGS LIST */}
        {view === 'songs' && (
          <div className="flex flex-col h-full justify-between p-1">
            <div className="overflow-y-auto custom-scrollbar flex-1 space-y-0.5" ref={listContainerRef}>
              {tracks.length > 0 ? (
                tracks.map((track, idx) => {
                  const isSelected = selectedIndex === idx;
                  const isCurrentPlaying = currentTrack?.id === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`flex items-center justify-between px-2 py-1 text-xs rounded transition cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow'
                          : `${textPrimaryClass} hover:bg-zinc-500/10`
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-[10px] font-mono opacity-60 w-4">{idx + 1}.</span>
                        <div className="truncate">
                          <span className="font-bold">{track.title}</span>
                          <span className={`text-[10px] ml-1.5 opacity-80`}>- {track.artist}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {isCurrentPlaying && isPlaying && <Play className="w-3 h-3 text-emerald-400 fill-emerald-400" />}
                        <span className="text-[10px] font-mono opacity-70">{formatTime(track.duration || 180)}</span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center py-6 opacity-70">
                  <Music className="w-8 h-8 mb-1 text-zinc-400" />
                  <span className="text-xs font-bold">Music Library Empty</span>
                  <span className="text-[10px]">Select Upload Music in menu</span>
                </div>
              )}
            </div>

            <div className="text-[9px] font-mono opacity-60 text-center pt-0.5 border-t border-black/10">
              Scroll wheel to browse • Press SELECT to play track
            </div>
          </div>
        )}

        {/* VIEW: DELETE SONGS */}
        {view === 'delete_songs' && (
          <div className="flex flex-col h-full justify-between p-1">
            <div className={`flex justify-between items-center text-xs font-bold border-b pb-1 px-1 text-rose-500 ${isDarkMode ? 'border-zinc-800' : 'border-zinc-300'}`}>
              <span className="flex items-center gap-1">
                <Trash2 className="w-3.5 h-3.5" />
                <span>SELECT SONG TO REMOVE</span>
              </span>
              <span className="text-[10px] font-mono opacity-80">{tracks.length} Songs</span>
            </div>

            <div className="overflow-y-auto custom-scrollbar flex-1 space-y-0.5 my-1" ref={listContainerRef}>
              {tracks.length > 0 ? (
                tracks.map((track, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <div
                      key={track.id}
                      onClick={() => onDeleteTrack(track.id)}
                      className={`flex items-center justify-between px-2 py-1 text-xs rounded transition cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow ring-1 ring-rose-300'
                          : `${textPrimaryClass} hover:bg-zinc-500/10`
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <Trash2 className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-rose-500'}`} />
                        <div className="truncate">
                          <span className="font-bold">{track.title}</span>
                          <span className="text-[10px] ml-1 opacity-80">({track.sizeMB?.toFixed(1) || '4.2'}MB)</span>
                        </div>
                      </div>
                      <span className="text-[9px] font-mono font-bold px-1 rounded bg-black/20">
                        DELETE
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center py-6 opacity-70">
                  <Check className="w-8 h-8 mb-1 text-emerald-500" />
                  <span className="text-xs font-bold">All Stored Songs Removed</span>
                  <span className="text-[10px]">Disk is clean & empty</span>
                </div>
              )}
            </div>

            <div className="text-[9px] font-mono opacity-60 text-center pt-0.5 border-t border-black/10 flex justify-between px-1">
              <span>MENU: Back</span>
              <span className="font-bold text-rose-500">Press SELECT to Delete</span>
            </div>
          </div>
        )}

        {/* VIEW 4: UPLOAD MUSIC */}
        {view === 'upload' && (
          <div
            className="flex flex-col h-full justify-between p-2"
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`flex-1 border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-3 text-center cursor-pointer transition ${
                dragActive
                  ? 'border-sky-500 bg-sky-500/10'
                  : 'border-zinc-400/60 dark:border-zinc-700 hover:border-sky-400'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="audio/*,.mp3,.wav,.m4a"
                className="hidden"
                onChange={handleFileChange}
              />
              <Upload className="w-8 h-8 text-sky-500 mb-1 animate-bounce" />
              <div className="text-xs font-bold">Select or Drop Audio Files</div>
              <div className={`text-[10px] mt-0.5 ${textSecondaryClass}`}>Supports MP3, WAV, AAC, M4A</div>
              <div className="mt-2 px-2.5 py-1 rounded-full bg-blue-600 text-white font-mono text-[10px] font-bold shadow">
                Browse Files
              </div>
            </div>

            <div className="pt-1.5 flex items-center justify-between text-[9px] font-mono opacity-70">
              <span>Flash Storage: {storageCapacityGB}GB</span>
              <span>Free: {freeStorageGB.toFixed(2)}GB</span>
            </div>
          </div>
        )}

        {/* VIEW 5: STORAGE BANK */}
        {view === 'storage' && (
          <div className="flex flex-col h-full justify-between p-2">
            <div className="space-y-2">
              <div className={`flex justify-between items-center text-xs font-bold border-b pb-1 ${isDarkMode ? 'border-zinc-800' : 'border-zinc-300'}`}>
                <span>OFFLINE {storageCapacityGB}GB STORAGE BANK</span>
                <span className="text-blue-500">{freeStorageGB.toFixed(2)} GB FREE</span>
              </div>

              <div className="space-y-1">
                <div className={`flex justify-between text-[10px] font-mono font-bold ${textSecondaryClass}`}>
                  <span>USED: {totalUsedMB.toFixed(1)} MB</span>
                  <span>CAPACITY: {storageCapacityGB} GB</span>
                </div>
                <div className="w-full h-3 bg-zinc-300 dark:bg-zinc-800 rounded-full overflow-hidden border border-black/10 flex">
                  <div
                    className="h-full bg-gradient-to-r from-blue-600 to-sky-400"
                    style={{ width: `${Math.max(1, usedPercent)}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className={`p-2 rounded border text-center ${cardBgClass}`}>
                  <div className="text-sm font-extrabold font-mono text-sky-500">{tracks.length}</div>
                  <div className="text-[9px] opacity-70 font-mono">TRACKS LOADED</div>
                </div>
                <div className={`p-2 rounded border text-center ${cardBgClass}`}>
                  <div className="text-sm font-extrabold font-mono text-emerald-500">100%</div>
                  <div className="text-[9px] opacity-70 font-mono">OFFLINE LOCAL</div>
                </div>
              </div>
            </div>

            <div className="text-[9px] font-mono opacity-60 text-center pt-1 border-t border-black/10">
              Hardware Flash Memory • Zero Cloud Dependence
            </div>
          </div>
        )}

        {/* VIEW 6: HARDWARE EQUALIZER & DOLBY ATMOS 3D SPATIAL AUDIO */}
        {view === 'equalizer' && (
          <div className="flex flex-col h-full justify-between p-2">
            <div className={`text-xs font-bold border-b pb-1 flex items-center justify-between ${isDarkMode ? 'border-zinc-800' : 'border-zinc-300'}`}>
              <span className="flex items-center gap-1">
                <Sliders className="w-3.5 h-3.5 text-sky-400" />
                <span>EQUALIZER & DOLBY ATMOS</span>
              </span>
              <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-sky-500 text-white font-bold">
                {eq.dolbyAtmos ? 'ATMOS ON' : 'STEREO'}
              </span>
            </div>

            <div className="space-y-1 my-auto overflow-y-auto custom-scrollbar pr-0.5" ref={listContainerRef}>
              {[
                { 
                  id: 'dolby-atmos', 
                  label: '🌌 Dolby Atmos 3D Spatial Audio', 
                  desc: 'Expanded 3D soundstage, binaural surround & deep sub-bass',
                  active: eq.dolbyAtmos,
                  action: () => onUpdateEQ({ ...eq, dolbyAtmos: !eq.dolbyAtmos, preset: !eq.dolbyAtmos ? 'dolby-atmos' : 'flat-studio' })
                },
                { 
                  id: 'vintage-apple', 
                  label: '🍏 Vintage Apple Wolfson DAC', 
                  desc: 'Signature warm acoustic profile from iPod Classic 5th Gen',
                  active: eq.preset === 'vintage-apple',
                  action: () => onUpdateEQ({ ...eq, preset: 'vintage-apple', dolbyAtmos: false, bass: 3, treble: 2 })
                },
                { 
                  id: 'bass-boost', 
                  label: '💥 Club Bass Boost (+9dB)', 
                  desc: 'Deep impactful low-end punch for electronic & hip-hop',
                  active: eq.preset === 'bass-boost',
                  action: () => onUpdateEQ({ ...eq, preset: 'bass-boost', dolbyAtmos: false, bass: 6, treble: 2, bassBoost: true })
                },
                { 
                  id: 'vocal-acoustic', 
                  label: '🎙️ Vocal Clarity & Acoustic', 
                  desc: 'Crisp high-frequency sparkle & mid-range voice focus',
                  active: eq.preset === 'vocal-acoustic',
                  action: () => onUpdateEQ({ ...eq, preset: 'vocal-acoustic', dolbyAtmos: false, bass: 0, treble: 5 })
                },
                { 
                  id: 'flat-studio', 
                  label: '🎧 Flat / Studio Reference', 
                  desc: 'Bit-perfect untouched neutral curve for studio headphones',
                  active: eq.preset === 'flat-studio' && !eq.dolbyAtmos,
                  action: () => onUpdateEQ({ ...eq, preset: 'flat-studio', dolbyAtmos: false, bass: 0, treble: 0, bassBoost: false })
                },
              ].map((item, idx) => {
                const isSelected = selectedIndex === idx;
                return (
                  <div
                    key={item.id}
                    onClick={item.action}
                    className={`p-1.5 rounded text-xs font-bold transition cursor-pointer flex flex-col ${
                      isSelected
                        ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow ring-1 ring-blue-300'
                        : `${cardBgClass} hover:bg-zinc-500/20`
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="truncate">{item.label}</span>
                      {item.active && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    </div>
                    <div className="text-[9px] opacity-75 font-normal truncate mt-0.5">{item.desc}</div>
                  </div>
                );
              })}
            </div>

            <div className="text-[9px] font-mono opacity-60 text-center pt-1 border-t border-black/10 flex justify-between px-1">
              <span>MENU: Back</span>
              <span className="font-bold">Scroll Wheel • Press SELECT</span>
            </div>
          </div>
        )}

        {/* VIEW: SLEEP TIMER */}
        {view === 'sleep_timer' && (
          <div className="flex flex-col h-full justify-between p-2">
            <div className={`text-xs font-bold border-b pb-1 flex items-center justify-between text-indigo-400 ${isDarkMode ? 'border-zinc-800' : 'border-zinc-300'}`}>
              <span className="flex items-center gap-1.5">
                <Moon className="w-3.5 h-3.5" />
                <span>IPOD SLEEP TIMER</span>
              </span>
              <span className="text-[10px] font-mono opacity-80">
                {sleepTimerMinutes ? `${sleepTimerMinutes}m active` : 'OFF'}
              </span>
            </div>

            <div className="space-y-1.5 my-auto overflow-y-auto custom-scrollbar pr-0.5" ref={listContainerRef}>
              {[
                { label: 'Off (Disabled)', value: null, desc: 'Music plays continuously without sleep timer' },
                { label: '15 Minutes', value: 15, desc: 'Fades volume out and pauses in 15 minutes' },
                { label: '30 Minutes', value: 30, desc: 'Fades volume out and pauses in 30 minutes' },
                { label: '45 Minutes', value: 45, desc: 'Fades volume out and pauses in 45 minutes' },
                { label: '60 Minutes', value: 60, desc: 'Fades volume out and pauses in 1 hour' },
                { label: 'End of Current Song', value: -1, desc: 'Pauses automatically when playing song finishes' },
              ].map((item, idx) => {
                const isSelected = selectedIndex === idx;
                const isActive = sleepTimerMinutes === item.value;
                return (
                  <div
                    key={idx}
                    onClick={() => onSetSleepTimer?.(item.value)}
                    className={`p-2 rounded text-xs font-bold transition cursor-pointer flex flex-col ${
                      isSelected
                        ? 'bg-gradient-to-r from-indigo-600 to-sky-500 text-white shadow ring-1 ring-indigo-300'
                        : `${cardBgClass} hover:bg-zinc-500/20`
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>{item.label}</span>
                      {isActive && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <div className="text-[9px] opacity-75 font-normal mt-0.5">{item.desc}</div>
                  </div>
                );
              })}
            </div>

            <div className="text-[9px] font-mono opacity-60 text-center pt-1 border-t border-black/10 flex justify-between px-1">
              <span>MENU: Back</span>
              <span className="font-bold">Scroll Wheel • Press SELECT</span>
            </div>
          </div>
        )}

        {/* VIEW 7: BACKLIGHT BRIGHTNESS */}
        {view === 'backlight' && (
          <div className="flex flex-col h-full justify-between p-2">
            <div className={`text-xs font-bold border-b pb-1 flex items-center justify-between ${isDarkMode ? 'border-zinc-800' : 'border-zinc-300'}`}>
              <span>LCD BRIGHTNESS ({backlightLevel}%)</span>
              <Sun className="w-4 h-4 text-amber-500 animate-pulse" />
            </div>

            <div className="bg-gradient-to-r from-blue-600 to-sky-500 text-white rounded-lg p-2 text-center shadow">
              <div className="text-[10px] font-mono uppercase font-bold tracking-widest opacity-80">
                DISPLAY BRIGHTNESS
              </div>
              <div className="text-sm sm:text-base font-extrabold font-mono tracking-wide mt-0.5">
                {getBrightnessLabel(backlightLevel)}
              </div>
            </div>

            <div className="space-y-1">
              {[
                { level: 25, label: 'LOW BRIGHTNESS (25%)' },
                { level: 50, label: 'MEDIUM BRIGHTNESS (50%)' },
                { level: 100, label: 'HIGH BRIGHTNESS (100%)' },
              ].map((item, idx) => {
                const isSelected = selectedIndex === idx;
                const isActive = backlightLevel === item.level;
                return (
                  <div
                    key={idx}
                    onClick={() => onChangeBacklight(item.level)}
                    className={`flex items-center justify-between px-2 py-1 rounded text-xs font-bold transition cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow ring-1 ring-blue-300'
                        : `${textPrimaryClass} hover:bg-zinc-500/20`
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && <Check className="w-3.5 h-3.5 text-amber-400" />}
                  </div>
                );
              })}
            </div>

            <div className="text-[9px] font-mono opacity-60 text-center">
              Scroll wheel & Press SELECT to adjust screen nits
            </div>
          </div>
        )}

        {/* VIEW 8: SETTINGS, THEME & SKINS */}
        {view === 'settings' && (
          <div className="flex flex-col h-full justify-between p-1.5 overflow-y-auto custom-scrollbar space-y-1.5">
            <div className={`text-[11px] font-extrabold uppercase border-b pb-0.5 ${isDarkMode ? 'border-zinc-800 text-zinc-300' : 'border-zinc-300 text-zinc-800'}`}>
              SELECTABLE SETTINGS (CLICK WHEEL CONTROL)
            </div>

            <div className="space-y-1">
              {[
                { type: 'mode', id: 'system', label: '💻 Auto System Mode' },
                { type: 'mode', id: 'light', label: '☀️ Light Screen Mode' },
                { type: 'mode', id: 'dark', label: '🌙 Dark Screen Mode' },
                { type: 'skin', id: 'ipod-mini-pink', label: '🌸 Metallic Pink Chassis' },
                { type: 'skin', id: 'classic-silver', label: '⚙️ Classic Silver Chassis' },
                { type: 'skin', id: 'glossy-white', label: '⚪ Glossy White Chassis' },
                { type: 'skin', id: 'piano-black', label: '⚫ Piano Black Chassis' },
                { type: 'skin', id: 'ipod-mini-blue', label: '🔵 Mini Metallic Blue' },
                { type: 'skin', id: 'u2-edition', label: '🔴 U2 Special Edition Red' },
              ].map((item, idx) => {
                const isSelected = selectedIndex === idx;
                const isCurrentlyActive =
                  item.type === 'mode' ? displayTheme === item.id : skin === item.id;

                return (
                  <div
                    key={idx}
                    onClick={() => {
                      if (item.type === 'mode') onChangeDisplayTheme(item.id as 'system' | 'light' | 'dark');
                      else onChangeSkin(item.id as IPodSkin);
                    }}
                    className={`flex items-center justify-between px-2 py-1 rounded text-xs font-bold transition cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow ring-1 ring-blue-300'
                        : `${textPrimaryClass} hover:bg-zinc-500/20`
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {isCurrentlyActive && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                  </div>
                );
              })}
            </div>

            <div className="text-[9px] font-mono opacity-60 text-center pt-0.5 border-t border-black/10">
              Scroll wheel to highlight • Press SELECT button on wheel to apply
            </div>
          </div>
        )}

        {/* VIEW 9: RESTART & SYSTEM RESET */}
        {view === 'reset' && (
          <div className="flex flex-col h-full justify-between p-2">
            <div className={`flex justify-between items-center text-xs font-bold border-b pb-1 text-rose-500 ${isDarkMode ? 'border-zinc-800' : 'border-zinc-300'}`}>
              <span className="flex items-center gap-1.5 font-mono">
                <RotateCcw className="w-3.5 h-3.5 text-rose-500" />
                <span>RESTART & SYSTEM RESET</span>
              </span>
              <span className="text-[10px] font-mono opacity-80">{tracks.length} Songs</span>
            </div>

            <div className="space-y-1.5 my-auto overflow-y-auto pr-0.5 custom-scrollbar" ref={listContainerRef}>
              {[
                {
                  id: 'soft-restart',
                  title: '1. Soft Restart iPod System',
                  desc: 'Reboots iPod with Apple chime & splash (preserves songs & settings)',
                  action: () => onSelectResetOption?.(0),
                },
                {
                  id: 're-setup',
                  title: '2. Re-Run Setup Assistant',
                  desc: 'Reconfigure device profile, skin & haptics (preserves loaded songs)',
                  action: () => onSelectResetOption?.(1),
                },
                {
                  id: 'factory-erase',
                  title: '3. Factory Erase & Reset iPod',
                  desc: 'Permanently wipes all songs & settings → Launches fresh Setup',
                  action: () => onSelectResetOption?.(2),
                },
              ].map((item, idx) => {
                const isSelected = selectedIndex === idx;
                return (
                  <div
                    key={item.id}
                    onClick={item.action}
                    className={`p-2 rounded text-xs font-bold transition cursor-pointer flex flex-col ${
                      isSelected
                        ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow ring-1 ring-rose-300'
                        : `${cardBgClass} hover:bg-zinc-500/20`
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center justify-between">
                      <span>{item.title}</span>
                      {isSelected && <ChevronRight className="w-3.5 h-3.5" />}
                    </div>
                    <div className="text-[9px] opacity-80 font-normal mt-0.5">{item.desc}</div>
                  </div>
                );
              })}
            </div>

            <div className="text-[9px] font-mono opacity-60 text-center pt-1 border-t border-black/10 flex justify-between px-1">
              <span>MENU: Back</span>
              <span className="font-bold">Scroll Wheel • Press SELECT</span>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
