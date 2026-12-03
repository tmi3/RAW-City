import React, { useState } from 'react';
import { MessageSquare, Store, X } from 'lucide-react';
import { NpcDialogueData, ShopType } from '../types/game';

interface NpcDialogueModalProps {
  dialogue: NpcDialogueData;
  onOpenShop?: (shopType: ShopType, npcNameAr: string, buildingNameAr: string) => void;
  onClose: () => void;
}

export const NpcDialogueModal: React.FC<NpcDialogueModalProps> = ({
  dialogue,
  onOpenShop,
  onClose,
}) => {
  const [lineIdx, setLineIdx] = useState(0);
  const currentLine = dialogue.linesAr[lineIdx] ?? dialogue.greetingAr;
  const hasMore = lineIdx + 1 < dialogue.linesAr.length;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-4 bg-[#0b0a08]/75"
    >
      <div className="w-full max-w-lg bg-[#161310] border border-[#d4a359]/40 rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#f5f0e8]/10 bg-[#12100d]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#241e17] border border-[#d4a359]/35 flex items-center justify-center">
              <MessageSquare className="w-4 h-4 text-[#d4a359]" />
            </div>
            <div className="flex flex-col">
              <h3 className="font-display text-base font-bold text-[#f5f0e8]">{dialogue.nameAr}</h3>
              <span className="text-[11px] text-[#b8ae9e]">
                {dialogue.roleAr} · {dialogue.districtAr}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="إغلاق الحوار"
            className="p-1.5 text-[#a89e8e] hover:text-[#f5f0e8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <p className="text-sm text-[#f5f0e8] leading-relaxed bg-[#1c1814] border border-[#f5f0e8]/10 rounded-lg p-4">
            «{currentLine}»
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {dialogue.isShopkeeper && dialogue.shopType && onOpenShop && (
                <button
                  onClick={() =>
                    onOpenShop(dialogue.shopType!, dialogue.nameAr, dialogue.districtAr)
                  }
                  className="px-4 py-2 rounded-lg bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>فتح المتجر</span>
                </button>
              )}
              {hasMore && (
                <button
                  onClick={() => setLineIdx((v) => v + 1)}
                  className="px-4 py-2 rounded-lg bg-[#26211b] hover:bg-[#322b23] text-[#f5f0e8] border border-[#f5f0e8]/15 text-xs font-semibold cursor-pointer"
                >
                  متابعة الحديث
                </button>
              )}
            </div>

            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#f5f0e8] hover:bg-white text-[#14110d] text-xs font-semibold cursor-pointer"
            >
              وداعاً
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
