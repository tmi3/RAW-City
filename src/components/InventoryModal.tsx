import React, { useMemo, useState } from 'react';
import { Coins, Shield, Sparkles, Sword, X } from 'lucide-react';
import { getItemImageUrl } from '../systems/itemThumbnails';
import { EquippedGear, GameItem, ItemCategory } from '../types/game';

interface InventoryModalProps {
  inventory: GameItem[];
  equipped: EquippedGear;
  coins: number;
  hp: number;
  maxHp: number;
  level?: number;
  xp?: number;
  xpToNextLevel?: number;
  onToggleEquip: (itemId: string) => void;
  onUseItem: (itemId: string) => void;
  onSellItem: (itemId: string) => void;
  onClose: () => void;
}

type FilterTab = 'all' | ItemCategory;

const TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'hoodie', label: 'السترات' },
  { id: 'crown', label: 'التيجان' },
  { id: 'shirt', label: 'القمصان' },
  { id: 'pants', label: 'السراويل' },
  { id: 'shoes', label: 'الأحذية' },
  { id: 'sword', label: 'السيوف' },
  { id: 'food', label: 'الطعام' },
  { id: 'material', label: 'المواد' },
  { id: 'other', label: 'أغراض أخرى' },
];

const RARITY_COLOR: Record<string, string> = {
  Common: 'text-[#c5bba9]',
  Rare: 'text-[#69c6e8]',
  Epic: 'text-[#f0b85b]',
  Legendary: 'text-[#3de8ff]',
};

