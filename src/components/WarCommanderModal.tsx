import React, { useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  Crown,
  Flame,
  Shield,
  Sparkles,
  Sword,
  Users,
  X,
} from 'lucide-react';
import { GuardOrder, KingdomWarHudSnapshot, ShadowRank } from '../types/game';

interface WarCommanderModalProps {
  war: KingdomWarHudSnapshot;
  coins: number;
  shadowShards: number;
  upgradeInfo: {
    summonCost: number;
    levelCoinCost: number;
    nextRank: ShadowRank | null;
    nextRankShardCost: number;
    stats: { attackPower: number; maxHp: number };
  };
  onSummonCommander: () => { ok: boolean; messageAr: string };
  onUpgradeCommander: (mode: 'level' | 'rank') => { ok: boolean; messageAr: string };
  onSetGuardOrder: (order: GuardOrder) => void;
  onTriggerAttackNow: () => void;
  onClose: () => void;
}

const GUARD_ORDERS: Array<{ id: GuardOrder; labelAr: string; hotkey: string; descAr: string }> = [
  {
    id: 'attack',
    labelAr: 'هجوم شامل',
    hotkey: '5',
    descAr: 'ينطلق الحراس والقائد شمالاً لاعتراض جيش الوحوش',
  },
  {
    id: 'defend',
    labelAr: 'الدفاع عن المملكة',
    hotkey: '6',
    descAr: 'حماية الساحة والمباني الحيوية داخل المدينة',
  },
  {
    id: 'protect_gate',
    labelAr: 'حماية البوابة',
    hotkey: '7',
    descAr: 'تأمين بوابة باب السلام المركزية ضد العمالقة',
  },
  {
    id: 'protect_player',
    labelAr: 'حماية البطل',
    hotkey: '8',
    descAr: 'مرافقة اللاعب وتغطيته أثناء الاشتباك المباشر',
  },
];

const PHASE_LABEL_AR: Record<KingdomWarHudSnapshot['phase'], string> = {
  countdown: 'الاستعداد — العد التنازلي للهجوم',
  attack_active: 'حرب مفتوحة — معركة الدفاع عن المملكة',
  rebuilding: 'مرحلة إعمار وترميم المملكة',
  victory: 'تم صد الهجوم بنجاح',
  occupied: 'حالة احتلال — حرر الأحياء الأربعة',
  liberated: 'تم تحرير المملكة بالكامل',
};

