import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Award,
  Check,
  Coins,
  Heart,
  Shield,
  Sparkles,
  Store,
  Sword,
  Utensils,
  X,
} from 'lucide-react';
import { getItemImageUrl } from '../systems/itemThumbnails';
import { CityMission, EquippedGear, GameItem, ItemCategory, ShopType } from '../types/game';
import { getUpgradePreview, ITEM_CATALOG, SHOP_INVENTORIES } from '../world/items';

interface ShopModalProps {
  shopType: ShopType;
  npcNameAr: string;
  buildingNameAr: string;
  coins: number;
  hp: number;
  maxHp: number;
  inventory: GameItem[];
  equipped: EquippedGear;
  missions: CityMission[];
  onBuyItem: (itemId: string, consumeImmediately?: boolean) => void;
  onToggleEquip: (itemId: string) => void;
  onUpgradeItem: (itemId: string) => void;
  onClaimMission: (missionId: string) => void;
  onClose: () => void;
}

const RARITY_COLOR: Record<string, string> = {
  Common: 'text-[#c5bba9]',
  Rare: 'text-[#69c6e8]',
  Epic: 'text-[#f0b85b]',
  Legendary: 'text-[#3de8ff]',
};

const CATEGORY_LABEL_AR: Record<ItemCategory, string> = {
  hoodie: 'سترة',
  crown: 'تاج',
  shirt: 'قميص',
  pants: 'بنطال',
  shoes: 'حذاء',
  sword: 'سيف',
  food: 'طعام',
  material: 'مادة تطوير',
  other: 'غرض',
};

