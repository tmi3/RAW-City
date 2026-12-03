import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  CheckCircle2,
  GitMerge,
  Ghost,
  Heart,
  ShieldAlert,
  Sparkles,
  Sword,
  X,
} from 'lucide-react';
import { getItemImageUrl } from '../systems/itemThumbnails';
import { ShadowCompanion, ShadowRank } from '../types/game';
import {
  getNextShadowRank,
  getRankLabelAr,
  getShadowRankIndex,
  MERGE_SHADOW_SHARD_COST,
  UPGRADE_TO_S_SHARD_COST,
} from '../world/shadows';

interface ShadowEvolutionModalProps {
  shadows: ShadowCompanion[];
  shadowShards: number;
  onUpgradeToS: (shadowId: string) => { ok: boolean; messageAr: string };
  onMergeShadows: (
    primaryId: string,
    secondaryId: string,
  ) => { ok: boolean; messageAr: string };
  onClose: () => void;
}

const RANK_STYLE: Record<ShadowRank, string> = {
  SSS: 'bg-gradient-to-l from-[#3a0d2e] via-[#2c124f] to-[#4a2b09] border-[#fbbf24] text-[#fef08a]',
  SS: 'bg-[#3b0d2c] border-[#f43f5e] text-[#ffe4e6]',
  S: 'bg-[#2a1448] border-[#a855f7] text-[#e9d5ff]',
  A: 'bg-[#1e1b4b] border-[#818cf8] text-[#e0e7ff]',
  B: 'bg-[#1c1642] border-[#9333ea] text-[#d8b4fe]',
  C: 'bg-[#131c3d] border-[#6366f1] text-[#c7d2fe]',
  D: 'bg-[#101c3b] border-[#3b82f6] text-[#bfdbfe]',
  E: 'bg-[#0f172a] border-[#2563eb] text-[#93c5fd]',
};

const MERGE_LADDER: Array<[ShadowRank, ShadowRank]> = [
  ['E', 'D'],
  ['D', 'C'],
  ['C', 'B'],
  ['B', 'A'],
  ['A', 'S'],
  ['S', 'SS'],
  ['SS', 'SSS'],
];

