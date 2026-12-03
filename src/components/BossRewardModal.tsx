import React from 'react';
import { Award, CheckCircle2, Coins, Sparkles, Trophy, XCircle } from 'lucide-react';
import { getItemImageUrl } from '../systems/itemThumbnails';
import { BossVictoryRewards } from '../types/game';

interface BossRewardModalProps {
  rewards: BossVictoryRewards;
  onOpenInventory: () => void;
  onClose: () => void;
}

export const BossRewardModal: React.FC<BossRewardModalProps> = ({
  rewards,
  onOpenInventory,
  onClose,
}) => {
  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-45 flex items-center justify-center p-4 bg-[#070b12]/90"
    >
      <div className="w-full max-w-2xl bg-[#11151d] border border-[#38d9ff]/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-l from-[#0f1d2e] to-[#12161f] border-b border-[#38d9ff]/25 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#0e2a3b] border border-[#38d9ff]/60 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6 text-[#38d9ff]" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-[#38d9ff]">
                {rewards.isFirstClear
                  ? 'أول انتصار أسطوري!'
                  : 'انتصار متكرر في الدهليز'}
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#f5f0e8]">
                هزيمة العملاق المؤسس والعملاق المهاجم · THE FOUNDING TITAN
              </h2>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 flex flex-col gap-5 max-h-[75vh] overflow-y-auto">
          {/* Coins, XP & Shadow Shards Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-[#171c26] border border-[#d4a359]/35 flex flex-col gap-1">
              <span className="text-xs text-[#b8ae9e]">العملات المكتسبة</span>
              <div className="flex items-center gap-2 font-mono-tabular text-2xl font-extrabold text-[#e8be74]">
                <Coins className="w-5 h-5" />
                <span>+{rewards.totalCoinsEarned.toLocaleString('en-US')} د.س</span>
              </div>
              {rewards.bonusCoins10kWon && (
                <span className="text-xs font-bold text-[#6bd498]">
                  +10,000 د.س مكافأة حظ إضافية (40%)!
                </span>
              )}
              {rewards.bonusCoins50kWon && (
                <span className="text-xs font-extrabold text-[#fbbf24]">
                  +50,000 د.س الجائزة الأسطورية الكبرى (1%)!
                </span>
              )}
              {!rewards.bonusCoins10kWon &&
                !rewards.bonusCoins50kWon &&
                rewards.bonusCoinsWon &&
                rewards.bonusCoinsAmount > 0 && (
                  <span className="text-xs font-bold text-[#6bd498]">
                    شامل مكافأة الحظ الكبرى (+{rewards.bonusCoinsAmount.toLocaleString('en-US')} د.س)!
                  </span>
                )}
            </div>

            <div className="p-4 rounded-xl bg-[#171c26] border border-[#a855f7]/50 flex flex-col gap-1">
              <span className="text-xs text-[#d8b4fe]">شظايا الظلال</span>
              <div className="flex items-center gap-2 font-mono-tabular text-2xl font-extrabold text-[#e9d5ff]">
                <img
                  src={getItemImageUrl('shadow-shard')}
                  alt="شظايا الظلال"
                  className="w-6 h-6 rounded object-cover"
                />
                <span>+{rewards.shadowShardsEarned}</span>
              </div>
              <span className="text-[11px] text-[#c4b5fd]">
                تُستخدم لترقية ودمج الظلال
              </span>
            </div>

            <div className="p-4 rounded-xl bg-[#171c26] border border-[#38d9ff]/35 flex flex-col gap-1">
              <span className="text-xs text-[#b8ae9e]">نقاط الخبرة (XP)</span>
              <div className="flex items-center gap-2 font-mono-tabular text-2xl font-extrabold text-[#6ae4ff]">
                <Sparkles className="w-5 h-5" />
                <span>+{rewards.xpEarned} XP</span>
              </div>
              {rewards.leveledUp ? (
                <span className="text-xs font-bold text-[#6bd498] flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" />
                  ترقية! وصلت إلى المستوى {rewards.newLevel}
                </span>
              ) : (
                <span className="text-xs text-[#9e9484]">
                  المستوى الحالي: {rewards.newLevel}
                </span>
              )}
            </div>
          </div>

          {/* Boss Drops (100% Boss Gate Sword + Special Loot) */}
          {rewards.dropEntries.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              <span className="text-xs font-bold text-[#d5ccbe]">
                {rewards.isFirstClear ? 'غنائم الانتصار الأول والمضمونة' : 'غنائم بوابة الزعيم'}
              </span>
              <div className="grid grid-cols-1 gap-2.5">
                {rewards.dropEntries.map((drop) => (
                  <div
                    key={drop.item.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                      drop.obtained
                        ? 'bg-[#13222e] border-[#38d9ff]/55'
                        : 'bg-[#16181f] border-[#f5f0e8]/10 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={getItemImageUrl(drop.item.id)}
                        alt={drop.item.nameAr}
                        className="w-14 h-14 rounded-lg object-cover border border-[#f5f0e8]/20 shrink-0 bg-[#0d1016]"
                      />
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-[#3de8ff]">
                            {drop.item.rarityAr}
                          </span>
                          <span className="text-[11px] text-[#9e9484]">
                            · {drop.chanceLabelAr}
                          </span>
                        </div>
                        <span className="text-sm font-bold text-[#f5f0e8] truncate">
                          {drop.item.nameAr}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {drop.obtained ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#163a2a] border border-[#6bd498]/40 text-xs font-bold text-[#6bd498]">
                          <CheckCircle2 className="w-4 h-4" />
                          تم الحصول عليها
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#232022] border border-[#f5f0e8]/12 text-xs font-medium text-[#9e9484]">
                          <XCircle className="w-4 h-4" />
                          لم تسقط هذه المرة
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#161a22] border border-[#f5f0e8]/10 text-xs text-[#b8ae9e] leading-relaxed">
              تم إكمال تحدي العملاق المهاجم والعملاق المؤسس واستخراج ظله وهزيمة عمالقة السقف بنجاح! بوابة الخروج الشمالية مفتوحة للعودة إلى المدينة الخام.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#0d1017] border-t border-[#f5f0e8]/10 flex flex-wrap items-center justify-end gap-3">
          {rewards.dropEntries.some((d) => d.obtained) && (
            <button
              onClick={onOpenInventory}
              className="px-5 py-2.5 rounded-xl bg-[#1c2f3f] hover:bg-[#243d52] border border-[#38d9ff]/55 text-xs font-bold text-[#7ef3ff] transition-colors cursor-pointer"
            >
              فتح الحقيبة وتجهيز الغنائم
            </button>
          )}
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-[#38d9ff] hover:bg-[#5ce2ff] text-[#08131d] text-xs font-extrabold transition-colors cursor-pointer"
          >
            متابعة · استخدم بوابة الخروج
          </button>
        </div>
      </div>
    </div>
  );
};
