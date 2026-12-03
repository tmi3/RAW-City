import * as THREE from 'three';
import { GameItem, ShopType } from '../types/game';

// Existing IDs (preserved for save compatibility)
export const BASIC_HOODIE_ID = 'basic-hoodie';
export const ALEPPO_HOODIE_ID = 'aleppo-hoodie';
export const BASIC_SWORD_ID = 'basic-sword';
export const DAMASCUS_SWORD_ID = 'damascus-sword';
export const CITADEL_SABRE_ID = 'citadel-sabre';
export const ALEPPO_WHETSTONE_ID = 'aleppo-whetstone';
export const DAMASCUS_SILK_ID = 'damascus-silk';
export const JASMINE_TONIC_ID = 'jasmine-tonic';

// New Hoodies & Guardian Boss Gear
export const DAMASCUS_ROYAL_HOODIE_ID = 'damascus-royal-hoodie';
export const CITADEL_WARDEN_HOODIE_ID = 'citadel-warden-hoodie';
export const GUARDIAN_HOODIE_ID = 'guardian-hoodie';
export const GUARDIAN_SWORD_ID = 'guardian-sword';
export const GUARDIAN_CROWN_ID = 'guardian-crown';
export const GUARDIAN_SLAYER_SWORD_ID = 'guardian-slayer-sword';
export const GUARDIAN_HUNTER_HOODIE_ID = 'guardian-hunter-hoodie';

// New Legendary Shop Gear: Brooks Sword & Pro Hoodie
export const BROOKS_SWORD_ID = 'brooks-sword';
export const PRO_HOODIE_ID = 'pro-hoodie';
export const BROOKS_SWORD_DAMAGE_BY_LEVEL = [500, 750, 1100] as const;
export const PRO_HOODIE_SECOND_UPGRADE_CONFIG = {
  cost: 3000,
  defenseDelta: 0,
  bonusHpDelta: 0,
  speedBonusPctDelta: 0,
  swordDamagePctDelta: 0,
} as const;

// First Kingdom War Boss Legendary Weapons (exclusively dropped on defeating the 3 War Bosses)
export const WAR_DESTRUCTION_MACE_ID = 'war-boss-destruction-mace';
export const WAR_HUNTER_SCYTHE_ID = 'war-boss-hunter-scythe';
export const WAR_DARKNESS_BLADE_ID = 'war-boss-darkness-blade';

// Clothing Store: Shirts
export const LINEN_SHIRT_ID = 'linen-damascus-shirt';
export const INDIGO_SHIRT_ID = 'indigo-artisan-shirt';
export const SILK_TUNIC_ID = 'silk-emperor-tunic';

// Clothing Store: Pants
export const COTTON_PANTS_ID = 'cotton-cargo-pants';
export const OLIVE_PANTS_ID = 'olive-traveler-pants';
export const OBSIDIAN_PANTS_ID = 'reinforced-obsidian-pants';

// Clothing Store: Shoes
export const LEATHER_BOOTS_ID = 'leather-souq-boots';
export const SWIFT_SHOES_ID = 'swift-runner-shoes';
export const CITADEL_GREAVES_ID = 'citadel-greaves-boots';

// Food Shop / Restaurant Items
export const SHAWARMA_ID = 'damascus-shawarma';
export const KEBAB_ID = 'aleppo-kebab';
export const FALAFEL_ID = 'falafel-plate';
export const QAMAR_DRINK_ID = 'qamar-al-din';
export const JASMINE_TEA_ID = 'jasmine-tea';
export const KUNAFA_ID = 'kunafa-nabulsia';

