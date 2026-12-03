import React from 'react';
import { Backpack, BedDouble, Heart, Home, Save, X } from 'lucide-react';

interface PlayerHomeModalProps {
  hp: number;
  maxHp: number;
  stamina?: number;
  onRest: () => void;
  onOpenWardrobe: () => void;
  onSaveProgress: () => void;
  onClose: () => void;
}

export const PlayerHomeModal: React.FC<PlayerHomeModalProps> = ({
  hp,
  maxHp,
  onRest,
  onOpenWardrobe,
  onSaveProgress,
  onClose,
}) => {
  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0b0a08]/86"
    >
      <div className="w-full max-w-md bg-[#161310] border border-[#d4a359]/35 rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#f5f0e8]/10 bg-[#12100d]">
          <div className="flex items-center gap-2.5">
            <Home className="w-5 h-5 text-[#d4a359]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#f5f0e8]">دارك الدمشقية</h2>
              <p className="text-[11px] text-[#9e9484]">مقر إقامتك الشخصي في ساحة الياسمين</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 text-[#a89e8e] hover:text-[#f5f0e8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-3">
          <div className="p-3 rounded-lg bg-[#1c1814] border border-[#f5f0e8]/10 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-[#d5ccbe]">
              <Heart className="w-4 h-4 text-[#d9534f] fill-[#d9534f]" />
              الحالة الصحية:
            </span>
            <span className="font-mono-tabular font-bold text-[#f5f0e8]">
              {hp}/{maxHp}
            </span>
          </div>

          <button
            onClick={() => {
              onRest();
              onClose();
            }}
            className="w-full min-h-[44px] py-3 px-4 rounded-lg bg-[#3b8a60] hover:bg-[#469d6f] text-white text-xs font-bold flex items-center justify-between cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2">
              <BedDouble className="w-4 h-4" />
              الاستراحة والنوم (استعادة الصحة 100%)
            </span>
            <span>مجاني</span>
          </button>

          <button
            onClick={() => {
              onOpenWardrobe();
            }}
            className="w-full py-3 px-4 rounded-lg bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] text-xs font-bold flex items-center justify-between cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2">
              <Backpack className="w-4 h-4" />
              فتح الخزانة وتبديل الملابس والمعدات
            </span>
            <span>الحقيبة</span>
          </button>

          <button
            onClick={onSaveProgress}
            className="w-full py-2.5 px-4 rounded-lg bg-[#221d18] hover:bg-[#2d261f] text-[#f5f0e8] border border-[#f5f0e8]/12 text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2">
              <Save className="w-4 h-4 text-[#d4a359]" />
              حفظ التقدم في المنزل
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