export const ShopModal: React.FC<ShopModalProps> = ({
  shopType,
  npcNameAr,
  buildingNameAr,
  coins,
  hp,
  maxHp,
  inventory,
  equipped,
  missions,
  onBuyItem,
  onToggleEquip,
  onUpgradeItem,
  onClaimMission,
  onClose,
}) => {
  const [clothingFilter, setClothingFilter] = useState<'all' | 'shirt' | 'pants' | 'shoes'>('all');
  const [marketTab, setMarketTab] = useState<'goods' | 'missions'>('goods');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const catalogItems = useMemo(() => {
    const ids = SHOP_INVENTORIES[shopType] ?? [];
    const items = ids.map((id) => ITEM_CATALOG[id]).filter(Boolean);
    if (shopType === 'clothing' && clothingFilter !== 'all') {
      return items.filter((i) => i.category === clothingFilter);
    }
    return items;
  }, [shopType, clothingFilter]);

  const upgradableOwned = useMemo(
    () => inventory.filter((i) => i.category === 'sword' || i.category === 'hoodie'),
    [inventory],
  );

  const listItems = shopType === 'upgrade' ? upgradableOwned : catalogItems;

  useEffect(() => {
    if (listItems.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !listItems.some((i) => i.id === selectedId)) {
      setSelectedId(listItems[0].id);
    }
  }, [listItems, selectedId]);

  const selectedItem = listItems.find((i) => i.id === selectedId) ?? listItems[0] ?? null;

  const isOwned = (id: string) => inventory.some((i) => i.id === id);
  const isEquipped = (item: GameItem) =>
    (item.category === 'hoodie' && equipped.hoodieId === item.id) ||
    (item.category === 'shirt' && equipped.shirtId === item.id) ||
    (item.category === 'pants' && equipped.pantsId === item.id) ||
    (item.category === 'shoes' && equipped.shoesId === item.id) ||
    (item.category === 'sword' && equipped.swordId === item.id) ||
    (item.category === 'crown' && equipped.crownId === item.id);

  const isWearableOrSword = (cat: ItemCategory) =>
    cat === 'hoodie' ||
    cat === 'shirt' ||
    cat === 'pants' ||
    cat === 'shoes' ||
    cat === 'sword' ||
    cat === 'crown';

  const selectedOwnedItem = selectedItem
    ? inventory.find((i) => i.id === selectedItem.id) ?? null
    : null;
  const selectedUpgradePreview =
    shopType === 'upgrade' && selectedOwnedItem ? getUpgradePreview(selectedOwnedItem) : null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-5 bg-[#0b0a08]/90"
    >
      <div className="w-full max-w-6xl bg-[#161310] border border-[#f5f0e8]/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col h-[92vh] max-h-[840px]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#f5f0e8]/10 bg-[#12100d]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#241e17] border border-[#d4a359]/40 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5 text-[#d4a359]" />
            </div>
            <div className="flex flex-col">
              <h2 className="font-display text-xl font-bold text-[#f5f0e8]">{buildingNameAr}</h2>
              <span className="text-xs text-[#b8ae9e]">البائع المسؤول: {npcNameAr}</span>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            {shopType === 'food' && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#19211b] border border-[#6bd498]/30 text-xs font-mono-tabular text-[#6bd498] font-semibold">
                <Heart className="w-3.5 h-3.5 fill-[#6bd498]" />
                <span>
                  {hp} / {maxHp}
                </span>
              </div>
            )}
            <div
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg border text-sm font-mono-tabular font-bold ${
                coins < 0
                  ? 'bg-[#2a1715] border-[#ff7b6e]/45 text-[#ff7b6e]'
                  : 'bg-[#1d1914] border-[#d4a359]/35 text-[#e8be74]'
              }`}
            >
              <Coins className="w-4 h-4" />
              <span>{coins} د.س</span>
            </div>
            <button
              onClick={onClose}
              aria-label="إغلاق المتجر"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#a89e8e] hover:text-[#f5f0e8] rounded-lg hover:bg-[#221d17] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Sub-tabs for Clothing or Market */}
        {shopType === 'clothing' && (
          <div className="px-6 py-3 border-b border-[#f5f0e8]/10 bg-[#13100d] flex items-center gap-2.5 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'جميع الأزياء' },
                { id: 'shirt', label: 'القمصان' },
                { id: 'pants', label: 'السراويل' },
                { id: 'shoes', label: 'الأحذية' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setClothingFilter(t.id)}
                className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                  clothingFilter === t.id
                    ? 'bg-[#d4a359] text-[#14110d]'
                    : 'bg-[#1e1a15] hover:bg-[#28231c] text-[#c5bba9]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {shopType === 'market' && (
          <div className="px-6 py-3 border-b border-[#f5f0e8]/10 bg-[#13100d] flex items-center gap-2.5">
            <button
              onClick={() => setMarketTab('goods')}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                marketTab === 'goods'
                  ? 'bg-[#d4a359] text-[#14110d]'
                  : 'bg-[#1e1a15] hover:bg-[#28231c] text-[#c5bba9]'
              }`}
            >
              الإمدادات والأسلحة
            </button>
            <button
              onClick={() => setMarketTab('missions')}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center gap-2 ${
                marketTab === 'missions'
                  ? 'bg-[#d4a359] text-[#14110d]'
                  : 'bg-[#1e1a15] hover:bg-[#28231c] text-[#c5bba9]'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>لوحة مهمات المدينة ({missions.filter((m) => !m.completed).length})</span>
            </button>
          </div>
        )}

        {/* Body */}
        {shopType === 'market' && marketTab === 'missions' ? (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {missions.map((m) => {
                const isDone = m.completed;
                return (
                  <div
                    key={m.id}
                    className="p-5 rounded-xl bg-[#1b1713] border border-[#f5f0e8]/12 flex flex-col justify-between gap-4"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-[#f5f0e8]">{m.titleAr}</h3>
                        <span className="text-sm font-mono-tabular text-[#e8be74] font-bold">
                          +{m.rewardCoins} د.س
                        </span>
                      </div>
                      <p className="text-xs text-[#b8ae9e] leading-relaxed">{m.descriptionAr}</p>
                      <span className="text-xs text-[#d4a359] font-medium">
                        التقدم: {m.progressTextAr}
                      </span>
                    </div>
                    <button
                      onClick={() => onClaimMission(m.id)}
                      disabled={isDone}
                      className={`w-full min-h-[44px] py-2.5 px-4 rounded-lg text-xs font-bold transition-colors ${
                        isDone
                          ? 'bg-[#1d2b22] text-[#6bd498] border border-[#6bd498]/30 cursor-default'
                          : 'bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] cursor-pointer'
                      }`}
                    >
                      {isDone ? 'تم استلام المكافأة ✓' : 'استلام المكافأة'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : listItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 gap-3">
            <Sword className="w-10 h-10 text-[#6e665b]" />
            <p className="text-base font-bold text-[#f5f0e8]">
              {shopType === 'upgrade'
                ? 'لا تملك سيوفاً أو سترات لتطويرها بعد'
                : 'لا توجد منتجات في هذا القسم حالياً'}
            </p>
            <p className="text-xs text-[#9e9484] max-w-md leading-relaxed">
              {shopType === 'upgrade'
                ? 'افتح صندوق البداية في ساحة الياسمين أو اشترِ سترة من دار السترات الحلبية لتطويرها هنا.'
                : 'اختر قسماً آخر من الأعلى لعرض الأزياء المتوفرة.'}
            </p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
            {/* Left / Main Scrollable Product Grid (7 cols on desktop) */}
            <div className="lg:col-span-7 overflow-y-auto p-4 sm:p-6 border-b lg:border-b-0 lg:border-l border-[#f5f0e8]/10">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {listItems.map((item) => {
                  const isSelected = selectedItem?.id === item.id;
                  const price = item.buyPrice ?? item.sellPrice * 2;
                  const owned = isOwned(item.id);
                  const equippedNow = isEquipped(item);
                  const preview = shopType === 'upgrade' ? getUpgradePreview(item) : null;
                  const canAfford = preview ? coins >= preview.cost : coins >= price;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`p-4 rounded-xl border text-right transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                        isSelected
                          ? 'bg-[#252019] border-[#d4a359] shadow-lg'
                          : 'bg-[#1b1713] hover:bg-[#221d18] border-[#f5f0e8]/12'
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        <img
                          src={getItemImageUrl(item.id)}
                          alt={item.nameAr}
                          className="w-20 h-20 rounded-xl object-cover border border-[#f5f0e8]/15 shrink-0 bg-[#12100d]"
                        />
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <span
                            className={`text-[11px] font-semibold ${
                              RARITY_COLOR[item.rarity] ?? 'text-[#c5bba9]'
                            }`}
                          >
                            {item.rarityAr} · {CATEGORY_LABEL_AR[item.category]}
                          </span>
                          <h3 className="text-sm font-bold text-[#f5f0e8] leading-snug">
                            {item.nameAr}
                            {item.upgradeLevel ? ` +${item.upgradeLevel}` : ''}
                          </h3>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-tabular pt-0.5">
                            {item.stats.damage !== undefined && (
                              <span className="text-[#f0c06d]">ضرر {item.stats.damage}</span>
                            )}
                            {item.stats.defense !== undefined && (
                              <span className="text-[#78c8e8]">دفاع +{item.stats.defense}</span>
                            )}
                            {item.stats.speedBonusPct !== undefined && (
                              <span className="text-[#6bd498]">+{item.stats.speedBonusPct}% سرعة</span>
                            )}
                            {item.stats.healHp !== undefined && (
                              <span className="text-[#6bd498]">+{item.stats.healHp} صحة</span>
                            )}
                            {item.stats.upgradeBonus !== undefined && (
                              <span className="text-[#d4a359]">+{item.stats.upgradeBonus} تطوير</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2.5 border-t border-[#f5f0e8]/8 text-xs">
                        {shopType === 'upgrade' && preview ? (
                          <>
                            <span className="text-[#9e9484]">
                              المستوى +{preview.level} / +{preview.maxLevel}
                            </span>
                            <span
                              className={`font-mono-tabular font-bold ${
                                !preview.canUpgrade
                                  ? 'text-[#6bd498]'
                                  : canAfford
                                    ? 'text-[#e8be74]'
                                    : 'text-[#ff7b6e]'
                              }`}
                            >
                              {preview.canUpgrade ? `${preview.cost} د.س` : 'الحد الأقصى'}
                            </span>
                          </>
                        ) : isWearableOrSword(item.category) && owned ? (
                          <>
                            <span className="text-[#6bd498] font-semibold flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              {equippedNow ? 'مجهز حالياً' : 'مملوك في الحقيبة'}
                            </span>
                            <span className="text-[11px] text-[#9e9484]">معاينة وإدارة</span>
                          </>
                        ) : (
                          <>
                            <span className="text-[#9e9484]">السعر</span>
                            <span
                              className={`font-mono-tabular font-bold ${
                                canAfford ? 'text-[#e8be74]' : 'text-[#ff7b6e]'
                              }`}
                            >
                              {price} د.س
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right / Sticky Selected Item Inspector (5 cols on desktop) */}
            <div className="lg:col-span-5 bg-[#13100d] p-5 sm:p-6 overflow-y-auto flex flex-col justify-between gap-5">
              {selectedItem && (
                <>
                  <div className="flex flex-col gap-5">
                    {/* Showcase Hero Header */}
                    <div className="flex items-start gap-4">
                      <img
                        src={getItemImageUrl(selectedItem.id)}
                        alt={selectedItem.nameAr}
                        className="w-32 h-32 sm:w-36 sm:h-36 rounded-xl object-cover border border-[#f5f0e8]/20 shrink-0 bg-[#0f0d0a]"
                      />
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <span
                          className={`text-xs font-semibold ${
                            RARITY_COLOR[selectedItem.rarity] ?? 'text-[#c5bba9]'
                          }`}
                        >
                          {selectedItem.rarityAr} · {CATEGORY_LABEL_AR[selectedItem.category]}
                        </span>
                        <h3 className="font-display text-xl font-bold text-[#f5f0e8] leading-snug">
                          {selectedItem.nameAr}
                          {selectedItem.upgradeLevel ? ` (+${selectedItem.upgradeLevel})` : ''}
                        </h3>
                        {shopType !== 'upgrade' && (
                          <div className="text-base font-mono-tabular font-bold text-[#e8be74] pt-1">
                            {selectedItem.buyPrice ?? selectedItem.sellPrice * 2} د.س
                          </div>
                        )}
                        {selectedItem.category !== 'food' &&
                          isWearableOrSword(selectedItem.category) &&
                          isOwned(selectedItem.id) &&
                          shopType !== 'upgrade' && (
                            <span className="text-xs font-semibold text-[#6bd498] flex items-center gap-1 pt-0.5">
                              <Check className="w-3.5 h-3.5" /> تملك هذه القطعة بالفعل
                            </span>
                          )}
                      </div>
                    </div>

                    {/* Full Description */}
                    <p className="text-sm text-[#c5bba9] leading-relaxed">
                      {selectedItem.descriptionAr}
                    </p>

                    {/* Detailed Stats or Upgrade Preview Box */}
                    {shopType === 'upgrade' && selectedUpgradePreview ? (
                      <div className="p-4 rounded-xl bg-[#1a1612] border border-[#f5f0e8]/12 flex flex-col gap-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[#9e9484]">مستوى التطوير الحالي</span>
                          <span className="font-mono-tabular font-bold text-[#d4a359]">
                            +{selectedUpgradePreview.level} / +{selectedUpgradePreview.maxLevel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#9e9484]">{selectedUpgradePreview.statLabelAr}</span>
                          {selectedUpgradePreview.canUpgrade ? (
                            <div className="flex items-center gap-2 font-mono-tabular text-sm">
                              <span className="text-[#c5bba9]">
                                {selectedUpgradePreview.currentStat}
                              </span>
                              <span className="text-[#d4a359]">←</span>
                              <span className="text-[#6bd498] font-bold">
                                {selectedUpgradePreview.bonusPerLevel > 0
                                  ? `${selectedUpgradePreview.nextStat} (+${selectedUpgradePreview.bonusPerLevel})`
                                  : `مستوى +${selectedUpgradePreview.level + 1}`}
                              </span>
                            </div>
                          ) : (
                            <span className="font-mono-tabular font-bold text-[#6bd498]">
                              الحد الأقصى ({selectedUpgradePreview.currentStat})
                            </span>
                          )}
                        </div>
                        {selectedUpgradePreview.canUpgrade && (
                          <div className="flex items-center justify-between pt-1.5 border-t border-[#f5f0e8]/8">
                            <span className="text-[#9e9484]">تكلفة التطوير</span>
                            <span
                              className={`font-mono-tabular font-bold ${
                                coins >= selectedUpgradePreview.cost
                                  ? 'text-[#e8be74]'
                                  : 'text-[#ff7b6e]'
                              }`}
                            >
                              {selectedUpgradePreview.cost} د.س
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl bg-[#1a1612] border border-[#f5f0e8]/12 flex flex-col gap-2 text-xs">
                        {selectedItem.stats.damage !== undefined && (
                          <div className="flex justify-between items-center">
                            <span className="text-[#9e9484] flex items-center gap-1.5">
                              <Sword className="w-3.5 h-3.5 text-[#f0c06d]" />
                              قوة الضرر
                            </span>
                            <span className="font-mono-tabular font-bold text-[#f5f0e8] text-sm">
                              {selectedItem.stats.damage}
                            </span>
                          </div>
                        )}
                        {selectedItem.stats.attackSpeed !== undefined && (
                          <div className="flex justify-between items-center">
                            <span className="text-[#9e9484]">سرعة الهجوم</span>
                            <span className="font-mono-tabular font-semibold text-[#f5f0e8]">
                              {selectedItem.stats.attackSpeed.toFixed(2)}×
                            </span>
                          </div>
                        )}
                        {selectedItem.stats.defense !== undefined && (
                          <div className="flex justify-between items-center">
                            <span className="text-[#9e9484] flex items-center gap-1.5">
                              <Shield className="w-3.5 h-3.5 text-[#78c8e8]" />
                              الدفاع الإضافي
                            </span>
                            <span className="font-mono-tabular font-bold text-[#78c8e8] text-sm">
                              +{selectedItem.stats.defense}
                            </span>
                          </div>
                        )}
                        {selectedItem.stats.speedBonusPct !== undefined && (
                          <div className="flex justify-between items-center">
                            <span className="text-[#9e9484]">زيادة سرعة الحركة</span>
                            <span className="font-mono-tabular font-bold text-[#6bd498] text-sm">
                              +{selectedItem.stats.speedBonusPct}%
                            </span>
                          </div>
                        )}
                        {selectedItem.stats.bonusHp !== undefined && (
                          <div className="flex justify-between items-center">
                            <span className="text-[#9e9484]">الصحة القصوى الإضافية</span>
                            <span className="font-mono-tabular font-bold text-[#6bd498] text-sm">
                              +{selectedItem.stats.bonusHp}
                            </span>
                          </div>
                        )}
                        {selectedItem.stats.defensePct !== undefined && (
                          <div className="flex justify-between items-center">
                            <span className="text-[#9e9484]">نسبة الدفاع الإضافي</span>
                            <span className="font-mono-tabular font-bold text-[#78c8e8] text-sm">
                              +{selectedItem.stats.defensePct}%
                            </span>
                          </div>
                        )}
                        {selectedItem.stats.attackPowerPct !== undefined && (
                          <div className="flex justify-between items-center">
                            <span className="text-[#9e9484]">قوة الهجوم الإضافية</span>
                            <span className="font-mono-tabular font-bold text-[#f0c06d] text-sm">
                              +{selectedItem.stats.attackPowerPct}%
                            </span>
                          </div>
                        )}
                        {selectedItem.stats.swordDamagePct !== undefined && (
                          <div className="flex justify-between items-center">
                            <span className="text-[#9e9484]">ضرر السيف الإضافي</span>
                            <span className="font-mono-tabular font-bold text-[#f0c06d] text-sm">
                              +{selectedItem.stats.swordDamagePct}%
                            </span>
                          </div>
                        )}
                        {selectedItem.stats.specialEnergyPct !== undefined && (
                          <div className="flex justify-between items-center">
                            <span className="text-[#9e9484]">الطاقة الخاصة</span>
                            <span className="font-mono-tabular font-bold text-[#3de8ff] text-sm">
                              +{selectedItem.stats.specialEnergyPct}%
                            </span>
                          </div>
                        )}
                        {selectedItem.stats.healHp !== undefined && (
                          <div className="flex justify-between items-center">
                            <span className="text-[#9e9484]">استعادة الصحة</span>
                            <span className="font-mono-tabular font-bold text-[#6bd498] text-sm">
                              +{selectedItem.stats.healHp} نقطة
                            </span>
                          </div>
                        )}
                        {selectedItem.stats.upgradeBonus !== undefined && (
                          <div className="flex justify-between items-center">
                            <span className="text-[#9e9484]">مكافأة الصقل والتدعيم</span>
                            <span className="font-mono-tabular font-bold text-[#d4a359] text-sm">
                              +{selectedItem.stats.upgradeBonus}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between items-center">
                          <span className="text-[#9e9484]">الوزن</span>
                          <span className="font-mono-tabular text-[#c5bba9]">
                            {selectedItem.stats.weightKg.toFixed(1)} كغ
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Special Combat Ability */}
                    {selectedItem.specialAbility && (
                      <div className="p-4 rounded-xl bg-[#1d1812] border border-[#d4a359]/35 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-[#d4a359]">
                          <span className="flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4" />
                            {selectedItem.specialAbility.nameAr}
                          </span>
                          <span className="font-mono-tabular">
                            تهدئة {selectedItem.specialAbility.cooldownSec} ث
                          </span>
                        </div>
                        <p className="text-xs text-[#c5bba9] leading-relaxed">
                          {selectedItem.specialAbility.descriptionAr}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Primary & Secondary Action Area */}
                  <div className="pt-4 border-t border-[#f5f0e8]/10 flex flex-col gap-2.5">
                    {shopType === 'upgrade' && selectedUpgradePreview ? (
                      <button
                        onClick={() => onUpgradeItem(selectedItem.id)}
                        disabled={!selectedUpgradePreview.canUpgrade || coins < selectedUpgradePreview.cost}
                        className={`w-full min-h-[48px] py-3 px-5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                          !selectedUpgradePreview.canUpgrade
                            ? 'bg-[#211d18] text-[#7a7165] cursor-not-allowed'
                            : coins >= selectedUpgradePreview.cost
                              ? 'bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] cursor-pointer'
                              : 'bg-[#2a1d1a] text-[#ff8f82] border border-[#ff7b6e]/35 cursor-not-allowed'
                        }`}
                      >
                        <ArrowUpCircle className="w-5 h-5" />
                        {!selectedUpgradePreview.canUpgrade ? (
                          <span>مكتمل التطوير</span>
                        ) : coins >= selectedUpgradePreview.cost ? (
                          <span>تأكيد التطوير ({selectedUpgradePreview.cost} د.س)</span>
                        ) : (
                          <span>رصيد غير كافٍ ({selectedUpgradePreview.cost} د.س)</span>
                        )}
                      </button>
                    ) : selectedItem.category === 'food' ? (
                      <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
                        <button
                          onClick={() => onBuyItem(selectedItem.id, false)}
                          disabled={coins < (selectedItem.buyPrice ?? selectedItem.sellPrice * 2)}
                          className={`flex-1 min-h-[48px] py-3 px-4 rounded-xl text-xs font-bold transition-colors ${
                            coins >= (selectedItem.buyPrice ?? selectedItem.sellPrice * 2)
                              ? 'bg-[#26211b] hover:bg-[#332c24] text-[#f5f0e8] border border-[#f5f0e8]/15 cursor-pointer'
                              : 'bg-[#1a1613] text-[#787066] border border-[#f5f0e8]/8 cursor-not-allowed'
                          }`}
                        >
                          شراء للحقيبة ({selectedItem.buyPrice ?? selectedItem.sellPrice * 2} د.س)
                        </button>
                        <button
                          onClick={() => onBuyItem(selectedItem.id, true)}
                          disabled={coins < (selectedItem.buyPrice ?? selectedItem.sellPrice * 2)}
                          className={`flex-1 min-h-[48px] py-3 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                            coins >= (selectedItem.buyPrice ?? selectedItem.sellPrice * 2)
                              ? 'bg-[#3b8a60] hover:bg-[#469d6f] text-white cursor-pointer'
                              : 'bg-[#221a18] text-[#8a6d68] cursor-not-allowed'
                          }`}
                        >
                          <Utensils className="w-4 h-4" />
                          <span>شراء وتناول الآن</span>
                        </button>
                      </div>
                    ) : isWearableOrSword(selectedItem.category) && isOwned(selectedItem.id) ? (
                      <button
                        onClick={() => onToggleEquip(selectedOwnedItem?.id ?? selectedItem.id)}
                        className={`w-full min-h-[48px] py-3 px-5 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                          isEquipped(selectedItem)
                            ? 'bg-[#2a241d] hover:bg-[#362e25] text-[#f5f0e8] border border-[#d4a359]/45'
                            : 'bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d]'
                        }`}
                      >
                        {isEquipped(selectedItem) ? 'مجهز حالياً (اضغط للإزالة)' : 'تجهيز على الشخصية الآن'}
                      </button>
                    ) : (
                      <button
                        onClick={() => onBuyItem(selectedItem.id, false)}
                        disabled={coins < (selectedItem.buyPrice ?? selectedItem.sellPrice * 2)}
                        className={`w-full min-h-[48px] py-3 px-5 rounded-xl text-sm font-bold transition-colors ${
                          coins >= (selectedItem.buyPrice ?? selectedItem.sellPrice * 2)
                            ? 'bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] cursor-pointer'
                            : 'bg-[#2a1d1a] text-[#ff8f82] border border-[#ff7b6e]/35 cursor-not-allowed'
                        }`}
                      >
                        {coins >= (selectedItem.buyPrice ?? selectedItem.sellPrice * 2)
                          ? `شراء الآن (${selectedItem.buyPrice ?? selectedItem.sellPrice * 2} د.س)`
                          : `رصيد غير كافٍ (${selectedItem.buyPrice ?? selectedItem.sellPrice * 2} د.س)`}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#12100d] border-t border-[#f5f0e8]/10 flex items-center justify-between gap-3">
          <span className="text-xs text-[#9e9484]">
            {shopType === 'upgrade'
              ? 'التطوير يرفع القوة بشكل دائم ويُحفظ تلقائياً في ملفك'
              : coins < 0
                ? 'رصيدك بالسالب بسبب الغرامات؛ هزيمة الخصوم أو إنجاز المهمات يعوض الرصيد'
                : 'تُضاف المشتريات مباشرة إلى حقيبتك'}
          </span>
          <button
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 bg-[#f5f0e8] hover:bg-white text-[#14110d] text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0"
          >
            إغلاق المتجر
          </button>
        </div>
      </div>
    </div>
  );
};