// =========================================================================
// HOODIES
// =========================================================================
export const BASIC_HOODIE_ITEM: GameItem = {
  id: BASIC_HOODIE_ID,
  name: 'Basic Hoodie',
  nameAr: 'السترة الأساسية',
  rarity: 'Common',
  rarityAr: 'شائع',
  category: 'hoodie',
  description: 'Simple black cotton-fleece hoodie.',
  descriptionAr:
    'أبسط سترة قطنية سوداء في المدينة الخام. تمنح حماية ودفئاً أساسياً دون قدرات خاصة.',
  stats: {
    defense: 2,
    weightKg: 0.6,
  },
  specialAbility: null,
  buyPrice: 35,
  sellPrice: 18,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const ALEPPO_HOODIE_ITEM: GameItem = {
  id: ALEPPO_HOODIE_ID,
  name: 'Aleppo Padded Hoodie',
  nameAr: 'سترة حلب المبطنة',
  rarity: 'Rare',
  rarityAr: 'نادر',
  category: 'hoodie',
  description: 'Quilted olive-charcoal winter hoodie.',
  descriptionAr:
    'سترة حلبية مبطنة بخياطة متينة ونسيج سميك يمتص الصدمات الخفيفة أثناء التدريب.',
  stats: {
    defense: 6,
    weightKg: 0.8,
  },
  specialAbility: null,
  buyPrice: 95,
  sellPrice: 65,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const DAMASCUS_ROYAL_HOODIE_ITEM: GameItem = {
  id: DAMASCUS_ROYAL_HOODIE_ID,
  name: 'Damascene Embroidered Hoodie',
  nameAr: 'سترة الشام المطرزة',
  rarity: 'Rare',
  rarityAr: 'نادر',
  category: 'hoodie',
  description: 'Deep burgundy Damascene fleece with golden trim.',
  descriptionAr:
    'سترة دمشقية عنابية مزينة بخيوط ذهبية تمنح دفاعاً قوياً وخفة في الحركة.',
  stats: {
    defense: 9,
    speedBonusPct: 4,
    weightKg: 0.7,
  },
  specialAbility: null,
  buyPrice: 145,
  sellPrice: 75,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const CITADEL_WARDEN_HOODIE_ITEM: GameItem = {
  id: CITADEL_WARDEN_HOODIE_ID,
  name: 'Citadel Warden Hoodie',
  nameAr: 'سترة حارس القلعة',
  rarity: 'Epic',
  rarityAr: 'ملحمي',
  category: 'hoodie',
  description: 'Reinforced slate-and-brass warden cloak hoodie.',
  descriptionAr:
    'سترة نخبوية من نسيج حراس قلعة حلب المقوى بلمسات نحاسية، توفر أعلى حماية دفاعية.',
  stats: {
    defense: 14,
    speedBonusPct: 6,
    weightKg: 0.9,
  },
  specialAbility: null,
  buyPrice: 240,
  sellPrice: 120,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const GUARDIAN_HOODIE_ITEM: GameItem = {
  id: GUARDIAN_HOODIE_ID,
  name: 'Legendary Guardian Hoodie',
  nameAr: 'سترة الحارس الأسطورية',
  rarity: 'Legendary',
  rarityAr: 'أسطوري',
  category: 'hoodie',
  description:
    'Legendary obsidian-black Guardian hoodie etched with glowing cyan-blue seams, silver trim, and the Guardian Anime Combo.',
  descriptionAr:
    'سترة أسطورية سوداء فاخرة بخياطة دقيقة وخطوط طاقة زرقاء سماوية متوهجة وشعار الحارس على الظهر. تمنح +50 صحة، +8% دفاع، +5% هجوم، +3% سرعة، +5% طاقة خاصة، وتفتح قدرة الضربة المتتالية للأنمي (GUARDIAN ANIME COMBO).',
  stats: {
    defense: 15,
    bonusHp: 50,
    defensePct: 8,
    attackPowerPct: 5,
    speedBonusPct: 3,
    specialEnergyPct: 5,
    weightKg: 0.85,
  },
  specialAbility: null,
  sellPrice: 650,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const PRO_HOODIE_ITEM: GameItem = {
  id: PRO_HOODIE_ID,
  name: 'PRO HOODIE',
  nameAr: 'هودي برو',
  rarity: 'Legendary',
  rarityAr: 'أسطوري',
  category: 'hoodie',
  description:
    'Legendary PRO HOODIE infused with ember-orange aura energy: +600 Health, +20% Movement Speed, and +20% Sword Damage across all normal and combo sword attacks.',
  descriptionAr:
    'سترة هودي برو الأسطورية بهالة نارية متوهجة. تمنح +600 نقطة صحة قصوى، +20% سرعة حركة، و+20% ضرراً إضافياً لجميع هجمات السيوف والكومبو.',
  stats: {
    defense: 18,
    bonusHp: 600,
    speedBonusPct: 20,
    swordDamagePct: 20,
    weightKg: 0.8,
  },
  specialAbility: null,
  buyPrice: 2500,
  sellPrice: 1250,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 2,
};

export const GUARDIAN_SWORD_ITEM: GameItem = {
  id: GUARDIAN_SWORD_ID,
  name: 'First Guardian Greatsword',
  nameAr: 'سيف الحارس الأول',
  rarity: 'Epic',
  rarityAr: 'ملحمي',
  category: 'sword',
  description: 'Forged dark-silver greatsword infused with azure Guardian energy.',
  descriptionAr:
    'سيف الحارس الأول المصقول من الفضة الداكنة وطاقة الحارس الزرقاء؛ يطلق موجة طاقة قاطعة ويُحصل عليه بنسبة 10% عند هزيمة الحارس الأول.',
  stats: {
    damage: 30,
    attackSpeed: 1.2,
    attackPowerPct: 6,
    weightKg: 1.6,
  },
  specialAbility: {
    id: 'crescent-wave',
    nameAr: 'نصل الحارس السماوي',
    descriptionAr: 'ضربة قاطعة مشحونة بطاقة زرقاء عميقة تشق الحلبة وتضاعف الضرر.',
    cooldownSec: 7,
    damageMultiplier: 2.55,
  },
  sellPrice: 480,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const GUARDIAN_CROWN_ITEM: GameItem = {
  id: GUARDIAN_CROWN_ID,
  name: 'Crown of the First Guardian',
  nameAr: 'تاج الحارس الأول',
  rarity: 'Epic',
  rarityAr: 'ملحمي',
  category: 'crown',
  description: 'Ancient dark-silver crown inlaid with a glowing azure Guardian crystal.',
  descriptionAr:
    'تاج أثري من الفضة الداكنة يتوسطه بلور سماوي متوهج؛ يُمنح بنسبة 5% عند الانتصار الأول على الحارس الأول.',
  stats: {
    defense: 6,
    bonusHp: 25,
    defensePct: 4,
    attackPowerPct: 4,
    specialEnergyPct: 5,
    weightKg: 0.4,
  },
  specialAbility: null,
  sellPrice: 520,
  quantity: 1,
};

export const GUARDIAN_HUNTER_HOODIE_ITEM: GameItem = {
  id: GUARDIAN_HUNTER_HOODIE_ID,
  name: 'Guardian Hunter Hoodie',
  nameAr: 'سترة صائد الحارس الحصرية',
  rarity: 'Legendary',
  rarityAr: 'حصرية · أسطوري',
  category: 'hoodie',
  description:
    'Exclusive obsidian-black Guardian Hunter hoodie with gilded-silver accents, bright blue energy lines, glowing back Guardian crest, and the Guardian Thunder ability.',
  descriptionAr:
    'سترة حصرية من صندوق البوابة المركزية باللون الأسود الفاخر وخطوط الطاقة الزرقاء. تمنح +18 دفاعاً أساسياً، +24% تقليل ضرر إضافي، +320 صحة، +15% سرعة حركة، +15% ضرر السيف، وتفتح قدرة صاعقة الحارس (Guardian Thunder).',
  stats: {
    defense: 18,
    bonusHp: 320,
    defensePct: 24,
    speedBonusPct: 15,
    swordDamagePct: 15,
    specialEnergyPct: 12,
    weightKg: 0.8,
  },
  specialAbility: null,
  sellPrice: 540,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const GUARDIAN_SLAYER_SWORD_ITEM: GameItem = {
  id: GUARDIAN_SLAYER_SWORD_ID,
  name: 'Guardian Slayer Sword',
  nameAr: 'سيف قاهر الحارس الحصري',
  rarity: 'Legendary',
  rarityAr: 'حصري · أسطوري',
  category: 'sword',
  description:
    'Exclusive dark-obsidian and silver slayer blade infused with a radiant blue energy edge and the Guardian Execution thrust ability.',
  descriptionAr:
    'سيف حصري من صندوق البوابة المركزية بنصل طاقة أزرق متوهج وتفاصيل فضية؛ يمنح ضرراً أساسياً 42 مع زيادة +55% لضرر السيوف و+15% سرعة حركة ويطلق قدرة إعدام الحارس.',
  stats: {
    damage: 42,
    attackSpeed: 1.25,
    swordDamagePct: 55,
    speedBonusPct: 15,
    weightKg: 1.35,
  },
  specialAbility: {
    id: 'guardian-execution',
    nameAr: 'إعدام الحارس (Guardian Execution)',
    descriptionAr:
      'يرصد الهدف ويقفل عليه، يندفع نحوه بسرعة خاطفة، ثم يوجّه طعنة نصل طاقة أزرق مركّزة تسبب ضرراً هائلاً عند الإصابة الفعلية.',
    cooldownSec: 8,
    damageMultiplier: 3.1,
  },
  sellPrice: 580,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

// =========================================================================
// SHIRTS
// =========================================================================
export const LINEN_SHIRT_ITEM: GameItem = {
  id: LINEN_SHIRT_ID,
  name: 'Damascus Linen Shirt',
  nameAr: 'قميص كتان دمشقي',
  rarity: 'Common',
  rarityAr: 'شائع',
  category: 'shirt',
  description: 'Breathable cream Syrian linen shirt.',
  descriptionAr: 'قميص كتان خفيف ومريح بألوان دمشق الهادئة، مثالي للتجوال تحت شمس الظهيرة.',
  stats: {
    defense: 1,
    weightKg: 0.3,
  },
  specialAbility: null,
  buyPrice: 28,
  sellPrice: 14,
  quantity: 1,
};

export const INDIGO_SHIRT_ITEM: GameItem = {
  id: INDIGO_SHIRT_ID,
  name: 'Indigo Artisan Shirt',
  nameAr: 'قميص نيلي مطرز',
  rarity: 'Rare',
  rarityAr: 'نادر',
  category: 'shirt',
  description: 'Deep indigo shirt with Damascene collar embroidery.',
  descriptionAr: 'قميص مصبوغ بالنيلة التقليدية ومطرز بدقة، يرفع الحماية والأناقة معاً.',
  stats: {
    defense: 3,
    speedBonusPct: 2,
    weightKg: 0.35,
  },
  specialAbility: null,
  buyPrice: 55,
  sellPrice: 28,
  quantity: 1,
};

export const SILK_TUNIC_ITEM: GameItem = {
  id: SILK_TUNIC_ID,
  name: 'Emperor Silk Shirt',
  nameAr: 'قميص الحرير الدمشقي',
  rarity: 'Epic',
  rarityAr: 'ملحمي',
  category: 'shirt',
  description: 'Lustrous woven silk tunic from Souq Al-Harir.',
  descriptionAr: 'قميص منسوج من أرقى خيوط سوق الحرير، يمنح حماية متماسكة وراحة فائقة.',
  stats: {
    defense: 5,
    speedBonusPct: 4,
    weightKg: 0.25,
  },
  specialAbility: null,
  buyPrice: 95,
  sellPrice: 48,
  quantity: 1,
};

// =========================================================================
// PANTS
// =========================================================================
export const COTTON_PANTS_ITEM: GameItem = {
  id: COTTON_PANTS_ID,
  name: 'Cotton City Trousers',
  nameAr: 'بنطال قطني عملي',
  rarity: 'Common',
  rarityAr: 'شائع',
  category: 'pants',
  description: 'Sturdy sand-toned cotton trousers.',
  descriptionAr: 'بنطال قطني عملي بلون الحجر الرملي مناسب للمشي الطويل في حارات المدينة.',
  stats: {
    defense: 1,
    weightKg: 0.5,
  },
  specialAbility: null,
  buyPrice: 32,
  sellPrice: 16,
  quantity: 1,
};

export const OLIVE_PANTS_ITEM: GameItem = {
  id: OLIVE_PANTS_ID,
  name: 'Olive Traveler Pants',
  nameAr: 'بنطال الرحالة الزيتوني',
  rarity: 'Rare',
  rarityAr: 'نادر',
  category: 'pants',
  description: 'Reinforced olive cargo trousers.',
  descriptionAr: 'بنطال رحالة زيتوني مقوى عند الركبتين، يتحمل القفز والمراوغة السريعة.',
  stats: {
    defense: 3,
    speedBonusPct: 3,
    weightKg: 0.55,
  },
  specialAbility: null,
  buyPrice: 60,
  sellPrice: 30,
  quantity: 1,
};

export const OBSIDIAN_PANTS_ITEM: GameItem = {
  id: OBSIDIAN_PANTS_ID,
  name: 'Obsidian Guard Trousers',
  nameAr: 'بنطال الحارس الداكن',
  rarity: 'Epic',
  rarityAr: 'ملحمي',
  category: 'pants',
  description: 'Dark basalt-weave reinforced trousers.',
  descriptionAr: 'بنطال داكن محصن بنسيج البازلت المتين لامتصاص صدمات السقوط والقتال.',
  stats: {
    defense: 5,
    speedBonusPct: 4,
    weightKg: 0.65,
  },
  specialAbility: null,
  buyPrice: 105,
  sellPrice: 52,
  quantity: 1,
};

// =========================================================================
// SHOES
// =========================================================================
export const LEATHER_BOOTS_ID_ITEM: GameItem = {
  id: LEATHER_BOOTS_ID,
  name: 'Damascus Leather Boots',
  nameAr: 'حذاء جلدي دمشقي',
  rarity: 'Common',
  rarityAr: 'شائع',
  category: 'shoes',
  description: 'Hand-stitched chestnut leather shoes.',
  descriptionAr: 'حذاء جلدي مصنوع يدوياً في سوق الدباغين، متين ومريح على الحجر المرصوف.',
  stats: {
    defense: 1,
    speedBonusPct: 4,
    weightKg: 0.6,
  },
  specialAbility: null,
  buyPrice: 30,
  sellPrice: 15,
  quantity: 1,
};

export const SWIFT_SHOES_ITEM: GameItem = {
  id: SWIFT_SHOES_ID,
  name: 'Orontes Swift Runners',
  nameAr: 'حذاء العاصي السريع',
  rarity: 'Rare',
  rarityAr: 'نادر',
  category: 'shoes',
  description: 'Lightweight teal-trimmed athletic shoes.',
  descriptionAr: 'حذاء خفيف بنعل مرن يزيد سرعة الحركة والركض في أرجاء المدينة بنسبة 10%.',
  stats: {
    defense: 2,
    speedBonusPct: 10,
    weightKg: 0.4,
  },
  specialAbility: null,
  buyPrice: 68,
  sellPrice: 34,
  quantity: 1,
};

export const CITADEL_GREAVES_ITEM: GameItem = {
  id: CITADEL_GREAVES_ID,
  name: 'Citadel Brass-Trimmed Boots',
  nameAr: 'جزمة القلعة المدرعة',
  rarity: 'Epic',
  rarityAr: 'ملحمي',
  category: 'shoes',
  description: 'Heavy dark boots reinforced with brass plates.',
  descriptionAr: 'جزمة قتالية مقواة بصفائح نحاسية لحماية القدمين وزيادة التوازن والسرعة.',
  stats: {
    defense: 4,
    speedBonusPct: 7,
    weightKg: 0.85,
  },
  specialAbility: null,
  buyPrice: 115,
  sellPrice: 58,
  quantity: 1,
};

// =========================================================================
// FOOD ITEMS
// =========================================================================
export const FALAFEL_ITEM: GameItem = {
  id: FALAFEL_ID,
  name: 'Syrian Falafel & Hummus',
  nameAr: 'صحن فلافل وحمص',
  rarity: 'Common',
  rarityAr: 'شائع',
  category: 'food',
  description: 'Crispy Damascene falafel with tahini and fresh herbs.',
  descriptionAr: 'وجبة شعبية مقرمشة بالحمص والسمسم، تستعيد +22 نقطة صحة فوراً.',
  stats: {
    healHp: 22,
    weightKg: 0.35,
  },
  specialAbility: null,
  buyPrice: 12,
  sellPrice: 6,
  quantity: 1,
};

export const JASMINE_TEA_ITEM: GameItem = {
  id: JASMINE_TEA_ID,
  name: 'Damascus Jasmine Tea',
  nameAr: 'شاي بالياسمين والنعناع',
  rarity: 'Common',
  rarityAr: 'شائع',
  category: 'food',
  description: 'Aromatic hot Syrian tea.',
  descriptionAr: 'كوب دافئ من الشاي الدمشقي المنعش بالياسمين، يستعيد +18 نقطة صحة.',
  stats: {
    healHp: 18,
    weightKg: 0.2,
  },
  specialAbility: null,
  buyPrice: 10,
  sellPrice: 5,
  quantity: 1,
};

export const QAMAR_DRINK_ITEM: GameItem = {
  id: QAMAR_DRINK_ID,
  name: 'Qamar Al-Din Apricot Nectar',
  nameAr: 'شراب قمر الدين المبرد',
  rarity: 'Common',
  rarityAr: 'شائع',
  category: 'food',
  description: 'Chilled Damascus apricot nectar.',
  descriptionAr: 'عصير قمر الدين الغوطي المثلج والمنعش؛ يستعيد +25 نقطة صحة فوراً.',
  stats: {
    healHp: 25,
    weightKg: 0.3,
  },
  specialAbility: null,
  buyPrice: 14,
  sellPrice: 7,
  quantity: 1,
};

export const SHAWARMA_ITEM: GameItem = {
  id: SHAWARMA_ID,
  name: 'Damascene Shawarma Wrap',
  nameAr: 'شاورما دمشقية',
  rarity: 'Common',
  rarityAr: 'شائع',
  category: 'food',
  description: 'Charcoal-roasted Damascus shawarma with garlic sauce.',
  descriptionAr: 'شاورما شامية ساخنة محمصة على الفحم، تستعيد +38 نقطة صحة.',
  stats: {
    healHp: 38,
    weightKg: 0.4,
  },
  specialAbility: null,
  buyPrice: 18,
  sellPrice: 9,
  quantity: 1,
};

export const KUNAFA_ITEM: GameItem = {
  id: KUNAFA_ID,
  name: 'Syrian Cheese Kunafa',
  nameAr: 'كنافة شامية بالجبن والفستق',
  rarity: 'Rare',
  rarityAr: 'نادر',
  category: 'food',
  description: 'Golden pastry soaked in blossom syrup and Aleppo pistachio.',
  descriptionAr: 'حلوى شامية دافئة بالفستق الحلبي وماء الزهر، تستعيد +50 نقطة صحة.',
  stats: {
    healHp: 50,
    weightKg: 0.35,
  },
  specialAbility: null,
  buyPrice: 24,
  sellPrice: 12,
  quantity: 1,
};

export const KEBAB_ITEM: GameItem = {
  id: KEBAB_ID,
  name: 'Aleppo Charcoal Kebab Platter',
  nameAr: 'كباب حلبي مشوي',
  rarity: 'Rare',
  rarityAr: 'نادر',
  category: 'food',
  description: 'Full Aleppo kebab feast with grilled tomatoes and flatbread.',
  descriptionAr: 'وجبة دسمة فاخرة من المطبخ الحلبي تستعيد +70 نقطة صحة.',
  stats: {
    healHp: 70,
    weightKg: 0.6,
  },
  specialAbility: null,
  buyPrice: 32,
  sellPrice: 16,
  quantity: 1,
};

// =========================================================================
// SWORDS & SUPPLIES
// =========================================================================
export const BASIC_SWORD_ITEM: GameItem = {
  id: BASIC_SWORD_ID,
  name: 'Basic Sword',
  nameAr: 'السيف الأساسي',
  rarity: 'Common',
  rarityAr: 'شائع',
  category: 'sword',
  description: 'Plain forged-steel short sword with a cinematic running jump combo.',
  descriptionAr:
    'سيف البداية الفولاذي؛ يمتلك ضربة القفزة السينمائية بالركض نحو الهدف وتوجيه ضربة قاضية من الأعلى.',
  stats: {
    damage: 8,
    attackSpeed: 1.0,
    weightKg: 1.3,
  },
  specialAbility: {
    id: 'jump-combo',
    nameAr: 'قفزة الفولاذ السينمائية',
    descriptionAr: 'انطلاقة ركض سريعة نحو الهدف تتبعها قفزة جوية وضربة سيف قاضية بزاوية سينمائية.',
    cooldownSec: 6,
    damageMultiplier: 2.35,
  },
  buyPrice: 45,
  sellPrice: 25,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const DAMASCUS_SWORD_ITEM: GameItem = {
  id: DAMASCUS_SWORD_ID,
  name: 'Damascus Wave Blade',
  nameAr: 'سيف دمشق المموج',
  rarity: 'Rare',
  rarityAr: 'نادر',
  category: 'sword',
  description: 'Watered Damascus steel blade.',
  descriptionAr:
    'نصل من الفولاذ الدمشقي المموج ذو حدة عالية ومقبض نحاسي، يطلق موجة قاطعة واسعة.',
  stats: {
    damage: 15,
    attackSpeed: 1.15,
    weightKg: 1.2,
  },
  specialAbility: {
    id: 'crescent-wave',
    nameAr: 'شق دمشق القاطع',
    descriptionAr: 'ضربة هلالية عريضة تطلق موجة فولاذية زرقاء تصيب الهدف بضرر مضاعف.',
    cooldownSec: 7,
    damageMultiplier: 2.2,
  },
  buyPrice: 160,
  sellPrice: 95,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const CITADEL_SABRE_ITEM: GameItem = {
  id: CITADEL_SABRE_ID,
  name: 'Aleppo Citadel Sabre',
  nameAr: 'نصل قلعة حلب',
  rarity: 'Epic',
  rarityAr: 'ملحمي',
  category: 'sword',
  description: 'Curved golden-hilted Syrian sabre.',
  descriptionAr:
    'سيف احتفالي مقوس من حديد القلعة بمقبض مذهب؛ يمنح ضربات دورانية عاتية.',
  stats: {
    damage: 22,
    attackSpeed: 1.1,
    weightKg: 1.5,
  },
  specialAbility: {
    id: 'whirlwind',
    nameAr: 'إعصار القلعة',
    descriptionAr: 'دورة قتالية كاملة بزاوية 360 درجة تحيط بالمقاتل وتوجه ضربة عاتية.',
    cooldownSec: 10,
    damageMultiplier: 2.8,
  },
  buyPrice: 280,
  sellPrice: 170,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const BROOKS_SWORD_ITEM: GameItem = {
  id: BROOKS_SWORD_ID,
  name: 'BROOKS SWORD',
  nameAr: 'سيف بروكس',
  rarity: 'Legendary',
  rarityAr: 'أسطوري',
  category: 'sword',
  description:
    'Legendary obsidian-and-ember fire greatsword wreathed in living flames. Deals 500 / 750 / 1100 damage across Levels 1-3 and unleashes the cinematic Brooks Fire Combo.',
  descriptionAr:
    'سيف بروكس الأسطوري المشتعل بنيران بركانية حية وجزيئات لهب متطايرة. يسبب 500 ضرر في المستوى 1، 750 في المستوى 2، و1100 في المستوى 3، ويطلق ضربة بروكس النارية السينمائية.',
  stats: {
    damage: BROOKS_SWORD_DAMAGE_BY_LEVEL[0],
    attackSpeed: 1.25,
    weightKg: 1.4,
  },
  specialAbility: {
    id: 'brooks-fire-combo',
    nameAr: 'ضربة بروكس النارية (Fire Combo)',
    descriptionAr:
      'وقفة تركيز واقتراب للكاميرا نحو النصل المشتعل، تليها قفزة قوية نحو رأس الخصم وطعنة نارية متفجرة.',
    cooldownSec: 8,
    damageMultiplier: 1.5,
  },
  buyPrice: 5000,
  sellPrice: 2500,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 2,
};

export const DESTRUCTION_WAR_MACE_ITEM: GameItem = {
  id: WAR_DESTRUCTION_MACE_ID,
  name: 'DESTRUCTION WAR-MACE',
  nameAr: 'مطرقة التدمير البركانية',
  rarity: 'Legendary',
  rarityAr: 'أسطوري · سلاح زعيم',
  category: 'sword',
  description:
    'Volcanic spiked morning-star war mace dropped by the Boss of Destruction. Delivers crushing molten shockwaves.',
  descriptionAr:
    'صولجان التدمير المسنن الملتهب الخاص بزعيم التدمير. يسبب ضرراً ساحقاً ويطلق انفجاراً بركانياً أرضياً مدمراً.',
  stats: {
    damage: 620,
    attackSpeed: 1.05,
    attackPowerPct: 14,
    weightKg: 2.3,
  },
  specialAbility: {
    id: 'seismic-lava-smash',
    nameAr: 'سحق التدمير البركاني',
    descriptionAr: 'ضربة مسننة ساحقة تفجر موجة حمم نارية حول اللاعب وتطيح بالأعداء.',
    cooldownSec: 8,
    damageMultiplier: 1.75,
  },
  sellPrice: 3200,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const HUNTER_CRIMSON_SCYTHE_ITEM: GameItem = {
  id: WAR_HUNTER_SCYTHE_ID,
  name: 'HUNTER CRIMSON SCYTHE',
  nameAr: 'نصل الصياد القرمزي',
  rarity: 'Legendary',
  rarityAr: 'أسطوري · سلاح زعيم',
  category: 'sword',
  description:
    'Curved crimson-edged assassin scythe dropped by the Hunter Boss. Grants lethal speed and crescent blood-moon slashes.',
  descriptionAr:
    'منجل الصياد القرمزي المنحني الخاص بزعيم الصياد. يمنح سرعة هجوم وحركة فائقة وضربة قمر دموي قاطعة.',
  stats: {
    damage: 580,
    attackSpeed: 1.45,
    speedBonusPct: 12,
    swordDamagePct: 12,
    weightKg: 1.15,
  },
  specialAbility: {
    id: 'crimson-blood-slash',
    nameAr: 'وميض الصياد القرمزي',
    descriptionAr: 'اندفاع خاطف بقطع هلالي مزدوج يمزق الخصوم بضرر قرمزي حاد.',
    cooldownSec: 6.5,
    damageMultiplier: 1.65,
  },
  sellPrice: 3500,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const SOVEREIGN_DARKNESS_BLADE_ITEM: GameItem = {
  id: WAR_DARKNESS_BLADE_ID,
  name: 'SOVEREIGN DARKNESS BLADE',
  nameAr: 'سيف سيادة الظلام',
  rarity: 'Legendary',
  rarityAr: 'أسطوري · سلاح زعيم',
  category: 'sword',
  description:
    'Radiant violet-obsidian sovereign greatsword dropped by the Boss of Darkness. Unleashes abyssal void cleaves.',
  descriptionAr:
    'سيف الظلام الأرجواني المهيب الخاص بزعيم الظلام. يمتلك أعلى ضرر أساسي ويطلق موجة هاوية مظلمة بعيدة المدى.',
  stats: {
    damage: 700,
    attackSpeed: 1.22,
    swordDamagePct: 18,
    specialEnergyPct: 15,
    weightKg: 1.55,
  },
  specialAbility: {
    id: 'abyssal-void-cleave',
    nameAr: 'شفق الظلام القاطع',
    descriptionAr: 'شق طاقة ظلامية أرجوانية يخترق الأعداء ويفجر طاقة الهاوية حولهم.',
    cooldownSec: 8,
    damageMultiplier: 1.85,
  },
  sellPrice: 4200,
  quantity: 1,
  upgradeLevel: 0,
  maxUpgradeLevel: 5,
};

export const ALEPPO_WHETSTONE_ITEM: GameItem = {
  id: ALEPPO_WHETSTONE_ID,
  name: 'Aleppo Whetstone',
  nameAr: 'حجر شحذ حلبي',
  rarity: 'Common',
  rarityAr: 'شائع',
  category: 'material',
  description: 'Fine limestone sharpening stone.',
  descriptionAr:
    'حجر صقل طبيعي من محاجر حلب. استخدمه لزيادة ضرر السيف المجهز بمقدار +2 أو بِعه في السوق.',
  stats: {
    upgradeBonus: 2,
    weightKg: 0.4,
  },
  specialAbility: null,
  buyPrice: 28,
  sellPrice: 15,
  quantity: 2,
};

export const DAMASCUS_SILK_ITEM: GameItem = {
  id: DAMASCUS_SILK_ID,
  name: 'Damascene Silk Thread',
  nameAr: 'خيط حرير دمشقي',
  rarity: 'Rare',
  rarityAr: 'نادر',
  category: 'material',
  description: 'Reinforced Syrian silk spool.',
  descriptionAr:
    'بكرة حرير دمشقي متين. استخدمها لتقوية دفاع السترة المجهزة بمقدار +2 أو بِعها.',
  stats: {
    upgradeBonus: 2,
    weightKg: 0.2,
  },
  specialAbility: null,
  buyPrice: 48,
  sellPrice: 28,
  quantity: 2,
};

export const JASMINE_TONIC_ITEM: GameItem = {
  id: JASMINE_TONIC_ID,
  name: 'Jasmine Healing Tonic',
  nameAr: 'جرعة الياسمين الشافية',
  rarity: 'Common',
  rarityAr: 'شائع',
  category: 'other',
  description: 'Herbal Damascus jasmine elixir.',
  descriptionAr:
    'خلاصة أعشاب وياسمين دمشقي منعشة تستعيد +35 نقطة من الصحة فوراً عند استخدامها.',
  stats: {
    healHp: 35,
    staminaRestore: 0.2,
    weightKg: 0.3,
  },
  specialAbility: null,
  buyPrice: 32,
  sellPrice: 20,
  quantity: 3,
};

export const ITEM_CATALOG: Record<string, GameItem> = {
  [BASIC_HOODIE_ID]: BASIC_HOODIE_ITEM,
  [ALEPPO_HOODIE_ID]: ALEPPO_HOODIE_ITEM,
  [DAMASCUS_ROYAL_HOODIE_ID]: DAMASCUS_ROYAL_HOODIE_ITEM,
  [CITADEL_WARDEN_HOODIE_ID]: CITADEL_WARDEN_HOODIE_ITEM,
  [PRO_HOODIE_ID]: PRO_HOODIE_ITEM,
  [GUARDIAN_HOODIE_ID]: GUARDIAN_HOODIE_ITEM,
  [GUARDIAN_SWORD_ID]: GUARDIAN_SWORD_ITEM,
  [GUARDIAN_CROWN_ID]: GUARDIAN_CROWN_ITEM,
  [GUARDIAN_HUNTER_HOODIE_ID]: GUARDIAN_HUNTER_HOODIE_ITEM,
  [GUARDIAN_SLAYER_SWORD_ID]: GUARDIAN_SLAYER_SWORD_ITEM,
  [LINEN_SHIRT_ID]: LINEN_SHIRT_ITEM,
  [INDIGO_SHIRT_ID]: INDIGO_SHIRT_ITEM,
  [SILK_TUNIC_ID]: SILK_TUNIC_ITEM,
  [COTTON_PANTS_ID]: COTTON_PANTS_ITEM,
  [OLIVE_PANTS_ID]: OLIVE_PANTS_ITEM,
  [OBSIDIAN_PANTS_ID]: OBSIDIAN_PANTS_ITEM,
  [LEATHER_BOOTS_ID]: LEATHER_BOOTS_ID_ITEM,
  [SWIFT_SHOES_ID]: SWIFT_SHOES_ITEM,
  [CITADEL_GREAVES_ID]: CITADEL_GREAVES_ITEM,
  [FALAFEL_ID]: FALAFEL_ITEM,
  [JASMINE_TEA_ID]: JASMINE_TEA_ITEM,
  [QAMAR_DRINK_ID]: QAMAR_DRINK_ITEM,
  [SHAWARMA_ID]: SHAWARMA_ITEM,
  [KUNAFA_ID]: KUNAFA_ITEM,
  [KEBAB_ID]: KEBAB_ITEM,
  [BASIC_SWORD_ID]: BASIC_SWORD_ITEM,
  [DAMASCUS_SWORD_ID]: DAMASCUS_SWORD_ITEM,
  [CITADEL_SABRE_ID]: CITADEL_SABRE_ITEM,
  [BROOKS_SWORD_ID]: BROOKS_SWORD_ITEM,
  [WAR_DESTRUCTION_MACE_ID]: DESTRUCTION_WAR_MACE_ITEM,
  [WAR_HUNTER_SCYTHE_ID]: HUNTER_CRIMSON_SCYTHE_ITEM,
  [WAR_DARKNESS_BLADE_ID]: SOVEREIGN_DARKNESS_BLADE_ITEM,
  [ALEPPO_WHETSTONE_ID]: ALEPPO_WHETSTONE_ITEM,
  [DAMASCUS_SILK_ID]: DAMASCUS_SILK_ITEM,
  [JASMINE_TONIC_ID]: JASMINE_TONIC_ITEM,
};

export const SHOP_INVENTORIES: Record<ShopType, string[]> = {
  food: [
    FALAFEL_ID,
    JASMINE_TEA_ID,
    QAMAR_DRINK_ID,
    SHAWARMA_ID,
    KUNAFA_ID,
    KEBAB_ID,
  ],
  hoodie: [
    PRO_HOODIE_ID,
  ],
  clothing: [
    LINEN_SHIRT_ID,
    INDIGO_SHIRT_ID,
    SILK_TUNIC_ID,
    COTTON_PANTS_ID,
    OLIVE_PANTS_ID,
    OBSIDIAN_PANTS_ID,
    LEATHER_BOOTS_ID,
    SWIFT_SHOES_ID,
    CITADEL_GREAVES_ID,
  ],
  upgrade: [],
  market: [
    JASMINE_TONIC_ID,
    ALEPPO_WHETSTONE_ID,
    DAMASCUS_SILK_ID,
    SHAWARMA_ID,
    QAMAR_DRINK_ID,
    BROOKS_SWORD_ID,
  ],
};

export function getUpgradePreview(item: GameItem): {
  canUpgrade: boolean;
  level: number;
  maxLevel: number;
  cost: number;
  statLabelAr: string;
  currentStat: number;
  nextStat: number;
  bonusPerLevel: number;
} {
  if (item.id === BROOKS_SWORD_ID) {
    const level = Math.max(0, Math.min(2, item.upgradeLevel ?? 0));
    const maxLevel = 2;
    const currentStat = BROOKS_SWORD_DAMAGE_BY_LEVEL[level] ?? BROOKS_SWORD_DAMAGE_BY_LEVEL[0];
    const nextStat =
      level < maxLevel
        ? BROOKS_SWORD_DAMAGE_BY_LEVEL[level + 1]
        : currentStat;
    const bonusPerLevel = nextStat - currentStat;
    const cost = level === 0 ? 1500 : level === 1 ? 2500 : 0;
    return {
      canUpgrade: level < maxLevel,
      level,
      maxLevel,
      cost,
      statLabelAr: 'قوة الضرر',
      currentStat,
      nextStat,
      bonusPerLevel,
    };
  }

  if (item.id === PRO_HOODIE_ID) {
    const level = Math.max(0, Math.min(2, item.upgradeLevel ?? 0));
    const maxLevel = 2;
    const currentStat = item.stats.defense ?? PRO_HOODIE_ITEM.stats.defense ?? 18;
    const bonusPerLevel =
      level === 0 ? 5 : level === 1 ? PRO_HOODIE_SECOND_UPGRADE_CONFIG.defenseDelta : 0;
    const cost =
      level === 0 ? 95 : level === 1 ? PRO_HOODIE_SECOND_UPGRADE_CONFIG.cost : 0;
    return {
      canUpgrade: level < maxLevel,
      level,
      maxLevel,
      cost,
      statLabelAr: 'الدفاع',
      currentStat,
      nextStat: currentStat + bonusPerLevel,
      bonusPerLevel,
    };
  }

  const level = item.upgradeLevel ?? 0;
  const maxLevel = item.maxUpgradeLevel ?? 5;
  if (item.category === 'sword') {
    const current = item.stats.damage ?? 8;
    const bonus = item.rarity === 'Legendary' ? 6 : item.rarity === 'Epic' ? 5 : item.rarity === 'Rare' ? 4 : 3;
    const cost = Math.round((item.rarity === 'Legendary' ? 110 : item.rarity === 'Epic' ? 85 : item.rarity === 'Rare' ? 60 : 40) * (1 + level * 0.55));
    return {
      canUpgrade: level < maxLevel,
      level,
      maxLevel,
      cost,
      statLabelAr: 'قوة الضرر',
      currentStat: current,
      nextStat: current + bonus,
      bonusPerLevel: bonus,
    };
  }
  const current = item.stats.defense ?? 2;
  const bonus = item.rarity === 'Legendary' ? 5 : item.rarity === 'Epic' ? 4 : item.rarity === 'Rare' ? 3 : 2;
  const cost = Math.round((item.rarity === 'Legendary' ? 95 : item.rarity === 'Epic' ? 75 : item.rarity === 'Rare' ? 52 : 35) * (1 + level * 0.5));
  return {
    canUpgrade: level < maxLevel,
    level,
    maxLevel,
    cost,
    statLabelAr: 'الدفاع',
    currentStat: current,
    nextStat: current + bonus,
    bonusPerLevel: bonus,
  };
}

export interface EquipmentMaterialSet {
  hoodieFabric: THREE.MeshStandardMaterial;
  hoodieRib: THREE.MeshStandardMaterial;
  hoodieCord: THREE.MeshStandardMaterial;
  aleppoHoodieFabric: THREE.MeshStandardMaterial;
  aleppoHoodieRib: THREE.MeshStandardMaterial;
  damascusRoyalHoodieFabric: THREE.MeshStandardMaterial;
  damascusRoyalHoodieRib: THREE.MeshStandardMaterial;
  citadelWardenHoodieFabric: THREE.MeshStandardMaterial;
  citadelWardenHoodieRib: THREE.MeshStandardMaterial;
  guardianHoodieFabric: THREE.MeshStandardMaterial;
  guardianHoodieRib: THREE.MeshStandardMaterial;
  guardianHoodieSilver: THREE.MeshStandardMaterial;
  guardianHoodieCyanGlow: THREE.MeshStandardMaterial;
  guardianHunterFabric: THREE.MeshStandardMaterial;
  guardianHunterRib: THREE.MeshStandardMaterial;
  guardianHunterBlueTrim: THREE.MeshStandardMaterial;
  guardianSlayerBladeBlack: THREE.MeshStandardMaterial;
  guardianSlayerSilverEdge: THREE.MeshStandardMaterial;
  guardianSlayerBlueGlow: THREE.MeshStandardMaterial;
  brooksBladeObsidian: THREE.MeshStandardMaterial;
  brooksFireCore: THREE.MeshStandardMaterial;
  brooksFlameOuter: THREE.MeshStandardMaterial;
  brooksGuardCrimson: THREE.MeshStandardMaterial;
  warBossIronMat: THREE.MeshStandardMaterial;
  warBossLavaGlow: THREE.MeshStandardMaterial;
  warBossCrimsonGlow: THREE.MeshStandardMaterial;
  warBossVioletGlow: THREE.MeshStandardMaterial;
  proHoodieFabric: THREE.MeshStandardMaterial;
  proHoodieRib: THREE.MeshStandardMaterial;
  proHoodieFlameTrim: THREE.MeshStandardMaterial;
  proHoodieGoldTrim: THREE.MeshStandardMaterial;
  bladeSteel: THREE.MeshStandardMaterial;
  damascusBladeSteel: THREE.MeshStandardMaterial;
  citadelBladeGold: THREE.MeshStandardMaterial;
  guardianBladeSilver: THREE.MeshStandardMaterial;
  guardSteel: THREE.MeshStandardMaterial;
  guardBrass: THREE.MeshStandardMaterial;
  gripLeather: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function createBlackFleeceTextures(anisotropy: number): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#1d1e21';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 7109;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 14; i++) {
    const y = rand() * size;
    const h = 14 + rand() * 24;
    const g = cCtx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(0, y, size, h);
  }

  const cImg = cCtx.getImageData(0, 0, size, size);
  const bImg = bCtx.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const knit = ((x + y) % 3 === 0 ? 5 : -3) + (rand() - 0.5) * 8;
      cImg.data[idx] = Math.max(12, Math.min(60, cImg.data[idx] + knit));
      cImg.data[idx + 1] = Math.max(12, Math.min(60, cImg.data[idx + 1] + knit));
      cImg.data[idx + 2] = Math.max(14, Math.min(66, cImg.data[idx + 2] + knit + 1));

      const bv = Math.max(0, Math.min(255, 128 + knit * 4));
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(2, 2);
  colorMap.anisotropy = Math.min(8, Math.max(1, anisotropy));
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.anisotropy = Math.min(8, Math.max(1, anisotropy));
  bumpMap.needsUpdate = true;

  return { colorMap, bumpMap };
}

export function createEquipmentMaterials(maxAnisotropy: number): EquipmentMaterialSet {
  const { colorMap, bumpMap } = createBlackFleeceTextures(maxAnisotropy);

  const hoodieFabric = new THREE.MeshStandardMaterial({
    map: colorMap,
    bumpMap,
    bumpScale: 0.018,
    roughness: 0.92,
    metalness: 0.0,
  });

  const hoodieRib = new THREE.MeshStandardMaterial({
    color: 0x16171a,
    bumpMap,
    bumpScale: 0.025,
    roughness: 0.94,
    metalness: 0.0,
  });

  const aleppoHoodieFabric = new THREE.MeshStandardMaterial({
    color: 0x2d3c34,
    bumpMap,
    bumpScale: 0.022,
    roughness: 0.88,
    metalness: 0.02,
  });

  const aleppoHoodieRib = new THREE.MeshStandardMaterial({
    color: 0x1a241f,
    roughness: 0.92,
    metalness: 0.0,
  });

  const damascusRoyalHoodieFabric = new THREE.MeshStandardMaterial({
    color: 0x61262c,
    bumpMap,
    bumpScale: 0.02,
    roughness: 0.84,
    metalness: 0.04,
  });

  const damascusRoyalHoodieRib = new THREE.MeshStandardMaterial({
    color: 0xb68b44,
    roughness: 0.65,
    metalness: 0.25,
  });

  const citadelWardenHoodieFabric = new THREE.MeshStandardMaterial({
    color: 0x2a3342,
    bumpMap,
    bumpScale: 0.024,
    roughness: 0.78,
    metalness: 0.14,
  });

  const citadelWardenHoodieRib = new THREE.MeshStandardMaterial({
    color: 0xd4a359,
    roughness: 0.35,
    metalness: 0.72,
  });

  const guardianHoodieFabric = new THREE.MeshStandardMaterial({
    color: 0x101319,
    map: colorMap,
    bumpMap,
    bumpScale: 0.026,
    roughness: 0.8,
    metalness: 0.12,
  });

  const guardianHoodieRib = new THREE.MeshStandardMaterial({
    color: 0x0b0d12,
    bumpMap,
    bumpScale: 0.03,
    roughness: 0.86,
    metalness: 0.14,
  });

  const guardianHoodieSilver = new THREE.MeshStandardMaterial({
    color: 0xa5b4c7,
    roughness: 0.24,
    metalness: 0.88,
    envMapIntensity: 1.5,
  });

  const guardianHoodieCyanGlow = new THREE.MeshStandardMaterial({
    color: 0x4de8ff,
    emissive: new THREE.Color(0x1bdcff),
    emissiveIntensity: 1.25,
    roughness: 0.2,
    metalness: 0.1,
    toneMapped: false,
  });

  const guardianHunterFabric = new THREE.MeshStandardMaterial({
    color: 0x0e1118,
    map: colorMap,
    bumpMap,
    bumpScale: 0.026,
    roughness: 0.78,
    metalness: 0.14,
  });

  const guardianHunterRib = new THREE.MeshStandardMaterial({
    color: 0x090b10,
    bumpMap,
    bumpScale: 0.03,
    roughness: 0.84,
    metalness: 0.15,
  });

  const guardianHunterBlueTrim = new THREE.MeshStandardMaterial({
    color: 0x45b3ff,
    emissive: new THREE.Color(0x1b8cff),
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.15,
    toneMapped: false,
  });

  const guardianSlayerBladeBlack = new THREE.MeshStandardMaterial({
    color: 0x101520,
    roughness: 0.18,
    metalness: 0.9,
    emissive: new THREE.Color(0x0d3f8f),
    emissiveIntensity: 0.55,
    envMapIntensity: 1.7,
  });

  const guardianSlayerSilverEdge = new THREE.MeshStandardMaterial({
    color: 0xd0dceb,
    roughness: 0.14,
    metalness: 0.95,
    envMapIntensity: 1.85,
  });

  const guardianSlayerBlueGlow = new THREE.MeshStandardMaterial({
    color: 0x62ceff,
    emissive: new THREE.Color(0x1f9bff),
    emissiveIntensity: 1.45,
    roughness: 0.16,
    metalness: 0.12,
    toneMapped: false,
  });

  const brooksBladeObsidian = new THREE.MeshStandardMaterial({
    color: 0x1e1312,
    roughness: 0.2,
    metalness: 0.88,
    emissive: new THREE.Color(0x7a1a05),
    emissiveIntensity: 0.72,
    envMapIntensity: 1.75,
  });

  const brooksFireCore = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    emissive: new THREE.Color(0xff5a0a),
    emissiveIntensity: 2.0,
    roughness: 0.14,
    metalness: 0.08,
    toneMapped: false,
  });

  const brooksFlameOuter = new THREE.MeshStandardMaterial({
    color: 0xff4500,
    emissive: new THREE.Color(0xff2e00),
    emissiveIntensity: 1.75,
    transparent: true,
    opacity: 0.82,
    roughness: 0.25,
    metalness: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });

  const brooksGuardCrimson = new THREE.MeshStandardMaterial({
    color: 0xb8411f,
    emissive: new THREE.Color(0x521204),
    emissiveIntensity: 0.45,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 1.65,
  });

  const proHoodieFabric = new THREE.MeshStandardMaterial({
    color: 0x161214,
    map: colorMap,
    bumpMap,
    bumpScale: 0.026,
    roughness: 0.78,
    metalness: 0.14,
  });

  const proHoodieRib = new THREE.MeshStandardMaterial({
    color: 0x2c140e,
    bumpMap,
    bumpScale: 0.028,
    roughness: 0.84,
    metalness: 0.12,
  });

  const proHoodieFlameTrim = new THREE.MeshStandardMaterial({
    color: 0xff7b29,
    emissive: new THREE.Color(0xff4208),
    emissiveIntensity: 1.4,
    roughness: 0.18,
    metalness: 0.12,
    toneMapped: false,
  });

  const proHoodieGoldTrim = new THREE.MeshStandardMaterial({
    color: 0xffbe55,
    roughness: 0.22,
    metalness: 0.9,
    envMapIntensity: 1.7,
  });

  const hoodieCord = new THREE.MeshStandardMaterial({
    color: 0xd4cbbd,
    roughness: 0.82,
    metalness: 0.02,
  });

  const bladeSteel = new THREE.MeshStandardMaterial({
    color: 0xc9ced4,
    roughness: 0.24,
    metalness: 0.9,
    envMapIntensity: 1.4,
  });

  const damascusBladeSteel = new THREE.MeshStandardMaterial({
    color: 0x9cd2df,
    roughness: 0.16,
    metalness: 0.94,
    envMapIntensity: 1.7,
  });

  const citadelBladeGold = new THREE.MeshStandardMaterial({
    color: 0xf2d18c,
    roughness: 0.18,
    metalness: 0.92,
    envMapIntensity: 1.8,
  });

  const guardianBladeSilver = new THREE.MeshStandardMaterial({
    color: 0x455366,
    roughness: 0.15,
    metalness: 0.95,
    emissive: new THREE.Color(0x0b3a4a),
    emissiveIntensity: 0.45,
    envMapIntensity: 1.8,
  });

  const guardSteel = new THREE.MeshStandardMaterial({
    color: 0x676b70,
    roughness: 0.42,
    metalness: 0.84,
  });

  const guardBrass = new THREE.MeshStandardMaterial({
    color: 0xd4a348,
    roughness: 0.25,
    metalness: 0.9,
  });

  const gripLeather = new THREE.MeshStandardMaterial({
    color: 0x3b271c,
    roughness: 0.72,
    metalness: 0.05,
  });

  const warBossIronMat = new THREE.MeshStandardMaterial({
    color: 0x16171c,
    roughness: 0.34,
    metalness: 0.86,
  });
  const warBossLavaGlow = new THREE.MeshStandardMaterial({
    color: 0xff6a1a,
    emissive: new THREE.Color(0xff4200),
    emissiveIntensity: 1.75,
    roughness: 0.25,
    toneMapped: false,
  });
  const warBossCrimsonGlow = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: new THREE.Color(0xdc2626),
    emissiveIntensity: 1.75,
    roughness: 0.22,
    toneMapped: false,
  });
  const warBossVioletGlow = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: new THREE.Color(0x9333ea),
    emissiveIntensity: 1.9,
    roughness: 0.2,
    toneMapped: false,
  });

  return {
    hoodieFabric,
    hoodieRib,
    hoodieCord,
    aleppoHoodieFabric,
    aleppoHoodieRib,
    damascusRoyalHoodieFabric,
    damascusRoyalHoodieRib,
    citadelWardenHoodieFabric,
    citadelWardenHoodieRib,
    guardianHoodieFabric,
    guardianHoodieRib,
    guardianHoodieSilver,
    guardianHoodieCyanGlow,
    guardianHunterFabric,
    guardianHunterRib,
    guardianHunterBlueTrim,
    guardianSlayerBladeBlack,
    guardianSlayerSilverEdge,
    guardianSlayerBlueGlow,
    brooksBladeObsidian,
    brooksFireCore,
    brooksFlameOuter,
    brooksGuardCrimson,
    warBossIronMat,
    warBossLavaGlow,
    warBossCrimsonGlow,
    warBossVioletGlow,
    proHoodieFabric,
    proHoodieRib,
    proHoodieFlameTrim,
    proHoodieGoldTrim,
    bladeSteel,
    damascusBladeSteel,
    citadelBladeGold,
    guardianBladeSilver,
    guardSteel,
    guardBrass,
    gripLeather,
    dispose: () => {
      colorMap.dispose();
      bumpMap.dispose();
      hoodieFabric.dispose();
      hoodieRib.dispose();
      hoodieCord.dispose();
      aleppoHoodieFabric.dispose();
      aleppoHoodieRib.dispose();
      damascusRoyalHoodieFabric.dispose();
      damascusRoyalHoodieRib.dispose();
      citadelWardenHoodieFabric.dispose();
      citadelWardenHoodieRib.dispose();
      guardianHoodieFabric.dispose();
      guardianHoodieRib.dispose();
      guardianHoodieSilver.dispose();
      guardianHoodieCyanGlow.dispose();
      guardianHunterFabric.dispose();
      guardianHunterRib.dispose();
      guardianHunterBlueTrim.dispose();
      guardianSlayerBladeBlack.dispose();
      guardianSlayerSilverEdge.dispose();
      guardianSlayerBlueGlow.dispose();
      brooksBladeObsidian.dispose();
      brooksFireCore.dispose();
      brooksFlameOuter.dispose();
      brooksGuardCrimson.dispose();
      warBossIronMat.dispose();
      warBossLavaGlow.dispose();
      warBossCrimsonGlow.dispose();
      warBossVioletGlow.dispose();
      proHoodieFabric.dispose();
      proHoodieRib.dispose();
      proHoodieFlameTrim.dispose();
      proHoodieGoldTrim.dispose();
      bladeSteel.dispose();
      damascusBladeSteel.dispose();
      citadelBladeGold.dispose();
      guardianBladeSilver.dispose();
      guardSteel.dispose();
      guardBrass.dispose();
      gripLeather.dispose();
    },
  };
}

export function createSwordModelById(
  swordId: string,
  mats: EquipmentMaterialSet,
  disposables: THREE.BufferGeometry[],
): THREE.Group {
  const reg = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  if (swordId === WAR_DESTRUCTION_MACE_ID) {
    const mace = new THREE.Group();
    const shaft = new THREE.Mesh(
      reg(new THREE.CylinderGeometry(0.018, 0.022, 0.72, 10)),
      mats.warBossIronMat,
    );
    shaft.position.y = 0.28;
    const grip = new THREE.Mesh(
      reg(new THREE.CylinderGeometry(0.021, 0.023, 0.18, 10)),
      mats.gripLeather,
    );
    grip.position.y = 0.0;
    const lavaCore = new THREE.Mesh(
      reg(new THREE.IcosahedronGeometry(0.11, 1)),
      mats.warBossLavaGlow,
    );
    lavaCore.position.y = 0.68;
    const ironCage = new THREE.Mesh(
      reg(new THREE.OctahedronGeometry(0.125, 0)),
      mats.warBossIronMat,
    );
    ironCage.position.y = 0.68;
    mace.add(shaft, grip, lavaCore, ironCage);

    const spikeGeo = reg(new THREE.ConeGeometry(0.026, 0.095, 5));
    const dirs: Array<[number, number, number]> = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
      [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7],
    ];
    const up = new THREE.Vector3(0, 1, 0);
    const dv = new THREE.Vector3();
    for (const [dx, dy, dz] of dirs) {
      const sp = new THREE.Mesh(spikeGeo, mats.warBossIronMat);
      dv.set(dx, dy, dz).normalize();
      sp.position.set(dv.x * 0.12, 0.68 + dv.y * 0.12, dv.z * 0.12);
      sp.quaternion.setFromUnitVectors(up, dv);
      mace.add(sp);
    }
    const lavaLight = new THREE.PointLight(0xff5a18, 1.8, 3.8, 1.8);
    lavaLight.position.set(0, 0.7, 0.04);
    mace.add(lavaLight);
    return mace;
  }

  if (swordId === WAR_HUNTER_SCYTHE_ID) {
    const scythe = new THREE.Group();
    const grip = new THREE.Mesh(
      reg(new THREE.CylinderGeometry(0.017, 0.02, 0.42, 10)),
      mats.warBossIronMat,
    );
    grip.position.y = 0.15;
    const crescentShape = new THREE.Shape();
    crescentShape.moveTo(0, 0);
    crescentShape.quadraticCurveTo(0.08, 0.24, -0.02, 0.56);
    crescentShape.quadraticCurveTo(-0.08, 0.72, -0.22, 0.8);
    crescentShape.quadraticCurveTo(-0.04, 0.64, 0.02, 0.44);
    crescentShape.quadraticCurveTo(0.04, 0.22, -0.025, 0.0);
    crescentShape.closePath();
    const bladeGeo = reg(
      new THREE.ExtrudeGeometry(crescentShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelSize: 0.004,
        bevelThickness: 0.004,
        bevelSegments: 2,
      }),
    );
    bladeGeo.translate(0, 0.24, -0.006);
    const blade = new THREE.Mesh(bladeGeo, mats.warBossIronMat);
    const crimsonEdge = new THREE.Mesh(
      reg(new THREE.TorusGeometry(0.32, 0.011, 6, 18, Math.PI * 0.65)),
      mats.warBossCrimsonGlow,
    );
    crimsonEdge.position.set(-0.24, 0.55, 0);
    crimsonEdge.rotation.z = -Math.PI * 0.18;
    const gem = new THREE.Mesh(
      reg(new THREE.OctahedronGeometry(0.028, 0)),
      mats.warBossCrimsonGlow,
    );
    gem.position.set(0, 0.24, 0);
    scythe.add(grip, blade, crimsonEdge, gem);
    return scythe;
  }

  if (swordId === WAR_DARKNESS_BLADE_ID) {
    const darkSword = new THREE.Group();
    const grip = new THREE.Mesh(
      reg(new THREE.CylinderGeometry(0.016, 0.019, 0.2, 10)),
      mats.gripLeather,
    );
    const pommel = new THREE.Mesh(
      reg(new THREE.OctahedronGeometry(0.032, 0)),
      mats.warBossVioletGlow,
    );
    pommel.position.y = -0.12;
    const guard = new THREE.Mesh(
      reg(new THREE.BoxGeometry(0.24, 0.036, 0.045)),
      mats.warBossIronMat,
    );
    guard.position.y = 0.11;
    const blade = new THREE.Mesh(
      reg(new THREE.BoxGeometry(0.068, 0.84, 0.016)),
      mats.warBossIronMat,
    );
    blade.position.y = 0.55;
    const runeCore = new THREE.Mesh(
      reg(new THREE.BoxGeometry(0.022, 0.78, 0.021)),
      mats.warBossVioletGlow,
    );
    runeCore.position.y = 0.55;
    const tip = new THREE.Mesh(
      reg(new THREE.ConeGeometry(0.044, 0.16, 4)),
      mats.warBossVioletGlow,
    );
    tip.scale.set(0.95, 1, 0.35);
    tip.position.y = 1.04;
    const voidLight = new THREE.PointLight(0xa855f7, 2.0, 4.2, 1.8);
    voidLight.position.set(0, 0.62, 0.05);
    darkSword.add(grip, pommel, guard, blade, runeCore, tip, voidLight);
    return darkSword;
  }

  const isDamascus = swordId === DAMASCUS_SWORD_ID;
  const isCitadel = swordId === CITADEL_SABRE_ID;
  const isGuardian = swordId === GUARDIAN_SWORD_ID;
  const isSlayer = swordId === GUARDIAN_SLAYER_SWORD_ID;
  const isBrooks = swordId === BROOKS_SWORD_ID;

  const bladeMat = isBrooks
    ? mats.brooksBladeObsidian
    : isSlayer
      ? mats.guardianSlayerBladeBlack
      : isGuardian
        ? mats.guardianBladeSilver
        : isCitadel
          ? mats.citadelBladeGold
          : isDamascus
            ? mats.damascusBladeSteel
            : mats.bladeSteel;
  const guardMat = isBrooks
    ? mats.brooksGuardCrimson
    : isSlayer
      ? mats.guardianSlayerSilverEdge
      : isGuardian
        ? mats.guardianHoodieSilver
        : isCitadel || isDamascus
          ? mats.guardBrass
          : mats.guardSteel;

  const sword = new THREE.Group();

  const gripGeo = reg(
    new THREE.CylinderGeometry(
      0.019,
      0.017,
      isGuardian || isSlayer || isBrooks ? 0.22 : 0.19,
      12,
    ),
  );
  const grip = new THREE.Mesh(gripGeo, mats.gripLeather);
  grip.castShadow = true;
  sword.add(grip);

  const ringGeo = reg(new THREE.TorusGeometry(0.0195, 0.0035, 6, 12));
  ringGeo.rotateX(Math.PI / 2);
  for (const ry of [-0.055, 0.0, 0.055]) {
    const ring = new THREE.Mesh(
      ringGeo,
      isBrooks
        ? mats.proHoodieGoldTrim
        : isSlayer
          ? mats.guardianSlayerSilverEdge
          : mats.gripLeather,
    );
    ring.position.y = ry;
    sword.add(ring);
  }

  const pommelCollar = new THREE.Mesh(
    reg(new THREE.CylinderGeometry(0.024, 0.019, 0.022, 10)),
    guardMat,
  );
  pommelCollar.position.y = -0.105;
  sword.add(pommelCollar);

  const pommelGeo = reg(new THREE.OctahedronGeometry(0.028, 1));
  pommelGeo.scale(1.0, 0.78, 0.72);
  const pommel = new THREE.Mesh(
    pommelGeo,
    isBrooks
      ? mats.brooksFireCore
      : isSlayer
        ? mats.guardianSlayerBlueGlow
        : isGuardian
          ? mats.guardianHoodieCyanGlow
          : guardMat,
  );
  pommel.position.y = -0.128;
  pommel.castShadow = true;
  sword.add(pommel);

  const guardW = isBrooks
    ? 0.31
    : isGuardian
      ? 0.3
      : isSlayer
        ? 0.27
        : isCitadel
          ? 0.25
          : isDamascus
            ? 0.23
            : 0.21;
  const guard = new THREE.Mesh(reg(new THREE.BoxGeometry(guardW, 0.026, 0.04)), guardMat);
  guard.position.y = 0.105;
  guard.castShadow = true;
  sword.add(guard);

  const tipCapGeo = reg(new THREE.CylinderGeometry(0.014, 0.014, 0.038, 8));
  tipCapGeo.rotateX(Math.PI / 2);
  const leftCap = new THREE.Mesh(tipCapGeo, guardMat);
  leftCap.position.set(-guardW * 0.5, 0.105, 0);
  const rightCap = new THREE.Mesh(tipCapGeo, guardMat);
  rightCap.position.set(guardW * 0.5, 0.105, 0);
  sword.add(leftCap, rightCap);

  const bladeShape = new THREE.Shape();
  if (isCitadel) {
    bladeShape.moveTo(-0.024, 0);
    bladeShape.quadraticCurveTo(-0.044, 0.42, -0.01, 0.78);
    bladeShape.lineTo(0.018, 0.65);
    bladeShape.quadraticCurveTo(0.016, 0.35, 0.026, 0);
  } else {
    const halfW = isGuardian ? 0.034 : isBrooks ? 0.033 : isSlayer ? 0.03 : 0.024;
    const len = isGuardian ? 0.92 : isBrooks ? 0.9 : isSlayer ? 0.84 : isDamascus ? 0.77 : 0.72;
    const mid = isGuardian ? 0.74 : isBrooks ? 0.7 : isSlayer ? 0.67 : isDamascus ? 0.6 : 0.56;
    bladeShape.moveTo(-halfW, 0);
    bladeShape.lineTo(-halfW * 0.82, mid);
    bladeShape.lineTo(0, len);
    bladeShape.lineTo(halfW * 0.82, mid);
    bladeShape.lineTo(halfW, 0);
  }
  bladeShape.closePath();

  const bladeGeo = reg(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: isGuardian || isBrooks ? 0.011 : isSlayer ? 0.0095 : 0.008,
      bevelEnabled: true,
      bevelThickness: 0.0045,
      bevelSize: 0.0055,
      bevelSegments: 2,
    }),
  );
  bladeGeo.translate(0, 0.115, -0.004);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.castShadow = true;
  blade.receiveShadow = true;
  sword.add(blade);

  const fuller = new THREE.Mesh(
    reg(
      new THREE.BoxGeometry(
        isGuardian || isSlayer || isBrooks ? 0.012 : 0.009,
        isGuardian || isBrooks ? 0.64 : isSlayer ? 0.58 : 0.48,
        0.022,
      ),
    ),
    isBrooks
      ? mats.brooksFireCore
      : isSlayer
        ? mats.guardianSlayerBlueGlow
        : isGuardian
          ? mats.guardianHoodieCyanGlow
          : guardMat,
  );
  fuller.position.set(0, isGuardian || isBrooks ? 0.45 : isSlayer ? 0.42 : 0.38, 0);
  sword.add(fuller);

  if (isBrooks) {
    // Glowing fire cutting edges, winged crimson-gold guard, dynamic flame fins, embers & fire point light
    const fireEdgeGeo = reg(new THREE.BoxGeometry(0.007, 0.69, 0.016));
    const leftFireEdge = new THREE.Mesh(fireEdgeGeo, mats.brooksFireCore);
    leftFireEdge.position.set(-0.032, 0.46, 0);
    const rightFireEdge = new THREE.Mesh(fireEdgeGeo, mats.brooksFireCore);
    rightFireEdge.position.set(0.032, 0.46, 0);

    const guardWingGeo = reg(new THREE.ConeGeometry(0.018, 0.085, 4));
    const leftWing = new THREE.Mesh(guardWingGeo, mats.proHoodieGoldTrim);
    leftWing.position.set(-guardW * 0.48, 0.138, 0);
    leftWing.rotation.z = 0.55;
    const rightWing = new THREE.Mesh(guardWingGeo, mats.proHoodieGoldTrim);
    rightWing.position.set(guardW * 0.48, 0.138, 0);
    rightWing.rotation.z = -0.55;

    const tipFlameGeo = reg(new THREE.ConeGeometry(0.026, 0.22, 5));
    tipFlameGeo.scale(1.0, 1.0, 0.48);
    const tipFlame = new THREE.Mesh(tipFlameGeo, mats.brooksFireCore);
    tipFlame.position.set(0, 0.93, 0);

    const guardCoreGem = new THREE.Mesh(
      reg(new THREE.OctahedronGeometry(0.026, 0)),
      mats.brooksFireCore,
    );
    guardCoreGem.position.set(0, 0.105, 0);

    const flameFinGeo = reg(new THREE.ConeGeometry(0.022, 0.13, 4));
    flameFinGeo.scale(0.85, 1.0, 0.42);
    const flameFins: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const fin = new THREE.Mesh(flameFinGeo, mats.brooksFlameOuter);
      const yPos = 0.2 + i * 0.068;
      fin.position.set(side * 0.036, yPos, (i % 3 - 1) * 0.008);
      fin.rotation.z = side * -0.45;
      fin.userData.baseX = fin.position.x;
      fin.userData.baseY = yPos;
      fin.userData.phase = i * 0.85;
      fin.userData.side = side;
      flameFins.push(fin);
      sword.add(fin);
    }
    flameFins.push(tipFlame);
    tipFlame.userData.baseX = 0;
    tipFlame.userData.baseY = 0.93;
    tipFlame.userData.phase = 0.2;
    tipFlame.userData.side = 0;

    const emberGeo = reg(new THREE.OctahedronGeometry(0.011, 0));
    const embers: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const ember = new THREE.Mesh(emberGeo, mats.brooksFireCore);
      const yPos = 0.22 + i * 0.072;
      const angle = i * 1.15;
      ember.position.set(Math.cos(angle) * 0.055, yPos, Math.sin(angle) * 0.045);
      ember.userData.baseY = yPos;
      ember.userData.angle = angle;
      ember.userData.speed = 1.6 + (i % 4) * 0.45;
      embers.push(ember);
      sword.add(ember);
    }

    const fireLight = new THREE.PointLight(0xff5a18, 2.2, 4.8, 1.8);
    fireLight.position.set(0, 0.56, 0.06);
    sword.add(
      leftFireEdge,
      rightFireEdge,
      leftWing,
      rightWing,
      tipFlame,
      guardCoreGem,
      fireLight,
    );
    sword.userData.brooksFlameFins = flameFins;
    sword.userData.brooksEmbers = embers;
    sword.userData.brooksFireLight = fireLight;
  } else if (isSlayer) {
    // Unique Ultimate Blue Energy Blade: glowing blue energy cutting edges, core runes & silver guard framing
    const energyEdgeGeo = reg(new THREE.BoxGeometry(0.0065, 0.65, 0.015));
    const leftEnergyEdge = new THREE.Mesh(energyEdgeGeo, mats.guardianSlayerBlueGlow);
    leftEnergyEdge.position.set(-0.029, 0.44, 0);
    const rightEnergyEdge = new THREE.Mesh(energyEdgeGeo, mats.guardianSlayerBlueGlow);
    rightEnergyEdge.position.set(0.029, 0.44, 0);

    const tipAuraGeo = reg(new THREE.ConeGeometry(0.022, 0.18, 4));
    tipAuraGeo.scale(1.0, 1.0, 0.42);
    const tipAura = new THREE.Mesh(tipAuraGeo, mats.guardianSlayerBlueGlow);
    tipAura.position.set(0, 0.85, 0);

    const silverRailGeo = reg(new THREE.BoxGeometry(0.005, 0.56, 0.019));
    const leftRail = new THREE.Mesh(silverRailGeo, mats.guardianSlayerSilverEdge);
    leftRail.position.set(-0.018, 0.41, 0);
    const rightRail = new THREE.Mesh(silverRailGeo, mats.guardianSlayerSilverEdge);
    rightRail.position.set(0.018, 0.41, 0);

    const gem = new THREE.Mesh(reg(new THREE.OctahedronGeometry(0.023, 0)), mats.guardianSlayerBlueGlow);
    gem.position.set(0, 0.105, 0);
    sword.add(leftEnergyEdge, rightEnergyEdge, tipAura, leftRail, rightRail, gem);
  } else if (isGuardian) {
    const coreGem = new THREE.Mesh(
      reg(new THREE.OctahedronGeometry(0.022, 0)),
      mats.guardianHoodieCyanGlow,
    );
    coreGem.position.set(0, 0.105, 0);
    sword.add(coreGem);
  }

  return sword;
}

