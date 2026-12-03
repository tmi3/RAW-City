import React, { useEffect, useState } from 'react';
import {
  Backpack,
  Clock,
  Code2,
  DoorOpen,
  Ghost,
  Hammer,
  Heart,
  Map,
  Menu,
  MessageSquare,
  PackageOpen,
  Pause,
  Save,
  Settings,
  Shield,
  Sparkles,
  Store,
  Sword,
  Wind,
  Zap,
} from 'lucide-react';
import { getItemImageUrl } from '../systems/itemThumbnails';
import {
  FloatingDamageEvent,
  GameItem,
  GameSettings,
  GuardOrder,
  HudSnapshot,
  LandmarkInfo,
} from '../types/game';
import { BASIC_HOODIE_ITEM, BASIC_SWORD_ITEM } from '../world/items';

export interface ItemCollectionNotice {
  id: number;
  item: GameItem;
  countAdded: number;
}

interface GameHUDProps {
  hud: HudSnapshot;
  settings: GameSettings;
  isPaused: boolean;
  isMobileMode: boolean;
  discoveredToast: LandmarkInfo | null;
  saveFeedback: string | null;
  collectedNotice: ItemCollectionNotice | null;
  floatingDamages: FloatingDamageEvent[];
  onResume: () => void;
  onPause: () => void;
  onOpenMap: () => void;
  onOpenInventory: () => void;
  onOpenShadows: () => void;
  onQuickSummonShadow: () => void;
  onOpenSettings: () => void;
  onInteractWorld: () => void;
  onExtractShadow: () => void;
  onExitBuilding: () => void;
  onClaimStarterChest: (equipImmediately: boolean) => void;
  onTriggerAttack: () => void;
  onTriggerSpecial: () => void;
  onTriggerGuardianCombo: () => void;
  onTriggerDodge: () => void;
  onManualSave: () => void;
  onReturnToMenu: () => void;
  onSetWarGuardOrder?: (order: GuardOrder) => void;
  onTriggerWarAttack?: () => void;
  worldModeLabel?: string | null;
  onOpenDeveloperStudio?: () => void;
}

