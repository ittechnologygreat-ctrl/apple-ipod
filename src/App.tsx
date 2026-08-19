import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Track, IPodView, IPodSkin, EQSettings, BatteryState, HudNotification, DeviceConfig, DeviceTargetMode, EQPreset } from './types';
import {
  saveTrackToDB,
  getAllTracksFromDB,
  getTrackAudioBlob,
  deleteTrackFromDB,
  clearAllTracksFromDB,
} from './utils/indexedDB';
import { audioEngine } from './utils/audioEngine';
import { IPodScreen } from './components/IPodScreen';
import { IPodClickWheel } from './components/IPodClickWheel';
import { DeviceCustomizerBar } from './components/DeviceCustomizerBar';
import { 
  Lock, 
  Unlock, 
  Volume2, 
  Sun, 
  ChevronUp, 
  ChevronDown, 
  Plus, 
  Minus, 
  Maximize, 
  AlertTriangle,
  Palette,
  X,
  Sparkles,
  Moon
} from 'lucide-react';

export default function App() {
  // Check if new user or existing setup
  const [isSetupCompleted, setIsSetupCompleted] = useState<boolean>(() => {
    return localStorage.getItem('ipod_setup_completed') === 'true';
  });

  // Device Configuration & Persistence
  const [deviceConfig, setDeviceConfig] = useState<DeviceConfig>(() => {
    try {
      const saved = localStorage.getItem('ipod_device_config');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      deviceName: 'Apple iPod',
      ownerName: 'Retro Music Lover',
      targetMode: 'old-android',
      storageCapacityGB: 20,
      hapticsEnabled: true,
      hapticStrength: 85,
      audioClickEnabled: true,
      audioClickVolume: 80,
      keepAwakeWakeLock: false,
      dacPreset: 'vintage-apple',
      serialNumber: 'IPOD-2026-CLASSIC',
      formattedAt: Date.now(),
      isKioskFullscreen: false,
    };
  });

  // Setup Wizard State (Active on screen for New Users or Reconfiguring)
  const [setupStep, setSetupStep] = useState<number>(1);
  const [setupTargetMode, setSetupTargetMode] = useState<DeviceTargetMode>('old-android');
  const [setupStorageGB, setSetupStorageGB] = useState<number>(20);
  const [setupHaptics, setSetupHaptics] = useState<boolean>(true);
  const [setupSkin, setSetupSkin] = useState<IPodSkin>('classic-silver');
  const [setupFormatProgress, setSetupFormatProgress] = useState<number>(0);
  const [setupLogs, setSetupLogs] = useState<string[]>([]);

  // App & iPod Navigation State (New users start directly in setup view)
  const [tracks, setTracks] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [view, setView] = useState<IPodView>(() => {
    const isDone = localStorage.getItem('ipod_setup_completed') === 'true';
    return isDone ? 'menu' : 'setup';
  });
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  // Power & Boot State
  const [isPoweredOn, setIsPoweredOn] = useState<boolean>(true);
  const [isBooting, setIsBooting] = useState<boolean>(true);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const bootTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Sleep Timer State: null = off, -1 = end of current song, >0 = minutes remaining
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);

  // EQ with Dolby Atmos 3D Spatial Audio & Chassis Theme
  const [eq, setEq] = useState<EQSettings>(() => {
    try {
      const savedEq = localStorage.getItem('ipod_eq_settings');
      if (savedEq) {
        const parsed = JSON.parse(savedEq);
        return {
          preset: parsed.preset || 'vintage-apple',
          bass: parsed.bass ?? 3,
          treble: parsed.treble ?? 2,
          bassBoost: parsed.bassBoost ?? false,
          dolbyAtmos: parsed.dolbyAtmos ?? false,
          spatialWidth: parsed.spatialWidth ?? 80,
        };
      }
    } catch {}
    return {
      preset: 'vintage-apple',
      bass: 3,
      treble: 2,
      bassBoost: false,
      dolbyAtmos: false,
      spatialWidth: 80,
    };
  });

  const [skin, setSkin] = useState<IPodSkin>(() => {
    const savedSkin = localStorage.getItem('ipod_skin_setting') as IPodSkin;
    return savedSkin || 'ipod-mini-pink';
  });

  const [displayTheme, setDisplayTheme] = useState<'system' | 'light' | 'dark'>('system');

  // Multi-Device Resizing & Orientation State (Phone vs iPad vs Laptop/Desktop)
  const [windowDimensions, setWindowDimensions] = useState<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 400,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  });
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [showCustomizerDrawer, setShowCustomizerDrawer] = useState<boolean>(true);
  const [isDismissedPhoneWarning, setIsDismissedPhoneWarning] = useState<boolean>(false);
  const hasPlayedWarningSoundRef = useRef<boolean>(false);

  useEffect(() => {
    const handleResize = () => {
      setWindowDimensions({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  const isLandscape = windowDimensions.width > windowDimensions.height;
  const isTouchDevice = typeof window !== 'undefined' && ('ontouchstart' in window || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0));
  const minDim = Math.min(windowDimensions.width, windowDimensions.height);
  const maxDim = Math.max(windowDimensions.width, windowDimensions.height);

  // Device Classification:
  const isPhone = (isTouchDevice && (minDim < 600 || (maxDim <= 932 && /iPhone|Android|Mobile/i.test(navigator.userAgent || '')))) ||
    (!isTouchDevice && windowDimensions.width < 500);

  const isTablet = !isPhone && (isTouchDevice || /iPad|Tablet|PlayBook|Silk/i.test(navigator.userAgent || ''));
  const isLaptopOrDesktop = !isPhone && !isTablet;

  const isPhoneLandscape = isPhone && isLandscape;
  const isLandscapeTabletOrLaptop = (isTablet || isLaptopOrDesktop) && (isLandscape || windowDimensions.width >= 1024);

  // Play warning sound & haptic alert when phone enters landscape
  useEffect(() => {
    if (isPhoneLandscape) {
      if (!hasPlayedWarningSoundRef.current) {
        audioEngine.playWarningAlert();
        hasPlayedWarningSoundRef.current = true;
      }
    } else {
      hasPlayedWarningSoundRef.current = false;
      setIsDismissedPhoneWarning(false);
    }
  }, [isPhoneLandscape]);

  // Playback State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(80);

  // Battery & Screen Backlight Brightness State
  const [battery, setBattery] = useState<BatteryState>({
    level: 88,
    isCharging: false,
  });
  const [backlightLevel, setBacklightLevel] = useState<number>(100);

  // HUD Notification State
  const [hudNotification, setHudNotification] = useState<HudNotification | null>(null);
  const hudTimerRef = useRef<NodeJS.Timeout | null>(null);

  const triggerHud = useCallback((notification: HudNotification) => {
    if (hudTimerRef.current) clearTimeout(hudTimerRef.current);
    setHudNotification(notification);
    hudTimerRef.current = setTimeout(() => {
      setHudNotification(null);
    }, 1600);
  }, []);

  // Play iconic Apple Startup Chord & boot screen upon startup/restart
  const triggerBootSequence = useCallback((customTitle?: string) => {
    setIsBooting(true);
    audioEngine.playBootChime();

    if (bootTimerRef.current) clearTimeout(bootTimerRef.current);
    bootTimerRef.current = setTimeout(() => {
      setIsBooting(false);
      triggerHud({
        type: 'power',
        text: (customTitle || deviceConfig?.deviceName || 'iPod').toUpperCase(),
        subtext: 'APPLE IPOD OS READY',
      });
    }, 1800);
  }, [deviceConfig, triggerHud]);

  useEffect(() => {
    triggerBootSequence();
    return () => {
      if (bootTimerRef.current) clearTimeout(bootTimerRef.current);
    };
  }, []);

  // Sleep Timer Countdown Engine
  useEffect(() => {
    if (sleepTimerMinutes === null || sleepTimerMinutes <= 0) return;

    const interval = setInterval(() => {
      setSleepTimerMinutes((prev) => {
        if (prev === null || prev <= 0) return null;
        if (prev === 1) {
          // Timer finished! Fade out music and pause playback gracefully
          audioEngine.fadeOutAndPause(2500, () => {
            setIsPlaying(false);
            setIsPaused(true);
          });
          audioEngine.triggerHaptic([60, 40, 60]);
          triggerHud({
            type: 'timer',
            text: 'SLEEP TIMER FINISHED',
            subtext: 'PLAYBACK PAUSED AUTOMATICALLY',
          });
          return null;
        }
        return prev - 1;
      });
    }, 60000); // 1 minute interval

    return () => clearInterval(interval);
  }, [sleepTimerMinutes, triggerHud]);

  // Load stored tracks from IndexedDB
  const refreshLibraryTracks = useCallback(async () => {
    try {
      const stored = await getAllTracksFromDB();
      if (stored && stored.length > 0) {
        setTracks(stored);
        if (!currentTrack) {
          setCurrentTrack(stored[0]);
        }
      } else {
        setTracks([]);
        setCurrentTrack(null);
      }
    } catch (e) {
      console.error('IndexedDB load error:', e);
    }
  }, [currentTrack]);

  useEffect(() => {
    refreshLibraryTracks();
  }, [refreshLibraryTracks]);

  // Sync EQ & Volume to audio engine
  useEffect(() => {
    audioEngine.setVolume(volume);
    audioEngine.updateEQ(eq);
    localStorage.setItem('ipod_eq_settings', JSON.stringify(eq));
  }, [volume, eq]);

  useEffect(() => {
    localStorage.setItem('ipod_skin_setting', skin);
  }, [skin]);

  // Real Battery API Integration from Device/Browser
  useEffect(() => {
    let batteryObj: any = null;

    const updateBatteryStatus = (b: any) => {
      setBattery({
        level: Math.round(b.level * 100),
        isCharging: b.charging,
      });
    };

    if (typeof navigator !== 'undefined' && 'getBattery' in navigator) {
      (navigator as any).getBattery().then((b: any) => {
        batteryObj = b;
        updateBatteryStatus(b);

        b.addEventListener('levelchange', () => updateBatteryStatus(b));
        b.addEventListener('chargingchange', () => updateBatteryStatus(b));
      }).catch(() => {});
    }

    const interval = setInterval(() => {
      if (!batteryObj) {
        setBattery((prev) => {
          if (prev.isCharging) {
            const nextLevel = Math.min(100, prev.level + 0.8);
            return { ...prev, level: nextLevel };
          } else if (isPlaying && isPoweredOn) {
            const nextLevel = Math.max(0, prev.level - 0.15);
            return { ...prev, level: nextLevel };
          } else if (isPoweredOn) {
            const nextLevel = Math.max(0, prev.level - 0.02);
            return { ...prev, level: nextLevel };
          }
          return prev;
        });
      }
    }, 1500);

    return () => {
      clearInterval(interval);
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', () => updateBatteryStatus(batteryObj));
        batteryObj.removeEventListener('chargingchange', () => updateBatteryStatus(batteryObj));
      }
    };
  }, [isPlaying, isPoweredOn]);

  // Power Button Handler
  const handlePowerToggle = () => {
    audioEngine.playClickWheelTick(deviceConfig?.audioClickVolume ? deviceConfig.audioClickVolume / 100 : 1);
    audioEngine.triggerHaptic(15);
    const nextState = !isPoweredOn;
    setIsPoweredOn(nextState);

    if (bootTimerRef.current) {
      clearTimeout(bootTimerRef.current);
      bootTimerRef.current = null;
    }

    if (!nextState) {
      audioEngine.pause();
      setIsPlaying(false);
      setIsPaused(true);
      setIsBooting(false);
    } else {
      triggerBootSequence();
    }
  };

  // Physical Volume Rocker (- / +)
  const handleVolumeChange = (delta: number) => {
    if (!isPoweredOn || isLocked) return;
    audioEngine.playClickWheelTick(deviceConfig?.audioClickVolume ? deviceConfig.audioClickVolume / 100 : 1);
    audioEngine.triggerHaptic(8);
    const newVol = Math.min(100, Math.max(0, volume + delta));
    setVolume(newVol);

    const barsCount = Math.round((newVol / 100) * 10);
    const barVisual = '█'.repeat(barsCount) + '░'.repeat(10 - barsCount);

    triggerHud({
      type: 'volume',
      text: `VOLUME ${newVol}%`,
      subtext: `[${barVisual}]`,
    });
  };

  // Physical Brightness Buttons (Up / Down)
  const handleBrightnessChange = (delta: number) => {
    if (!isPoweredOn || isLocked) return;
    audioEngine.playClickWheelTick(deviceConfig?.audioClickVolume ? deviceConfig.audioClickVolume / 100 : 1);
    audioEngine.triggerHaptic(8);
    const newBacklight = Math.min(100, Math.max(25, backlightLevel + delta));
    setBacklightLevel(newBacklight);

    triggerHud({
      type: 'brightness',
      text: `BRIGHTNESS ${newBacklight}%`,
      subtext: `DISPLAY ILLUMINATION SET TO ${newBacklight}%`,
    });
  };

  // Track Playback
  const playTrack = useCallback(async (track: Track, startSec = 0) => {
    if (!isPoweredOn) return;
    setCurrentTrack(track);
    setCurrentTime(startSec);
    setDuration(track.duration || 180);

    const blob = await getTrackAudioBlob(track.id);
    if (blob) {
      audioEngine.playBlobTrack(
        blob,
        startSec,
        () => handleNextTrack(),
        (t) => setCurrentTime(t)
      );
      setIsPlaying(true);
      setIsPaused(false);
      setView('now_playing');
    }
  }, [isPoweredOn]);

  const handlePause = () => {
    if (!isPoweredOn || isLocked) return;
    audioEngine.playClickWheelTick(deviceConfig?.audioClickVolume ? deviceConfig.audioClickVolume / 100 : 1);
    audioEngine.triggerHaptic(10);
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
      setIsPaused(true);
    } else if (isPaused) {
      audioEngine.resume(
        () => handleNextTrack(),
        (t) => setCurrentTime(t)
      );
      setIsPlaying(true);
      setIsPaused(false);
    } else if (currentTrack) {
      playTrack(currentTrack, currentTime);
    }
  };

  const handleNextTrack = useCallback(() => {
    if (!isPoweredOn || isLocked || !tracks.length) return;

    // Check if sleep timer was set to "End of Current Song" (-1)
    if (sleepTimerMinutes === -1) {
      audioEngine.stopCurrent();
      setIsPlaying(false);
      setIsPaused(true);
      setSleepTimerMinutes(null);
      triggerHud({
        type: 'timer',
        text: 'SONG FINISHED',
        subtext: 'SLEEP TIMER PAUSED PLAYBACK',
      });
      return;
    }

    const currentIndex = tracks.findIndex((t) => t.id === currentTrack?.id);
    const nextIndex = (currentIndex + 1) % tracks.length;
    playTrack(tracks[nextIndex]);
  }, [isPoweredOn, isLocked, tracks, currentTrack, playTrack, sleepTimerMinutes, triggerHud]);

  const handlePrevTrack = useCallback(() => {
    if (!isPoweredOn || isLocked || !tracks.length) return;
    if (currentTime > 3) {
      playTrack(currentTrack!, 0);
    } else {
      const currentIndex = tracks.findIndex((t) => t.id === currentTrack?.id);
      const prevIndex = currentIndex > 0 ? currentIndex - 1 : tracks.length - 1;
      playTrack(tracks[prevIndex]);
    }
  }, [isPoweredOn, isLocked, tracks, currentTrack, currentTime, playTrack]);

  // Handle Custom Audio File Uploads from User's Device
  const handleUploadTracks = async (files: FileList) => {
    let addedCount = 0;
    const colors = ['#f43f5e', '#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#06b6d4'];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.type.startsWith('audio/') || file.name.endsWith('.mp3') || file.name.endsWith('.wav') || file.name.endsWith('.m4a')) {
        const rawName = file.name.replace(/\.[^/.]+$/, '');
        let title = rawName;
        let artist = 'Unknown Artist';

        if (rawName.includes(' - ')) {
          const parts = rawName.split(' - ');
          artist = parts[0].trim();
          title = parts.slice(1).join(' - ').trim();
        }

        const sizeMB = Number((file.size / (1024 * 1024)).toFixed(2));
        const newTrack: Track = {
          id: `track-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          title: title || 'Untitled Audio',
          artist: artist || 'Offline Sync',
          album: 'iPod Music Library',
          duration: 210,
          sizeMB: sizeMB > 0 ? sizeMB : 4.2,
          addedAt: Date.now(),
          coverColor: colors[Math.floor(Math.random() * colors.length)],
        };

        await saveTrackToDB(newTrack, file);
        addedCount++;
      }
    }

    if (addedCount > 0) {
      await refreshLibraryTracks();
      setView('songs');
      setSelectedIndex(0);
      triggerHud({
        type: 'power',
        text: `SYNCED ${addedCount} TRACK${addedCount > 1 ? 'S' : ''}`,
        subtext: `${(deviceConfig?.storageCapacityGB || 20)}GB FLASH BANK UPDATED`,
      });
    }
  };

  // Delete Individual Song
  const handleDeleteTrack = async (trackId: string) => {
    const trackToDelete = tracks.find((t) => t.id === trackId);
    await deleteTrackFromDB(trackId);
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
    if (currentTrack?.id === trackId) {
      audioEngine.stopCurrent();
      setIsPlaying(false);
      setIsPaused(false);
      setCurrentTrack(null);
    }
    setSelectedIndex((prev) => Math.max(0, Math.min(prev, tracks.length - 2)));
    triggerHud({
      type: 'power',
      text: `DELETED: ${(trackToDelete?.title || 'SONG').slice(0, 16).toUpperCase()}`,
      subtext: `FREED UP ${(trackToDelete?.sizeMB || 0).toFixed(1)} MB`,
    });
  };

  // Add 1-Click Demo Song
  const handleAddDemoSong = async () => {
    const sampleNames = ['Retro Synth Sunset', 'iPod Lo-Fi Chill', 'Classic Cyber Wave'];
    const title = sampleNames[Math.floor(Math.random() * sampleNames.length)];

    const sampleRate = 44100;
    const numFrames = sampleRate * 180;
    const buffer = new Float32Array(numFrames);

    for (let i = 0; i < numFrames; i++) {
      const t = i / sampleRate;
      buffer[i] = Math.sin(2 * Math.PI * 220 * t) * 0.1 * Math.exp(-t % 1);
    }

    const wavBlob = createWavBlob(buffer, sampleRate);
    const newTrack: Track = {
      id: `demo-${Date.now()}`,
      title: `${title} (Demo)`,
      artist: 'Apple iPod Synth',
      album: 'Demo Album',
      duration: 180,
      sizeMB: 14.5,
      addedAt: Date.now(),
    };

    await saveTrackToDB(newTrack, wavBlob);
    setTracks((prev) => [...prev, newTrack]);
    playTrack(newTrack);
  };

  function createWavBlob(samples: Float32Array, sampleRate: number): Blob {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);

    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(view, 36, 'data');
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }

    return new Blob([buffer], { type: 'audio/wav' });
  }

  function writeString(view: DataView, offset: number, string: string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }

  // Preload Demo Synth Songs for Setup Assistant
  const preloadDemoSongs = async () => {
    const demoTracksData = [
      { title: 'Synthwave Skyline', artist: 'Retro Synth', duration: 180, sizeMB: 14.2 },
      { title: 'Neon Midnight Drive', artist: 'Cyberwave 84', duration: 205, sizeMB: 16.1 },
      { title: 'Lo-Fi Chill Sunset', artist: 'Apple Audio Lab', duration: 165, sizeMB: 12.8 },
    ];

    for (let i = 0; i < demoTracksData.length; i++) {
      const d = demoTracksData[i];
      const sampleRate = 22050;
      const numFrames = sampleRate * 30; // 30 seconds preview
      const buffer = new Float32Array(numFrames);
      const freq = 220 * (i + 1);

      for (let j = 0; j < numFrames; j++) {
        const t = j / sampleRate;
        buffer[j] = Math.sin(2 * Math.PI * freq * t) * 0.1 * Math.exp(-t % 1);
      }

      const wavBlob = createWavBlob(buffer, sampleRate);
      const newTrack: Track = {
        id: `setup-demo-${i}-${Date.now()}`,
        title: d.title,
        artist: d.artist,
        album: 'iPod Demo Audio',
        duration: d.duration,
        sizeMB: d.sizeMB,
        addedAt: Date.now() + i,
        coverColor: i === 0 ? '#3b82f6' : i === 1 ? '#ec4899' : '#8b5cf6',
      };
      await saveTrackToDB(newTrack, wavBlob);
    }
    await refreshLibraryTracks();
  };

  // Start Setup Formatting Animation & Log Stream
  const startFormatting = (
    chosenMode: DeviceTargetMode,
    chosenCapacity: number,
    chosenHaptics: boolean,
    chosenSkin: IPodSkin,
    preloadDemo: boolean
  ) => {
    setSetupStep(6);
    setSetupFormatProgress(0);
    setSetupLogs([]);

    const steps = [
      { pct: 15, log: `Allocating ${chosenCapacity}GB flash memory partition...` },
      { pct: 35, log: `Applying ${chosenMode.toUpperCase()} hardware profile...` },
      { pct: 60, log: `Configuring Click Wheel haptics & audio engine...` },
      { pct: 80, log: preloadDemo ? 'Generating demo audio tracks...' : 'Zeroing out audio disk (Clean Slate)...' },
      { pct: 100, log: 'Flash partition verified! Apple iPod OS ready.' },
    ];

    let currentIdx = 0;
    const interval = setInterval(async () => {
      if (currentIdx < steps.length) {
        const step = steps[currentIdx];
        setSetupFormatProgress(step.pct);
        setSetupLogs((prev) => [...prev, step.log]);
        audioEngine.playClickWheelTick();
        currentIdx++;
      } else {
        clearInterval(interval);
        if (preloadDemo) {
          await preloadDemoSongs();
        }
      }
    }, 450);
  };

  // Finish On-Screen Setup & Save Configuration
  const handleFinishOnScreenSetup = () => {
    const newConfig: DeviceConfig = {
      deviceName: setupTargetMode === 'old-android' ? 'Android iPod' : setupTargetMode === 'old-ios' ? 'iPhone iPod' : setupTargetMode === 'dock-station' ? 'Stereo Dock' : 'Apple iPod',
      ownerName: 'Music Lover',
      targetMode: setupTargetMode,
      storageCapacityGB: setupStorageGB,
      hapticsEnabled: setupHaptics,
      hapticStrength: 85,
      audioClickEnabled: true,
      audioClickVolume: 80,
      keepAwakeWakeLock: false,
      dacPreset: setupTargetMode === 'desktop-audiophile' ? 'audiophile-flat' : 'vintage-apple',
      serialNumber: `IPOD-${Date.now().toString(36).toUpperCase()}`,
      formattedAt: Date.now(),
      isKioskFullscreen: false,
    };

    localStorage.setItem('ipod_setup_completed', 'true');
    localStorage.setItem('ipod_device_config', JSON.stringify(newConfig));
    setDeviceConfig(newConfig);
    setSkin(setupSkin);
    setIsSetupCompleted(true);

    // Boot into Main Menu with Apple Boot Sequence
    setView('menu');
    setSelectedIndex(0);
    refreshLibraryTracks();
    triggerBootSequence(newConfig.deviceName);
  };

  // Setup Step Selection Handler
  const handleSelectSetupOption = (step: number, optionIdx: number) => {
    audioEngine.playClickWheelTick();
    audioEngine.triggerHaptic(12);

    if (step === 1) {
      if (optionIdx === 4) {
        // Express Auto-Setup
        setSetupTargetMode('old-android');
        setSetupStorageGB(20);
        setSetupHaptics(true);
        setSetupSkin('classic-silver');
        startFormatting('old-android', 20, true, 'classic-silver', false);
        return;
      }
      const modes: DeviceTargetMode[] = ['old-android', 'old-ios', 'dock-station', 'desktop-audiophile'];
      const chosenMode = modes[optionIdx] || 'old-android';
      setSetupTargetMode(chosenMode);
      setSetupStep(2);
      setSelectedIndex(0);
    } else if (step === 2) {
      const capacities = [20, 30, 60, 80, 160];
      const chosenCap = capacities[optionIdx] || 20;
      setSetupStorageGB(chosenCap);
      setSetupStep(3);
      setSelectedIndex(0);
    } else if (step === 3) {
      if (optionIdx === 0) setSetupHaptics(true);
      if (optionIdx === 1) setSetupHaptics(true);
      if (optionIdx === 2) setSetupHaptics(false);
      setSetupStep(4);
      setSelectedIndex(0);
    } else if (step === 4) {
      const skins: IPodSkin[] = ['classic-silver', 'glossy-white', 'piano-black', 'ipod-mini-pink', 'u2-edition', 'ipod-mini-blue'];
      const chosenSkin = skins[optionIdx] || 'classic-silver';
      setSetupSkin(chosenSkin);
      setSkin(chosenSkin);
      setSetupStep(5);
      setSelectedIndex(0);
    } else if (step === 5) {
      const preload = optionIdx === 1;
      startFormatting(setupTargetMode, setupStorageGB, setupHaptics, setupSkin, preload);
    } else if (step === 6) {
      handleFinishOnScreenSetup();
    }
  };

  // Selection in Reset & Restart Menu
  const handleSelectResetOption = async (optionIdx: number) => {
    audioEngine.playClickWheelTick();
    audioEngine.triggerHaptic(15);

    if (optionIdx === 0) {
      // 1. Soft Restart iPod System
      audioEngine.stopCurrent();
      setIsPlaying(false);
      setIsPaused(false);
      setView('menu');
      setSelectedIndex(0);
      triggerBootSequence('IPOD REBOOTED');
    } else if (optionIdx === 1) {
      // 2. Re-Run Setup Assistant (Preserves songs)
      setSetupStep(1);
      setView('setup');
      setSelectedIndex(0);
      triggerHud({
        type: 'power',
        text: 'SETUP ASSISTANT',
        subtext: 'PRESERVING LOADED SONGS',
      });
    } else if (optionIdx === 2) {
      // 3. Factory Erase & Reset iPod
      triggerHud({
        type: 'power',
        text: 'ERASING DISK',
        subtext: 'PERMANENTLY CLEARING ALL SONGS...',
      });

      audioEngine.stopCurrent();
      setIsPlaying(false);
      setIsPaused(false);
      setCurrentTrack(null);
      setTracks([]);

      await clearAllTracksFromDB();
      localStorage.removeItem('ipod_setup_completed');
      localStorage.removeItem('ipod_device_config');
      setIsSetupCompleted(false);

      setSetupStep(1);
      setView('setup');
      setSelectedIndex(0);
      triggerBootSequence('IPOD ERASED');
    }
  };

  // Set Sleep Timer Handler
  const handleSetSleepTimer = (minutes: number | null) => {
    audioEngine.playClickWheelTick();
    audioEngine.triggerHaptic(10);
    setSleepTimerMinutes(minutes);

    triggerHud({
      type: 'timer',
      text: minutes === null ? 'SLEEP TIMER: OFF' : minutes === -1 ? 'SLEEP: SONG END' : `SLEEP: ${minutes} MIN`,
      subtext: minutes === null ? 'DISABLED' : minutes === -1 ? 'PAUSES AT TRACK END' : `FADES OUT IN ${minutes} MINUTES`,
    });
  };

  // Click Wheel Navigation Handlers
  const handleMenuClick = () => {
    if (isLocked) return;
    if (view === 'setup') {
      if (setupStep > 1 && setupStep < 6) {
        setSetupStep((s) => s - 1);
        setSelectedIndex(0);
      } else if (isSetupCompleted) {
        setView('menu');
        setSelectedIndex(0);
      }
      return;
    }
    if (view !== 'menu') {
      setView('menu');
      setSelectedIndex(0);
    }
  };

  const handleSelectClick = () => {
    if (isLocked) return;

    if (view === 'setup') {
      handleSelectSetupOption(setupStep, selectedIndex);
      return;
    }

    if (view === 'menu') {
      const menuIds: IPodView[] = [
        'now_playing',
        'songs',
        'delete_songs',
        'upload',
        'storage',
        'equalizer',
        'sleep_timer',
        'backlight',
        'settings',
        'reset',
      ];
      const targetView = menuIds[selectedIndex];
      if (targetView) {
        setView(targetView);
        setSelectedIndex(0);
      }
    } else if (view === 'songs') {
      if (tracks.length > 0 && selectedIndex < tracks.length) {
        playTrack(tracks[selectedIndex]);
      }
    } else if (view === 'delete_songs') {
      if (tracks.length > 0 && selectedIndex < tracks.length) {
        handleDeleteTrack(tracks[selectedIndex].id);
      }
    } else if (view === 'sleep_timer') {
      const timerOptions = [null, 15, 30, 45, 60, -1];
      const chosen = timerOptions[selectedIndex];
      handleSetSleepTimer(chosen !== undefined ? chosen : null);
    } else if (view === 'reset') {
      handleSelectResetOption(selectedIndex);
    } else if (view === 'settings') {
      const settingsItems: { type: 'mode' | 'skin'; id: string }[] = [
        { type: 'mode', id: 'system' },
        { type: 'mode', id: 'light' },
        { type: 'mode', id: 'dark' },
        { type: 'skin', id: 'ipod-mini-pink' },
        { type: 'skin', id: 'classic-silver' },
        { type: 'skin', id: 'glossy-white' },
        { type: 'skin', id: 'piano-black' },
        { type: 'skin', id: 'ipod-mini-blue' },
        { type: 'skin', id: 'u2-edition' },
      ];
      const item = settingsItems[selectedIndex];
      if (item) {
        if (item.type === 'mode') {
          setDisplayTheme(item.id as 'system' | 'light' | 'dark');
          triggerHud({
            type: 'power',
            text: `THEME: ${item.id.toUpperCase()}`,
            subtext: 'DISPLAY COLOR SCHEME APPLIED',
          });
        } else {
          setSkin(item.id as IPodSkin);
          triggerHud({
            type: 'power',
            text: `CHASSIS: ${item.id.toUpperCase()}`,
            subtext: '3D CHASSIS SKIN CHANGED',
          });
        }
      }
    } else if (view === 'backlight') {
      const levels = [25, 50, 100];
      const selectedLevel = levels[selectedIndex] || 100;
      setBacklightLevel(selectedLevel);
      triggerHud({
        type: 'brightness',
        text: `BRIGHTNESS ${selectedLevel}%`,
        subtext: 'DISPLAY ILLUMINATION SET VIA BUTTON',
      });
    } else if (view === 'equalizer') {
      if (selectedIndex === 0) {
        const nextAtmos = !eq.dolbyAtmos;
        setEq((prev) => ({
          ...prev,
          dolbyAtmos: nextAtmos,
          preset: nextAtmos ? 'dolby-atmos' : 'flat-studio',
        }));
        triggerHud({
          type: 'eq',
          text: nextAtmos ? 'DOLBY ATMOS: ON' : 'DOLBY ATMOS: OFF',
          subtext: nextAtmos ? '3D SPATIAL SURROUND ACTIVE' : 'STANDARD STEREO OUTPUT',
        });
      } else if (selectedIndex === 1) {
        setEq({ preset: 'vintage-apple', bass: 3, treble: 2, bassBoost: false, dolbyAtmos: false, spatialWidth: 80 });
        triggerHud({
          type: 'eq',
          text: 'EQ: VINTAGE APPLE DAC',
          subtext: 'IPOD 5TH GEN WARM ACOUSTIC PROFILE',
        });
      } else if (selectedIndex === 2) {
        setEq({ preset: 'bass-boost', bass: 6, treble: 2, bassBoost: true, dolbyAtmos: false, spatialWidth: 70 });
        triggerHud({
          type: 'eq',
          text: 'EQ: CLUB BASS BOOST',
          subtext: '+9dB LOW-END ANALOG PUNCH',
        });
      } else if (selectedIndex === 3) {
        setEq({ preset: 'vocal-acoustic', bass: 0, treble: 5, bassBoost: false, dolbyAtmos: false, spatialWidth: 75 });
        triggerHud({
          type: 'eq',
          text: 'EQ: VOCAL & ACOUSTIC',
          subtext: 'CRISP TREBLE & MID-RANGE CLARITY',
        });
      } else if (selectedIndex === 4) {
        setEq({ preset: 'flat-studio', bass: 0, treble: 0, bassBoost: false, dolbyAtmos: false, spatialWidth: 50 });
        triggerHud({
          type: 'eq',
          text: 'EQ: FLAT STUDIO REFERENCE',
          subtext: 'BIT-PERFECT NEUTRAL SIGNAL',
        });
      }
    } else if (view === 'upload') {
      handleAddDemoSong();
    }
  };

  const handleScroll = (direction: 'up' | 'down') => {
    if (isLocked) return;

    let maxIndex = 9; // 10 main menu items (0-9)
    if (view === 'setup') {
      if (setupStep === 1) maxIndex = 4;
      else if (setupStep === 2) maxIndex = 4;
      else if (setupStep === 3) maxIndex = 3;
      else if (setupStep === 4) maxIndex = 5;
      else if (setupStep === 5) maxIndex = 1;
      else if (setupStep === 6) maxIndex = 0;
    } else if (view === 'songs' || view === 'delete_songs' || view === 'storage') {
      maxIndex = Math.max(0, tracks.length - 1);
    } else if (view === 'settings') {
      maxIndex = 8; // 3 display modes + 6 chassis skins
    } else if (view === 'backlight') {
      maxIndex = 2; // Low, Medium, High
    } else if (view === 'equalizer') {
      maxIndex = 4; // 5 EQ & Dolby Atmos items
    } else if (view === 'sleep_timer') {
      maxIndex = 5; // 6 Sleep timer items (Off, 15, 30, 45, 60, End of Song)
    } else if (view === 'reset') {
      maxIndex = 2; // 3 Reset & Restart items
    } else if (view === 'upload') {
      maxIndex = 0;
    }

    setSelectedIndex((prev) => {
      if (direction === 'down') {
        return prev < maxIndex ? prev + 1 : 0;
      } else {
        return prev > 0 ? prev - 1 : maxIndex;
      }
    });
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (!isPoweredOn || isLocked || isBooting) return;
      if (e.code === 'ArrowDown') {
        e.preventDefault();
        handleScroll('down');
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        handleScroll('up');
      } else if (e.code === 'Enter') {
        e.preventDefault();
        handleSelectClick();
      } else if (e.code === 'Backspace' || e.code === 'Escape') {
        e.preventDefault();
        handleMenuClick();
      } else if (e.code === 'Space') {
        e.preventDefault();
        handlePause();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleScroll, handleSelectClick, handleMenuClick, handlePause, isPoweredOn, isLocked, isBooting]);

  // Chassis Color Skin Styles
  const skinStyles = {
    'classic-silver': {
      body: 'bg-gradient-to-b from-zinc-100 via-zinc-200 to-zinc-400 border-zinc-300 text-zinc-900 shadow-[0_30px_70px_rgba(0,0,0,0.85),inset_0_2px_4px_rgba(255,255,255,0.9),inset_0_-6px_12px_rgba(0,0,0,0.4)]',
      wheelColor: 'white' as const,
      accentBorder: 'border-zinc-300',
    },
    'glossy-white': {
      body: 'bg-gradient-to-b from-white via-zinc-50 to-zinc-200 border-zinc-200 text-zinc-900 shadow-[0_30px_70px_rgba(0,0,0,0.85),inset_0_3px_5px_rgba(255,255,255,1),inset_0_-6px_12px_rgba(0,0,0,0.3)]',
      wheelColor: 'white' as const,
      accentBorder: 'border-zinc-200',
    },
    'piano-black': {
      body: 'bg-gradient-to-b from-zinc-800 via-zinc-950 to-black border-zinc-800 text-zinc-100 shadow-[0_30px_70px_rgba(0,0,0,0.95),inset_0_2px_4px_rgba(255,255,255,0.25),inset_0_-6px_12px_rgba(0,0,0,0.8)]',
      wheelColor: 'black' as const,
      accentBorder: 'border-zinc-800',
    },
    'u2-edition': {
      body: 'bg-gradient-to-b from-zinc-900 via-black to-red-950 border-red-800 text-zinc-100 shadow-[0_30px_70px_rgba(0,0,0,0.95),inset_0_2px_4px_rgba(255,255,255,0.25),inset_0_-6px_12px_rgba(185,28,28,0.5)]',
      wheelColor: 'black' as const,
      accentBorder: 'border-red-900',
    },
    'ipod-mini-blue': {
      body: 'bg-gradient-to-b from-sky-400 via-sky-600 to-blue-900 border-sky-500 text-white shadow-[0_30px_70px_rgba(0,0,0,0.85),inset_0_2px_4px_rgba(255,255,255,0.7),inset_0_-6px_12px_rgba(0,0,0,0.5)]',
      wheelColor: 'silver' as const,
      accentBorder: 'border-sky-400',
    },
    'ipod-mini-pink': {
      body: 'bg-gradient-to-b from-pink-400 via-pink-600 to-rose-900 border-pink-500 text-white shadow-[0_30px_70px_rgba(0,0,0,0.85),inset_0_2px_4px_rgba(255,255,255,0.7),inset_0_-6px_12px_rgba(0,0,0,0.5)]',
      wheelColor: 'silver' as const,
      accentBorder: 'border-pink-400',
    },
  }[skin];

  // Fullscreen Kiosk Mode for Old Phone transformation
  const toggleFullscreenKiosk = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  // Update target profile from customizer (for iPad & Laptop)
  const handleUpdateDeviceProfile = (mode: DeviceTargetMode) => {
    const newConfig: DeviceConfig = {
      deviceName: mode === 'old-android' ? 'Android iPod' : mode === 'old-ios' ? 'iPhone iPod' : mode === 'dock-station' ? 'Stereo Dock' : 'Audiophile iPod',
      ownerName: deviceConfig?.ownerName || 'User',
      targetMode: mode,
      storageCapacityGB: deviceConfig?.storageCapacityGB || 20,
      hapticsEnabled: mode === 'old-android',
      hapticStrength: 80,
      audioClickEnabled: true,
      audioClickVolume: 80,
      keepAwakeWakeLock: false,
      dacPreset: mode === 'desktop-audiophile' ? 'audiophile-flat' : 'vintage-apple',
      serialNumber: deviceConfig?.serialNumber || 'IPOD-CLASSIC-2026',
      formattedAt: Date.now(),
      isKioskFullscreen: false,
    };
    setDeviceConfig(newConfig);
    localStorage.setItem('ipod_device_config', JSON.stringify(newConfig));
    triggerHud({
      type: 'power',
      text: newConfig.deviceName.toUpperCase(),
      subtext: `PROFILE UPDATED • ${mode.toUpperCase()}`,
    });
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center relative select-none bg-zinc-950 text-zinc-100 overflow-x-hidden p-1.5 sm:p-4">
      {/* 1. PHONE LANDSCAPE HAPTIC & AUDIO WARNING BANNER (Only for phones in landscape - Never for iPad or Laptop!) */}
      {isPhoneLandscape && !isDismissedPhoneWarning && (
        <div className="fixed top-2 left-2 right-2 z-50 bg-gradient-to-r from-amber-600 via-rose-600 to-amber-600 text-white px-3.5 py-2.5 rounded-2xl shadow-2xl flex items-center justify-between border border-amber-300/40 animate-pulse">
          <div className="flex items-center gap-2.5 text-xs font-bold font-mono">
            <AlertTriangle className="w-4 h-4 text-amber-200 shrink-0" />
            <span>Phones are designed for portrait mode • Rotate upright</span>
          </div>
          <button
            onClick={() => setIsDismissedPhoneWarning(true)}
            className="p-1 rounded-lg bg-black/20 hover:bg-black/40 text-white transition cursor-pointer"
            title="Dismiss Alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Top Header ONLY for Desktop/Laptop/iPad (NEVER for phones) */}
      {!isPhone && isLandscapeTabletOrLaptop && (
        <header className="w-full max-w-5xl flex items-center justify-between mb-2 px-3 py-1.5 bg-zinc-900/80 backdrop-blur-md rounded-xl border border-zinc-800 text-xs font-mono">
          <div className="flex items-center gap-2 text-zinc-300">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-bold">iPod Studio Pro</span>
            <span className="text-[10px] text-zinc-400">({isTablet ? 'iPad / Tablet Mode' : 'Laptop / Desktop Mode'})</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCustomizerDrawer(!showCustomizerDrawer)}
              className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[10px] font-bold text-sky-400 flex items-center gap-1.5 transition border border-zinc-700 cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5 text-pink-400" />
              <span>{showCustomizerDrawer ? 'Hide Customizer' : 'Show Customizer'}</span>
            </button>
          </div>
        </header>
      )}

      {/* Main Content Area: Responsive Flex Layout */}
      <div
        className={`w-full flex items-center justify-center gap-4 lg:gap-6 ${
          !isPhone && isLandscapeTabletOrLaptop ? 'flex-row max-w-5xl' : 'flex-col max-w-md'
        }`}
        style={{
          transform: !isPhone && isLandscapeTabletOrLaptop && zoomScale !== 1.0 ? `scale(${zoomScale})` : undefined,
          transformOrigin: 'center center',
          transition: 'transform 0.2s ease',
        }}
      >
        {/* Physical Apple iPod Device Body */}
        <div
          className={`w-full max-w-md flex flex-col justify-between overflow-hidden relative ${
            isPhoneLandscape ? 'h-[96dvh] max-w-[340px]' : 'h-[94dvh] sm:h-[880px] max-h-[96dvh]'
          }`}
        >
          <main
            className={`w-full h-full flex-1 min-h-0 rounded-none sm:rounded-[36px] border-0 sm:border-8 p-2.5 sm:p-4 shadow-none sm:shadow-[0_25px_60px_rgba(0,0,0,0.9)] flex flex-col justify-between relative overflow-hidden transition-all duration-300 ${skinStyles.body}`}
          >
            {/* Top Metallic Hardware Bar: POWER, DEVICE STATUS, HOLD LOCK & FULLSCREEN */}
            <div className="flex justify-between items-center pb-2 mb-1 border-b border-black/10 shrink-0">
              {/* Integrated Real Physical Power Button */}
              <button
                onClick={handlePowerToggle}
                className={`flex items-center justify-center px-2 py-1 rounded-full text-xs font-black transition border shadow-md active:scale-90 cursor-pointer ${
                  isPoweredOn
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white border-emerald-400 shadow-emerald-900/40'
                    : 'bg-gradient-to-r from-zinc-800 to-zinc-900 text-zinc-400 border-zinc-700 shadow-black'
                }`}
                title={isPoweredOn ? 'iPod Powered On (Tap to Turn Off)' : 'iPod Powered Off (Tap to Turn On)'}
              >
                <span className={`w-2 h-2 rounded-full mr-1.5 ${isPoweredOn ? 'bg-emerald-300 animate-ping' : 'bg-zinc-600'}`} />
                <span className="text-sm leading-none font-bold">⏻</span>
              </button>

              {/* Center Hardware Profile & Storage */}
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-mono uppercase tracking-wider font-extrabold text-black/70 px-2 py-0.5 rounded bg-black/5">
                  {deviceConfig?.deviceName || 'Apple iPod'} ({deviceConfig?.storageCapacityGB || setupStorageGB || 20}GB)
                </span>
              </div>

              {/* Right Hardware Actions: Lock & Fullscreen */}
              <div className="flex items-center gap-1">
                {/* Hold Lock Toggle Switch */}
                <button
                  onClick={() => {
                    const nextLocked = !isLocked;
                    setIsLocked(nextLocked);
                    audioEngine.playClickWheelTick();
                    audioEngine.triggerHaptic(15);
                  }}
                  className={`flex items-center justify-center p-1.5 rounded-full text-[10px] font-bold uppercase transition border shadow-inner cursor-pointer ${
                    isLocked
                      ? 'bg-amber-500 text-black border-amber-600 font-extrabold shadow-amber-700/50'
                      : 'bg-black/10 text-zinc-700 border-black/20 hover:bg-black/20'
                  }`}
                  title={isLocked ? 'Hold Switch Active (Locked)' : 'Hold Switch Inactive (Unlocked)'}
                >
                  {isLocked ? <Lock className="w-3.5 h-3.5 text-black" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>

                {/* Fullscreen Kiosk Mode */}
                <button
                  onClick={toggleFullscreenKiosk}
                  className="p-1.5 rounded-full bg-black/10 hover:bg-black/20 text-zinc-700 border border-black/20 transition cursor-pointer"
                  title="Toggle Fullscreen Dedicated Mode"
                >
                  <Maximize className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* iPod Color / LCD Screen Display */}
            <div className="flex-1 min-h-0 w-full mb-1.5 flex flex-col">
              <IPodScreen
                view={view}
                tracks={tracks}
                currentTrack={currentTrack}
                isPlaying={isPlaying}
                isPaused={isPaused}
                currentTime={currentTime}
                duration={duration}
                volume={volume}
                eq={eq}
                skin={skin}
                displayTheme={displayTheme}
                battery={battery}
                backlightLevel={backlightLevel}
                selectedIndex={selectedIndex}
                isLocked={isLocked}
                isPoweredOn={isPoweredOn}
                isBooting={isBooting}
                hudNotification={hudNotification}
                storageCapacityGB={deviceConfig?.storageCapacityGB || setupStorageGB || 20}
                deviceName={deviceConfig?.deviceName || 'Apple iPod'}
                setupStep={setupStep}
                setupFormatProgress={setupFormatProgress}
                setupLogs={setupLogs}
                sleepTimerMinutes={sleepTimerMinutes}
                onUploadTracks={handleUploadTracks}
                onDeleteTrack={handleDeleteTrack}
                onUpdateEQ={(newEQ) => setEq(newEQ)}
                onChangeSkin={(newSkin) => setSkin(newSkin)}
                onChangeDisplayTheme={(mode) => setDisplayTheme(mode)}
                onChangeBacklight={(level) => setBacklightLevel(level)}
                onSelectSetupOption={handleSelectSetupOption}
                onSelectResetOption={handleSelectResetOption}
                onSetSleepTimer={handleSetSleepTimer}
              />
            </div>

            {/* Physical Iconic iPod Click Wheel */}
            <div className="flex-1 min-h-0 w-full flex items-center justify-center my-auto">
              <IPodClickWheel
                onMenuClick={handleMenuClick}
                onPlayPauseClick={handlePause}
                onNextClick={handleNextTrack}
                onPrevClick={handlePrevTrack}
                onSelectClick={handleSelectClick}
                onScroll={handleScroll}
                wheelColor={skinStyles.wheelColor}
                disabled={isLocked || !isPoweredOn || isBooting}
              />
            </div>

            {/* PHYSICAL HARDWARE CONTROLS: TACTILE VOLUME ROCKERS & LCD BRIGHTNESS */}
            <div className="pt-1.5 border-t border-black/10 flex items-center justify-between gap-1.5 px-0.5 shrink-0">
              {/* Physical Volume Hardware Rocker Buttons */}
              <div className="flex items-center gap-1 bg-black/10 px-2 py-1 rounded-xl border border-black/10 shadow-inner">
                <Volume2 className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleVolumeChange(-5)}
                    disabled={!isPoweredOn || isLocked}
                    className="w-7 h-6 bg-gradient-to-b from-zinc-100 via-zinc-200 to-zinc-300 text-zinc-900 hover:bg-zinc-100 font-extrabold text-xs rounded-md shadow border border-zinc-400 flex items-center justify-center active:scale-90 transition disabled:opacity-40 cursor-pointer touch-manipulation"
                    title="Decrease Volume (-5%)"
                  >
                    <Minus className="w-3 h-3 stroke-[3]" />
                  </button>

                  <button
                    onClick={() => handleVolumeChange(+5)}
                    disabled={!isPoweredOn || isLocked}
                    className="w-7 h-6 bg-gradient-to-b from-zinc-100 via-zinc-200 to-zinc-300 text-zinc-900 hover:bg-zinc-100 font-extrabold text-xs rounded-md shadow border border-zinc-400 flex items-center justify-center active:scale-90 transition disabled:opacity-40 cursor-pointer touch-manipulation"
                    title="Increase Volume (+5%)"
                  >
                    <Plus className="w-3 h-3 stroke-[3]" />
                  </button>
                </div>
              </div>

              {/* Physical Brightness Hardware Rocker Buttons */}
              <div className="flex items-center gap-1 bg-black/10 px-2 py-1 rounded-xl border border-black/10 shadow-inner">
                <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleBrightnessChange(-25)}
                    disabled={!isPoweredOn || isLocked}
                    className="px-1.5 h-6 bg-gradient-to-b from-zinc-800 to-zinc-950 text-white font-bold text-[9px] rounded shadow border border-zinc-700 flex items-center gap-0.5 active:scale-90 transition disabled:opacity-40 cursor-pointer touch-manipulation"
                    title="Decrease Brightness (-25%)"
                  >
                    <ChevronDown className="w-3 h-3 text-amber-400" />
                    <span>DIM</span>
                  </button>

                  <button
                    onClick={() => handleBrightnessChange(+25)}
                    disabled={!isPoweredOn || isLocked}
                    className="px-1.5 h-6 bg-gradient-to-b from-blue-600 to-sky-600 text-white font-bold text-[9px] rounded shadow border border-blue-400 flex items-center gap-0.5 active:scale-90 transition disabled:opacity-40 cursor-pointer touch-manipulation"
                    title="Increase Brightness (+25%)"
                  >
                    <ChevronUp className="w-3 h-3 text-white" />
                    <span>BRT</span>
                  </button>
                </div>
              </div>
            </div>
          </main>
        </div>

        {/* Studio Customizer Bar for Laptop / iPad / Desktop ONLY (never shown for phones) */}
        {!isPhone && isLandscapeTabletOrLaptop && showCustomizerDrawer && (
          <DeviceCustomizerBar
            skin={skin}
            onChangeSkin={(newSkin) => {
              setSkin(newSkin);
              localStorage.setItem('ipod_skin_setting', newSkin);
            }}
            displayTheme={displayTheme}
            onChangeDisplayTheme={(mode) => setDisplayTheme(mode)}
            eq={eq}
            onChangeEQ={(newEQ) => {
              setEq(newEQ);
              localStorage.setItem('ipod_eq_settings', JSON.stringify(newEQ));
              audioEngine.updateEQ(newEQ);
            }}
            deviceConfig={deviceConfig}
            onUpdateDeviceProfile={handleUpdateDeviceProfile}
            zoomScale={zoomScale}
            onChangeZoomScale={setZoomScale}
            onToggleFullscreen={toggleFullscreenKiosk}
            isLandscapeTabletOrLaptop={isLandscapeTabletOrLaptop}
          />
        )}
      </div>
    </div>
  );
}