export const InventoryModal: React.FC<InventoryModalProps> = ({
  inventory,
  equipped,
  coins,
  hp,
  maxHp,
  level = 1,
  xp = 0,
  xpToNextLevel = 250,
  onToggleEquip,
  onUseItem,
  onSellItem,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedId, setSelectedId] = useState<string | null>(
    inventory[0]?.id ?? null,
  );

  const filteredItems = useMemo(() => {
    if (activeTab === 'all') return inventory;
    return inventory.filter((item) => item.category === activeTab);
  }, [inventory, activeTab]);

  const selectedItem =
    filteredItems.find((i) => i.id === selectedId) ?? filteredItems[0] ?? null;

  const isEquipped = (item: GameItem) =>
    (item.category === 'hoodie' && equipped.hoodieId === item.id) ||
    (item.category === 'shirt' && equipped.shirtId === item.id) ||
    (item.category === 'pants' && equipped.pantsId === item.id) ||
    (item.category === 'shoes' && equipped.shoesId === item.id) ||
    (item.category === 'sword' && equipped.swordId === item.id) ||
    (item.category === 'crown' && equipped.crownId === item.id);

  const equippedHoodie = inventory.find((i) => i.id === equipped.hoodieId) ?? null;
  const equippedCrown = inventory.find((i) => i.id === equipped.crownId) ?? null;
  const equippedShirt = inventory.find((i) => i.id === equipped.shirtId) ?? null;
  const equippedPants = inventory.find((i) => i.id === equipped.pantsId) ?? null;
  const equippedShoes = inventory.find((i) => i.id === equipped.shoesId) ?? null;
  const equippedSword = inventory.find((i) => i.id === equipped.swordId) ?? null;

  const isEquipableCategory = (cat: ItemCategory) =>
    cat === 'hoodie' ||
    cat === 'crown' ||
    cat === 'shirt' ||
    cat === 'pants' ||
    cat === 'shoes' ||
    cat === 'sword';

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#0b0a08]/88"
    >
      <div className="w-full max-w-4xl bg-[#161310] border border-[#f5f0e8]/15 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#f5f0e8]/10 bg-[#12100d]">
          <div className="flex flex-col">
            <h2 className="font-display text-lg font-bold text-[#f5f0e8]">
              الحقيبة والمعدات
            </h2>
            <span className="text-xs text-[#9e9484]">
              المستوى {level} ({xp}/{xpToNextLevel} XP) · {inventory.length} عنصر
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div
              className={`flex items-center gap-1.5 text-xs font-mono-tabular font-bold ${
                coins < 0 ? 'text-[#ff7b6e]' : 'text-[#e8be74]'
              }`}
            >
              <Coins className="w-4 h-4" />
              <span>{coins} د.س</span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-mono-tabular text-[#b8ae9e]">
              <span>الصحة:</span>
              <span className="text-[#f5f0e8]">{hp}/{maxHp}</span>
            </div>
            <button
              onClick={onClose}
              aria-label="إغلاق الحقيبة"
              className="p-1.5 text-[#a89e8e] hover:text-[#f5f0e8] rounded-md transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Equipped Loadout Strip (6 slots) */}
        <div className="px-5 py-3 bg-[#12100d]/60 border-b border-[#f5f0e8]/10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {(
            [
              { label: 'السترة', item: equippedHoodie, fallback: 'افتراضية', icon: 'shield' },
              { label: 'التاج', item: equippedCrown, fallback: 'بدون تاج', icon: 'shield' },
              { label: 'القميص', item: equippedShirt, fallback: 'قميص عادي', icon: 'shield' },
              { label: 'البنطال', item: equippedPants, fallback: 'بنطال عادي', icon: 'shield' },
              { label: 'الحذاء', item: equippedShoes, fallback: 'حذاء عادي', icon: 'shield' },
              { label: 'السلاح', item: equippedSword, fallback: 'بدون سلاح', icon: 'sword' },
            ] as const
          ).map((slot) => (
            <div
              key={slot.label}
              className="px-2.5 py-2 rounded-lg bg-[#191511] border border-[#f5f0e8]/10 flex items-center gap-2 min-w-0"
            >
              {slot.item ? (
                <img
                  src={getItemImageUrl(slot.item.id)}
                  alt={slot.item.nameAr}
                  className="w-8 h-8 rounded-md object-cover border border-[#f5f0e8]/15 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-md bg-[#110f0c] border border-[#f5f0e8]/10 flex items-center justify-center shrink-0">
                  {slot.icon === 'sword' ? (
                    <Sword className="w-3.5 h-3.5 text-[#736b5f]" />
                  ) : (
                    <Shield className="w-3.5 h-3.5 text-[#736b5f]" />
                  )}
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] text-[#9e9484]">{slot.label}</span>
                <span className="text-[11px] font-semibold text-[#f5f0e8] truncate">
                  {slot.item ? slot.item.nameAr : slot.fallback}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Category Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[#f5f0e8]/10 flex items-center gap-1.5 overflow-x-auto">
          {TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? inventory.length
                : inventory.filter((i) => i.category === tab.id).length;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  const first =
                    tab.id === 'all'
                      ? inventory[0]
                      : inventory.find((i) => i.category === tab.id);
                  setSelectedId(first ? first.id : null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#d4a359] text-[#14110d]'
                    : 'bg-[#1d1915] hover:bg-[#27221c] text-[#c5bba9]'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Main Content: Item Grid + Selected Inspector */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 min-h-0">
          {/* Item Grid */}
          <div className="md:col-span-7 p-4 border-b md:border-b-0 md:border-l border-[#f5f0e8]/10 overflow-y-auto">
            {filteredItems.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center p-6 gap-2">
                <span className="text-sm font-semibold text-[#f5f0e8]">
                  لا توجد عناصر في هذا القسم
                </span>
                <span className="text-xs text-[#9e9484] max-w-xs">
                  زر المتاجر في ساحة الياسمين أو افتح صناديق الساحة لجمع الملابس والطعام والسيوف.
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {filteredItems.map((item) => {
                  const active = selectedItem?.id === item.id;
                  const eq = isEquipped(item);
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={`p-2.5 rounded-lg border text-right transition-colors cursor-pointer flex flex-col gap-2 ${
                        active
                          ? 'bg-[#252019] border-[#d4a359]'
                          : 'bg-[#1a1612] hover:bg-[#211c17] border-[#f5f0e8]/12'
                      }`}
                    >
                      <div className="relative aspect-square w-full rounded-md overflow-hidden bg-[#110f0c]">
                        <img
                          src={getItemImageUrl(item.id)}
                          alt={item.nameAr}
                          className="w-full h-full object-cover"
                        />
                        {item.quantity > 1 && (
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#0e0c0a]/85 text-[11px] font-mono-tabular text-[#f5f0e8]">
                            ×{item.quantity}
                          </span>
                        )}
                        {eq && (
                          <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-[#d4a359] text-[10px] font-bold text-[#14110d]">
                            مجهز
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-semibold text-[#f5f0e8] truncate">
                          {item.nameAr}
                          {item.upgradeLevel ? ` +${item.upgradeLevel}` : ''}
                        </span>
                        <span className={`text-[11px] ${RARITY_COLOR[item.rarity] ?? 'text-[#c5bba9]'}`}>
                          {item.rarityAr}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Item Inspector */}
          <div className="md:col-span-5 p-5 bg-[#13100d] flex flex-col justify-between gap-4">
            {selectedItem ? (
              <>
                <div className="flex flex-col gap-4">
                  <div className="flex items-start gap-3.5">
                    <img
                      src={getItemImageUrl(selectedItem.id)}
                      alt={selectedItem.nameAr}
                      className="w-20 h-20 rounded-lg object-cover border border-[#f5f0e8]/15 shrink-0"
                    />
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className={`text-xs font-semibold ${RARITY_COLOR[selectedItem.rarity] ?? 'text-[#c5bba9]'}`}>
                        {selectedItem.rarityAr}
                      </span>
                      <h3 className="font-display text-base font-bold text-[#f5f0e8] leading-snug">
                        {selectedItem.nameAr}
                        {selectedItem.upgradeLevel ? ` (+${selectedItem.upgradeLevel})` : ''}
                      </h3>
                      <span className="text-xs font-mono-tabular text-[#9e9484]">
                        الكمية: {selectedItem.quantity} · البيع: {selectedItem.sellPrice} د.س
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[#c5bba9] leading-relaxed">
                    {selectedItem.descriptionAr}
                  </p>

                  {/* Stats Box */}
                  <div className="p-3 rounded-lg bg-[#1a1612] border border-[#f5f0e8]/10 flex flex-col gap-1.5 text-xs">
                    {selectedItem.stats.damage !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-[#9e9484]">قوة الضرر</span>
                        <span className="font-mono-tabular font-semibold text-[#f5f0e8]">
                          {selectedItem.stats.damage}
                        </span>
                      </div>
                    )}
                    {selectedItem.stats.attackSpeed !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-[#9e9484]">سرعة الهجوم</span>
                        <span className="font-mono-tabular font-semibold text-[#f5f0e8]">
                          {selectedItem.stats.attackSpeed.toFixed(2)}×
                        </span>
                      </div>
                    )}
                    {selectedItem.stats.defense !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-[#9e9484]">الدفاع</span>
                        <span className="font-mono-tabular font-semibold text-[#f5f0e8]">
                          +{selectedItem.stats.defense}
                        </span>
                      </div>
                    )}
                    {selectedItem.stats.bonusHp !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-[#9e9484]">صحة إضافية</span>
                        <span className="font-mono-tabular font-semibold text-[#6bd498]">
                          +{selectedItem.stats.bonusHp}
                        </span>
                      </div>
                    )}
                    {selectedItem.stats.defensePct !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-[#9e9484]">نسبة الدفاع</span>
                        <span className="font-mono-tabular font-semibold text-[#78c8e8]">
                          +{selectedItem.stats.defensePct}%
                        </span>
                      </div>
                    )}
                    {selectedItem.stats.attackPowerPct !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-[#9e9484]">قوة الهجوم</span>
                        <span className="font-mono-tabular font-semibold text-[#f0c06d]">
                          +{selectedItem.stats.attackPowerPct}%
                        </span>
                      </div>
                    )}
                    {selectedItem.stats.swordDamagePct !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-[#9e9484]">ضرر السيف الإضافي</span>
                        <span className="font-mono-tabular font-semibold text-[#f0c06d]">
                          +{selectedItem.stats.swordDamagePct}%
                        </span>
                      </div>
                    )}
                    {selectedItem.stats.specialEnergyPct !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-[#9e9484]">طاقة خاصة</span>
                        <span className="font-mono-tabular font-semibold text-[#3de8ff]">
                          +{selectedItem.stats.specialEnergyPct}%
                        </span>
                      </div>
                    )}
                    {selectedItem.stats.speedBonusPct !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-[#9e9484]">زيادة السرعة</span>
                        <span className="font-mono-tabular font-semibold text-[#6bd498]">
                          +{selectedItem.stats.speedBonusPct}%
                        </span>
                      </div>
                    )}
                    {selectedItem.stats.healHp !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-[#9e9484]">استعادة الصحة</span>
                        <span className="font-mono-tabular font-semibold text-[#6bd498]">
                          +{selectedItem.stats.healHp}
                        </span>
                      </div>
                    )}
                    {selectedItem.stats.upgradeBonus !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-[#9e9484]">مكافأة التطوير</span>
                        <span className="font-mono-tabular font-semibold text-[#d4a359]">
                          +{selectedItem.stats.upgradeBonus}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-[#9e9484]">الوزن</span>
                      <span className="font-mono-tabular text-[#c5bba9]">
                        {selectedItem.stats.weightKg.toFixed(1)} كغ
                      </span>
                    </div>
                  </div>

                  {/* Special Ability Box */}
                  {selectedItem.specialAbility ? (
                    <div className="p-3 rounded-lg bg-[#1d1812] border border-[#d4a359]/35 flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#d4a359]">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          {selectedItem.specialAbility.nameAr}
                        </span>
                        <span className="font-mono-tabular">
                          {selectedItem.specialAbility.cooldownSec} ث
                        </span>
                      </div>
                      <p className="text-[11px] text-[#c5bba9] leading-relaxed">
                        {selectedItem.specialAbility.descriptionAr}
                      </p>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#7c7468]">
                      بدون قدرة قتالية خاصة
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#f5f0e8]/10">
                  {isEquipableCategory(selectedItem.category) && (
                    <button
                      onClick={() => onToggleEquip(selectedItem.id)}
                      className={`flex-1 py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isEquipped(selectedItem)
                          ? 'bg-[#26211c] hover:bg-[#322b24] text-[#f5f0e8] border border-[#f5f0e8]/15'
                          : 'bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d]'
                      }`}
                    >
                      {isEquipped(selectedItem) ? 'إزالة التجهيز' : 'تجهيز'}
                    </button>
                  )}

                  {(selectedItem.category === 'food' ||
                    selectedItem.category === 'material' ||
                    selectedItem.category === 'other') && (
                    <button
                      onClick={() => onUseItem(selectedItem.id)}
                      className="flex-1 py-2.5 px-4 rounded-lg text-xs font-semibold bg-[#3b8a60] hover:bg-[#469d6f] text-white transition-colors cursor-pointer"
                    >
                      {selectedItem.category === 'food' ? 'تناول الآن' : 'استخدام'}
                    </button>
                  )}

                  <button
                    onClick={() => onSellItem(selectedItem.id)}
                    className="py-2.5 px-4 rounded-lg text-xs font-medium bg-[#221d18] hover:bg-[#2d261f] text-[#e8be74] border border-[#f5f0e8]/12 transition-colors cursor-pointer"
                  >
                    بيع ({selectedItem.sellPrice} د.س)
                  </button>
                </div>
              </>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[#8f8576]">
                اختر عنصراً لعرض تفاصيله وإدارته
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#12100d] border-t border-[#f5f0e8]/10 flex items-center justify-between">
          <span className="text-[11px] text-[#8f8576]">
            اختصارات الحاسوب: 1 السيف · 2 السترة · R القدرة الخاصة · X قدرة السترة · C مراوغة
          </span>
          <button
            onClick={onClose}
            className="px-5 py-1.5 bg-[#f5f0e8] hover:bg-white text-[#14110d] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