const GameHUDInner: React.FC<GameHUDProps> = ({
  hud,
  settings,
  isPaused,
  isMobileMode,
  discoveredToast,
  saveFeedback,
  collectedNotice,
  floatingDamages,
  onResume,
  onPause,
  onOpenMap,
  onOpenInventory,
  onOpenShadows,
  onQuickSummonShadow,
  onOpenSettings,
  onInteractWorld,
  onExtractShadow,
  onExitBuilding,
  onClaimStarterChest,
  onTriggerAttack,
  onTriggerSpecial,
  onTriggerGuardianCombo,
  onTriggerDodge,
  onManualSave,
  onReturnToMenu,
  onSetWarGuardOrder,
  onTriggerWarAttack,
  worldModeLabel,
  onOpenDeveloperStudio,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (isPaused) setMenuOpen(false);
  }, [isPaused]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const isLowHp = hpPct <= 30;
  const energyPct = Math.max(0, Math.min(100, (hud.energy / Math.max(1, hud.maxEnergy)) * 100));
  const isLowEnergy = energyPct < 25;
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNextLevel)) * 100));
  const rescueActive = Boolean(hud.rescueState?.active);

  const awaitingStarterClaim = hud.starterChestOpened && !hud.starterChestClaimed;

  const cdReady = hud.abilityCooldownRemaining <= 0.05;
  const hoodieAbilityActive = hud.isGuardianAnimeComboActive || hud.isGuardianThunderActive;
  const hoodieComboReady =
    hud.isGuardianHoodieEquipped &&
    !hoodieAbilityActive &&
    hud.hoodieAbilityCooldownRemaining <= 0.05;
  const anyShadowSummoned = hud.summonedShadowIds.length > 0;
  const extractionActive = Boolean(hud.foundingExtraction?.active);
  const invasionActive = Boolean(
    hud.boss?.invasionPhase && hud.boss.invasionPhase !== 'idle' && hud.boss.invasionPhase !== 'victory',
  );
  const bossActive =
    hud.boss &&
    (hud.boss.status === 'awakening' ||
      hud.boss.status === 'fighting' ||
      hud.boss.status === 'transforming' ||
      invasionActive ||
      Boolean(hud.boss.awaitingFoundingExtraction) ||
      (hud.boss.status === 'defeated' && Boolean(hud.boss.phaseBannerAr)));
  const bossHpPct = hud.boss
    ? Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))
    : 0;
  const mainGiant = hud.boss?.mainGiant ?? null;
  const mainGiantHpPct = mainGiant
    ? Math.max(0, Math.min(100, (mainGiant.hp / Math.max(1, mainGiant.maxHp)) * 100))
    : 0;

  const cinematicHidden = Boolean(hud.inBossGateCinematic);

  return (
    <>
      {/* Low-HP subtle border warning vignette */}
      {!isPaused && !cinematicHidden && isLowHp && (
        <div className="fixed inset-0 z-5 pointer-events-none border-4 border-[#d93829]/45" />
      )}

      {/* Projected Screen-Space Floating Damage Numbers, NPC Speech Bubbles & Health Bars */}
      {!isPaused && !extractionActive && !cinematicHidden && (
        <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
          {!hud.inBossArena && !hud.bossGateEntering && hud.towerBeaconScreen && (
            <div
              data-testid="tower-beacon-marker"
              style={{
                left: `${hud.towerBeaconScreen.x}px`,
                top: `${hud.towerBeaconScreen.y}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute px-2.5 py-1 rounded-full border flex items-center gap-1.5 shadow-[0_0_18px_rgba(56,217,255,0.45)] ${
                hud.towerBeaconScreen.onScreen
                  ? 'bg-[#081726]/92 border-[#38d9ff]/80 text-[#9ff4ff]'
                  : 'bg-[#081726]/86 border-[#38d9ff]/55 text-[#7ad9f5] opacity-90'
              }`}
            >
              <Sparkles className="w-3 h-3 text-[#38d9ff] shrink-0" />
              <span className="text-[10px] font-extrabold whitespace-nowrap">
                برج الزعيم
              </span>
              <span className="text-[10px] font-mono-tabular text-[#e0f9ff] whitespace-nowrap">
                {hud.towerBeaconScreen.distance}م
              </span>
            </div>
          )}
          {hud.speechBubbles.map((sb) => (
            <div
              key={sb.id}
              style={{ left: `${sb.screenX}px`, top: `${sb.screenY}px`, transform: 'translate(-50%, -100%)' }}
              className="absolute max-w-[210px] px-2.5 py-1.5 rounded-lg bg-[#161310]/94 border border-[#d4a359]/45 shadow-lg text-center"
            >
              <div className="text-[10px] font-bold text-[#d4a359]">{sb.speakerNameAr}</div>
              <div className="text-[11px] text-[#f5f0e8] leading-snug">{sb.textAr}</div>
            </div>
          ))}

          {hud.npcHealthBars.map((bar) => (
            <div
              key={bar.id}
              style={{ left: `${bar.screenX}px`, top: `${bar.screenY}px`, transform: 'translate(-50%, -100%)' }}
              className="absolute w-16 sm:w-20 flex flex-col gap-0.5 items-center"
            >
              <span
                className={`text-[9px] font-bold truncate max-w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                  bar.isEnemy ? 'text-[#ff8f82]' : 'text-[#f5f0e8]'
                }`}
              >
                {bar.nameAr}
              </span>
              <div className="w-full h-1 bg-[#12100d]/85 rounded-full overflow-hidden">
                <div
                  className={`h-full ${bar.isEnemy ? 'bg-[#e03e2f]' : 'bg-[#e05244]'}`}
                  style={{ width: `${Math.max(0, Math.min(100, (bar.hp / Math.max(1, bar.maxHp)) * 100))}%` }}
                />
              </div>
            </div>
          ))}

          {hud.shadowRemnantMarkers.map((rem) => (
            <div
              key={rem.id}
              style={{
                left: `${rem.screenX}px`,
                top: `${rem.screenY}px`,
                transform: 'translate(-50%, -100%)',
              }}
              className="absolute px-2 py-0.5 rounded bg-[#0e152b]/85 border border-[#8b5cf6]/50 text-center"
            >
              <div className="text-[10px] font-bold text-[#c4b5fd] whitespace-nowrap">
                {rem.nameAr} · {rem.rankAr}
              </div>
            </div>
          ))}

          {hud.preBossChestLabelScreen && !hud.preBossChestClaimed && !hud.inBossArena && (
            <div
              style={{
                left: `${hud.preBossChestLabelScreen.x}px`,
                top: `${hud.preBossChestLabelScreen.y}px`,
                transform: 'translate(-50%, -100%)',
              }}
              className="absolute px-2 py-0.5 rounded bg-[#0e1726]/85 border border-[#3b8eff]/50 text-[10px] font-bold text-[#7ec5ff] whitespace-nowrap"
            >
              هدية الزعيم
            </div>
          )}

          {floatingDamages.map((ev) => (
            <div
              key={ev.id}
              style={{ left: `${ev.screenX}px`, top: `${ev.screenY}px` }}
              className="absolute animate-float-damage flex flex-col items-center text-center"
            >
              {ev.labelAr && (
                <span
                  className={`text-[11px] font-bold drop-shadow ${
                    ev.damage === 0
                      ? 'text-[#e9d5ff]'
                      : ev.kind === 'special'
                        ? 'text-[#69e2ff]'
                        : 'text-[#ffd06b]'
                  }`}
                >
                  {ev.labelAr}
                </span>
              )}
              <span
                className={`font-mono-tabular font-extrabold drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${
                  ev.damage === 0
                    ? 'text-lg text-[#c084fc]'
                    : ev.kind === 'special'
                      ? 'text-2xl text-[#ffcb57]'
                      : ev.kind === 'combo'
                        ? 'text-xl text-[#ff9d47]'
                        : 'text-lg text-[#f5f0e8]'
                }`}
              >
                {ev.damage === 0 ? '0' : `-${ev.damage}`}
              </span>
            </div>
          ))}
        </div>
      )}

      {!isPaused && !extractionActive && !hud.bossGateEntering && (
        <div
          dir="rtl"
          className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2 sm:p-3"
        >
          {/* Top Bar: Minimal Player Stats on Left, Compact Menu on Right */}
          <div dir="ltr" className="flex items-start justify-between gap-2">
            {/* Top-Left: Compact HP, Energy, Level, XP + Optional Building Exit / Shadow Micro-Bar */}
            <div dir="rtl" className="flex flex-col gap-1.5">
              {/* Player Health, Energy, Level, XP Compact Box */}
              <div
                className={`px-2 py-1.5 rounded-md bg-[#12100d]/78 border flex flex-col gap-1 w-[150px] sm:w-[176px] transition-colors ${
                  isLowHp ? 'border-[#e04838]/75' : 'border-[#f5f0e8]/12'
                }`}
              >
                {worldModeLabel && (
                  <span className="text-[9px] font-bold text-[#38bdf8] truncate">
                    {worldModeLabel}
                  </span>
                )}

                {/* Health */}
                <div className="flex items-center justify-between text-[10px] leading-none">
                  <Heart
                    className={`w-3 h-3 shrink-0 ${
                      isLowHp ? 'text-[#ff5c4d] fill-[#ff5c4d]' : 'text-[#d9534f] fill-[#d9534f]'
                    }`}
                  />
                  <span
                    className={`font-mono-tabular font-semibold ${
                      isLowHp ? 'text-[#ff8a7e]' : 'text-[#f5f0e8]'
                    }`}
                  >
                    {hud.hp}/{hud.maxHp}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-[#26201a] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      isLowHp
                        ? 'bg-[#e04030]'
                        : hpPct <= 60
                          ? 'bg-[#d99b38]'
                          : 'bg-[#41a66a]'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>

                {/* Energy */}
                <div className="flex items-center justify-between text-[10px] leading-none pt-0.5">
                  <Zap
                    className={`w-3 h-3 shrink-0 ${
                      isLowEnergy ? 'text-[#fbbf24]' : 'text-[#7dd3fc]'
                    }`}
                  />
                  <span
                    className={`font-mono-tabular font-semibold ${
                      isLowEnergy ? 'text-[#fde68a]' : 'text-[#bae6fd]'
                    }`}
                  >
                    {hud.energy}/{hud.maxEnergy}
                  </span>
                </div>
                <div className="w-full h-1 bg-[#1b2230] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      isLowEnergy
                        ? 'bg-gradient-to-l from-[#fbbf24] to-[#f43f5e]'
                        : 'bg-gradient-to-l from-[#38bdf8] to-[#6366f1]'
                    }`}
                    style={{ width: `${energyPct}%` }}
                  />
                </div>

                {/* Level & XP */}
                <div className="flex items-center justify-between text-[9px] font-mono-tabular text-[#b8ae9e] leading-none pt-0.5">
                  <span className="text-[#7fdbf0] font-bold">م {hud.level}</span>
                  <span>
                    {hud.xp}/{hud.xpToNextLevel} XP
                  </span>
                </div>
                <div className="w-full h-1 bg-[#1f242c] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#38bdf8]/80 transition-all duration-200"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>

              {hud.insideBuildingName && (
                <button
                  onClick={onExitBuilding}
                  className="pointer-events-auto self-start flex items-center gap-1 px-2 py-1 rounded-md bg-[#241e17]/90 hover:bg-[#332a20] border border-[#d4a359]/45 text-[10px] font-bold text-[#f5f0e8] cursor-pointer transition-colors"
                >
                  <DoorOpen className="w-3 h-3 text-[#d4a359]" />
                  <span>خروج</span>
                </button>
              )}

              {/* Desktop-only compact shadow & shard controls (mobile has these on bottom-right) */}
              {!isMobileMode && (
                <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={onOpenShadows}
                    title="الظلال (U)"
                    className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#141733]/85 hover:bg-[#1e234d] border border-[#7c3aed]/50 text-[10px] font-bold text-[#e9d5ff] transition-colors cursor-pointer"
                  >
                    <Ghost className="w-3 h-3 text-[#a855f7]" />
                    <span>{hud.shadows.length}</span>
                  </button>

                  <div
                    title="شظايا الظلال للتطوير والدمج"
                    className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#17102c]/85 border border-[#a855f7]/45 text-[10px] font-mono-tabular font-bold text-[#e9d5ff]"
                  >
                    <Sparkles className="w-3 h-3 text-[#c084fc]" />
                    <span>{hud.shadowShards}</span>
                  </div>

                  <button
                    type="button"
                    onClick={onQuickSummonShadow}
                    title="استدعاء / إخفاء جميع الظلال (G)"
                    className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-bold transition-colors cursor-pointer ${
                      anyShadowSummoned
                        ? 'bg-[#2a174a]/90 hover:bg-[#371f61] border-[#c084fc]/70 text-[#f3e8ff]'
                        : 'bg-[#0e1b36]/85 hover:bg-[#162b54] border-[#38bdf8]/55 text-[#bae6fd]'
                    }`}
                  >
                    <Zap className="w-3 h-3 text-[#38bdf8]" />
                    <span>{anyShadowSummoned ? 'إخفاء الكل' : 'استدعاء الكل'}</span>
                  </button>
                </div>
              )}

              {/* Active Combat Shadow Compact Micro-Bar */}
              {hud.activeCombatShadow && (
                <div className="px-2 py-1 rounded-md bg-[#150d24]/82 border border-[#f43f5e]/45 flex flex-col gap-0.5 w-[150px] sm:w-[176px]">
                  <div className="flex items-center justify-between gap-1 text-[9px] leading-none">
                    <span className="font-bold text-[#f5f0e8] truncate">
                      {hud.activeCombatShadow.nameAr}
                    </span>
                    <span className="font-mono-tabular text-[#fda4af] shrink-0">
                      {hud.activeCombatShadow.hp}/{hud.activeCombatShadow.maxHp}
                    </span>
                  </div>
                  <div className="w-full h-1 bg-[#291521] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#e11d48] transition-all duration-200"
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(
                            100,
                            (hud.activeCombatShadow.hp /
                              Math.max(1, hud.activeCombatShadow.maxHp)) *
                              100,
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Top-Right Corner: Real FPS Readout + Compact Menu Button + Dropdown */}
            <div dir="rtl" className="pointer-events-auto relative flex flex-col items-start">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  title="القائمة"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#12100d]/82 hover:bg-[#1e1a15] border border-[#d4a359]/40 text-[11px] font-bold text-[#f5f0e8] transition-colors cursor-pointer"
                >
                  <Menu className="w-3.5 h-3.5 text-[#d4a359]" />
                  <span>القائمة</span>
                </button>

                {settings.showFps !== false && (
                  <div
                    dir="ltr"
                    data-testid="fps-counter"
                    className="pointer-events-none flex items-center gap-1 px-2 py-1.5 rounded-md bg-[#12100d]/82 border border-[#f5f0e8]/14 text-[11px] font-mono-tabular leading-none whitespace-nowrap"
                  >
                    <span
                      className={`font-bold ${
                        hud.fps <= 0
                          ? 'text-[#b8ae9e]'
                          : hud.fps >= 50
                            ? 'text-[#74d69c]'
                            : hud.fps >= 30
                              ? 'text-[#f5b942]'
                              : 'text-[#ff8a7a]'
                      }`}
                    >
                      {hud.fps > 0 ? hud.fps : '--'}
                    </span>
                    <span className="text-[9px] font-semibold text-[#b8ae9e]">FPS</span>
                    {hud.fps > 0 && hud.frameTimeMs > 0 && (
                      <span className="hidden sm:inline text-[9px] text-[#8f8576]">
                        · {hud.frameTimeMs.toFixed(1)}ms
                      </span>
                    )}
                  </div>
                )}
              </div>

              {menuOpen && (
                <div className="absolute top-9 right-0 z-30 w-44 p-1 rounded-lg bg-[#12100d]/95 border border-[#f5f0e8]/15 shadow-xl flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenInventory();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#231e18] text-xs font-semibold text-[#f5f0e8] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Backpack className="w-3.5 h-3.5 text-[#d4a359]" />
                      <span>الحقيبة ({hud.inventory.length})</span>
                    </span>
                    <kbd className="text-[10px] font-mono-tabular text-[#9e9484]">I</kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenMap();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#231e18] text-xs font-semibold text-[#f5f0e8] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Map className="w-3.5 h-3.5 text-[#d4a359]" />
                      <span>خريطة المدينة</span>
                    </span>
                    <kbd className="text-[10px] font-mono-tabular text-[#9e9484]">M</kbd>
                  </button>

                  {onOpenDeveloperStudio && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenDeveloperStudio();
                      }}
                      className="w-full px-3 py-2 rounded-lg hover:bg-[#251d36] text-xs font-semibold text-[#e9d5ff] flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Code2 className="w-3.5 h-3.5 text-[#c084fc]" />
                        <span>استوديو التطوير</span>
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenSettings();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#231e18] text-xs font-semibold text-[#f5f0e8] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Settings className="w-3.5 h-3.5 text-[#b8ae9e]" />
                      <span>الإعدادات</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onManualSave();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#231e18] text-xs font-semibold text-[#f5f0e8] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Save className="w-3.5 h-3.5 text-[#74d69c]" />
                      <span>حفظ التقدم</span>
                    </span>
                  </button>

                  <div className="my-0.5 border-t border-[#f5f0e8]/10" />

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onPause();
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#2a1917] text-xs font-bold text-[#ffb4a8] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Pause className="w-3.5 h-3.5 text-[#ff8a7a]" />
                      <span>إيقاف مؤقت</span>
                    </span>
                    <kbd className="text-[10px] font-mono-tabular text-[#9e9484]">Esc</kbd>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Center: Thin Short Boss Health Bar + Minimal Toasts */}
          <div className="flex flex-col items-center gap-1.5">
            {rescueActive && hud.rescueState && (
              <div className="px-2.5 py-0.5 rounded bg-[#0b1326]/85 border border-[#38bdf8]/60 text-[10px] font-bold text-[#e0f2fe]">
                {hud.rescueState.bannerAr}
              </div>
            )}

            {/* Minimal Thin Short Boss Health Bar (Titan Boss) */}
            {bossActive && hud.boss && !invasionActive && (
              <div className="w-52 sm:w-64 flex flex-col gap-1 items-center">
                <div className="w-full flex items-center justify-between text-[10px] leading-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  <span className="font-bold text-[#f5f0e8] truncate">{hud.boss.nameAr}</span>
                  <span className="font-mono-tabular text-[#d5ccbe]">
                    {hud.boss.hp}/{hud.boss.maxHp}
                  </span>
                </div>
                <div className="relative w-full h-1.5 bg-[#1a1f2b]/90 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      hud.boss.isEnraged
                        ? 'bg-[#7dd3fc]'
                        : hud.boss.phase === 2
                          ? 'bg-[#38bdf8]'
                          : 'bg-[#e85342]'
                    }`}
                    style={{ width: `${bossHpPct}%` }}
                  />
                  <div className="absolute top-0 bottom-0 right-1/2 w-[1px] bg-[#f5f0e8]/50 pointer-events-none" />
                  <div className="absolute top-0 bottom-0 right-1/4 w-[1px] bg-[#7dd3fc]/50 pointer-events-none" />
                </div>
                {hud.boss.awaitingFoundingExtraction && hud.boss.status === 'defeated' && (
                  <span className="text-[10px] font-bold text-[#7dd3fc] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                    اضغط F عند الجثة لاستخراج الظل
                  </span>
                )}
              </div>
            )}

            {/* Minimal Thin Short Giant Invasion Health Bar */}
            {bossActive && hud.boss && invasionActive && mainGiant && (
              <div className="w-52 sm:w-64 flex flex-col gap-1 items-center">
                <div className="w-full flex items-center justify-between text-[10px] leading-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  <span className="font-bold text-[#ffd2a6] truncate">{mainGiant.nameAr}</span>
                  <span className="font-mono-tabular text-[#f5f0e8]">
                    {mainGiant.defeated ? '0' : `${mainGiant.hp}/${mainGiant.maxHp}`}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-[#1c1612]/90 rounded-full overflow-hidden">
                  <div
                    className="h-full transition-all duration-200 bg-[#ea580c]"
                    style={{ width: `${mainGiantHpPct}%` }}
                  />
                </div>
              </div>
            )}

            {bossActive && hud.boss?.transformRevealActive && (
              <div className="mt-2 text-center drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                <span className="font-display text-lg sm:text-2xl font-black text-[#bae6fd]">
                  العملاق المؤسس
                </span>
              </div>
            )}

            {/* Kingdom War Compact Top Status */}
            {!bossActive && !hud.inBossArena && hud.kingdomWar && (
              <div className="flex flex-col items-center gap-1 max-w-[92vw]">
                {hud.kingdomWar.phase === 'countdown' && (
                  <div className="pointer-events-auto px-3 py-1.5 rounded-lg bg-[#1c0f12]/92 border border-[#ef4444]/60 flex flex-wrap items-center justify-center gap-2 text-[11px] shadow-lg">
                    <Clock className="w-3.5 h-3.5 text-[#f87171] shrink-0" />
                    <span className="font-bold text-[#fecaca]">
                      تحذير: الهجوم {hud.kingdomWar.wave === 2 ? 'الثاني' : 'الأول'} على المملكة خلال
                    </span>
                    <span className="font-mono-tabular font-extrabold text-[#fef08a]">
                      {hud.kingdomWar.countdownFormatted}
                    </span>
                    <span className="text-[#fca5a5]/80 hidden sm:inline">
                      · {hud.kingdomWar.monstersTotal} وحش و{hud.kingdomWar.bosses.filter((b) => !b.defeated).length} زعماء
                    </span>
                    {onTriggerWarAttack && (
                      <button
                        type="button"
                        onClick={onTriggerWarAttack}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#dc2626] hover:bg-[#ef4444] text-white text-[10px] font-extrabold cursor-pointer transition-colors"
                      >
                        <Sword className="w-3 h-3" />
                        <span>بدء الهجوم الآن</span>
                      </button>
                    )}
                  </div>
                )}

                {hud.kingdomWar.phase === 'attack_active' && (
                  <div className="px-3 py-1.5 rounded-lg bg-[#140e12]/90 border border-[#ef4444]/55 flex flex-col gap-1.5 min-w-[260px] sm:min-w-[360px] shadow-lg">
                    <div className="flex items-center justify-between gap-3 text-[10px] font-bold">
                      <span className="text-[#fca5a5]">
                        الموجة {hud.kingdomWar.wave} · الوحوش {hud.kingdomWar.monstersAlive}/{hud.kingdomWar.monstersTotal}
                      </span>
                      <span className="font-mono-tabular text-[#86efac]">
                        الحراس {hud.kingdomWar.guardsAlive}/{hud.kingdomWar.guardsTotal}
                      </span>
                      <span className="font-mono-tabular text-[#fde68a]">
                        المملكة {hud.kingdomWar.kingdomIntegrity}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#291519] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#22c55e] transition-all duration-200"
                        style={{ width: `${hud.kingdomWar.kingdomIntegrity}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {hud.kingdomWar.bosses
                        .filter((b) => !b.defeated)
                        .map((b) => (
                          <div key={b.id} className="flex flex-col gap-0.5">
                            <div className="flex items-center justify-between text-[9px] text-[#f5f0e8]/90">
                              <span className="truncate font-bold">{b.nameAr.split('—')[0]}</span>
                              <span className="font-mono-tabular shrink-0">{b.hp}</span>
                            </div>
                            <div className="w-full h-1 bg-[#261218] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#ef4444] transition-all duration-200"
                                style={{
                                  width: `${Math.max(0, Math.min(100, (b.hp / Math.max(1, b.maxHp)) * 100))}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {hud.kingdomWar.phase === 'rebuilding' && (
                  <div className="px-3 py-1.5 rounded-lg bg-[#1c160c]/90 border border-[#facc15]/55 flex flex-col gap-1 min-w-[250px] shadow-lg">
                    <div className="flex items-center justify-between gap-3 text-[10px] font-bold text-[#fef08a]">
                      <span className="flex items-center gap-1">
                        <Hammer className="w-3 h-3" />
                        <span>إعمار المملكة — اقترب من نقاط الترميم (F)</span>
                      </span>
                      <span className="font-mono-tabular">{hud.kingdomWar.rebuildProgress}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#292112] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#facc15] transition-all duration-200"
                        style={{ width: `${hud.kingdomWar.rebuildProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {hud.kingdomWar.phase === 'occupied' && (
                  <div className="px-3 py-1.5 rounded-lg bg-[#1f0e13]/92 border border-[#ef4444]/60 flex flex-col gap-1 min-w-[270px] shadow-lg">
                    <div className="flex items-center justify-between gap-3 text-[10px] font-bold text-[#fecaca]">
                      <span>احتلال المملكة — حرر الأحياء لفتح المتاجر</span>
                      <span className="font-mono-tabular">
                        {hud.kingdomWar.occupiedDistrictsClearedCount}/{hud.kingdomWar.occupiedDistrictsTotal}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 text-[9px]">
                      {hud.kingdomWar.occupiedDistricts.map((d) => (
                        <span
                          key={d.id}
                          className={d.cleared ? 'text-[#86efac] line-through' : 'text-[#fca5a5] font-bold'}
                        >
                          {d.nameAr} ({d.cleared ? 'محرر' : d.enemiesAlive})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {(hud.kingdomWar.phase === 'victory' || hud.kingdomWar.phase === 'liberated') && onTriggerWarAttack && (
                  <div className="pointer-events-auto px-3 py-1.5 rounded-lg bg-[#121916]/92 border border-[#d4a359]/55 flex items-center justify-center gap-2.5 text-[11px] shadow-lg">
                    <span className="font-bold text-[#bbf7d0]">
                      {hud.kingdomWar.phase === 'liberated'
                        ? 'تم تحرير المملكة بالكامل!'
                        : hud.kingdomWar.wave === 1
                          ? 'تم صد الموجة الأولى!'
                          : 'تم صد جميع الموجات!'}
                    </span>
                    <button
                      type="button"
                      onClick={onTriggerWarAttack}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#dc2626] hover:bg-[#ef4444] text-white text-[10px] font-extrabold cursor-pointer transition-colors"
                    >
                      <Sword className="w-3 h-3" />
                      <span>
                        {hud.kingdomWar.phase === 'victory' && hud.kingdomWar.wave === 1
                          ? 'بدء الموجة الثانية الآن'
                          : 'بدء هجوم جديد الآن'}
                      </span>
                    </button>
                  </div>
                )}

                {(hud.kingdomWar.warResultBannerAr || hud.kingdomWar.activeBannerAr) && (
                  <div className="px-3 py-1 rounded-md bg-[#12101a]/92 border border-[#d4a359]/55 text-[11px] font-extrabold text-[#fef08a] text-center">
                    {hud.kingdomWar.warResultBannerAr ?? hud.kingdomWar.activeBannerAr}
                  </div>
                )}
              </div>
            )}

            {collectedNotice && (
              <div
                key={collectedNotice.id}
                className="animate-collect-in px-2.5 py-1 rounded-md bg-[#161310]/88 border border-[#d4a359]/45 flex items-center gap-2 text-[11px]"
              >
                <img
                  src={getItemImageUrl(collectedNotice.item.id)}
                  alt={collectedNotice.item.nameAr}
                  className="w-6 h-6 rounded object-cover shrink-0"
                />
                <span className="font-bold text-[#f5f0e8]">{collectedNotice.item.nameAr}</span>
                {collectedNotice.countAdded > 1 && (
                  <span className="font-mono-tabular text-[#d4a359]">
                    ×{collectedNotice.countAdded}
                  </span>
                )}
              </div>
            )}

            {discoveredToast && !collectedNotice && (
              <div className="px-3 py-1 rounded-md bg-[#161310]/85 border border-[#d4a359]/40 text-xs font-bold text-[#f5f0e8]">
                {discoveredToast.arabicName}
              </div>
            )}

            {saveFeedback && !discoveredToast && !collectedNotice && (
              <div className="px-2.5 py-0.5 rounded bg-[#161310]/85 border border-[#f5f0e8]/15 text-[10px] text-[#f5f0e8]">
                {saveFeedback}
              </div>
            )}
          </div>

          {/* Bottom Area: Compact Prompts & Minimal Edge-Aligned Desktop Combat Controls */}
          <div className="flex flex-col items-center gap-1.5">
            {hud.nearStarterChest && !hud.starterChestOpened && !hud.starterChestClaimed && (
              <button
                onClick={onInteractWorld}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#171411]/92 hover:bg-[#231e19] border border-[#d4a359]/55 text-[11px] font-bold text-[#f5f0e8] cursor-pointer transition-colors"
              >
                <PackageOpen className="w-3.5 h-3.5 text-[#d4a359]" />
                <span>فتح صندوق البداية (F)</span>
              </button>
            )}

            {hud.nearArsenalChest && !hud.arsenalChestClaimed && (
              <button
                onClick={onInteractWorld}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#171411]/92 hover:bg-[#231e19] border border-[#d4a359]/65 text-[11px] font-bold text-[#f5f0e8] cursor-pointer transition-colors"
              >
                <PackageOpen className="w-3.5 h-3.5 text-[#d4a359]" />
                <span>فتح صندوق العتاد (F)</span>
              </button>
            )}

            {hud.nearPreBossChest && !hud.preBossChestClaimed && (
              <button
                onClick={onInteractWorld}
                className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0f1726]/92 hover:bg-[#17243b] border border-[#3b8eff]/70 text-[11px] font-bold text-[#f5f0e8] cursor-pointer transition-colors"
              >
                <PackageOpen className="w-3.5 h-3.5 text-[#5bb0ff]" />
                <span>
                  {hud.preBossChestOpened ? 'استلام هدية الزعيم (F)' : 'هدية الزعيم (F)'}
                </span>
              </button>
            )}

            {hud.nearShadowRemnant && (
              <button
                onClick={onExtractShadow}
                className={`pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-md text-white text-[11px] font-bold cursor-pointer transition-colors ${
                  hud.nearShadowRemnant.isBossShadow && hud.boss?.awaitingFoundingExtraction
                    ? 'bg-[#0284c7] hover:bg-[#0ea5e9] border border-[#7dd3fc]/70'
                    : 'bg-[#6d28d9] hover:bg-[#7c3aed] border border-[#a855f7]/60'
                }`}
              >
                <Ghost className="w-3.5 h-3.5" />
                <span>
                  {hud.nearShadowRemnant.isBossShadow && hud.boss?.awaitingFoundingExtraction
                    ? 'أَنهَض · استخراج الظل (F)'
                    : `استخراج الظل ${hud.nearShadowRemnant.successChancePct}% (F)`}
                </span>
              </button>
            )}

            {hud.activePrompt &&
              !hud.nearShadowRemnant &&
              !(hud.nearStarterChest && !hud.starterChestClaimed) &&
              !(hud.nearArsenalChest && !hud.arsenalChestClaimed) &&
              !(hud.nearPreBossChest && !hud.preBossChestClaimed) && (
                <button
                  onClick={onInteractWorld}
                  className={`pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-bold text-[#f5f0e8] cursor-pointer transition-colors ${
                    hud.activePrompt.kind === 'shadow_evolution'
                      ? 'bg-[#1a1030]/92 hover:bg-[#261645] border border-[#c084fc]/70'
                      : hud.activePrompt.kind === 'war_commander' || hud.activePrompt.kind === 'war_rebuild'
                        ? 'bg-[#1d1610]/94 hover:bg-[#2a2016] border border-[#facc15]/65'
                        : 'bg-[#171411]/92 hover:bg-[#231e19] border border-[#d4a359]/60'
                  }`}
                >
                  {hud.activePrompt.kind === 'shop' ? (
                    <Store className="w-3.5 h-3.5 text-[#d4a359]" />
                  ) : hud.activePrompt.kind === 'npc' ? (
                    <MessageSquare className="w-3.5 h-3.5 text-[#d4a359]" />
                  ) : hud.activePrompt.kind === 'arena_enter' ? (
                    <Sparkles className="w-3.5 h-3.5 text-[#38d9ff]" />
                  ) : hud.activePrompt.kind === 'shadow_evolution' ? (
                    <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" />
                  ) : hud.activePrompt.kind === 'war_commander' ? (
                    <Shield className="w-3.5 h-3.5 text-[#facc15]" />
                  ) : hud.activePrompt.kind === 'war_rebuild' ? (
                    <Hammer className="w-3.5 h-3.5 text-[#facc15]" />
                  ) : (
                    <DoorOpen className="w-3.5 h-3.5 text-[#d4a359]" />
                  )}
                  <span>{hud.activePrompt.labelAr}</span>
                </button>
              )}

            {/* Open Starter Chest Compact Claim Card */}
            {awaitingStarterClaim && (
              <div className="pointer-events-auto w-full max-w-sm bg-[#161310]/94 border border-[#d4a359]/45 rounded-lg p-3 shadow-xl flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#f5f0e8]">
                  <span>صندوق البداية</span>
                  <span className="text-[10px] text-[#d4a359]">
                    {BASIC_HOODIE_ITEM.nameAr} + {BASIC_SWORD_ITEM.nameAr}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    onClick={() => onClaimStarterChest(false)}
                    className="px-3 py-1.5 text-[11px] font-medium bg-[#25201a] hover:bg-[#312b23] text-[#f5f0e8] border border-[#f5f0e8]/12 rounded-md transition-colors cursor-pointer"
                  >
                    الحقيبة
                  </button>
                  <button
                    onClick={() => onClaimStarterChest(true)}
                    className="px-3 py-1.5 text-[11px] font-bold bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] rounded-md transition-colors cursor-pointer"
                  >
                    تجهيز الكل (F)
                  </button>
                </div>
              </div>
            )}

            {/* Minimal Edge-Aligned Desktop Combat Controls Only */}
            {!isMobileMode && settings.showControlHints && (
              <div className="pointer-events-auto fixed bottom-2.5 left-2.5 z-10 flex items-center gap-1">
                <button
                  type="button"
                  onClick={onTriggerAttack}
                  title="هجوم (J)"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#12100d]/78 hover:bg-[#1e1a15] border border-[#d4a359]/45 text-[10px] font-bold text-[#f5f0e8] cursor-pointer"
                >
                  <Sword className="w-3 h-3 text-[#ff9d6b]" />
                  <span>هجوم</span>
                  <kbd className="text-[9px] font-mono-tabular text-[#b8ae9e]">J</kbd>
                </button>

                {hud.activeAbility && (
                  <button
                    type="button"
                    onClick={onTriggerSpecial}
                    disabled={!cdReady}
                    title="قدرة خاصة (R)"
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#12100d]/78 border text-[10px] font-bold ${
                      cdReady
                        ? 'border-[#d4a359]/50 text-[#f5f0e8] hover:bg-[#1e1a15] cursor-pointer'
                        : 'border-[#f5f0e8]/15 text-[#8f8576] cursor-not-allowed'
                    }`}
                  >
                    <Sparkles className="w-3 h-3 text-[#d4a359]" />
                    <span>{cdReady ? 'قدرة' : `${hud.abilityCooldownRemaining}ث`}</span>
                    <kbd className="text-[9px] font-mono-tabular text-[#b8ae9e]">R</kbd>
                  </button>
                )}

                {hud.isGuardianHoodieEquipped && (
                  <button
                    type="button"
                    onClick={onTriggerGuardianCombo}
                    disabled={!hoodieComboReady}
                    title="قدرة السترة (X)"
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#12100d]/78 border text-[10px] font-bold ${
                      hoodieComboReady
                        ? 'border-[#38d9ff]/55 text-[#9beeff] hover:bg-[#122638] cursor-pointer'
                        : 'border-[#38d9ff]/20 text-[#6d7a88] cursor-not-allowed'
                    }`}
                  >
                    <Zap className="w-3 h-3 text-[#38d9ff]" />
                    <span>
                      {hoodieAbilityActive
                        ? 'نشط'
                        : hoodieComboReady
                          ? 'كومبو'
                          : `${hud.hoodieAbilityCooldownRemaining}ث`}
                    </span>
                    <kbd className="text-[9px] font-mono-tabular text-[#7ef3ff]">X</kbd>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onTriggerDodge}
                  title="مراوغة (C)"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#12100d]/78 hover:bg-[#1e1a15] border border-[#f5f0e8]/20 text-[10px] font-bold text-[#f5f0e8] cursor-pointer"
                >
                  <Wind className="w-3 h-3 text-[#9cd2df]" />
                  <span>مراوغة</span>
                  <kbd className="text-[9px] font-mono-tabular text-[#b8ae9e]">C</kbd>
                </button>
              </div>
            )}

            {/* Desktop Guard Tactical Command Dock */}
            {!isMobileMode && !hud.inBossArena && hud.kingdomWar && onSetWarGuardOrder && (
              <div className="pointer-events-auto fixed bottom-2.5 right-2.5 z-10 flex items-center gap-1">
                {(
                  [
                    { id: 'attack', label: 'هجوم', key: '5' },
                    { id: 'defend', label: 'دفاع', key: '6' },
                    { id: 'protect_gate', label: 'البوابة', key: '7' },
                    { id: 'protect_player', label: 'حمايتي', key: '8' },
                  ] as const
                ).map((btn) => {
                  const active = hud.kingdomWar?.guardOrder === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => onSetWarGuardOrder(btn.id)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-bold cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#15283d]/92 border-[#38bdf8] text-[#e0f2fe]'
                          : 'bg-[#12100d]/80 hover:bg-[#1e1a15] border-[#f5f0e8]/18 text-[#d6cfc2]'
                      }`}
                    >
                      <Shield className="w-3 h-3 text-[#38bdf8]" />
                      <span>{btn.label}</span>
                      <kbd className="text-[9px] font-mono-tabular text-[#94a3b8]">{btn.key}</kbd>
                    </button>
                  );
                })}
                {hud.kingdomWar.commanderSummoned && (
                  <span className="px-2 py-1 rounded-md bg-[#1c132b]/88 border border-[#a855f7]/50 text-[10px] font-mono-tabular font-bold text-[#e9d5ff]">
                    القائد {hud.kingdomWar.commanderRank}+{hud.kingdomWar.commanderLevel}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {isPaused && (
        <div
          dir="rtl"
          className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0b0a08]/80"
        >
          <div className="w-full max-w-sm bg-[#171411] border border-[#f5f0e8]/15 rounded-xl p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-[#d4a359] font-semibold">{hud.districtName}</span>
              <h2 className="font-display text-2xl font-bold text-[#f5f0e8]">إيقاف مؤقت</h2>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                onClick={onResume}
                className="w-full py-3 px-4 bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] font-bold text-sm rounded-lg transition-colors cursor-pointer"
              >
                متابعة اللعب
              </button>

              <button
                onClick={onOpenShadows}
                className="w-full py-2.5 px-4 bg-[#181533] hover:bg-[#231e4a] text-[#e9d5ff] border border-[#7c3aed]/40 text-sm font-medium rounded-lg transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>جيش الظلال ({hud.shadows.length})</span>
                <Ghost className="w-4 h-4 text-[#a855f7]" />
              </button>

              <button
                onClick={onOpenInventory}
                className="w-full py-2.5 px-4 bg-[#201c17] hover:bg-[#2a251f] text-[#f5f0e8] border border-[#f5f0e8]/12 text-sm font-medium rounded-lg transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>الحقيبة والمعدات</span>
                <Backpack className="w-4 h-4 text-[#d4a359]" />
              </button>

              <button
                onClick={onOpenMap}
                className="w-full py-2.5 px-4 bg-[#201c17] hover:bg-[#2a251f] text-[#f5f0e8] border border-[#f5f0e8]/12 text-sm font-medium rounded-lg transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>خريطة المدينة والمعالم</span>
                <Map className="w-4 h-4 text-[#d4a359]" />
              </button>

              <button
                onClick={onManualSave}
                className="w-full py-2.5 px-4 bg-[#201c17] hover:bg-[#2a251f] text-[#f5f0e8] border border-[#f5f0e8]/12 text-sm font-medium rounded-lg transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>حفظ التقدم محلياً</span>
                <Save className="w-4 h-4 text-[#b8ae9e]" />
              </button>

              {onOpenDeveloperStudio && (
                <button
                  onClick={onOpenDeveloperStudio}
                  className="w-full py-2.5 px-4 bg-[#1c1629] hover:bg-[#281f3b] text-[#f3ebff] border border-[#a855f7]/40 text-sm font-medium rounded-lg transition-colors flex items-center justify-between cursor-pointer"
                >
                  <span>استوديو المالك والمطورين</span>
                  <Code2 className="w-4 h-4 text-[#c084fc]" />
                </button>
              )}

              <button
                onClick={onOpenSettings}
                className="w-full py-2.5 px-4 bg-[#201c17] hover:bg-[#2a251f] text-[#f5f0e8] border border-[#f5f0e8]/12 text-sm font-medium rounded-lg transition-colors flex items-center justify-between cursor-pointer"
              >
                <span>الإعدادات</span>
                <Settings className="w-4 h-4 text-[#b8ae9e]" />
              </button>

              <button
                onClick={onReturnToMenu}
                className="w-full py-2.5 px-4 mt-1 bg-transparent hover:bg-[#f5f0e8]/8 text-[#c5bba9] border border-[#f5f0e8]/10 text-sm font-medium rounded-lg transition-colors cursor-pointer"
              >
                حفظ والعودة للقائمة الرئيسية
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const GameHUD = React.memo(GameHUDInner);