export function createBasicSwordModel(
  mats: EquipmentMaterialSet,
  disposables: THREE.BufferGeometry[],
): THREE.Group {
  return createSwordModelById(BASIC_SWORD_ID, mats, disposables);
}

export function createHoodieDisplayModel(
  hoodieId: string,
  mats: EquipmentMaterialSet,
  disposables: THREE.BufferGeometry[],
): THREE.Group {
  const reg = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  let fabricMat = mats.hoodieFabric;
  let ribMat = mats.hoodieRib;
  if (hoodieId === ALEPPO_HOODIE_ID) {
    fabricMat = mats.aleppoHoodieFabric;
    ribMat = mats.aleppoHoodieRib;
  } else if (hoodieId === DAMASCUS_ROYAL_HOODIE_ID) {
    fabricMat = mats.damascusRoyalHoodieFabric;
    ribMat = mats.damascusRoyalHoodieRib;
  } else if (hoodieId === CITADEL_WARDEN_HOODIE_ID) {
    fabricMat = mats.citadelWardenHoodieFabric;
    ribMat = mats.citadelWardenHoodieRib;
  } else if (hoodieId === GUARDIAN_HOODIE_ID) {
    fabricMat = mats.guardianHoodieFabric;
    ribMat = mats.guardianHoodieRib;
  } else if (hoodieId === GUARDIAN_HUNTER_HOODIE_ID) {
    fabricMat = mats.guardianHunterFabric;
    ribMat = mats.guardianHunterRib;
  } else if (hoodieId === PRO_HOODIE_ID) {
    fabricMat = mats.proHoodieFabric;
    ribMat = mats.proHoodieRib;
  }

  const hoodie = new THREE.Group();

  const torsoGeo = reg(new THREE.CylinderGeometry(0.185, 0.165, 0.48, 18));
  torsoGeo.scale(1.18, 1, 0.72);
  const torso = new THREE.Mesh(torsoGeo, fabricMat);
  torso.position.y = 0.28;
  torso.castShadow = true;
  hoodie.add(torso);

  const foldGeo = reg(new THREE.TorusGeometry(0.172, 0.014, 8, 20));
  foldGeo.rotateX(Math.PI / 2);
  foldGeo.scale(1.15, 0.72, 1);
  for (const fy of [0.16, 0.27, 0.39]) {
    const fold = new THREE.Mesh(foldGeo, fabricMat);
    fold.position.y = fy;
    fold.rotation.z = (fy - 0.27) * 0.18;
    hoodie.add(fold);
  }

  const hemGeo = reg(new THREE.CylinderGeometry(0.168, 0.162, 0.065, 18));
  hemGeo.scale(1.18, 1, 0.72);
  const hem = new THREE.Mesh(hemGeo, ribMat);
  hem.position.y = 0.055;
  hoodie.add(hem);

  const pocketGeo = reg(new THREE.BoxGeometry(0.24, 0.145, 0.04));
  const pocket = new THREE.Mesh(pocketGeo, fabricMat);
  pocket.position.set(0, 0.17, 0.125);
  pocket.castShadow = true;
  hoodie.add(pocket);

  const shoulderGeo = reg(new THREE.CapsuleGeometry(0.068, 0.31, 6, 12));
  shoulderGeo.rotateZ(Math.PI / 2);
  const shoulders = new THREE.Mesh(shoulderGeo, fabricMat);
  shoulders.position.set(0, 0.49, 0);
  shoulders.castShadow = true;
  hoodie.add(shoulders);

  const collarGeo = reg(new THREE.TorusGeometry(0.095, 0.028, 10, 18));
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, fabricMat);
  collar.position.set(0, 0.545, -0.01);
  hoodie.add(collar);

  const hoodBackGeo = reg(
    new THREE.SphereGeometry(0.135, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
  );
  hoodBackGeo.scale(0.95, 1.0, 1.18);
  const hoodBack = new THREE.Mesh(hoodBackGeo, fabricMat);
  hoodBack.position.set(0, 0.56, -0.075);
  hoodBack.rotation.x = -0.82;
  hoodBack.castShadow = true;
  hoodie.add(hoodBack);

  const cordGeo = reg(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 6));
  const cordL = new THREE.Mesh(cordGeo, mats.hoodieCord);
  cordL.position.set(0.036, 0.44, 0.128);
  cordL.rotation.z = -0.06;
  const cordR = new THREE.Mesh(cordGeo, mats.hoodieCord);
  cordR.position.set(-0.036, 0.44, 0.128);
  cordR.rotation.z = 0.06;
  hoodie.add(cordL, cordR);

  const sleeveGeo = reg(new THREE.CylinderGeometry(0.058, 0.044, 0.42, 12));
  const cuffGeo = reg(new THREE.CylinderGeometry(0.045, 0.039, 0.055, 12));
  for (const side of [-1, 1] as const) {
    const sleeveGroup = new THREE.Group();
    sleeveGroup.position.set(side * 0.22, 0.48, 0);
    sleeveGroup.rotation.z = side * 0.24;
    const sleeve = new THREE.Mesh(sleeveGeo, fabricMat);
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(cuffGeo, ribMat);
    cuff.position.y = -0.42;
    sleeveGroup.add(sleeve, cuff);
    hoodie.add(sleeveGroup);
  }

  if (hoodieId === GUARDIAN_HUNTER_HOODIE_ID) {
    const zip = new THREE.Mesh(
      reg(new THREE.BoxGeometry(0.014, 0.42, 0.016)),
      mats.guardianHoodieSilver,
    );
    zip.position.set(0, 0.28, 0.14);
    hoodie.add(zip);

    for (const sx of [-1, 1]) {
      const clasp = new THREE.Mesh(
        reg(new THREE.BoxGeometry(0.022, 0.016, 0.016)),
        mats.guardianHoodieSilver,
      );
      clasp.position.set(sx * 0.068, 0.48, 0.125);
      hoodie.add(clasp);
    }

    const chestBadge = new THREE.Mesh(
      reg(new THREE.OctahedronGeometry(0.032, 0)),
      mats.guardianHunterBlueTrim,
    );
    chestBadge.scale.set(0.9, 1.25, 0.3);
    chestBadge.position.set(0.082, 0.36, 0.135);
    hoodie.add(chestBadge);

    const shoulderBand = new THREE.Mesh(
      reg(new THREE.BoxGeometry(0.42, 0.016, 0.026)),
      mats.guardianHunterBlueTrim,
    );
    shoulderBand.position.set(0, 0.52, 0);
    hoodie.add(shoulderBand);

    const backRing = new THREE.Mesh(
      reg(new THREE.TorusGeometry(0.056, 0.006, 6, 16)),
      mats.guardianHunterBlueTrim,
    );
    backRing.position.set(0, 0.34, -0.14);
    hoodie.add(backRing);

    const backDiamond = new THREE.Mesh(
      reg(new THREE.OctahedronGeometry(0.032, 0)),
      mats.guardianHunterBlueTrim,
    );
    backDiamond.scale.set(0.85, 1.3, 0.3);
    backDiamond.position.set(0, 0.34, -0.142);
    hoodie.add(backDiamond);
  } else if (hoodieId === PRO_HOODIE_ID) {
    const zip = new THREE.Mesh(
      reg(new THREE.BoxGeometry(0.014, 0.42, 0.016)),
      mats.proHoodieGoldTrim,
    );
    zip.position.set(0, 0.28, 0.14);
    hoodie.add(zip);

    const chestBadge = new THREE.Mesh(
      reg(new THREE.OctahedronGeometry(0.036, 0)),
      mats.proHoodieFlameTrim,
    );
    chestBadge.scale.set(0.95, 1.3, 0.32);
    chestBadge.position.set(0.082, 0.36, 0.136);
    hoodie.add(chestBadge);

    const shoulderBand = new THREE.Mesh(
      reg(new THREE.BoxGeometry(0.43, 0.018, 0.028)),
      mats.proHoodieFlameTrim,
    );
    shoulderBand.position.set(0, 0.52, 0);
    hoodie.add(shoulderBand);

    const backRing = new THREE.Mesh(
      reg(new THREE.TorusGeometry(0.06, 0.007, 6, 16)),
      mats.proHoodieFlameTrim,
    );
    backRing.position.set(0, 0.34, -0.14);
    hoodie.add(backRing);
  }

  return hoodie;
}

export function createBasicHoodieDisplayModel(
  mats: EquipmentMaterialSet,
  disposables: THREE.BufferGeometry[],
): THREE.Group {
  return createHoodieDisplayModel(BASIC_HOODIE_ID, mats, disposables);
}
