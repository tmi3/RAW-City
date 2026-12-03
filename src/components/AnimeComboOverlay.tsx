import React, { useEffect, useState } from 'react';
import { AnimeComboStage, ImpactFrameSnapshot } from '../types/game';

interface AnimeComboOverlayProps {
  active: boolean;
  stage: AnimeComboStage;
  strikeCount: number;
  thunderActive?: boolean;
  impactFrame?: ImpactFrameSnapshot | null;
}

const SPEED_LINE_ANGLES = Array.from({ length: 24 }, (_, i) => i * 15 + 7);

export const AnimeComboOverlay: React.FC<AnimeComboOverlayProps> = ({
  active,
  stage,
  strikeCount,
  thunderActive = false,
  impactFrame = null,
}) => {
  const [flashKey, setFlashKey] = useState(0);

  useEffect(() => {
    if (active && strikeCount > 0) {
      setFlashKey((k) => k + 1);
    }
  }, [active, strikeCount]);

  if (!active && !thunderActive && !impactFrame) return null;

  const showSpeedLines =
    active &&
    (stage === 'dash' ||
      stage === 'strike1' ||
      stage === 'strike2' ||
      stage === 'strike3' ||
      stage === 'aerial' ||
      stage === 'finisher');

  const isFinisher = active && (stage === 'finisher' || strikeCount === 4);
  const slashAngle =
    strikeCount === 1
      ? '-28deg'
      : strikeCount === 2
        ? '26deg'
        : strikeCount === 3
          ? '-8deg'
          : '0deg';

  return (
    <div className="fixed inset-0 z-15 pointer-events-none overflow-hidden">
      {/* Sleek dark cyan anime vignette framing during combo or thunder */}
      {(active || thunderActive) && (
        <div
          className="absolute inset-0"
          style={{
            background: thunderActive
              ? 'radial-gradient(circle at 50% 50%, rgba(56, 217, 255, 0) 44%, rgba(12, 58, 96, 0.42) 86%, rgba(4, 15, 32, 0.72) 100%)'
              : 'radial-gradient(circle at 50% 50%, rgba(16, 175, 235, 0) 46%, rgba(8, 28, 48, 0.45) 86%, rgba(4, 12, 24, 0.72) 100%)',
          }}
        />
      )}

      {/* Radial Anime Speed Lines */}
      {(showSpeedLines || thunderActive || Boolean(impactFrame)) && (
        <svg
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          className={`absolute inset-0 w-full h-full ${impactFrame ? 'opacity-80' : 'opacity-55'}`}
        >
          {SPEED_LINE_ANGLES.map((deg, idx) => {
            const rad = (deg * Math.PI) / 180;
            const rInner = idx % 2 === 0 ? 310 : 355;
            const rOuter = 740;
            return (
              <line
                key={deg}
                x1={500 + Math.cos(rad) * rInner}
                y1={500 + Math.sin(rad) * rInner}
                x2={500 + Math.cos(rad) * rOuter}
                y2={500 + Math.sin(rad) * rOuter}
                stroke={idx % 3 === 0 ? '#a8f8ff' : '#28cfff'}
                strokeWidth={idx % 2 === 0 ? '2.6' : '1.4'}
                strokeOpacity={idx % 2 === 0 ? '0.7' : '0.45'}
              />
            );
          })}
        </svg>
      )}

      {/* Synchronized Strike Impact Frame + Diagonal Slash Streak */}
      {active && flashKey > 0 && strikeCount > 0 && (
        <div
          key={flashKey}
          className={`absolute inset-0 animate-anime-impact flex items-center justify-center ${
            isFinisher ? 'bg-[#3be3ff]/22' : 'bg-[#7ef3ff]/10'
          }`}
        >
          {!isFinisher ? (
            <div
              style={{ transform: `rotate(${slashAngle})` }}
              className="w-[130vw] h-1.5 bg-gradient-to-r from-transparent via-[#a7f7ff] to-transparent shadow-[0_0_24px_#2de2ff]"
            />
          ) : (
            <div className="w-[70vmin] h-[70vmin] rounded-full border-4 border-[#9cf6ff]/80 shadow-[0_0_60px_rgba(45,226,255,0.85)]" />
          )}
        </div>
      )}

      {/* Brief Cinematic Impact Frame for Execution / Thunder / Boss Defeat / Titan Transform / 50% Surge / Enraged */}
      {impactFrame && (
        <div
          key={`impact-${impactFrame.key}`}
          className={`absolute inset-0 animate-anime-impact flex items-center justify-center ${
            impactFrame.tone === 'thunder'
              ? 'bg-[#69ecff]/28'
              : impactFrame.tone === 'electric-surge'
                ? 'bg-[#8be8ff]/34'
                : impactFrame.tone === 'enraged'
                  ? 'bg-[#74d9ff]/32'
                  : impactFrame.tone === 'boss-defeat'
                    ? 'bg-[#94f4ff]/30'
                    : impactFrame.tone === 'giant-emerge'
                      ? 'bg-[#ff7e38]/32'
                      : impactFrame.tone === 'titan-transform'
                        ? 'bg-[#ffc857]/32'
                        : impactFrame.tone === 'shadow-summon'
                          ? 'bg-[#7c3aed]/32'
                          : 'bg-[#3be3ff]/24'
          }`}
        >
          {impactFrame.tone === 'execution' && (
            <div className="w-[120vw] h-2 bg-gradient-to-r from-transparent via-[#cffbff] to-transparent shadow-[0_0_32px_#2de2ff]" />
          )}
          {impactFrame.tone === 'thunder' && (
            <div className="w-[78vmin] h-[78vmin] rounded-full border-[5px] border-[#bffaff]/90 shadow-[0_0_75px_rgba(56,225,255,0.95)]" />
          )}
          {impactFrame.tone === 'electric-surge' && (
            <div className="w-[86vmin] h-[86vmin] rounded-full border-[6px] border-[#e8fbff]/95 shadow-[0_0_95px_rgba(140,230,255,0.98)]" />
          )}
          {impactFrame.tone === 'enraged' && (
            <div className="w-[90vmin] h-[90vmin] rounded-full border-[6px] border-[#9be8ff]/95 shadow-[0_0_95px_rgba(95,215,255,0.95)]" />
          )}
          {impactFrame.tone === 'boss-defeat' && (
            <div className="w-[88vmin] h-[88vmin] rounded-full border-[6px] border-[#d8fcff]/90 shadow-[0_0_90px_rgba(80,235,255,0.95)]" />
          )}
          {impactFrame.tone === 'giant-emerge' && (
            <div className="w-[92vmin] h-[92vmin] rounded-full border-[6px] border-[#ffb169]/95 shadow-[0_0_95px_rgba(255,120,45,0.95)]" />
          )}
          {impactFrame.tone === 'titan-transform' && (
            <div className="w-[92vmin] h-[92vmin] rounded-full border-[6px] border-[#ffe08a]/95 shadow-[0_0_95px_rgba(255,180,55,0.95)]" />
          )}
          {impactFrame.tone === 'shadow-summon' && (
            <div className="w-[92vmin] h-[92vmin] rounded-full border-[6px] border-[#b794ff]/95 shadow-[0_0_95px_rgba(96,165,250,0.95)]" />
          )}
        </div>
      )}

      {/* Top-center ability callout badge */}
      {(active || thunderActive) && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 px-4 py-1 rounded bg-[#081320]/90 border border-[#38d9ff]/65 shadow-lg">
          <span className="text-xs font-display font-extrabold tracking-wide text-[#7ef3ff]">
            {thunderActive
              ? 'صاعقة الحارس · GUARDIAN THUNDER'
              : isFinisher
                ? 'GUARDIAN ANIME COMBO · الضربة القاضية!'
                : 'GUARDIAN ANIME COMBO'}
          </span>
        </div>
      )}

      {!active && !thunderActive && impactFrame && (
        <div
          className={`absolute top-20 left-1/2 -translate-x-1/2 px-4 py-1 rounded bg-[#081320]/94 border shadow-lg ${
            impactFrame.tone === 'electric-surge' || impactFrame.tone === 'enraged'
              ? 'border-[#9ce7ff]/85'
              : impactFrame.tone === 'shadow-summon'
                ? 'border-[#a855f7]/85'
                : 'border-[#7ef3ff]/80'
          }`}
        >
          <span className="text-xs font-display font-extrabold tracking-wide text-[#e2f8ff]">
            {impactFrame.labelAr}
          </span>
        </div>
      )}
    </div>
  );
};