export const ShadowEvolutionModal: React.FC<ShadowEvolutionModalProps> = ({
  shadows,
  shadowShards,
  onUpgradeToS,
  onMergeShadows,
  onClose,
}) => {
  const [tab, setTab] = useState<'upgrade' | 'merge'>('upgrade');
  const [primaryId, setPrimaryId] = useState<string>('');
  const [secondaryId, setSecondaryId] = useState<string>('');
  const [statusFeedback, setStatusFeedback] = useState<{
    ok: boolean;
    messageAr: string;
  } | null>(null);

  const shardThumb = useMemo(() => getItemImageUrl('shadow-shards'), []);

  const sortedShadows = useMemo(
    () =>
      [...shadows].sort((a, b) => {
        const rankDiff = getShadowRankIndex(b.rank) - getShadowRankIndex(a.rank);
        if (rankDiff !== 0) return rankDiff;
        return b.attackPower - a.attackPower;
      }),
    [shadows],
  );

  const upgradeCandidates = useMemo(
    () => sortedShadows.filter((s) => getShadowRankIndex(s.rank) < getShadowRankIndex('S')),
    [sortedShadows],
  );

  const alreadyTopTier = useMemo(
    () => sortedShadows.filter((s) => getShadowRankIndex(s.rank) >= getShadowRankIndex('S')),
    [sortedShadows],
  );

  const selectedPrimary = shadows.find((s) => s.id === primaryId) ?? null;
  const selectedSecondary = shadows.find((s) => s.id === secondaryId) ?? null;

  const eligibleSecondaries = useMemo(() => {
    if (!selectedPrimary) return [];
    return sortedShadows.filter(
      (s) => s.id !== selectedPrimary.id && s.rank === selectedPrimary.rank,
    );
  }, [sortedShadows, selectedPrimary]);

  const mergeNextRank = selectedPrimary ? getNextShadowRank(selectedPrimary.rank) : null;
  const canExecuteMerge = Boolean(
    selectedPrimary &&
      selectedSecondary &&
      selectedPrimary.id !== selectedSecondary.id &&
      selectedPrimary.rank === selectedSecondary.rank &&
      mergeNextRank &&
      shadowShards >= MERGE_SHADOW_SHARD_COST,
  );

  const handleSelectPrimary = (id: string) => {
    setPrimaryId(id);
    setStatusFeedback(null);
    const nextPrimary = shadows.find((s) => s.id === id);
    if (!nextPrimary) {
      setSecondaryId('');
      return;
    }
    if (
      !secondaryId ||
      secondaryId === id ||
      shadows.find((s) => s.id === secondaryId)?.rank !== nextPrimary.rank
    ) {
      const autoMatch = sortedShadows.find(
        (s) => s.id !== id && s.rank === nextPrimary.rank,
      );
      setSecondaryId(autoMatch?.id ?? '');
    }
  };

  const handleUpgrade = (shadowId: string) => {
    const res = onUpgradeToS(shadowId);
    setStatusFeedback(res);
  };

  const handleMerge = () => {
    if (!selectedPrimary || !selectedSecondary) return;
    const res = onMergeShadows(selectedPrimary.id, selectedSecondary.id);
    setStatusFeedback(res);
    if (res.ok) {
      setSecondaryId('');
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-45 flex items-center justify-center p-4 bg-[#070812]/92"
    >
      <div className="w-full max-w-4xl bg-[#0e101f] border border-[#a855f7]/45 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-l from-[#1c1033] via-[#13142a] to-[#0e1222] border-b border-[#a855f7]/35 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#241345] border border-[#c084fc]/60 flex items-center justify-center shrink-0">
              <Sparkles className="w-6 h-6 text-[#d8b4fe]" />
            </div>
            <div className="flex flex-col">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#f5f0e8]">
                مذبح تطوير ودمج الظلال · بيت التطوير
              </h2>
              <span className="text-xs text-[#c4b5fd]">
                تحت حراسة أومبرا الخالد المنيع · الترقية والدمج باستخدام شظايا الظلال فقط
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3.5 py-1.5 rounded-xl bg-[#16122c] border border-[#38d9ff]/45 flex items-center gap-2">
              <img
                src={shardThumb}
                alt="شظايا الظلال"
                className="w-5 h-5 rounded object-cover"
              />
              <span className="text-xs text-[#bae6fd] font-bold">شظايا الظلال:</span>
              <span className="font-mono-tabular text-sm font-extrabold text-[#38d9ff]">
                {shadowShards}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-9 h-9 rounded-lg bg-[#191c33] hover:bg-[#252a4a] border border-[#f5f0e8]/15 flex items-center justify-center text-[#d5ccbe] cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-4 pb-2 bg-[#0c0e1b] border-b border-[#f5f0e8]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('upgrade');
                setStatusFeedback(null);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-colors cursor-pointer ${
                tab === 'upgrade'
                  ? 'bg-[#6d28d9] text-white border border-[#c084fc]/60'
                  : 'bg-[#15182c] hover:bg-[#1e2340] text-[#cbd5e1] border border-[#f5f0e8]/10'
              }`}
            >
              <ArrowUpCircle className="w-4 h-4" />
              <span>ترقية مباشرة إلى S ({UPGRADE_TO_S_SHARD_COST} شظايا)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTab('merge');
                setStatusFeedback(null);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-colors cursor-pointer ${
                tab === 'merge'
                  ? 'bg-[#0284c7] text-white border border-[#38d9ff]/60'
                  : 'bg-[#15182c] hover:bg-[#1e2340] text-[#cbd5e1] border border-[#f5f0e8]/10'
              }`}
            >
              <GitMerge className="w-4 h-4" />
              <span>دمج ظلين من نفس الرتبة ({MERGE_SHADOW_SHARD_COST} شظية)</span>
            </button>
          </div>

          <span className="text-[11px] text-[#94a3b8]">
            الظلال المملوكة: {shadows.length}
          </span>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          {statusFeedback && (
            <div
              className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                statusFeedback.ok
                  ? 'bg-[#113324] border-[#4ade80]/55 text-[#bbf7d0]'
                  : 'bg-[#36141a] border-[#fb7185]/55 text-[#fecdd3]'
              }`}
            >
              {statusFeedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0" />
              )}
              <span>{statusFeedback.messageAr}</span>
            </div>
          )}

          {tab === 'upgrade' ? (
            <div className="flex flex-col gap-4">
              <div className="p-3.5 rounded-xl bg-[#15132b] border border-[#a855f7]/35 text-xs text-[#d8b4fe] leading-relaxed">
                اختر أي ظل دون الرتبة <strong className="text-white">S</strong> لترقيته مباشرة إلى{' '}
                <strong className="text-[#f3e8ff]">S</strong> مقابل{' '}
                <strong className="text-[#38d9ff] font-mono-tabular">
                  {UPGRADE_TO_S_SHARD_COST} شظايا ظلال
                </strong>
                . تُحفظ هوية الظل وقدراته بالكامل ولا تُخصم الشظايا إلا عند نجاح الترقية.
              </div>

              {upgradeCandidates.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#121629] border border-[#f5f0e8]/10 text-center flex flex-col items-center gap-2">
                  <Ghost className="w-8 h-8 text-[#a855f7]" />
                  <p className="text-xs font-bold text-[#e2e8f0]">
                    لا توجد حالياً ظلال دون الرتبة S للترقية.
                  </p>
                  <p className="text-[11px] text-[#94a3b8]">
                    استخرج ظلال المقاتلين والوحوش في المدينة (رتب E إلى A) ثم عد لترقيتها إلى S.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {upgradeCandidates.map((s) => {
                    const canAfford = shadowShards >= UPGRADE_TO_S_SHARD_COST;
                    const projectedAtk = Math.max(54, Math.round(s.attackPower * 1.9));
                    return (
                      <div
                        key={s.id}
                        className="p-4 rounded-xl bg-[#13172b] border border-[#6366f1]/40 flex flex-col gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm font-extrabold text-[#f5f0e8] truncate">
                              {s.nameAr}
                            </span>
                            <span className="text-[10px] font-mono-tabular text-[#94a3b8] truncate">
                              {s.nameEn}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded border text-[11px] font-extrabold shrink-0 ${
                              RANK_STYLE[s.rank]
                            }`}
                          >
                            {s.rankAr}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-xs font-mono-tabular text-[#cbd5e1]">
                          <span className="inline-flex items-center gap-1">
                            <Sword className="w-3.5 h-3.5 text-[#a855f7]" />
                            {s.attackPower} ← <strong className="text-[#e9d5ff]">{projectedAtk}</strong>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Heart className="w-3.5 h-3.5 text-[#60a5fa]" />
                            {s.maxHp}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleUpgrade(s.id)}
                          disabled={!canAfford}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-extrabold flex items-center justify-center gap-2 transition-colors ${
                            canAfford
                              ? 'bg-[#7c3aed] hover:bg-[#8b5cf6] text-white cursor-pointer'
                              : 'bg-[#1a1d2e] border border-[#f5f0e8]/10 text-[#64748b] cursor-not-allowed'
                          }`}
                        >
                          <ArrowUpCircle className="w-4 h-4" />
                          <span>
                            ترقية إلى رتبة S ({UPGRADE_TO_S_SHARD_COST} شظايا)
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {alreadyTopTier.length > 0 && (
                <div className="flex flex-col gap-2 pt-1">
                  <span className="text-[11px] font-bold text-[#94a3b8]">
                    ظلال برتبة S أو أعلى (استخدم تبويب الدمج لرفعها إلى SS ثم SSS)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {alreadyTopTier.map((s) => (
                      <div
                        key={s.id}
                        className="px-3 py-2 rounded-lg bg-[#111424] border border-[#f5f0e8]/10 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-bold text-[#e2e8f0] truncate">{s.nameAr}</span>
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-extrabold shrink-0 ${
                            RANK_STYLE[s.rank]
                          }`}
                        >
                          {s.rank}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Merge Rules & Ladder */}
              <div className="p-3.5 rounded-xl bg-[#0f192b] border border-[#38d9ff]/35 flex flex-col gap-2.5">
                <div className="text-xs text-[#bae6fd] leading-relaxed">
                  ادمج ظلين مملوكين من <strong className="text-white">نفس الرتبة</strong> مقابل{' '}
                  <strong className="text-[#38d9ff] font-mono-tabular">
                    {MERGE_SHADOW_SHARD_COST} شظية ظلال
                  </strong>{' '}
                  لإنتاج ظل واحد بالرتبة التالية وبـ<strong className="text-[#fde047]">ضعف القوة</strong>{' '}
                  مع الحفاظ على هوية الظل الأساسي.
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {MERGE_LADDER.map(([from, to]) => (
                    <span
                      key={from}
                      className="px-2 py-0.5 rounded bg-[#14233b] border border-[#38bdf8]/30 text-[10px] font-mono-tabular font-bold text-[#e0f2fe]"
                    >
                      {from} + {from} ← {to}
                    </span>
                  ))}
                </div>
              </div>

              {/* Dual Selector Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Primary Shadow Selection */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold text-[#e9d5ff]">
                    1. الظل الأساسي (تُحفظ هويته ومظهره)
                  </span>
                  <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-0.5">
                    {sortedShadows.map((s) => {
                      const active = s.id === primaryId;
                      const isMax = getNextShadowRank(s.rank) === null;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handleSelectPrimary(s.id)}
                          className={`p-2.5 rounded-xl border text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#241545] border-[#c084fc]'
                              : 'bg-[#121629] hover:bg-[#191f38] border-[#f5f0e8]/10'
                          }`}
                        >
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs font-bold text-[#f5f0e8] truncate">
                              {s.nameAr}
                            </span>
                            <span className="text-[10px] font-mono-tabular text-[#94a3b8]">
                              هجوم {s.attackPower} · مستوى {s.level}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-extrabold shrink-0 ${
                              RANK_STYLE[s.rank]
                            }`}
                          >
                            {isMax ? `${s.rank} (أقصى)` : s.rank}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Secondary Shadow Selection */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold text-[#bae6fd]">
                    2. الظل المدموج (يُستهلك لإتمام الدمج)
                  </span>
                  {!selectedPrimary ? (
                    <div className="p-4 rounded-xl bg-[#111526] border border-[#f5f0e8]/10 text-xs text-[#94a3b8]">
                      اختر الظل الأساسي أولاً لعرض الظلال المطابقة لرتبته.
                    </div>
                  ) : !mergeNextRank ? (
                    <div className="p-4 rounded-xl bg-[#291722] border border-[#fbbf24]/45 text-xs text-[#fef08a]">
                      هذا الظل يحمل أقصى رتبة (SSS) ولا يمكن دمجه مجدداً.
                    </div>
                  ) : eligibleSecondaries.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#14182b] border border-[#f5f0e8]/10 text-xs text-[#cbd5e1] leading-relaxed">
                      لا تملك ظلاً ثانياً من الرتبة <strong className="text-white">{selectedPrimary.rank}</strong> حالياً.
                      استخرج ظلاً آخر أو رقِّ ظلاً إلى نفس الرتبة لإتمام الدمج.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-0.5">
                      {eligibleSecondaries.map((s) => {
                        const active = s.id === secondaryId;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setSecondaryId(s.id);
                              setStatusFeedback(null);
                            }}
                            className={`p-2.5 rounded-xl border text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#102945] border-[#38d9ff]'
                                : 'bg-[#121629] hover:bg-[#191f38] border-[#f5f0e8]/10'
                            }`}
                          >
                            <div className="flex flex-col min-w-0">
                              <span className="text-xs font-bold text-[#f5f0e8] truncate">
                                {s.nameAr}
                              </span>
                              <span className="text-[10px] font-mono-tabular text-[#94a3b8]">
                                هجوم {s.attackPower} · مستوى {s.level}
                              </span>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-extrabold shrink-0 ${
                                RANK_STYLE[s.rank]
                              }`}
                            >
                              {s.rank}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Result Preview & Confirm */}
              {selectedPrimary && selectedSecondary && mergeNextRank && (
                <div className="p-4 rounded-xl bg-gradient-to-l from-[#1a1338] to-[#101c33] border border-[#38d9ff]/45 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#f5f0e8]">
                      <span>{selectedPrimary.nameAr}</span>
                      <span className={`px-2 py-0.5 rounded border text-[10px] ${RANK_STYLE[selectedPrimary.rank]}`}>
                        {selectedPrimary.rank} + {selectedSecondary.rank}
                      </span>
                      <ArrowLeft className="w-3.5 h-3.5 text-[#38d9ff]" />
                      <span className={`px-2.5 py-0.5 rounded border text-[11px] ${RANK_STYLE[mergeNextRank]}`}>
                        {getRankLabelAr(mergeNextRank)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tabular text-[#cbd5e1]">
                      <span>
                        القوة الجديدة:{' '}
                        <strong className="text-[#fde047]">
                          {Math.max(selectedPrimary.attackPower, selectedSecondary.attackPower) * 2}
                        </strong>{' '}
                        (الضعف)
                      </span>
                      <span>
                        التكلفة: <strong className="text-[#38d9ff]">{MERGE_SHADOW_SHARD_COST} شظية</strong>
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleMerge}
                    disabled={!canExecuteMerge}
                    className={`px-5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 shrink-0 transition-colors ${
                      canExecuteMerge
                        ? 'bg-[#38d9ff] hover:bg-[#66e3ff] text-[#07131d] cursor-pointer'
                        : 'bg-[#1a1d2e] border border-[#f5f0e8]/10 text-[#64748b] cursor-not-allowed'
                    }`}
                  >
                    <GitMerge className="w-4 h-4" />
                    <span>تنفيذ الدمج ({MERGE_SHADOW_SHARD_COST} شظية)</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
