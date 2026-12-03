import React from 'react';
import { FoundingExtractionSnapshot } from '../types/game';

interface ShadowExtractionOverlayProps {
  extraction: FoundingExtractionSnapshot | null;
}

const SPEED_LINE_ANGLES = Array.from({ length: 28 }, (_, i) => i * (360 / 28) + 4);

export const ShadowExtractionOverlay: React.FC<ShadowExtractionOverlayProps> = ({
  extraction,
}) => {
  if (!extraction || !extraction.active) return null;

  const { stage, progress, isReplay, shadowNameAr, shadowNameEn, rankAr, empoweredLevel } =
    extraction;
  const clampedPct = Math.max(0, Math.min(100, Math.round(progress * 100)));

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-25 pointer-events-none overflow-hidden select-none"
    >
      {/* Pitch-black & electric-cyan atmospheric shadow vignette (no backdrop-filter over WebGL) */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background:
            stage === 'command'
              ? 'radial-gradient(circle at 50% 48%, rgba(14, 165, 233, 0.08) 18%, rgba(4, 9, 22, 0.72) 72%, rgba(2, 4, 10, 0.92) 100%)'
              : stage === 'vortex'
                ? 'radial-gradient(circle at 50% 52%, rgba(56, 189, 248, 0.14) 22%, rgba(3, 10, 26, 0.66) 76%, rgba(1, 3, 9, 0.9) 100%)'
                : stage === 'arise'
                  ? 'radial-gradient(circle at 50% 45%, rgba(125, 211, 252, 0.24) 16%, rgba(7, 22, 48, 0.58) 72%, rgba(2, 5, 14, 0.88) 100%)'
                  : 'radial-gradient(circle at 50% 50%, rgba(29, 78, 216, 0.14) 24%, rgba(3, 8, 20, 0.68) 80%, rgba(1, 3, 9, 0.9) 100%)',
        }}
      />

      {/* Top Cinematic Letterbox Bar */}
      <div className="animate-letterbox-top fixed top-0 left-0 right-0 h-10 sm:h-12 bg-[#02040a] border-b border-[#38bdf8]/35 z-30 flex items-center justify-between px-5">
        <span className="text-[10px] sm:text-xs font-mono-tabular tracking-[0.26em] text-[#7dd3fc] uppercase">
          SHADOW EXTRACTION · MONARCH COMMAND
        </span>
        <span className="text-[11px] font-bold text-[#bae6fd]">
          استخراج ظل العملاق المؤسس
        </span>
      </div>

      {/* Bottom Cinematic Letterbox Bar + Sleek Progress Strip */}
      <div className="animate-letterbox-bottom fixed bottom-0 left-0 right-0 h-11 sm:h-14 bg-[#02040a] border-t border-[#38bdf8]/35 z-30 flex flex-col justify-between">
        <div className="w-full h-[3px] bg-[#0a1629] overflow-hidden">
          <div
            className="h-full bg-gradient-to-l from-[#e0f7ff] via-[#38bdf8] to-[#1d4ed8] transition-all duration-100"
            style={{ width: `${clampedPct}%` }}
          />
        </div>
        <div className="flex-1 flex items-center justify-between px-5 text-[11px] sm:text-xs">
          <span className="font-bold text-[#e0f2fe]">
            {stage === 'command' && '«أَنهَض» — استدعاء السيادة على الظل الساقط'}
            {stage === 'vortex' && 'سحب جوهر الظل الأسود-السماوي من العملاق المؤسس...'}
            {stage === 'arise' && `${shadowNameAr} يستجيب للأمر وينهض من العدم!`}
            {stage === 'notification' && 'اكتمل الاستخراج بنجاح — طاقة السقف تتصدع الآن!'}
          </span>
          <span className="font-mono-tabular text-[#7dd3fc] tracking-widest uppercase">
            {shadowNameEn}
          </span>
        </div>
      </div>

      {/* Edge Black & Cyan Shadow Flame Wisps during Command / Vortex / Arise */}
      {stage !== 'notification' && (
        <div className="absolute inset-x-0 bottom-10 h-44 flex justify-between pointer-events-none opacity-85">
          <svg
            viewBox="0 0 320 200"
            className="w-56 sm:w-80 h-full animate-shadow-flame"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="shadowFlameLeft" x1="0" y1="1" x2="0.4" y2="0">
                <stop offset="0%" stopColor="#02050d" stopOpacity="0.96" />
                <stop offset="55%" stopColor="#0c4a6e" stopOpacity="0.82" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0 200 L0 48 Q26 92 42 36 Q66 105 94 28 Q116 98 148 56 Q168 122 206 88 Q232 146 276 132 L305 200 Z"
              fill="url(#shadowFlameLeft)"
            />
            <path
              d="M12 200 Q34 115 58 62 Q72 118 106 54 Q122 128 158 92 L176 200 Z"
              fill="#030712"
              opacity="0.9"
            />
            <path
              d="M36 168 L54 112 L48 110 L76 58"
              stroke="#7dd3fc"
              strokeWidth="2"
              fill="none"
              opacity="0.85"
            />
          </svg>

          <svg
            viewBox="0 0 320 200"
            className="w-56 sm:w-80 h-full animate-shadow-flame scale-x-[-1]"
            preserveAspectRatio="none"
          >
            <path
              d="M0 200 L0 48 Q26 92 42 36 Q66 105 94 28 Q116 98 148 56 Q168 122 206 88 Q232 146 276 132 L305 200 Z"
              fill="url(#shadowFlameLeft)"
            />
            <path
              d="M12 200 Q34 115 58 62 Q72 118 106 54 Q122 128 158 92 L176 200 Z"
              fill="#030712"
              opacity="0.9"
            />
            <path
              d="M42 175 L66 116 L58 114 L92 64"
              stroke="#7dd3fc"
              strokeWidth="2"
              fill="none"
              opacity="0.85"
            />
          </svg>
        </div>
      )}

      {/* BEAT 1: "ARISE / أَنهَض" Close-up Anime Hunter Eyes Cut-In */}
      {stage === 'command' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
          <div className="animate-shadow-cutin relative w-full max-w-3xl flex flex-col items-center gap-4">
            {/* Sharp Solo-Leveling Style Dark Hair + Glowing Electric-Cyan Eyes Cut-In Panel */}
            <div className="relative w-full h-44 sm:h-56 overflow-hidden border-y-2 border-[#38bdf8]/85 bg-[#030712] shadow-[0_0_70px_rgba(56,189,248,0.45)] flex items-center justify-center">
              <svg
                viewBox="0 0 900 280"
                className="w-full h-full"
                preserveAspectRatio="xMidYMid slice"
              >
                <defs>
                  <linearGradient id="cutinBg" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#02050e" />
                    <stop offset="50%" stopColor="#071936" />
                    <stop offset="100%" stopColor="#02050c" />
                  </linearGradient>
                  <linearGradient id="eyeBeam" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
                    <stop offset="50%" stopColor="#e0f7ff" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                  </linearGradient>
                </defs>

                <rect width="900" height="280" fill="url(#cutinBg)" />

                {/* Diagonal Anime Speed Streaks */}
                <line x1="0" y1="54" x2="900" y2="28" stroke="#1e40af" strokeWidth="2" opacity="0.55" />
                <line x1="0" y1="226" x2="900" y2="196" stroke="#38bdf8" strokeWidth="1.6" opacity="0.5" />
                <line x1="80" y1="0" x2="210" y2="280" stroke="#0c4a6e" strokeWidth="3" opacity="0.45" />
                <line x1="690" y1="0" x2="820" y2="280" stroke="#0c4a6e" strokeWidth="3" opacity="0.45" />

                {/* Dark Shadow Aura Behind Face Silhouette */}
                <path
                  d="M210 280 Q260 110 355 24 Q455 -8 560 24 Q650 110 695 280 Z"
                  fill="#040711"
                  opacity="0.95"
                />
                {/* Swept Dark Anime Hair Spikes */}
                <path
                  d="M265 135 L312 36 L345 92 L388 18 L432 88 L475 12 L516 95 L562 28 L595 102 L642 52 L630 148 L560 120 L488 158 L442 114 L388 154 L334 115 Z"
                  fill="#0a0f1d"
                  stroke="#1d4ed8"
                  strokeWidth="1.5"
                />
                {/* Shadowed Brow & Nose Bridge */}
                <path
                  d="M342 138 L425 156 L450 218 L475 156 L558 138"
                  fill="none"
                  stroke="#02040a"
                  strokeWidth="6"
                  strokeLinecap="round"
                />

                {/* Left Blazing Cyan Eye + Trail */}
                <ellipse cx="385" cy="154" rx="58" ry="11" fill="#38bdf8" opacity="0.34" />
                <path
                  d="M332 146 L422 156 L402 167 L345 162 Z"
                  fill="#e0f7ff"
                  stroke="#38bdf8"
                  strokeWidth="2.4"
                />
                <circle cx="382" cy="156" r="6" fill="#0369a1" />
                <circle cx="382" cy="156" r="2.8" fill="#ffffff" />
                <path d="M230 142 L382 156 L220 168" fill="url(#eyeBeam)" opacity="0.6" />

                {/* Right Blazing Cyan Eye + Trail */}
                <ellipse cx="515" cy="154" rx="58" ry="11" fill="#38bdf8" opacity="0.34" />
                <path
                  d="M568 146 L478 156 L498 167 L555 162 Z"
                  fill="#e0f7ff"
                  stroke="#38bdf8"
                  strokeWidth="2.4"
                />
                <circle cx="518" cy="156" r="6" fill="#0369a1" />
                <circle cx="518" cy="156" r="2.8" fill="#ffffff" />
                <path d="M670 142 L518 156 L680 168" fill="url(#eyeBeam)" opacity="0.6" />

                {/* Sharp Electric-Cyan Shadow Sparks */}
                <path
                  d="M150 92 L220 82 L205 98 L272 90"
                  stroke="#7dd3fc"
                  strokeWidth="2.5"
                  fill="none"
                />
                <path
                  d="M750 194 L676 184 L692 200 L620 190"
                  stroke="#7dd3fc"
                  strokeWidth="2.5"
                  fill="none"
                />
              </svg>

              {/* Corner Framing Brackets */}
              <div className="absolute top-2 right-3 w-6 h-6 border-t-2 border-r-2 border-[#7dd3fc]" />
              <div className="absolute top-2 left-3 w-6 h-6 border-t-2 border-l-2 border-[#7dd3fc]" />
              <div className="absolute bottom-2 right-3 w-6 h-6 border-b-2 border-r-2 border-[#7dd3fc]" />
              <div className="absolute bottom-2 left-3 w-6 h-6 border-b-2 border-l-2 border-[#7dd3fc]" />
            </div>

            {/* Bold ARISE / أَنهَض Calligraphy */}
            <div className="flex flex-col items-center text-center">
              <div className="font-display text-4xl sm:text-6xl font-black tracking-wide text-[#e0f7ff] drop-shadow-[0_0_26px_rgba(56,189,248,0.95)]">
                أَنهَض
              </div>
              <div className="font-mono-tabular text-sm sm:text-lg font-extrabold tracking-[0.45em] text-[#7dd3fc] uppercase mt-0.5">
                ARISE
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BEAT 2: Outstretched Hand + Black-Cyan Lightning & Extraction Vortex */}
      {stage === 'vortex' && (
        <div className="absolute inset-0 flex flex-col items-center justify-between py-16 px-4">
          {/* Jagged Electric Cyan Shadow Lightning Borders */}
          <svg
            viewBox="0 0 1200 700"
            className="absolute inset-0 w-full h-full opacity-90"
            preserveAspectRatio="none"
          >
            <path
              d="M40 60 L165 110 L132 148 L265 198 L230 226 L355 272"
              stroke="#7dd3fc"
              strokeWidth="3.2"
              fill="none"
            />
            <path
              d="M1160 72 L1035 128 L1072 162 L930 218 L964 248 L842 288"
              stroke="#38bdf8"
              strokeWidth="3.2"
              fill="none"
            />
            <path
              d="M70 630 L215 542 L182 512 L338 432"
              stroke="#38bdf8"
              strokeWidth="2.8"
              fill="none"
            />
            <path
              d="M1130 630 L985 542 L1018 512 L862 432"
              stroke="#7dd3fc"
              strokeWidth="2.8"
              fill="none"
            />
          </svg>

          {/* Top Callout */}
          <div className="relative z-10 px-5 py-1.5 rounded-lg bg-[#040d1f]/90 border border-[#38bdf8]/75 shadow-[0_0_28px_rgba(56,189,248,0.45)]">
            <span className="font-display text-sm sm:text-base font-black tracking-wider text-[#e0f7ff]">
              سحب ظل العملاق المؤسس · SHADOW EXTRACTION
            </span>
          </div>

          {/* Outstretched Hunter Hand Drawing Anchored Bottom-Center */}
          <div className="relative z-10 w-64 sm:w-80 h-44 sm:h-52 flex items-end justify-center animate-shadow-flame">
            <svg viewBox="0 0 340 240" className="w-full h-full">
              <defs>
                <radialGradient id="handCoreGlow" cx="50%" cy="32%" r="48%">
                  <stop offset="0%" stopColor="#e0f7ff" stopOpacity="0.95" />
                  <stop offset="42%" stopColor="#38bdf8" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#020617" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="170" cy="78" r="76" fill="url(#handCoreGlow)" />
              {/* Surging Shadow Wisps */}
              <path
                d="M95 240 Q112 150 132 104 Q146 134 170 62 Q196 130 212 96 Q230 156 248 240 Z"
                fill="#030712"
                opacity="0.88"
              />
              {/* Hunter Forearm & Open Outstretched Hand Silhouette */}
              <path
                d="M138 240 L144 156 L112 118 L124 106 L146 128 L140 62 L156 58 L162 114 L172 44 L188 46 L184 114 L204 58 L218 66 L198 124 L228 96 L238 110 L198 158 L206 240 Z"
                fill="#070d1c"
                stroke="#7dd3fc"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              {/* Cyan Monarch Palm Rune */}
              <polygon
                points="170,126 182,144 170,162 158,144"
                fill="#38bdf8"
                opacity="0.85"
              />
            </svg>
          </div>
        </div>
      )}

      {/* BEAT 3: VARKON RISES FROM SHADOW PORTAL + RADIAL SPEED LINES */}
      {stage === 'arise' && (
        <div className="absolute inset-0 flex items-center justify-center">
          {/* Radial Electric Cyan Speed Lines */}
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full opacity-75"
          >
            {SPEED_LINE_ANGLES.map((deg, idx) => {
              const rad = (deg * Math.PI) / 180;
              const rInner = idx % 2 === 0 ? 270 : 320;
              const rOuter = 740;
              return (
                <line
                  key={deg}
                  x1={500 + Math.cos(rad) * rInner}
                  y1={500 + Math.sin(rad) * rInner}
                  x2={500 + Math.cos(rad) * rOuter}
                  y2={500 + Math.sin(rad) * rOuter}
                  stroke={idx % 3 === 0 ? '#e0f7ff' : '#38bdf8'}
                  strokeWidth={idx % 2 === 0 ? '3' : '1.5'}
                  strokeOpacity={idx % 2 === 0 ? '0.8' : '0.45'}
                />
              );
            })}
          </svg>

          {/* Expanding Shadow Titan Crest & Rising Silhouette */}
          <div className="animate-shadow-window-in relative flex flex-col items-center gap-3 px-6">
            <svg viewBox="0 0 420 260" className="w-72 sm:w-96 h-44 sm:h-56 drop-shadow-[0_0_32px_rgba(56,189,248,0.8)]">
              <defs>
                <radialGradient id="ariseAura" cx="50%" cy="55%" r="50%">
                  <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.65" />
                  <stop offset="60%" stopColor="#1d4ed8" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#020617" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="210" cy="140" r="120" fill="url(#ariseAura)" />
              {/* Towering Shadow Titan Shoulders, Rib Spikes & Crown Silhouette */}
              <path
                d="M72 250 L98 162 L148 136 L168 88 L152 38 L184 68 L210 20 L236 68 L268 38 L252 88 L272 136 L322 162 L348 250 L282 250 L264 190 L210 218 L156 190 L138 250 Z"
                fill="#040814"
                stroke="#38bdf8"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              {/* Glowing Shadow Titan Eyes & Chest Core */}
              <polygon points="184,104 202,111 190,118" fill="#e0f7ff" />
              <polygon points="236,104 218,111 230,118" fill="#e0f7ff" />
              <polygon points="210,148 228,176 210,204 192,176" fill="#38bdf8" opacity="0.92" />
              <polygon points="210,158 219,176 210,194 201,176" fill="#e0f7ff" />
            </svg>

            <div className="px-6 py-2 rounded-xl bg-[#040d1e]/92 border-2 border-[#7dd3fc]/85 shadow-[0_0_40px_rgba(56,189,248,0.5)] text-center">
              <div className="font-display text-xl sm:text-3xl font-black text-[#f0f9ff]">
                {shadowNameAr} · أَنهَض!
              </div>
              <div className="font-mono-tabular text-xs font-extrabold tracking-[0.28em] text-[#7dd3fc] uppercase mt-0.5">
                {shadowNameEn} · {rankAr}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BEAT 4: Solo Leveling Holographic Blue [ ! ] NOTIFICATION System Window */}
      {stage === 'notification' && (
        <div className="absolute inset-0 flex items-center justify-center px-4">
          <div className="animate-shadow-window-in relative w-full max-w-xl bg-[#051024]/95 border-2 border-[#38bdf8] shadow-[0_0_65px_rgba(56,189,248,0.55),inset_0_0_32px_rgba(29,78,216,0.35)] px-6 py-6 sm:px-8 sm:py-7 flex flex-col gap-4">
            {/* Angular Solo Leveling Corner Brackets */}
            <div className="absolute -top-1.5 -right-1.5 w-5 h-5 border-t-4 border-r-4 border-[#bae6fd]" />
            <div className="absolute -top-1.5 -left-1.5 w-5 h-5 border-t-4 border-l-4 border-[#bae6fd]" />
            <div className="absolute -bottom-1.5 -right-1.5 w-5 h-5 border-b-4 border-r-4 border-[#bae6fd]" />
            <div className="absolute -bottom-1.5 -left-1.5 w-5 h-5 border-b-4 border-l-4 border-[#bae6fd]" />

            {/* Subtle Horizontal Scanline Accent */}
            <div className="w-full h-px bg-gradient-to-l from-transparent via-[#7dd3fc]/80 to-transparent" />

            {/* [ ! ] NOTIFICATION Header */}
            <div className="flex items-center justify-center gap-3">
              <div className="w-9 h-9 border-2 border-[#7dd3fc] bg-[#0a2347] flex items-center justify-center font-mono-tabular text-lg font-black text-[#e0f7ff] shadow-[0_0_16px_rgba(56,189,248,0.65)]">
                !
              </div>
              <div className="flex flex-col text-right">
                <span className="font-mono-tabular text-sm sm:text-base font-black tracking-[0.32em] text-[#bae6fd] uppercase">
                  NOTIFICATION
                </span>
                <span className="text-xs font-bold text-[#7dd3fc]">إشعار النظام</span>
              </div>
            </div>

            <div className="w-full h-px bg-gradient-to-l from-transparent via-[#38bdf8]/65 to-transparent" />

            {/* System Success Message */}
            <div className="flex flex-col items-center text-center gap-1.5 py-1">
              <p className="font-display text-lg sm:text-xl font-black text-[#f0f9ff] drop-shadow-[0_0_12px_rgba(56,189,248,0.6)]">
                [مهارة: استخراج الظل] نجحت العملية بنجاح!
              </p>
              <p className="font-mono-tabular text-xs sm:text-sm font-bold text-[#93c5fd]">
                [Skill: Shadow Extraction] is successful.
              </p>
            </div>

            {/* Extracted Shadow Unit Card */}
            <div className="px-4 py-3 bg-[#091c3a]/90 border border-[#38bdf8]/55 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-display text-sm sm:text-base font-extrabold text-[#e0f2fe]">
                  {shadowNameAr}
                </span>
                <span className="font-mono-tabular text-[11px] font-bold tracking-wider text-[#7dd3fc]">
                  {shadowNameEn}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 bg-[#0f2f5c] border border-[#7dd3fc]/70 text-xs font-extrabold text-[#e0f7ff]">
                  {rankAr}
                </span>
                {isReplay && empoweredLevel && (
                  <span className="px-2.5 py-1 bg-[#163460] border border-[#38bdf8]/75 text-xs font-extrabold text-[#bae6fd]">
                    تعزيز الظل · المستوى {empoweredLevel}
                  </span>
                )}
              </div>
            </div>

            {/* Footer Warning Triggering Next Phase (Wall Giants) */}
            <div className="text-center text-xs sm:text-sm font-extrabold text-[#ffd28a] pt-1">
              اهتزاز عنيف في سقف الساحة... عمالقة السقف يستعدون للنزول الآن!
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
