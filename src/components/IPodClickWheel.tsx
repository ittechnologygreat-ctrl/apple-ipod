import React, { useRef, useState } from 'react';
import { audioEngine } from '../utils/audioEngine';

interface IPodClickWheelProps {
  onMenuClick: () => void;
  onPlayPauseClick: () => void;
  onNextClick: () => void;
  onPrevClick: () => void;
  onSelectClick: () => void;
  onScroll: (direction: 'up' | 'down') => void;
  wheelColor?: 'white' | 'black' | 'silver' | 'pink';
  disabled?: boolean;
}

export const IPodClickWheel: React.FC<IPodClickWheelProps> = ({
  onMenuClick,
  onPlayPauseClick,
  onNextClick,
  onPrevClick,
  onSelectClick,
  onScroll,
  wheelColor = 'white',
  disabled = false,
}) => {
  const wheelRef = useRef<HTMLDivElement>(null);
  const [lastAngle, setLastAngle] = useState<number | null>(null);
  const [accumulatedAngle, setAccumulatedAngle] = useState<number>(0);
  const [visualRotation, setVisualRotation] = useState<number>(0);
  const [wheelActive, setWheelActive] = useState<boolean>(false);

  // Calculate angle relative to click wheel center
  const getAngle = (clientX: number, clientY: number) => {
    if (!wheelRef.current) return 0;
    const rect = wheelRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const x = clientX - centerX;
    const y = clientY - centerY;
    let rad = Math.atan2(y, x);
    let deg = rad * (180 / Math.PI);
    if (deg < 0) deg += 360;
    return deg;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (disabled) return;
    const angle = getAngle(e.clientX, e.clientY);
    setLastAngle(angle);
    setAccumulatedAngle(0);
    setWheelActive(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (disabled || lastAngle === null) return;
    const currentAngle = getAngle(e.clientX, e.clientY);
    let diff = currentAngle - lastAngle;

    // Handle 0/360 degree wrap-around boundary smoothly
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;

    const newAccum = accumulatedAngle + diff;
    setVisualRotation((prev) => prev + diff);

    // Buttery smooth 12-degree micro-step threshold for fluid list scrolling
    if (Math.abs(newAccum) >= 12) {
      const direction = newAccum > 0 ? 'down' : 'up';
      audioEngine.playClickWheelTick();
      audioEngine.triggerHaptic(8);
      onScroll(direction);
      setAccumulatedAngle(0);
    } else {
      setAccumulatedAngle(newAccum);
    }

    setLastAngle(currentAngle);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setLastAngle(null);
    setAccumulatedAngle(0);
    setWheelActive(false);
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  // Trackpad / Mouse Wheel smooth wheel accumulator
  const handleWheelScroll = (e: React.WheelEvent) => {
    if (disabled) return;
    e.preventDefault();
    const delta = e.deltaY;
    audioEngine.playClickWheelTick();
    audioEngine.triggerHaptic(8);
    onScroll(delta > 0 ? 'down' : 'up');
    setVisualRotation((prev) => prev + (delta > 0 ? 15 : -15));
  };

  // Wheel color themes with 3D depth
  const colorStyles = {
    white: 'bg-gradient-to-b from-zinc-50 via-zinc-200 to-zinc-300 text-zinc-700 border-zinc-300/80 shadow-[inset_0_4px_8px_rgba(0,0,0,0.25),inset_0_-4px_8px_rgba(255,255,255,0.8),0_8px_20px_rgba(0,0,0,0.35)]',
    black: 'bg-gradient-to-b from-zinc-800 via-zinc-900 to-black text-zinc-200 border-zinc-800 shadow-[inset_0_4px_8px_rgba(0,0,0,0.6),inset_0_-2px_4px_rgba(255,255,255,0.1),0_8px_20px_rgba(0,0,0,0.6)]',
    silver: 'bg-gradient-to-b from-zinc-100 via-zinc-300 to-zinc-400 text-zinc-800 border-zinc-400/80 shadow-[inset_0_4px_8px_rgba(0,0,0,0.3),inset_0_-4px_8px_rgba(255,255,255,0.7),0_8px_20px_rgba(0,0,0,0.4)]',
    pink: 'bg-gradient-to-b from-pink-100 via-pink-200 to-pink-300 text-rose-900 border-pink-300 shadow-[inset_0_4px_8px_rgba(0,0,0,0.2),inset_0_-4px_8px_rgba(255,255,255,0.85),0_8px_20px_rgba(0,0,0,0.35)]',
  }[wheelColor || 'white'] || 'bg-gradient-to-b from-zinc-50 via-zinc-200 to-zinc-300 text-zinc-700 border-zinc-300/80 shadow-[inset_0_4px_8px_rgba(0,0,0,0.25),inset_0_-4px_8px_rgba(255,255,255,0.8),0_8px_20px_rgba(0,0,0,0.35)]';

  const centerBtnStyle = {
    white: 'bg-gradient-to-b from-zinc-200 via-zinc-100 to-zinc-300 border-zinc-300 hover:bg-zinc-200 shadow-[0_4px_8px_rgba(0,0,0,0.3),inset_0_2px_3px_rgba(255,255,255,0.9),inset_0_-2px_4px_rgba(0,0,0,0.2)]',
    black: 'bg-gradient-to-b from-zinc-900 via-zinc-800 to-zinc-950 border-zinc-700 hover:bg-zinc-800 shadow-[0_4px_8px_rgba(0,0,0,0.6),inset_0_2px_3px_rgba(255,255,255,0.15),inset_0_-2px_4px_rgba(0,0,0,0.5)]',
    silver: 'bg-gradient-to-b from-zinc-300 via-zinc-200 to-zinc-400 border-zinc-400 hover:bg-zinc-300 shadow-[0_4px_8px_rgba(0,0,0,0.35),inset_0_2px_3px_rgba(255,255,255,0.8),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
    pink: 'bg-gradient-to-b from-pink-200 via-pink-100 to-pink-300 border-pink-300 hover:bg-pink-200 shadow-[0_4px_8px_rgba(0,0,0,0.3),inset_0_2px_3px_rgba(255,255,255,0.9),inset_0_-2px_4px_rgba(0,0,0,0.2)]',
  }[wheelColor || 'white'] || 'bg-gradient-to-b from-zinc-200 via-zinc-100 to-zinc-300 border-zinc-300 hover:bg-zinc-200 shadow-[0_4px_8px_rgba(0,0,0,0.3),inset_0_2px_3px_rgba(255,255,255,0.9),inset_0_-2px_4px_rgba(0,0,0,0.2)]';

  return (
    <div className="w-full h-full flex justify-center items-center select-none py-1 sm:py-2">
      {/* Outer Click Wheel Ring */}
      <div
        ref={wheelRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheelScroll}
        style={{ touchAction: 'none' }}
        className={`relative w-44 h-44 sm:w-56 sm:h-56 max-w-[min(58vw,38vh)] max-h-[min(58vw,38vh)] aspect-square rounded-full border-2 p-2 flex items-center justify-center cursor-pointer select-none touch-none shadow-[0_10px_25px_rgba(0,0,0,0.4)] transition-shadow duration-200 ${colorStyles} ${
          disabled ? 'opacity-50 cursor-not-allowed' : ''
        } ${wheelActive ? 'ring-4 ring-blue-500/30' : ''}`}
      >
        {/* Visual Metallic Sheen Rotator */}
        <div
          className="absolute inset-2 rounded-full pointer-events-none opacity-20 bg-gradient-to-tr from-transparent via-white to-transparent transition-transform duration-75"
          style={{ transform: `rotate(${visualRotation}deg)` }}
        />

        {/* TOP BUTTON: MENU */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            audioEngine.playClickWheelTick();
            onMenuClick();
          }}
          className="absolute top-2.5 sm:top-3 inset-x-0 mx-auto w-20 text-center font-bold text-xs sm:text-sm tracking-widest uppercase hover:opacity-80 active:scale-95 transition z-10 cursor-pointer touch-manipulation py-1"
        >
          MENU
        </button>

        {/* LEFT BUTTON: PREVIOUS / REWIND */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            audioEngine.playClickWheelTick();
            onPrevClick();
          }}
          className="absolute left-2 sm:left-3 inset-y-0 my-auto h-12 w-12 flex items-center justify-center font-extrabold text-sm hover:opacity-80 active:scale-95 transition z-10 cursor-pointer touch-manipulation"
        >
          │◀◀
        </button>

        {/* RIGHT BUTTON: NEXT / FAST FORWARD */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            audioEngine.playClickWheelTick();
            onNextClick();
          }}
          className="absolute right-2 sm:right-3 inset-y-0 my-auto h-12 w-12 flex items-center justify-center font-extrabold text-sm hover:opacity-80 active:scale-95 transition z-10 cursor-pointer touch-manipulation"
        >
          ▶▶│
        </button>

        {/* BOTTOM BUTTON: PLAY / PAUSE */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            audioEngine.playClickWheelTick();
            onPlayPauseClick();
          }}
          className="absolute bottom-2.5 sm:bottom-3 inset-x-0 mx-auto w-20 text-center font-extrabold text-xs sm:text-sm tracking-widest hover:opacity-80 active:scale-95 transition z-10 cursor-pointer touch-manipulation py-1"
        >
          ▶ ❚❚
        </button>

        {/* CENTER BUTTON: SELECT */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            audioEngine.playClickWheelTick();
            onSelectClick();
          }}
          className={`w-16 h-16 sm:w-20 sm:h-20 max-w-[38%] max-h-[38%] aspect-square rounded-full border border-white/40 flex items-center justify-center font-extrabold text-xs uppercase tracking-wider transition active:scale-90 z-20 cursor-pointer touch-manipulation ${centerBtnStyle}`}
        >
          <div className="w-12 h-12 sm:w-14 sm:h-14 max-w-[85%] max-h-[85%] rounded-full border border-black/10 flex items-center justify-center">
            <span className="text-[9px] sm:text-[10px] font-bold opacity-60">SELECT</span>
          </div>
        </button>
      </div>
    </div>
  );
};