export const WarCommanderModal: React.FC<WarCommanderModalProps> = ({
  war,
  coins,
  shadowShards,
  upgradeInfo,
  onSummonCommander,
  onUpgradeCommander,
  onSetGuardOrder,
  onTriggerAttackNow,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<{ ok: boolean; messageAr: string } | null>(null);

  const handleSummon = () => {
    const res = onSummonCommander();
    setFeedback(res);
  };

  const handleUpgrade = (mode: 'level' | 'rank') => {
    const res = onUpgradeCommander(mode);
    setFeedback(res);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-45 flex items-center justify-center p-4 bg-[#08070c]/92"
    >
      <div className="w-full max-w-4xl bg-[#110f16] border border-[#d4a359]/45 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#17131e] border-b border-[#d4a359]/30 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#271d12] border border-[#d4a359]/60 flex items-center justify-center shrink-0">
              <Crown className="w-6 h-6 text-[#facc15]" />
            </div>
            <div className="flex flex-col">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#f5f0e8]">
                غرفة قيادة الجيش والقلعة
              </h2>
              <div className="flex items-center gap-2 text-xs text-[#c7bca9]">
                <span>{PHASE_LABEL_AR[war.phase]}</span>
                <span aria-hidden="true">·</span>
                <span>الموجة {war.wave}</span>
                {war.phase === 'countdown' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular font-bold text-[#fca5a5]">
                      {war.countdownFormatted}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {war.phase !== 'attack_active' && war.phase !== 'occupied' && (
              <button
                type="button"
                onClick={() => {
                  onTriggerAttackNow();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#ef4444] text-white text-xs font-extrabold cursor-pointer transition-colors"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>
                  {war.phase === 'victory' && war.wave === 1
                    ? 'بدء الموجة الثانية الآن'
                    : war.phase === 'liberated' || war.phase === 'victory'
                      ? 'بدء هجوم جديد الآن'
                      : 'بدء الهجوم الآن'}
                </span>
              </button>
            )}
            <div className="flex items-center gap-3 text-xs font-mono-tabular">
              <span className="text-[#facc15] font-bold">
                {coins.toLocaleString('en-US')} د.س
              </span>
              <span className="text-[#5e5245]" aria-hidden="true">
                |
              </span>
              <span className="text-[#c084fc] font-bold">
                {shadowShards} شظية ظل
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-9 h-9 rounded-lg bg-[#201c28] hover:bg-[#2c2638] border border-[#f5f0e8]/15 flex items-center justify-center text-[#f5f0e8] cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto flex flex-col gap-6">
          {feedback && (
            <div
              className={`px-4 py-2.5 rounded-lg border text-xs font-bold ${
                feedback.ok
                  ? 'bg-[#11241a] border-[#22c55e]/55 text-[#bbf7d0]'
                  : 'bg-[#2a1215] border-[#ef4444]/55 text-[#fecaca]'
              }`}
            >
              {feedback.messageAr}
            </div>
          )}

          {/* Section 1: Legendary Shadow Commander */}
          <div className="flex flex-col gap-3 pb-5 border-b border-[#f5f0e8]/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#a855f7]" />
                <h3 className="font-display text-base font-bold text-[#f5f0e8]">
                  القائد الأسطوري لجيش المملكة (قائد الظل الملكي)
                </h3>
              </div>
              <div className="text-xs text-[#b8ae9e] font-mono-tabular">
                {war.commanderSummoned
                  ? `الرتبة ${war.commanderRank} · المستوى +${war.commanderLevel}/10`
                  : `تكلفة الاستدعاء الدائم: ${upgradeInfo.summonCost.toLocaleString('en-US')} د.س`}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center bg-[#181421] border border-[#a855f7]/30 rounded-xl p-4">
              <div className="md:col-span-2 flex flex-col gap-2">
                <p className="text-xs text-[#d6cde2] leading-relaxed">
                  يقود حراس المملكة الثمانية في الخطوط الأمامية، ويطلق صيحة الحرب (+25% هجوم للحراس) وضربة الظل الواسعة ضد الوحوش والزعماء.
                </p>
                <div className="flex flex-wrap items-center gap-4 text-xs font-mono-tabular pt-1">
                  <span className="flex items-center gap-1.5 text-[#fda4af] font-bold">
                    <Sword className="w-3.5 h-3.5" />
                    <span>هجوم: {upgradeInfo.stats.attackPower}</span>
                  </span>
                  <span className="text-[#86efac] font-bold">
                    الصحة: {war.commanderSummoned ? `${war.commanderHp}/${war.commanderMaxHp}` : upgradeInfo.stats.maxHp}
                  </span>
                  <span className="text-[#c4b5fd]">
                    الحالة: {war.commanderSummoned ? (war.commanderAlive ? 'في ساحة المعركة' : 'يستعيد قوته...') : 'غير مستدعى'}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {!war.commanderSummoned ? (
                  <button
                    type="button"
                    onClick={handleSummon}
                    disabled={coins < upgradeInfo.summonCost}
                    className={`w-full py-2.5 px-4 rounded-lg text-xs font-extrabold transition-colors whitespace-nowrap ${
                      coins >= upgradeInfo.summonCost
                        ? 'bg-[#d4a359] hover:bg-[#e5b56d] text-[#14110d] cursor-pointer'
                        : 'bg-[#26222e] text-[#7c748a] cursor-not-allowed'
                    }`}
                  >
                    استدعاء قائد الجيش ({upgradeInfo.summonCost.toLocaleString('en-US')} د.س)
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleUpgrade('level')}
                      disabled={war.commanderLevel >= 10 || coins < upgradeInfo.levelCoinCost}
                      className={`w-full py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                        war.commanderLevel < 10 && coins >= upgradeInfo.levelCoinCost
                          ? 'bg-[#2a2112] hover:bg-[#3b2e19] border border-[#d4a359]/60 text-[#fde68a] cursor-pointer'
                          : 'bg-[#1f1c26] border border-[#f5f0e8]/10 text-[#726a7e] cursor-not-allowed'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        <span>{war.commanderLevel >= 10 ? 'أقصى مستوى' : 'تطوير المستوى +1'}</span>
                      </span>
                      {war.commanderLevel < 10 && (
                        <span className="font-mono-tabular">{upgradeInfo.levelCoinCost.toLocaleString('en-US')} د.س</span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleUpgrade('rank')}
                      disabled={!upgradeInfo.nextRank || shadowShards < upgradeInfo.nextRankShardCost}
                      className={`w-full py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                        upgradeInfo.nextRank && shadowShards >= upgradeInfo.nextRankShardCost
                          ? 'bg-[#26143d] hover:bg-[#351c57] border border-[#c084fc]/60 text-[#f3e8ff] cursor-pointer'
                          : 'bg-[#1f1c26] border border-[#f5f0e8]/10 text-[#726a7e] cursor-not-allowed'
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {upgradeInfo.nextRank ? `ترقية الرتبة (${upgradeInfo.nextRank})` : 'أعلى رتبة SSS'}
                        </span>
                      </span>
                      {upgradeInfo.nextRank && (
                        <span className="font-mono-tabular">{upgradeInfo.nextRankShardCost} شظية</span>
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Guard Tactical Orders */}
          <div className="flex flex-col gap-3 pb-5 border-b border-[#f5f0e8]/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#38bdf8]" />
                <h3 className="font-display text-base font-bold text-[#f5f0e8]">
                  أوامر حراس المملكة ({war.guardsAlive}/{war.guardsTotal} جاهز)
                </h3>
              </div>
              <span className="text-xs text-[#9e9484]">اختصار لوحة المفاتيح: 5 - 8</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {GUARD_ORDERS.map((ord) => {
                const active = war.guardOrder === ord.id;
                return (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => onSetGuardOrder(ord.id)}
                    className={`p-3 rounded-xl border text-right flex flex-col gap-1 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#142638] border-[#38bdf8] text-[#e0f2fe]'
                        : 'bg-[#17151f] hover:bg-[#211e2d] border-[#f5f0e8]/10 text-[#d6cfc2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold whitespace-nowrap">{ord.labelAr}</span>
                      <kbd className="text-[10px] font-mono-tabular text-[#94a3b8]">{ord.hotkey}</kbd>
                    </div>
                    <p className="text-[11px] text-[#9ca3af] leading-snug">{ord.descAr}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: War Bosses & Kingdom Integrity */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#ef4444]" />
                <h3 className="font-display text-base font-bold text-[#f5f0e8]">
                  الزعماء الثلاثة وسلامة المملكة
                </h3>
              </div>
              <span className="text-xs font-mono-tabular text-[#e5dec9]">
                سلامة المملكة: {war.kingdomIntegrity}% · الوحوش المتبقية: {war.monstersAlive}/{war.monstersTotal}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {war.bosses.map((boss) => (
                <div
                  key={boss.id}
                  className={`p-3.5 rounded-xl border flex flex-col gap-2 ${
                    boss.defeated
                      ? 'bg-[#121916] border-[#22c55e]/35'
                      : 'bg-[#1b141a] border-[#ef4444]/35'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#f5f0e8] leading-snug">
                      {boss.nameAr}
                    </span>
                    {boss.defeated && <CheckCircle2 className="w-4 h-4 text-[#4ade80] shrink-0" />}
                  </div>
                  <div className="w-full h-1.5 bg-[#0f0d14] rounded-full overflow-hidden">
                    <div
                      className={`h-full ${boss.defeated ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`}
                      style={{
                        width: `${boss.defeated ? 0 : Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#b8ae9e]">
                    <span>{boss.defeated ? 'مهزوم نهائياً' : `${boss.hp}/${boss.maxHp} HP`}</span>
                    <span>
                      استخراج الظل: {boss.extractionAttempted ? 'مكتمل' : `${boss.extractionChancePct}% (محاولة 1)`}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {war.phase === 'occupied' && (
              <div className="mt-2 p-3 rounded-xl bg-[#241316] border border-[#ef4444]/40 flex flex-col gap-2">
                <div className="text-xs font-bold text-[#fecaca]">
                  الأحياء المحتلة ({war.occupiedDistrictsClearedCount}/{war.occupiedDistrictsTotal} محررة) — المتاجر مغلقة في الأحياء غير المحررة:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {war.occupiedDistricts.map((d) => (
                    <div
                      key={d.id}
                      className={`px-2.5 py-1.5 rounded-lg border ${
                        d.cleared
                          ? 'bg-[#12261b] border-[#22c55e]/45 text-[#bbf7d0]'
                          : 'bg-[#1d1115] border-[#ef4444]/40 text-[#fca5a5]'
                      }`}
                    >
                      <div className="font-bold truncate">{d.nameAr}</div>
                      <div className="text-[10px] font-mono-tabular">
                        {d.cleared ? 'محرر' : `متبقي: ${d.enemiesAlive}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
