import React from 'react';
import { PackageOpen, Shield, Sparkles, Sword, X } from 'lucide-react';
import { getItemImageUrl } from '../systems/itemThumbnails';
import {
  BASIC_SWORD_ITEM,
  GUARDIAN_HUNTER_HOODIE_ITEM,
  GUARDIAN_SLAYER_SWORD_ITEM,
} from '../world/items';

interface PreBossGiftModalProps {
  onClaim: (equipImmediately: boolean) => void;
  onClose: () => void;
}

export const PreBossGiftModal: React.FC<PreBossGiftModalProps> = ({
  onClaim,
  onClose,
}) => {
  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-45 flex items-center justify-center p-4 bg-[#070b12]/90"
    >
      <div className="w-full max-w-2xl bg-[#11151e] border border-[#3b8eff]/45 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-l from-[#101c31] to-[#131722] border-b border-[#3b8eff]/25 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#102744] border border-[#3b8eff]/60 flex items-center justify-center shrink-0">
              <PackageOpen className="w-5 h-5 text-[#5bb0ff]" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-[#5bb0ff]">
                صندوق الكنز الحصري · بجانب البوابة المركزية
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#f5f0e8]">
                كنز البوابة الملكي الحصري
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#9ca8ba] hover:text-[#f5f0e8] rounded-lg hover:bg-[#1b2232] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 flex flex-col gap-4 max-h-[76vh] overflow-y-auto">
          <p className="text-xs sm:text-sm text-[#c7d1e0] leading-relaxed">
            اجمع هذه المعدات الحصرية الفاخرة وجهّزها قبل مواجهة{' '}
            <strong className="text-[#f5f0e8]">العملاق المؤسس</strong>. تُمنح هذه الهدية لمرة واحدة فقط.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* 1. Guardian Slayer Sword */}
            <div className="p-4 rounded-xl bg-[#161c28] border border-[#3b8eff]/35 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <img
                  src={getItemImageUrl(GUARDIAN_SLAYER_SWORD_ITEM.id)}
                  alt={GUARDIAN_SLAYER_SWORD_ITEM.nameAr}
                  className="w-16 h-16 rounded-xl object-cover border border-[#3b8eff]/40 shrink-0 bg-[#0c1018]"
                />
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-[11px] font-bold text-[#3de8ff]">
                    {GUARDIAN_SLAYER_SWORD_ITEM.rarityAr} · سيف
                  </span>
                  <h3 className="font-display text-base font-bold text-[#f5f0e8] leading-snug">
                    {GUARDIAN_SLAYER_SWORD_ITEM.nameAr}
                  </h3>
                  <span className="text-[11px] text-[#8fa2bf]">
                    تصميم أسود وفضي بنصل طاقة أزرق
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#10141d] border border-[#f5f0e8]/10 flex flex-col gap-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#9ca8ba] flex items-center gap-1.5">
                    <Sword className="w-3.5 h-3.5 text-[#5bb0ff]" />
                    قوة الضرر
                  </span>
                  <span className="font-mono-tabular font-bold text-[#6bd498]">
                    {GUARDIAN_SLAYER_SWORD_ITEM.stats.damage} (أقوى من الأساسي{' '}
                    {BASIC_SWORD_ITEM.stats.damage})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9ca8ba]">ضرر السيف الإضافي</span>
                  <span className="font-mono-tabular font-bold text-[#f0c06d]">
                    +{GUARDIAN_SLAYER_SWORD_ITEM.stats.swordDamagePct}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9ca8ba]">سرعة الحركة</span>
                  <span className="font-mono-tabular font-bold text-[#6bd498]">
                    +{GUARDIAN_SLAYER_SWORD_ITEM.stats.speedBonusPct}%
                  </span>
                </div>
                {GUARDIAN_SLAYER_SWORD_ITEM.specialAbility && (
                  <div className="flex items-center justify-between pt-1 border-t border-[#f5f0e8]/8">
                    <span className="text-[#9ca8ba] flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-[#5bb0ff]" />
                      القدرة
                    </span>
                    <span className="font-semibold text-[#7ec5ff]">
                      {GUARDIAN_SLAYER_SWORD_ITEM.specialAbility.nameAr}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* 2. Guardian Hunter Hoodie */}
            <div className="p-4 rounded-xl bg-[#161c28] border border-[#3b8eff]/35 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <img
                  src={getItemImageUrl(GUARDIAN_HUNTER_HOODIE_ITEM.id)}
                  alt={GUARDIAN_HUNTER_HOODIE_ITEM.nameAr}
                  className="w-16 h-16 rounded-xl object-cover border border-[#3b8eff]/40 shrink-0 bg-[#0c1018]"
                />
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-[11px] font-bold text-[#3de8ff]">
                    {GUARDIAN_HUNTER_HOODIE_ITEM.rarityAr} · سترة قتالية
                  </span>
                  <h3 className="font-display text-base font-bold text-[#f5f0e8] leading-snug">
                    {GUARDIAN_HUNTER_HOODIE_ITEM.nameAr}
                  </h3>
                  <span className="text-[11px] text-[#8fa2bf]">
                    أسود وفضي بخطوط زرقاء وشعار الحارس
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#10141d] border border-[#f5f0e8]/10 flex flex-col gap-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#9ca8ba] flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#5bb0ff]" />
                    الدفاع الأساسي
                  </span>
                  <span className="font-mono-tabular font-bold text-[#78c8e8]">
                    +{GUARDIAN_HUNTER_HOODIE_ITEM.stats.defense} (مقابل الأساسي 2)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9ca8ba]">الحماية وتقليل الضرر</span>
                  <span className="font-mono-tabular font-bold text-[#78c8e8]">
                    +{GUARDIAN_HUNTER_HOODIE_ITEM.stats.defensePct}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9ca8ba]">الصحة الإضافية</span>
                  <span className="font-mono-tabular font-bold text-[#6bd498]">
                    +{GUARDIAN_HUNTER_HOODIE_ITEM.stats.bonusHp}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9ca8ba]">ضرر السيف</span>
                  <span className="font-mono-tabular font-bold text-[#f0c06d]">
                    +{GUARDIAN_HUNTER_HOODIE_ITEM.stats.swordDamagePct}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9ca8ba]">سرعة الحركة</span>
                  <span className="font-mono-tabular font-bold text-[#6bd498]">
                    +{GUARDIAN_HUNTER_HOODIE_ITEM.stats.speedBonusPct}%
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[#f5f0e8]/8">
                  <span className="text-[#9ca8ba] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#5bb0ff]" />
                    قدرة السترة (X)
                  </span>
                  <span className="font-semibold text-[#7ec5ff]">صاعقة الحارس</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-4 bg-[#0d1119] border-t border-[#f5f0e8]/10 flex flex-wrap items-center justify-end gap-2.5">
          <button
            onClick={() => onClaim(false)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1d2330] hover:bg-[#262e3f] border border-[#f5f0e8]/15 text-xs font-bold text-[#f5f0e8] transition-colors cursor-pointer"
          >
            استلام وحفظ في الحقيبة
          </button>
          <button
            onClick={() => onClaim(true)}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2f84f5] hover:bg-[#4594ff] text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer shadow-lg"
          >
            استلام وتجهيز الكل الآن
          </button>
        </div>
      </div>
    </div>
  );
};
