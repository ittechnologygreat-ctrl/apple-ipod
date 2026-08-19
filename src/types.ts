export interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration: number; // in seconds
  sizeMB: number;
  addedAt: number;
  coverColor?: string;
  audioBlob?: Blob;
}

export type IPodView = 
  | 'menu'
  | 'setup'
  | 'now_playing'
  | 'songs'
  | 'delete_songs'
  | 'upload'
  | 'storage'
  | 'equalizer'
  | 'backlight'
  | 'sleep_timer'
  | 'settings'
  | 'reset';

export type IPodSkin = 
  | 'classic-silver'
  | 'glossy-white'
  | 'piano-black'
  | 'u2-edition'
  | 'ipod-mini-blue'
  | 'ipod-mini-pink';

export type DeviceTargetMode = 'old-android' | 'old-ios' | 'dock-station' | 'desktop-audiophile';

export type EQPreset = 'dolby-atmos' | 'vintage-apple' | 'bass-boost' | 'vocal-acoustic' | 'flat-studio';

export interface EQSettings {
  preset: EQPreset;
  bass: number;
  treble: number;
  bassBoost: boolean;
  dolbyAtmos: boolean;
  spatialWidth: number; // 0 to 100%
}

export interface DeviceConfig {
  deviceName: string;
  ownerName: string;
  targetMode: DeviceTargetMode;
  storageCapacityGB: number; // 20, 30, 60, 80, 120, 160
  hapticsEnabled: boolean;
  hapticStrength: number; // 1-100%
  audioClickEnabled: boolean;
  audioClickVolume: number; // 1-100%
  keepAwakeWakeLock: boolean;
  dacPreset: 'vintage-apple' | 'audiophile-flat' | 'heavy-bass-club' | 'warm-tube';
  serialNumber: string;
  formattedAt: number;
  isKioskFullscreen: boolean;
}

export interface BackupItem {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration: number;
  sizeMB: number;
  addedAt: number;
  coverColor?: string;
  audioBase64?: string;
}

export interface BackupPackage {
  version: number;
  timestamp: number;
  deviceConfig: Partial<DeviceConfig>;
  skin: IPodSkin;
  eq: EQSettings;
  tracks: BackupItem[];
  totalTracks: number;
  totalSizeMB: number;
}

export interface BatteryState {
  level: number; // 0 to 100
  isCharging: boolean;
}

export interface HudNotification {
  type: 'volume' | 'brightness' | 'power' | 'backup' | 'reset' | 'haptic' | 'timer' | 'eq';
  text: string;
  subtext?: string;
}

export const MAX_STORAGE_GB = 20.0;
export const MAX_STORAGE_MB = MAX_STORAGE_GB * 1024;

