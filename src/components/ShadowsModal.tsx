import React from 'react';
import {
  ArrowUpCircle,
  Check,
  Coins,
  Crown,
  Ghost,
  Heart,
  Shield,
  Skull,
  Sparkles,
  Sword,
  X,
} from 'lucide-react';
import { ShadowCompanion } from '../types/game';
import { MAX_ACTIVE_SHADOWS, SHADOW_TEMPLATES, VARKON_SHADOW_ID } from '../world/shadows';

interface ShadowsModalProps {
  shadows: ShadowCompanion[];
  summonedShadowIds: string[];
  equippedShadowId: string | null;
  coins: number;
  shadowShards: number;
  onToggleSummon: (shadowId: string) => void;
  onEquipShadow: (shadowId: string) => void;
  onUpgradeShadow: (shadowId: string) => void;
  onClose: () => void;
}

const RANK_STYLE: Record<string, string> = {
  SSS: 'bg-[#3b0764] border-[#f472b6] text-[#fdf2f8]',
  SS: 'bg-[#31104d] border-[#e879f9] text-[#fae8ff]',
  S: 'bg-[#2a1448] border-[#a855f7] text-[#e9d5ff]',
  A: 'bg-[#1e1b4b] border-[#818cf8] text-[#e0e7ff]',
  B: 'bg-[#1c1642] border-[#9333ea] text-[#d8b4fe]',
  C: 'bg-[#131c3d] border-[#6366f1] text-[#c7d2fe]',
  D: 'bg-[#101c3b] border-[#3b82f6] text-[#bfdbfe]',
  E: 'bg-[#0f172a] border-[#2563eb] text-[#93c5fd]',
};

export const ShadowsModal: React.FC<ShadowsModalProps> = ({
  shadows,
  summonedShadowIds,
  equippedShadowId,
  coins,
  shadowShards,
  onToggleSummon,
  onEquipShadow,
  onUpgradeShadow,
  onClose,
}) => {
  const ownedIds = new Set(shadows.map((s) => s.id));
  const ownedSourceIds = new Set(shadows.map((s) => s.sourceEnemyId));
  const summonedBossSources = new Set<string>();
  const sourceCounts = new Map<string, number>();
  const copyIndexById = new Map<string, number>();

  for (const s of shadows) {
    const count = (sourceCounts.get(s.sourceEnemyId) ?? 0) + 1;
    sourceCounts.set(s.sourceEnemyId, count);
    copyIndexById.set(s.id, count);
    if (s.isBossShadow && summonedShadowIds.includes(s.id)) {
      summonedBossSources.add(s.sourceEnemyId);
    }
  }

  const sortedShadows = [...shadows].sort((a, b) => {
    const aPriority = a.kind === 's-combat' ? 3 : a.isBossShadow ? 2 : a.kind === 'rescue-support' ? 1 : 0;
    const bPriority = b.kind === 's-combat' ? 3 : b.isBossShadow ? 2 : b.kind === 'rescue-support' ? 1 : 0;
    if (aPriority !== bPriority) return bPriority - aPriority;
    return b.attackPower - a.attackPower;
  });

  const missingTemplates = Object.values(SHADOW_TEMPLATES).filter(
    (tpl) => !ownedIds.has(tpl.id) && !ownedSourceIds.has(tpl.sourceEnemyId),
  );

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#070913]/92"
    >
      <div className="w-full max-w-3xl bg-[#0e1222] border border-[#6366f1]/45 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#12162e] border-b border-[#7c3aed]/35 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-[#18163a] border border-[#8b5cf6]/60 flex items-center justify-center shrink-0">
              <Ghost className="w-6 h-6 text-[#a855f7]" />
            </div>
            <div className="flex flex-col">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#f5f0e8]">
                جيش الظلال · RAW SHADOWS
              </h2>
              <span className="text-xs text-[#a5b4fc]">
                المستدعون: {summonedShadowIds.length} / {Math.max(shadows.length, MAX_ACTIVE_SHADOWS)} · زر
                (G) يستدعي أو يُخفي جميع الظلال معاً
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="px-2.5 py-1.5 rounded-lg bg-[#191233] border border-[#a855f7]/45 flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#e9d5ff]">
              <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" />
              <span>{shadowShards} شظية</span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-[#151829] border border-[#d4a359]/35 flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#e8be74]">
              <Coins className="w-3.5 h-3.5" />
              <span>{coins}</span>
            </div>
            <button
              onClick={onClose}
              aria-label="إغلاق"
              className="w-9 h-9 rounded-lg bg-[#161c33] hover:bg-[#1f2847] border border-[#f5f0e8]/15 flex items-center justify-center text-[#d5ccbe] cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex flex-col gap-5">
          {sortedShadows.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#12172b] border border-[#3b82f6]/30 text-center flex flex-col items-center gap-2">
              <Ghost className="w-10 h-10 text-[#60a5fa]" />
              <h3 className="font-display text-base font-bold text-[#f5f0e8]">
                لا توجد ظلال مستخرجة بعد
              </h3>
              <p className="text-xs text-[#b8c4e0] max-w-md leading-relaxed">
                اهزم مقاتلي المدينة الأعداء أو زعيم الساحة وعمالقة الجدران، ثم
                اقترب من الطاقة الزرقاء والبنفسجية بعد انتهاء السقوط واضغط{' '}
                <strong className="text-[#93c5fd]">F · استخراج الظل</strong>.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {sortedShadows.map((shadow) => {
                const isSummoned = summonedShadowIds.includes(shadow.id);
                const isEquipped = equippedShadowId === shadow.id;
                const isSRankCombat = shadow.kind === 's-combat';
                const isRescueSupport = shadow.kind === 'rescue-support';
                const isFoundingShadow =
                  shadow.isBossShadow ||
                  shadow.id === VARKON_SHADOW_ID ||
                  shadow.id.startsWith(`${VARKON_SHADOW_ID}-`);
                const blockedByActiveBossCopy =
                  Boolean(shadow.isBossShadow) &&
                  !isSummoned &&
                  summonedBossSources.has(shadow.sourceEnemyId);
                const totalSameCopies = sourceCounts.get(shadow.sourceEnemyId) ?? 1;
                const copyIndex = copyIndexById.get(shadow.id) ?? 1;
                const isGiantShadow =
                  shadow.id === 'shadow-giant-main' || shadow.id === 'shadow-giant-small';
                const rankBadge = RANK_STYLE[shadow.rank] ?? RANK_STYLE.E;
                const upgradeCost = 120 * Math.max(1, shadow.level);
                const isMaxLevel = shadow.level >= 10;
                const canAffordUpgrade = coins >= upgradeCost;

                return (
                  <div
                    key={shadow.id}
                    className={`p-4 rounded-xl border flex flex-col gap-3 transition-colors ${
                      isSRankCombat
                        ? 'bg-[#1a1026] border-[#f43f5e]/75'
                        : isFoundingShadow
                          ? 'bg-[#171232] border-[#a855f7]/75'
                          : isRescueSupport
                            ? 'bg-[#0e1b2e] border-[#38bdf8]/65'
                            : isEquipped
                              ? 'bg-[#121c38] border-[#38bdf8]/65'
                              : isSummoned
                                ? 'bg-[#121a36] border-[#60a5fa]/55'
                                : 'bg-[#111526] border-[#f5f0e8]/12'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-lg border flex items-center justify-center shrink-0 ${
                            isSRankCombat
                              ? 'bg-[#361124] border-[#f43f5e]/80 text-[#fecdd3]'
                              : isFoundingShadow
                                ? 'bg-[#281347] border-[#a855f7]/80 text-[#e9d5ff]'
                                : isRescueSupport
                                  ? 'bg-[#0f2942] border-[#38bdf8]/75 text-[#7dd3fc]'
                                  : isGiantShadow
                                    ? 'bg-[#1f1645] border-[#8b5cf6]/70 text-[#ddd6fe]'
                                    : 'bg-[#141f3f] border-[#3b82f6]/55 text-[#93c5fd]'
                          }`}
                        >
                          {isFoundingShadow || isGiantShadow ? (
                            <Skull className="w-5 h-5 text-[#d8b4fe]" />
                          ) : (
                            <Ghost className="w-5 h-5" />
                          )}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5">
                            {(isFoundingShadow || isSRankCombat) && (
                              <Crown
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isSRankCombat ? 'text-[#fb7185]' : 'text-[#c084fc]'
                                }`}
                              />
                            )}
                            <span className="text-sm font-extrabold text-[#f5f0e8] truncate">
                              {shadow.nameAr}
                              {totalSameCopies > 1 ? ` · نسخة #${copyIndex}` : ''}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono-tabular text-[#a5b4fc] truncate">
                            {shadow.nameEn}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-extrabold shrink-0 ${rankBadge}`}
                      >
                        {shadow.rankAr}
                      </span>
                    </div>

                    {isSRankCombat && (
                      <div className="px-2.5 py-1 rounded bg-[#2d1020] border border-[#f43f5e]/45 text-[11px] text-[#fecdd3]">
                        ظل قتالي دائم · يواجه العملاق المؤسس مباشرة
                      </div>
                    )}

                    {isRescueSupport && (
                      <div className="px-2.5 py-1 rounded bg-[#0c233a] border border-[#38bdf8]/45 text-[11px] text-[#bae6fd]">
                        إنقاذ ودعم تلقائي عند انخفاض الطاقة تحت 25% (دون زر)
                      </div>
                    )}

                    {isFoundingShadow && (
                      <div className="px-2.5 py-1 rounded bg-[#211542] border border-[#a855f7]/35 text-[11px] text-[#d8b4fe]">
                        ظل العملاق المؤسس الهيكلي · {shadow.roleAr}
                      </div>
                    )}

                    {isGiantShadow && (
                      <div className="px-2.5 py-1 rounded bg-[#191538] border border-[#6366f1]/40 text-[11px] text-[#c7d2fe]">
                        ظل عملاق الحجر المدرع · {shadow.roleAr}
                      </div>
                    )}

                    {!isFoundingShadow && !isGiantShadow && !isSRankCombat && !isRescueSupport && (
                      <span className="text-[11px] text-[#94a3b8]">{shadow.roleAr}</span>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#cbd5e1] font-mono-tabular">
                      <span className="inline-flex items-center gap-1">
                        <Sword className="w-3.5 h-3.5 text-[#a855f7]" />
                        هجوم {shadow.attackPower}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 text-[#60a5fa]" />
                        صحة {shadow.hp ?? shadow.maxHp}/{shadow.maxHp}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#c4b5fd]">
                        <Sparkles className="w-3.5 h-3.5" />
                        مستوى {shadow.level}/10
                      </span>
                    </div>

                    {shadow.abilities && shadow.abilities.length > 0 && (
                      <div className="flex flex-col gap-1 px-2.5 py-2 rounded-lg bg-[#0b1020] border border-[#f5f0e8]/8 text-[10px] text-[#cbd5e1]">
                        {shadow.abilities.map((ab) => (
                          <div key={ab} className="flex items-center gap-1.5">
                            <span className="text-[#38bdf8]">•</span>
                            <span>{ab}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Equip, Upgrade & Summon Actions */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#f5f0e8]/10">
                      <button
                        type="button"
                        onClick={() => onEquipShadow(shadow.id)}
                        disabled={isEquipped}
                        className={`flex-1 min-w-[105px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                          isEquipped
                            ? 'bg-[#0f293d] border border-[#38bdf8]/65 text-[#7dd3fc] cursor-default'
                            : 'bg-[#19213c] hover:bg-[#232e54] border border-[#64748b]/40 text-[#e2e8f0] cursor-pointer'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isEquipped ? 'مجهّز للاستدعاء' : 'تجهيز للاستدعاء'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onUpgradeShadow(shadow.id)}
                        disabled={isMaxLevel || !canAffordUpgrade}
                        title={
                          isMaxLevel
                            ? 'وصل الحد الأقصى'
                            : `ترقية القوة والطاقة مقابل ${upgradeCost} د.س`
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 font-mono-tabular transition-colors ${
                          isMaxLevel
                            ? 'bg-[#181c2e] border border-[#6366f1]/30 text-[#94a3b8] cursor-default'
                            : canAffordUpgrade
                              ? 'bg-[#2a1f10] hover:bg-[#3a2b16] border border-[#d4a359]/60 text-[#f3cd86] cursor-pointer'
                              : 'bg-[#161822] border border-[#f5f0e8]/10 text-[#64748b] cursor-not-allowed'
                        }`}
                      >
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        <span>{isMaxLevel ? 'الحد الأقصى' : `ترقية (${upgradeCost})`}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleSummon(shadow.id)}
                        disabled={blockedByActiveBossCopy}
                        title={
                          blockedByActiveBossCopy
                            ? 'توجد نسخة أخرى من نفس الزعيم مستدعاة حالياً'
                            : undefined
                        }
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                          isSummoned
                            ? 'bg-[#2d1a4d] hover:bg-[#3a2263] border border-[#a855f7]/60 text-[#e9d5ff] cursor-pointer'
                            : blockedByActiveBossCopy
                              ? 'bg-[#1a1629] border border-[#f5f0e8]/10 text-[#64748b] cursor-not-allowed'
                              : 'bg-[#2563eb] hover:bg-[#3b82f6] text-white cursor-pointer'
                        }`}
                      >
                        {isSummoned
                          ? 'إرجاع'
                          : blockedByActiveBossCopy
                            ? 'نشط بنسخة أخرى'
                            : 'استدعاء'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {missingTemplates.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#94a3b8]">
                <Shield className="w-3.5 h-3.5 text-[#6366f1]" />
                <span>أهداف الظلال المتاحة في العالم ({missingTemplates.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {missingTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="px-3 py-2.5 rounded-lg bg-[#0b0e1a] border border-[#f5f0e8]/8 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-[#cbd5e1] truncate">{tpl.nameAr}</span>
                      <span className="text-[10px] font-mono-tabular text-[#64748b] truncate">
                        {tpl.nameEn}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#141930] border border-[#6366f1]/30 text-[10px] font-bold text-[#a5b4fc] shrink-0">
                      {tpl.rankAr}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
