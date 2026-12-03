import * as THREE from 'three';
import { NpcDialogueData, ShopType, TimeOfDay } from '../types/game';
import { CollisionWorld } from './physics';
import { ProceduralTextureSet } from './textures';

type NpcAiState = 'walk' | 'idle' | 'sit' | 'chat' | 'react' | 'defeated';
export type EnemyAiState =
  | 'patrol'
  | 'chase'
  | 'windup'
  | 'attack'
  | 'guard'
  | 'dodge'
  | 'stagger'
  | 'return'
  | 'defeated';
export type EnemyAttackPattern = 'quick' | 'heavy' | 'lunge';
type BrowMood = 'neutral' | 'friendly' | 'alert' | 'annoyed';

export interface NpcShopkeeperSpec {
  npcId: string;
  nameAr: string;
  shopType: ShopType;
  buildingNameAr: string;
  position: THREE.Vector3;
  facingYaw: number;
}

export interface NpcPlayerContext {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  speed: number;
  isSprinting: boolean;
  hasSword: boolean;
  isAttacking: boolean;
  insideBuildingId: string | null;
  timeOfDay: TimeOfDay;
}

interface NpcAppearance {
  skinHex: number;
  shirtHex: number;
  pantsHex: number;
  headwear: 'hair' | 'keffiyeh' | 'hijab' | 'cap';
  headwearHex: number;
  irisHex?: number;
  hasBeard?: boolean;
  isFemale?: boolean;
}

interface NpcWaypoint {
  x: number;
  z: number;
  action?: 'walk' | 'idle' | 'sit';
  sitYaw?: number;
}

export interface AvoidCircle {
  x: number;
  z: number;
  y?: number;
  radius: number;
  id?: string;
}

export interface NpcActor {
  id: string;
  nameAr: string;
  roleAr: string;
  districtAr: string;
  isShopkeeper: boolean;
  protected: boolean;
  shopType?: ShopType;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  leftUpperLid: THREE.Mesh;
  rightUpperLid: THREE.Mesh;
  mouthGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  position: THREE.Vector3;
  spawnPos: THREE.Vector3;
  yaw: number;
  headYaw: number;
  headPitch: number;
  browMood: BrowMood;
  blinkTimer: number;
  blinkProgress: number;
  hp: number;
  maxHp: number;
  state: NpcAiState;
  stateTimer: number;
  respawnTimer: number;
  defeatHandled: boolean;
  hitFlashTimer: number;
  walkPhase: number;
  speed: number;
  waypoints: NpcWaypoint[];
  wpIndex: number;
  navPath: Array<{ x: number; z: number }>;
  navIndex: number;
  navTimer: number;
  navGoalX: number;
  navGoalZ: number;
  steerBias: 1 | -1;
  stuckTimer: number;
  lastProgressX: number;
  lastProgressZ: number;
  chatCooldown: number;
  chatPartnerId: string | null;
  awarenessCooldown: number;
  bumpCooldown: number;
  bumpCount: number;
  greetWaveTimer: number;
  knockVelX: number;
  knockVelZ: number;
  bumpTiltX: number;
  bumpTiltZ: number;
  speechText: string | null;
  speechTimer: number;
  dialogueLines: string[];
  shirtMat: THREE.MeshStandardMaterial;
  aiSkipAccum?: number;
}

export interface EnemyActor {
  id: string;
  nameAr: string;
  roleAr: string;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  leftUpperLid: THREE.Mesh;
  rightUpperLid: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shieldMesh: THREE.Mesh;
  position: THREE.Vector3;
  spawnPos: THREE.Vector3;
  patrolPoints: THREE.Vector2[];
  patrolIndex: number;
  navPath: Array<{ x: number; z: number }>;
  navIndex: number;
  navTimer: number;
  navGoalX: number;
  navGoalZ: number;
  steerBias: 1 | -1;
  stuckTimer: number;
  lastProgressX: number;
  lastProgressZ: number;
  yaw: number;
  headYaw: number;
  headPitch: number;
  blinkTimer: number;
  blinkProgress: number;
  hp: number;
  maxHp: number;
  baseDamage: number;
  rewardCoins: number;
  speed: number;
  state: EnemyAiState;
  stateTimer: number;
  attackCooldown: number;
  attackPattern: EnemyAttackPattern;
  attackHitDone: boolean;
  dodgeDirX: number;
  dodgeDirZ: number;
  circleDir: 1 | -1;
  knockVelX: number;
  knockVelZ: number;
  bumpTiltX: number;
  bumpTiltZ: number;
  bumpCooldown: number;
  hitFlashTimer: number;
  respawnTimer: number;
  defeatAnimTimer: number;
  defeatReadyEmitted: boolean;
  walkPhase: number;
  speechText: string | null;
  speechTimer: number;
  armorMat: THREE.MeshStandardMaterial;
  aiSkipAccum?: number;
}

interface CivilianPreset {
  id: string;
  nameAr: string;
  roleAr: string;
  districtAr: string;
  appearance: NpcAppearance;
  speed: number;
  waypoints: NpcWaypoint[];
  dialogueLines: string[];
}

interface EnemyPreset {
  id: string;
  nameAr: string;
  roleAr: string;
  armorHex: number;
  pantsHex: number;
  maxHp: number;
  baseDamage: number;
  rewardCoins: number;
  speed: number;
  patrolPoints: Array<{ x: number; z: number }>;
}

const CIVILIAN_PRESETS: CivilianPreset[] = [
  {
    id: 'civ-damascus-1',
    nameAr: 'أبو محمود',
    roleAr: 'حرفي نحاس متقاعد',
    districtAr: 'ساحة الياسمين',
    appearance: {
      skinHex: 0xc59775,
      shirtHex: 0xd9cdb8,
      pantsHex: 0x33302c,
      headwear: 'keffiyeh',
      headwearHex: 0xf0e9dc,
      irisHex: 0x3a2618,
      hasBeard: true,
    },
    speed: 1.55,
    waypoints: [
      { x: -7, z: 16, action: 'walk' },
      { x: -7.45, z: 8, action: 'sit', sitYaw: Math.PI / 2 },
      { x: -6, z: 2, action: 'idle' },
      { x: -12, z: 16, action: 'walk' },
    ],
    dialogueLines: [
      'صباح الخير يا بني، ساحة الياسمين تزداد جمالاً ونشاطاً كل يوم.',
      'تذوّق الفلافل من مطعم الياسمين قبل أن تكمل جولتك!',
      'المعالم والمتاجر أصبحت متقاربة ومريحة للتنقل في أرجاء المدينة.',
    ],
  },
  {
    id: 'civ-damascus-2',
    nameAr: 'أمينة الدمشقية',
    roleAr: 'بائعة ورد الياسمين',
    districtAr: 'باب السلام',
    appearance: {
      skinHex: 0xd1a586,
      shirtHex: 0x345e5b,
      pantsHex: 0x262422,
      headwear: 'hijab',
      headwearHex: 0xe6d4b3,
      irisHex: 0x453020,
      isFemale: true,
    },
    speed: 1.6,
    waypoints: [
      { x: 6, z: 4, action: 'walk' },
      { x: 7.45, z: 8, action: 'sit', sitYaw: -Math.PI / 2 },
      { x: 11, z: 15, action: 'idle' },
      { x: 10, z: 24, action: 'walk' },
    ],
    dialogueLines: [
      'رائحة الياسمين والنارنج تملأ الساحة عند الصباح.',
      'احذر من المبارزين المتمردين عند أطراف الساحة والقلعة، وجرّب قفزتك القتالية!',
      'حافظ على سلامة أهل المدينة، فإيذاء المدنيين يفرض عليك غرامة 200 د.س.',
    ],
  },
  {
    id: 'civ-damascus-3',
    nameAr: 'يوسف الحلبي',
    roleAr: 'مسافر وتاجر أقمشة',
    districtAr: 'سوق الحرير',
    appearance: {
      skinHex: 0xc29372,
      shirtHex: 0x2a4563,
      pantsHex: 0x2a2928,
      headwear: 'hair',
      headwearHex: 0x1d1713,
      irisHex: 0x34422a,
      hasBeard: true,
    },
    speed: 1.75,
    waypoints: [
      { x: -24, z: 14, action: 'walk' },
      { x: -38, z: 14, action: 'idle' },
      { x: -56, z: 14, action: 'walk' },
      { x: -21, z: 22, action: 'idle' },
    ],
    dialogueLines: [
      'سوق الحرير يعجّ بالألوان والأقمشة، وبوتيك الشام قريب من مخرجه.',
      'جئت من حلب بأجود أنواع القطن والكتان لدار السترات.',
      'الحذر واجب حين تحمل السيف داخل الأسواق المزدحمة.',
    ],
  },
  {
    id: 'civ-souq-2',
    nameAr: 'ندى الشامية',
    roleAr: 'مصممة أزياء',
    districtAr: 'سوق الحرير',
    appearance: {
      skinHex: 0xd4aa8c,
      shirtHex: 0x873f33,
      pantsHex: 0x242220,
      headwear: 'hijab',
      headwearHex: 0xf2e8d5,
      irisHex: 0x2e211a,
      isFemale: true,
    },
    speed: 1.65,
    waypoints: [
      { x: -21, z: 23, action: 'idle' },
      { x: -26, z: 14, action: 'walk' },
      { x: -46, z: 14, action: 'idle' },
      { x: -21, z: 14, action: 'walk' },
    ],
    dialogueLines: [
      'التنسيق بين القميص والبنطال والحذاء يظهر أناقتك الحقيقية في المدينة.',
      'السيدة سلمى في بوتيك الشام تملك أجمل الأقمشة الدمشقية.',
    ],
  },
  {
    id: 'civ-alley-1',
    nameAr: 'عماد الدين',
    roleAr: 'طالب علم',
    districtAr: 'حارات دمشق القديمة',
    appearance: {
      skinHex: 0xc99c7c,
      shirtHex: 0x5c6848,
      pantsHex: 0x2d2b28,
      headwear: 'hair',
      headwearHex: 0x221b16,
      irisHex: 0x3b2a1d,
    },
    speed: 1.7,
    waypoints: [
      { x: 0, z: 36, action: 'walk' },
      { x: 0, z: 54, action: 'idle' },
      { x: 5.5, z: 42, action: 'walk' },
      { x: 0, z: 30, action: 'walk' },
    ],
    dialogueLines: [
      'تحت هذه القناطر الحجرية تحسّ ببرودة الحجر الأبلق حتى في عز الظهيرة.',
      'البيوت الدمشقية الملوّنة تمنح الحارة دفئاً خاصاً.',
    ],
  },
  {
    id: 'civ-alley-2',
    nameAr: 'سعاد المهايني',
    roleAr: 'ساكنة الحي القديم',
    districtAr: 'حارات دمشق القديمة',
    appearance: {
      skinHex: 0xd0a382,
      shirtHex: 0x73526e,
      pantsHex: 0x282524,
      headwear: 'hijab',
      headwearHex: 0xd9cbb2,
      irisHex: 0x423322,
      isFemale: true,
    },
    speed: 1.5,
    waypoints: [
      { x: -4, z: 40, action: 'walk' },
      { x: 4, z: 42, action: 'idle' },
      { x: -2, z: 56, action: 'walk' },
      { x: 0, z: 24.05, action: 'sit', sitYaw: 0 },
    ],
    dialogueLines: [
      'أهل الحارة يعرفون بعضهم جميعاً، والاحترام المتبادل هو أساس العيش هنا.',
      'دارك الدمشقية تقع شرقي الساحة، يمكنك الاستراحة فيها متى شئت.',
    ],
  },
  {
    id: 'civ-mosque-1',
    nameAr: 'الشيخ عدنان',
    roleAr: 'مؤرخ معماري',
    districtAr: 'رحبة جامع النور',
    appearance: {
      skinHex: 0xc09270,
      shirtHex: 0xded4c3,
      pantsHex: 0x3b352f,
      headwear: 'keffiyeh',
      headwearHex: 0xf4efe4,
      irisHex: 0x2f2117,
      hasBeard: true,
    },
    speed: 1.45,
    waypoints: [
      { x: 24, z: 10, action: 'walk' },
      { x: 25, z: 18, action: 'idle' },
      { x: 25, z: 2, action: 'walk' },
      { x: 22, z: 12, action: 'idle' },
    ],
    dialogueLines: [
      'انظر إلى المئذنة المثمنة والقبة النحاسية، إنّها تجمع بين روح دمشق وحلب.',
      'ورشة الأسطى طارق تقع شمال غرب الرحبة لتطوير معداتك.',
    ],
  },
  {
    id: 'civ-hama-1',
    nameAr: 'رامي الحموي',
    roleAr: 'مهندس نواعير',
    districtAr: 'ضفاف العاصي',
    appearance: {
      skinHex: 0xc79876,
      shirtHex: 0x8f4a2e,
      pantsHex: 0x2c2b29,
      headwear: 'cap',
      headwearHex: 0x26292e,
      irisHex: 0x3c2e1f,
    },
    speed: 1.65,
    waypoints: [
      { x: 53.5, z: 18, action: 'walk' },
      { x: 53.5, z: -12, action: 'idle' },
      { x: 62, z: 26, action: 'walk' },
      { x: 79, z: 6.02, action: 'sit', sitYaw: 0 },
    ],
    dialogueLines: [
      'هدير النواعير التوأم لا يتوقف؛ ترفع الماء من النهر إلى القنوات منذ قرون.',
      'تفضل بالجلوس في شرفة الشاي بالضفة الشرقية، وانتبه للمتسول المسلح شمال الحديقة.',
    ],
  },
  {
    id: 'civ-hama-2',
    nameAr: 'ليلى العاصي',
    roleAr: 'رسامة مناظر طبيعية',
    districtAr: 'حدائق حماة',
    appearance: {
      skinHex: 0xd6ab8b,
      shirtHex: 0x456b78,
      pantsHex: 0x2c2927,
      headwear: 'hair',
      headwearHex: 0x2b1d15,
      irisHex: 0x394b34,
      isFemale: true,
    },
    speed: 1.55,
    waypoints: [
      { x: 75, z: 24, action: 'walk' },
      { x: 73.8, z: 15, action: 'idle' },
      { x: 80.5, z: 18, action: 'walk' },
      { x: 79, z: 9.98, action: 'sit', sitYaw: Math.PI },
    ],
    dialogueLines: [
      'تناسق الحجر الأبيض مع الأزرق الهادئ والزيتون عند النهر لوحة فنية متكاملة.',
      'يمكنك تبديل وقت اليوم من الأعلى لتشاهد الألوان تتغير على صفحة النهر.',
    ],
  },
  {
    id: 'civ-modern-1',
    nameAr: 'الدكتور فادي',
    roleAr: 'أستاذ جامعي',
    districtAr: 'جادة الجلاء الحديثة',
    appearance: {
      skinHex: 0xc99c7c,
      shirtHex: 0x3b4859,
      pantsHex: 0x1e2024,
      headwear: 'hair',
      headwearHex: 0x241e1a,
      irisHex: 0x38281d,
      hasBeard: true,
    },
    speed: 1.8,
    waypoints: [
      { x: -12, z: -25, action: 'walk' },
      { x: -14, z: -40, action: 'idle' },
      { x: -12, z: -56, action: 'walk' },
      { x: 0, z: -36, action: 'idle' },
    ],
    dialogueLines: [
      'خان العاصي للتجارة والمهمات أمامك مباشرة، تفقد لوحة المهمات لربح النقود!',
      'أحذية العاصي السريعة تمنحك خطوة أسرع في الجادة الحديثة.',
    ],
  },
  {
    id: 'civ-modern-2',
    nameAr: 'مريم الجلاء',
    roleAr: 'صحفية ثقافية',
    districtAr: 'ساحة الجلاء الحديثة',
    appearance: {
      skinHex: 0xd4aa8c,
      shirtHex: 0xa66346,
      pantsHex: 0x222326,
      headwear: 'hair',
      headwearHex: 0x362218,
      irisHex: 0x4f3521,
      isFemale: true,
    },
    speed: 1.75,
    waypoints: [
      { x: 19.5, z: -39.5, action: 'walk' },
      { x: 30.5, z: -39.5, action: 'idle' },
      { x: 30.5, z: -52.5, action: 'walk' },
      { x: 19.5, z: -52.5, action: 'walk' },
    ],
    dialogueLines: [
      'تجمع هذه الساحة بين الواجهات الزجاجية العصرية واللون الدمشقي الدافئ.',
      'هل صعدت منحدر قلعة حلب في الجهة الشمالية الغربية؟ هناك فارس قوي يحرسها!',
    ],
  },
  {
    id: 'civ-modern-3',
    nameAr: 'طلال النوري',
    roleAr: 'مرشد سياحي',
    districtAr: 'باب السلام الشمالي',
    appearance: {
      skinHex: 0xc29270,
      shirtHex: 0x2d5e48,
      pantsHex: 0x252524,
      headwear: 'cap',
      headwearHex: 0x423326,
      irisHex: 0x332419,
    },
    speed: 1.7,
    waypoints: [
      { x: 0, z: -16, action: 'walk' },
      { x: -8, z: -26, action: 'idle' },
      { x: 8, z: -26, action: 'walk' },
      { x: 0, z: -4, action: 'idle' },
    ],
    dialogueLines: [
      'أهلاً بك في بوابة باب السلام! هنا يلتقي التاريخ بالحداثة.',
      'زر ورشة الأسطى طارق إلى الشرق لتطوير سيفك أو سترتك.',
    ],
  },
  {
    id: 'civ-citadel-1',
    nameAr: 'حازم الحلبي',
    roleAr: 'مؤرخ في قلعة حلب',
    districtAr: 'قلعة حلب',
    appearance: {
      skinHex: 0xc49574,
      shirtHex: 0x474540,
      pantsHex: 0x21201f,
      headwear: 'keffiyeh',
      headwearHex: 0xc9b99c,
      irisHex: 0x3d2a1a,
      hasBeard: true,
    },
    speed: 1.6,
    waypoints: [
      { x: -66, z: -42, action: 'idle' },
      { x: -62, z: -56, action: 'walk' },
      { x: -55, z: -55, action: 'idle' },
      { x: -55, z: -43, action: 'walk' },
    ],
    dialogueLines: [
      'أحسنت بصعود المنحدر الملكي إلى قلعة حلب الشامخة!',
      'احذر من الفارس المسلح في القلعة، مواجهته تمنحك 60 د.س عند الفوز!',
    ],
  },
  {
    id: 'civ-plaza-4',
    nameAr: 'زينب القصار',
    roleAr: 'متسوقة',
    districtAr: 'ساحة الياسمين',
    appearance: {
      skinHex: 0xd1a586,
      shirtHex: 0xc2904c,
      pantsHex: 0x282726,
      headwear: 'hijab',
      headwearHex: 0x33404d,
      irisHex: 0x2f231b,
      isFemale: true,
    },
    speed: 1.55,
    waypoints: [
      { x: -12, z: 24, action: 'walk' },
      { x: 12, z: 24, action: 'idle' },
      { x: 13, z: 14, action: 'walk' },
      { x: -15, z: 12, action: 'idle' },
    ],
    dialogueLines: [
      'الركض في المدينة مريح الآن بلا حدود، استمتع باستكشاف كل زاوية!',
      'كل متجر في المدينة له اختصاصه، من الملابس إلى تطوير المعدات.',
    ],
  },
];

const ENEMY_PRESETS: EnemyPreset[] = [
  {
    id: 'enemy-bab-1',
    nameAr: 'مبارز باب السلام',
    roleAr: 'مقاتل خصم',
    armorHex: 0x6e2420,
    pantsHex: 0x1e1d20,
    maxHp: 90,
    baseDamage: 11,
    rewardCoins: 40,
    speed: 3.4,
    patrolPoints: [
      { x: 18, z: 4 },
      { x: 18, z: 20 },
    ],
  },
  {
    id: 'enemy-modern-1',
    nameAr: 'حارس الجادة المتمرد',
    roleAr: 'مقاتل خصم',
    armorHex: 0x382848,
    pantsHex: 0x1b1c22,
    maxHp: 110,
    baseDamage: 13,
    rewardCoins: 45,
    speed: 3.65,
    patrolPoints: [
      { x: -33, z: -25 },
      { x: -33, z: -48 },
    ],
  },
  {
    id: 'enemy-citadel-1',
    nameAr: 'فارس قلعة حلب',
    roleAr: 'قائد خصوم القلعة',
    armorHex: 0x2c3442,
    pantsHex: 0x17181c,
    maxHp: 135,
    baseDamage: 16,
    rewardCoins: 60,
    speed: 3.85,
    patrolPoints: [
      { x: -55, z: -43 },
      { x: -67, z: -56 },
    ],
  },
  {
    id: 'enemy-hama-1',
    nameAr: 'قطّاع ضفة العاصي',
    roleAr: 'مقاتل خصم',
    armorHex: 0x5c361e,
    pantsHex: 0x1f1e1c,
    maxHp: 100,
    baseDamage: 12,
    rewardCoins: 45,
    speed: 3.5,
    patrolPoints: [
      { x: 78, z: -6 },
      { x: 78, z: -24 },
    ],
  },
];

const SHOPKEEPER_DIALOGUE: Record<ShopType, { roleAr: string; greetingAr: string; linesAr: string[] }> = {
  food: {
    roleAr: 'صاحب مطعم الياسمين الدمشقي',
    greetingAr: 'أهلاً ومرحباً! رائحة الكباب والفلافل الطازجة تنتظرك.',
    linesAr: [
      'أطباقنا تعيد لك صحتك بالكامل أثناء التجوال والقتال.',
      'يمكنك حفظ الطعام في حقيبتك وتناوله في أي وقت تشاء.',
    ],
  },
  hoodie: {
    roleAr: 'مصمم دار السترات الحلبية',
    greetingAr: 'أهلاً بك في دار السترات الحلبية، حيث تنتظرك سترة هودي برو الأسطورية.',
    linesAr: [
      'هودي برو تمنحك +600 صحة، +20% سرعة، و+20% ضرراً إضافياً لجميع السيوف.',
      'يمكنك أيضاً ترقيتها لاحقاً في ورشة الصقل والتطوير.',
    ],
  },
  clothing: {
    roleAr: 'صاحبة بوتيك الشام للأزياء',
    greetingAr: 'نورت بوتيك الشام! لدينا قمصان وسراويل وأحذية تليق بأبطال المدينة.',
    linesAr: [
      'تم تصميم كل قطعة لتندمج مع بقية ملابسك دون أي تداخل.',
      'بعض الأحذية والقمصان تزيد من سرعتك وخفة حركتك.',
    ],
  },
  upgrade: {
    roleAr: 'حداد وصاقل الأسلحة والسترات',
    greetingAr: 'مرحباً يا مقاتل! أحضر لي سيفك أو سترتك لأصقلها على السندان.',
    linesAr: [
      'سترى التكلفة والنتيجة الجديدة قبل تأكيد التطوير دائماً.',
      'كل تطوير يبقى محفوظاً معك بشكل دائم في ملفك.',
    ],
  },
  market: {
    roleAr: 'تاجر خان العاصي ومشرف المهمات',
    greetingAr: 'حياك الله في خان العاصي! لدينا الآن سيف بروكس الأسطوري المشتعل.',
    linesAr: [
      'سيف بروكس يمتلك نيراناً حية وقدرة قفزة نارية سينمائية فتاكة.',
      'أنجز مهمات المدينة أو اهزم العمالقة لجمع العملات المطلوبة.',
    ],
  },
};

const MICRO_CHAT_PAIRS: Array<[string, string]> = [
  ['كيف الحال اليوم؟', 'الحمد لله، المدينة هادئة وجميلة!'],
  ['هل جربت مطعم الياسمين؟', 'نعم! الشاورما عندهم ممتازة جداً.'],
  ['أراك لاحقاً في السوق.', 'بإذن الله، طاب يومك!'],
  ['النسيم لطيف اليوم قرب النهر.', 'فعلاً، صوت النواعير يريح القلب.'],
  ['المدينة بألوانها الجديدة رائعة.', 'أدام الله هذا النشاط والخيرات.'],
];

const BUMP_POLITE_LINES = [
  'عذراً، لم أنتبه! انتبه أمامك.',
  'سلامتك يا أخي، الطريق مزدحم اليوم.',
  'أوبس! على مهلك في الساحة.',
];

const BUMP_SPRINT_LINES = [
  'مهلاً! كدت توقعني أرضاً!',
  'رويدك يا بطل، انتبه للمارة أثناء الركض!',
  'على مهلك! هذا شارع للمشاة!',
];

const SWORD_NEAR_LINES = [
  'انتبه يا شاب، سيفك مسلول بين المارة!',
  'أغمد سيفك من فضلك، هنا أحياء آمنة.',
];

const _npcTmpVec = new THREE.Vector3();
const _repulsionOut = { x: 0, z: 0, minClearance: 1 };
const STEER_OFFSETS_POS = [0, 0.28, -0.28, 0.58, -0.58, 0.92, -0.92, 1.32, -1.32, 1.78, -1.78, 2.35, -2.35, Math.PI];

function wrapAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function segmentToPointDistSq(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  px: number,
  pz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

function buildHumanLathe(
  radii: Array<[number, number]>,
  radialSegs = 20,
  scaleX = 1,
  scaleZ = 1,
): THREE.BufferGeometry {
  const pts = radii.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function steerAroundObstacles(
  selfId: string,
  x: number,
  z: number,
  y: number,
  desiredYaw: number,
  currentYaw: number,
  steerBias: 1 | -1,
  speed: number,
  physics: CollisionWorld,
  avoidCircles: AvoidCircle[],
  clearRadius = 0.64,
): { yaw: number; newBias: 1 | -1; repulsionX: number; repulsionZ: number; blockedAll: boolean } {
  const lookAhead = Math.max(1.85, speed * 1.15);
  let bestYaw = desiredYaw;
  let bestScore = Infinity;
  let foundClear = false;
  let nextBias: 1 | -1 = steerBias;

  for (let i = 0; i < STEER_OFFSETS_POS.length; i++) {
    const rawOffset = STEER_OFFSETS_POS[i];
    const offset = rawOffset === 0 || rawOffset === Math.PI ? rawOffset : rawOffset * steerBias;
    const candidateYaw = desiredYaw + offset;
    const probeX = x + Math.sin(candidateYaw) * lookAhead;
    const probeZ = z + Math.cos(candidateYaw) * lookAhead;

    if (!physics.isSegmentClear(x, z, probeX, probeZ, y, clearRadius)) continue;

    // Check dynamic circles (other bots, shopkeepers, player, hazards)
    let dynBlocked = false;
    let dynPenalty = 0;
    for (let c = 0; c < avoidCircles.length; c++) {
      const circle = avoidCircles[c];
      if (circle.id === selfId) continue;
      if (circle.y !== undefined && Math.abs(circle.y - y) > 1.55) continue;

      const dSq = segmentToPointDistSq(x, z, probeX, probeZ, circle.x, circle.z);
      const rSq = circle.radius * circle.radius;
      if (dSq < rSq) {
        // Allow escaping if we are already overlapping the circle and moving away from its center
        const curDSq = (x - circle.x) * (x - circle.x) + (z - circle.z) * (z - circle.z);
        const endDSq = (probeX - circle.x) * (probeX - circle.x) + (probeZ - circle.z) * (probeZ - circle.z);
        if (curDSq < rSq && endDSq > curDSq + 0.15) {
          dynPenalty += 0.4;
        } else {
          dynBlocked = true;
          break;
        }
      } else if (dSq < rSq * 1.65) {
        dynPenalty += 0.25;
      }
    }
    if (dynBlocked) continue;

    const turnFromCurrent = Math.abs(wrapAngleDiff(candidateYaw, currentYaw));
    const score = Math.abs(offset) + turnFromCurrent * 0.16 + dynPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestYaw = candidateYaw;
      foundClear = true;
      if (Math.abs(offset) >= 0.42 && rawOffset !== Math.PI) {
        nextBias = offset >= 0 ? 1 : -1;
      }
    }
  }

  // Fallback shorter check if tight crowd/corridor temporarily blocks full lookAhead
  if (!foundClear) {
    const shortLook = 0.95;
    for (let i = 0; i < STEER_OFFSETS_POS.length; i++) {
      const rawOffset = STEER_OFFSETS_POS[i];
      const offset = rawOffset === 0 || rawOffset === Math.PI ? rawOffset : rawOffset * steerBias;
      const candidateYaw = desiredYaw + offset;
      const probeX = x + Math.sin(candidateYaw) * shortLook;
      const probeZ = z + Math.cos(candidateYaw) * shortLook;
      if (!physics.isSegmentClear(x, z, probeX, probeZ, y, 0.48)) continue;
      bestYaw = candidateYaw;
      foundClear = true;
      if (Math.abs(offset) >= 0.42 && rawOffset !== Math.PI) {
        nextBias = offset >= 0 ? 1 : -1;
      }
      break;
    }
  }

  physics.getClearanceRepulsion(x, z, y, clearRadius + 0.08, _repulsionOut);

  // Add gentle dynamic separation repulsion before contact happens
  let repX = _repulsionOut.x;
  let repZ = _repulsionOut.z;
  for (let c = 0; c < avoidCircles.length; c++) {
    const circle = avoidCircles[c];
    if (circle.id === selfId) continue;
    if (circle.y !== undefined && Math.abs(circle.y - y) > 1.55) continue;
    const dx = x - circle.x;
    const dz = z - circle.z;
    const d = Math.hypot(dx, dz);
    const softR = circle.radius * 0.92;
    if (d < softR && d > 1e-4) {
      const s = (softR - d) / softR;
      repX += (dx / d) * s * 1.4;
      repZ += (dz / d) * s * 1.4;
    }
  }

  if (!foundClear) {
    if (Math.hypot(repX, repZ) > 0.08) {
      bestYaw = Math.atan2(repX, repZ);
    } else {
      bestYaw = desiredYaw + steerBias * Math.PI * 0.65;
      nextBias = steerBias === 1 ? -1 : 1;
    }
  }

  return {
    yaw: bestYaw,
    newBias: nextBias,
    repulsionX: repX,
    repulsionZ: repZ,
    blockedAll: !foundClear,
  };
}

export class NpcManager {
  public readonly root = new THREE.Group();
  public readonly actors: NpcActor[] = [];
  public readonly enemies: EnemyActor[] = [];
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];
  private readonly skinMatCache = new Map<number, THREE.MeshStandardMaterial>();
  private readonly irisMatCache = new Map<number, THREE.MeshStandardMaterial>();
  private readonly dynamicAvoidScratch: AvoidCircle[] = [];
  private readonly dynamicAvoidWithPlayerScratch: AvoidCircle[] = [];
  private globalProximitySpeechCooldown = 0;
  private npcFrameTick = 0;
  private enemyFrameTick = 0;

  constructor(
    shopkeepers: NpcShopkeeperSpec[],
    textures: ProceduralTextureSet,
    physics?: CollisionWorld,
  ) {
    // Anatomically sculpted shared human geometries (smooth high-segment meshes)
    const torsoGeo = this.regGeo(
      buildHumanLathe(
        [
          [0.132, 0.0],
          [0.128, 0.14],
          [0.146, 0.28],
          [0.168, 0.43],
          [0.15, 0.51],
          [0.095, 0.54],
        ],
        22,
        1.16,
        0.78,
      ),
    );
    const collarGeo = this.regGeo(new THREE.TorusGeometry(0.068, 0.015, 8, 18));
    collarGeo.rotateX(Math.PI / 2);
    const jacketShellGeo = this.regGeo(
      new THREE.CylinderGeometry(0.172, 0.156, 0.45, 22, 1, false, Math.PI * 0.17, Math.PI * 1.66),
    );
    jacketShellGeo.scale(1.17, 1.0, 0.81);
    const lapelGeo = this.regGeo(new THREE.BoxGeometry(0.036, 0.21, 0.016));
    const placketGeo = this.regGeo(new THREE.BoxGeometry(0.02, 0.34, 0.012));
    const buttonGeo = this.regGeo(new THREE.SphereGeometry(0.008, 8, 6));
    const sleeveCuffGeo = this.regGeo(new THREE.CylinderGeometry(0.044, 0.042, 0.038, 14));
    const beltGeo = this.regGeo(
      buildHumanLathe(
        [
          [0.135, -0.02],
          [0.137, 0.02],
        ],
        20,
        1.16,
        0.8,
      ),
    );
    const neckGeo = this.regGeo(
      buildHumanLathe(
        [
          [0.056, 0.0],
          [0.048, 0.055],
          [0.046, 0.09],
        ],
        16,
      ),
    );
    const craniumGeo = this.regGeo(new THREE.SphereGeometry(0.106, 22, 18));
    craniumGeo.scale(0.84, 1.0, 0.94);
    const jawGeo = this.regGeo(new THREE.CapsuleGeometry(0.06, 0.046, 8, 14));
    jawGeo.scale(1.06, 0.95, 0.92);
    const noseBridgeGeo = this.regGeo(new THREE.CapsuleGeometry(0.011, 0.032, 6, 10));
    const noseTipGeo = this.regGeo(new THREE.SphereGeometry(0.014, 12, 10));
    const nostrilGeo = this.regGeo(new THREE.SphereGeometry(0.0072, 8, 6));
    nostrilGeo.scale(1.1, 0.72, 0.95);
    const lipGeo = this.regGeo(new THREE.CapsuleGeometry(0.0055, 0.026, 6, 10));
    lipGeo.rotateZ(Math.PI / 2);
    const earGeo = this.regGeo(new THREE.SphereGeometry(0.018, 10, 8));
    earGeo.scale(0.45, 1.15, 0.78);

    // 3D Face Eye Parts
    const eyeballGeo = this.regGeo(new THREE.SphereGeometry(0.013, 14, 12));
    const irisGeo = this.regGeo(new THREE.CircleGeometry(0.007, 14));
    const pupilGeo = this.regGeo(new THREE.CircleGeometry(0.0036, 12));
    const catchlightGeo = this.regGeo(new THREE.CircleGeometry(0.0015, 8));
    const upperLidGeo = this.regGeo(
      new THREE.SphereGeometry(0.014, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.44),
    );
    const lowerLidGeo = this.regGeo(
      new THREE.SphereGeometry(0.0136, 12, 6, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.34),
    );
    const browGeo = this.regGeo(new THREE.CapsuleGeometry(0.004, 0.024, 5, 10));
    browGeo.rotateZ(Math.PI / 2);

    // Hair / Headwear / Beard geometries
    const hairCapGeo = this.regGeo(
      new THREE.SphereGeometry(0.111, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    );
    hairCapGeo.scale(0.86, 1.02, 0.98);
    const hairBackGeo = this.regGeo(
      new THREE.SphereGeometry(0.109, 16, 12, Math.PI * 0.65, Math.PI * 0.7, Math.PI * 0.35, Math.PI * 0.48),
    );
    const keffiyehCrownGeo = this.regGeo(
      buildHumanLathe(
        [
          [0.145, -0.11],
          [0.132, -0.02],
          [0.115, 0.06],
          [0.085, 0.11],
          [0.01, 0.125],
        ],
        20,
        0.95,
        1.04,
      ),
    );
    const agalGeo = this.regGeo(new THREE.TorusGeometry(0.106, 0.013, 8, 22));
    agalGeo.rotateX(Math.PI / 2);
    const hijabDrapeGeo = this.regGeo(
      buildHumanLathe(
        [
          [0.155, -0.14],
          [0.122, -0.04],
          [0.114, 0.05],
          [0.085, 0.108],
          [0.01, 0.12],
        ],
        20,
        0.94,
        1.02,
      ),
    );
    const capDomeGeo = this.regGeo(
      new THREE.SphereGeometry(0.113, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    );
    capDomeGeo.scale(0.88, 0.96, 1.0);
    const capBrimGeo = this.regGeo(
      new THREE.CylinderGeometry(0.108, 0.112, 0.014, 16, 1, false, -Math.PI * 0.34, Math.PI * 0.68),
    );
    const beardGeo = this.regGeo(
      new THREE.SphereGeometry(0.082, 16, 10, Math.PI * 0.58, Math.PI * 0.84, Math.PI * 0.45, Math.PI * 0.5),
    );
    beardGeo.scale(0.92, 0.95, 1.06);
    const mustacheGeo = this.regGeo(new THREE.CapsuleGeometry(0.0058, 0.036, 4, 8));
    mustacheGeo.rotateZ(Math.PI / 2);

    // Sculpted Arms & Exposed Hands
    const shoulderCapGeo = this.regGeo(new THREE.SphereGeometry(0.056, 14, 12));
    const upperArmGeo = this.regGeo(
      buildHumanLathe(
        [
          [0.045, -0.23],
          [0.049, -0.12],
          [0.053, -0.01],
        ],
        16,
      ),
    );
    const forearmGeo = this.regGeo(
      buildHumanLathe(
        [
          [0.033, -0.44],
          [0.039, -0.35],
          [0.045, -0.24],
        ],
        16,
      ),
    );
    const wristGeo = this.regGeo(new THREE.CylinderGeometry(0.029, 0.026, 0.028, 12));
    const handPalmGeo = this.regGeo(new THREE.CapsuleGeometry(0.022, 0.032, 6, 10));
    handPalmGeo.scale(0.65, 1.0, 1.15);
    const handThumbGeo = this.regGeo(new THREE.CapsuleGeometry(0.0065, 0.02, 5, 8));
    const handFingersGeo = this.regGeo(new THREE.CapsuleGeometry(0.015, 0.024, 6, 10));
    handFingersGeo.scale(0.56, 1.0, 1.15);

    // Sculpted Legs & Shoes
    const thighGeo = this.regGeo(
      buildHumanLathe(
        [
          [0.062, -0.39],
          [0.072, -0.22],
          [0.078, -0.02],
        ],
        18,
      ),
    );
    const calfGeo = this.regGeo(
      buildHumanLathe(
        [
          [0.044, -0.74],
          [0.056, -0.58],
          [0.062, -0.4],
        ],
        18,
      ),
    );
    const shoeUpperGeo = this.regGeo(new THREE.CapsuleGeometry(0.044, 0.115, 8, 14));
    shoeUpperGeo.rotateX(Math.PI / 2);
    shoeUpperGeo.scale(1.02, 0.62, 1.0);
    const shoeToeCapGeo = this.regGeo(new THREE.SphereGeometry(0.041, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52));
    shoeToeCapGeo.rotateX(Math.PI * 0.48);
    shoeToeCapGeo.scale(1.05, 0.56, 0.9);
    const shoeSoleGeo = this.regGeo(new THREE.CapsuleGeometry(0.047, 0.12, 8, 14));
    shoeSoleGeo.rotateX(Math.PI / 2);
    shoeSoleGeo.scale(1.04, 0.22, 1.0);

    const apronGeo = this.regGeo(
      buildHumanLathe(
        [
          [0.145, -0.22],
          [0.142, 0.0],
          [0.138, 0.2],
        ],
        16,
        1.1,
        0.55,
      ),
    );

    const scleraMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xf4efe8, roughness: 0.18, metalness: 0.02 }),
    );
    const pupilMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 0.12 }),
    );
    const catchlightMat = this.regMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const browHairMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x1d1612, roughness: 0.74 }),
    );
    const lipMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xa46d59, roughness: 0.56 }),
    );
    const agalMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x171615, roughness: 0.68 }),
    );
    const beltMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x261d16, roughness: 0.55, metalness: 0.12 }),
    );
    const buckleMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xb08f54, roughness: 0.35, metalness: 0.72 }),
    );
    const soleMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.72 }),
    );
    const darkSoleMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x181716, roughness: 0.88 }),
    );
    const shoeMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x2c241e, roughness: 0.54, metalness: 0.08 }),
    );
    const shoeAccentMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x4b423a, roughness: 0.48, metalness: 0.1 }),
    );
    const sneakerNavyMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x263547, roughness: 0.52, metalness: 0.06 }),
    );
    const buttonMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.38, metalness: 0.25 }),
    );

    const getSkinMat = (hex: number) => {
      let m = this.skinMatCache.get(hex);
      if (!m) {
        m = this.regMat(
          new THREE.MeshStandardMaterial({
            color: hex,
            map: textures.npcFaceOverlay,
            roughness: 0.53,
            metalness: 0.02,
          }),
        );
        this.skinMatCache.set(hex, m);
      }
      return m;
    };

    const getIrisMat = (hex: number) => {
      let m = this.irisMatCache.get(hex);
      if (!m) {
        m = this.regMat(
          new THREE.MeshStandardMaterial({
            color: hex,
            roughness: 0.22,
            metalness: 0.04,
          }),
        );
        this.irisMatCache.set(hex, m);
      }
      return m;
    };

    const buildRealisticFace = (
      headGroup: THREE.Group,
      skinMat: THREE.MeshStandardMaterial,
      irisHex: number,
      hasBeard: boolean,
      hairMat?: THREE.MeshStandardMaterial,
    ): {
      leftBrow: THREE.Mesh;
      rightBrow: THREE.Mesh;
      leftUpperLid: THREE.Mesh;
      rightUpperLid: THREE.Mesh;
      mouthGroup: THREE.Group;
    } => {
      const cranium = new THREE.Mesh(craniumGeo, skinMat);
      cranium.position.set(0, 0.115, 0);
      cranium.castShadow = true;
      headGroup.add(cranium);

      const jaw = new THREE.Mesh(jawGeo, skinMat);
      jaw.position.set(0, 0.068, 0.022);
      jaw.rotation.x = 0.2;
      headGroup.add(jaw);

      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, skinMat);
        ear.position.set(sx * 0.09, 0.106, -0.004);
        ear.rotation.y = sx * 0.22;
        headGroup.add(ear);
      }

      const noseBridge = new THREE.Mesh(noseBridgeGeo, skinMat);
      noseBridge.position.set(0, 0.108, 0.094);
      noseBridge.rotation.x = -0.24;
      const noseTip = new THREE.Mesh(noseTipGeo, skinMat);
      noseTip.position.set(0, 0.092, 0.103);
      const nostrilL = new THREE.Mesh(nostrilGeo, skinMat);
      nostrilL.position.set(0.01, 0.089, 0.097);
      const nostrilR = new THREE.Mesh(nostrilGeo, skinMat);
      nostrilR.position.set(-0.01, 0.089, 0.097);
      headGroup.add(noseBridge, noseTip, nostrilL, nostrilR);

      const mouthGroup = new THREE.Group();
      mouthGroup.position.set(0, 0.063, 0.09);
      const lipUpper = new THREE.Mesh(lipGeo, lipMat);
      lipUpper.position.set(0, 0.004, 0.001);
      const lipLower = new THREE.Mesh(lipGeo, lipMat);
      lipLower.scale.set(0.92, 1.05, 0.92);
      lipLower.position.set(0, -0.005, -0.001);
      mouthGroup.add(lipUpper, lipLower);
      headGroup.add(mouthGroup);

      let leftUpperLid!: THREE.Mesh;
      let rightUpperLid!: THREE.Mesh;

      const irisMat = getIrisMat(irisHex);
      for (const sx of [-1, 1]) {
        const eyeGroup = new THREE.Group();
        eyeGroup.position.set(sx * 0.032, 0.122, 0.085);
        eyeGroup.rotation.y = sx * 0.17;
        headGroup.add(eyeGroup);

        const sclera = new THREE.Mesh(eyeballGeo, scleraMat);
        sclera.scale.set(1.08, 0.88, 0.84);
        eyeGroup.add(sclera);

        const iris = new THREE.Mesh(irisGeo, irisMat);
        iris.position.set(0, 0, 0.0112);
        eyeGroup.add(iris);

        const pupil = new THREE.Mesh(pupilGeo, pupilMat);
        pupil.position.set(0, 0, 0.0116);
        eyeGroup.add(pupil);

        const catchlight = new THREE.Mesh(catchlightGeo, catchlightMat);
        catchlight.position.set(0.0022, 0.0024, 0.0119);
        eyeGroup.add(catchlight);

        const upperLid = new THREE.Mesh(upperLidGeo, skinMat);
        upperLid.rotation.x = -0.22;
        eyeGroup.add(upperLid);
        if (sx === 1) leftUpperLid = upperLid;
        else rightUpperLid = upperLid;

        const lowerLid = new THREE.Mesh(lowerLidGeo, skinMat);
        eyeGroup.add(lowerLid);
      }

      const browUseMat = hairMat ?? browHairMat;
      const leftBrow = new THREE.Mesh(browGeo, browUseMat);
      leftBrow.position.set(0.033, 0.141, 0.094);
      leftBrow.rotation.set(0.06, 0.16, 0.04);

      const rightBrow = new THREE.Mesh(browGeo, browUseMat);
      rightBrow.position.set(-0.033, 0.141, 0.094);
      rightBrow.rotation.set(0.06, -0.16, -0.04);
      headGroup.add(leftBrow, rightBrow);

      if (hasBeard) {
        const beard = new THREE.Mesh(beardGeo, browHairMat);
        beard.position.set(0, 0.072, 0.025);
        beard.rotation.y = Math.PI;
        const mustache = new THREE.Mesh(mustacheGeo, browHairMat);
        mustache.position.set(0, 0.076, 0.092);
        headGroup.add(beard, mustache);
      }

      return { leftBrow, rightBrow, leftUpperLid, rightUpperLid, mouthGroup };
    };

    const spawnActor = (opts: {
      id: string;
      nameAr: string;
      roleAr: string;
      districtAr: string;
      isShopkeeper: boolean;
      shopType?: ShopType;
      spawnPos: THREE.Vector3;
      yaw: number;
      appearance: NpcAppearance;
      speed: number;
      waypoints: NpcWaypoint[];
      dialogueLines: string[];
    }): NpcActor => {
      const root = new THREE.Group();
      root.position.copy(opts.spawnPos);
      root.rotation.y = opts.yaw;
      this.root.add(root);

      const bodyPivot = new THREE.Group();
      root.add(bodyPivot);

      const skinMat = getSkinMat(opts.appearance.skinHex);
      const usesBrocadeVest =
        opts.appearance.headwear === 'keffiyeh' ||
        opts.appearance.isFemale ||
        opts.isShopkeeper;
      const shirtMat = this.regMat(
        new THREE.MeshStandardMaterial({
          color: opts.appearance.shirtHex,
          map: textures.clothTailoredColor,
          bumpMap: textures.fabricWeaveBump,
          bumpScale: 0.008,
          roughness: 0.78,
        }),
      );
      const outerCoatHex = usesBrocadeVest
        ? (opts.appearance.shirtHex > 0x999999 ? 0x3b2d26 : 0x5c3e32)
        : (opts.appearance.shirtHex > 0x666666 ? 0x222833 : 0x3b3834);
      const outerCoatMat = this.regMat(
        new THREE.MeshStandardMaterial({
          color: outerCoatHex,
          map: usesBrocadeVest ? textures.clothBrocadeVestColor : textures.clothTailoredColor,
          bumpMap: textures.fabricWeaveBump,
          bumpScale: 0.009,
          roughness: 0.74,
        }),
      );
      const pantsMat = this.regMat(
        new THREE.MeshStandardMaterial({
          color: opts.appearance.pantsHex,
          map: textures.denimTrouserColor,
          bumpMap: textures.fabricWeaveBump,
          bumpScale: 0.007,
          roughness: 0.82,
        }),
      );
      const headwearMat = this.regMat(
        new THREE.MeshStandardMaterial({
          color: opts.appearance.headwearHex,
          map: opts.appearance.headwear === 'keffiyeh' ? textures.keffiyehCheckColor : undefined,
          bumpMap: textures.fabricWeaveBump,
          bumpScale: 0.006,
          roughness: 0.78,
        }),
      );

      const useSneakerStyle =
        !opts.isShopkeeper &&
        (opts.appearance.headwear === 'cap' || opts.appearance.headwear === 'hair') &&
        !opts.appearance.hasBeard;
      const actorShoeMat = useSneakerStyle ? sneakerNavyMat : shoeMat;
      const actorSoleMat = useSneakerStyle ? soleMat : darkSoleMat;

      const buildLeg = (xSign: -1 | 1) => {
        const leg = new THREE.Group();
        leg.position.set(xSign * 0.095, 0.78, 0);
        const thigh = new THREE.Mesh(thighGeo, pantsMat);
        thigh.receiveShadow = true;
        const calf = new THREE.Mesh(calfGeo, pantsMat);
        const shoeUpper = new THREE.Mesh(shoeUpperGeo, actorShoeMat);
        shoeUpper.position.set(0, -0.742, 0.042);
        const shoeToe = new THREE.Mesh(shoeToeCapGeo, useSneakerStyle ? soleMat : shoeAccentMat);
        shoeToe.position.set(0, -0.746, 0.092);
        const shoeSole = new THREE.Mesh(shoeSoleGeo, actorSoleMat);
        shoeSole.position.set(0, -0.768, 0.044);
        leg.add(thigh, calf, shoeUpper, shoeToe, shoeSole);
        return leg;
      };

      const leftLeg = buildLeg(-1);
      const rightLeg = buildLeg(1);

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 0.78;
      torso.castShadow = true;
      torso.receiveShadow = true;

      const collar = new THREE.Mesh(collarGeo, shirtMat);
      collar.position.set(0, 1.305, 0.008);

      const placket = new THREE.Mesh(placketGeo, outerCoatMat);
      placket.position.set(0, 1.07, 0.123);
      for (const by of [1.16, 1.07, 0.98]) {
        const btn = new THREE.Mesh(buttonGeo, buttonMat);
        btn.position.set(0, by, 0.13);
        bodyPivot.add(btn);
      }

      // Tailored outer vest / blazer shell + lapels
      const outerCoat = new THREE.Mesh(jacketShellGeo, outerCoatMat);
      outerCoat.position.set(0, 1.035, -0.003);
      outerCoat.castShadow = true;
      outerCoat.receiveShadow = true;

      const lapelL = new THREE.Mesh(lapelGeo, outerCoatMat);
      lapelL.position.set(0.068, 1.155, 0.116);
      lapelL.rotation.set(-0.08, 0.16, -0.22);
      const lapelR = new THREE.Mesh(lapelGeo, outerCoatMat);
      lapelR.position.set(-0.068, 1.155, 0.116);
      lapelR.rotation.set(-0.08, -0.16, 0.22);

      const belt = new THREE.Mesh(beltGeo, beltMat);
      belt.position.set(0, 0.805, 0);
      const buckle = new THREE.Mesh(
        this.regGeo(new THREE.BoxGeometry(0.038, 0.032, 0.018)),
        buckleMat,
      );
      buckle.position.set(0, 0.805, 0.114);

      bodyPivot.add(leftLeg, rightLeg, torso, collar, placket, outerCoat, lapelL, lapelR, belt, buckle);

      if (opts.isShopkeeper) {
        const apron = new THREE.Mesh(apronGeo, headwearMat);
        apron.position.set(0, 0.99, 0.072);
        bodyPivot.add(apron);
      }

      const buildArm = (xSign: -1 | 1) => {
        const arm = new THREE.Group();
        arm.position.set(xSign * 0.215, 1.24, 0);
        const armMat = opts.appearance.headwear === 'cap' ? shirtMat : outerCoatMat;
        const sCap = new THREE.Mesh(shoulderCapGeo, armMat);
        const uArm = new THREE.Mesh(upperArmGeo, armMat);
        const fArm = new THREE.Mesh(forearmGeo, usesBrocadeVest ? shirtMat : skinMat);
        const cuff = new THREE.Mesh(sleeveCuffGeo, usesBrocadeVest ? outerCoatMat : armMat);
        cuff.position.set(0, usesBrocadeVest ? -0.43 : -0.24, 0);
        const wrist = new THREE.Mesh(wristGeo, skinMat);
        wrist.position.set(0, -0.455, 0);
        const palm = new THREE.Mesh(handPalmGeo, skinMat);
        palm.position.set(0, -0.482, 0.004);
        const fingers = new THREE.Mesh(handFingersGeo, skinMat);
        fingers.position.set(-xSign * 0.004, -0.512, 0.004);
        fingers.rotation.z = xSign * 0.14;
        const thumb = new THREE.Mesh(handThumbGeo, skinMat);
        thumb.position.set(-xSign * 0.008, -0.484, 0.034);
        thumb.rotation.x = -0.42;
        arm.add(sCap, uArm, fArm, cuff, wrist, palm, fingers, thumb);
        return arm;
      };

      const leftArm = buildArm(-1);
      const rightArm = buildArm(1);

      const neck = new THREE.Mesh(neckGeo, skinMat);
      neck.position.set(0, 1.31, 0.002);

      const head = new THREE.Group();
      head.position.set(0, 1.385, 0.005);

      const { leftBrow, rightBrow, leftUpperLid, rightUpperLid, mouthGroup } = buildRealisticFace(
        head,
        skinMat,
        opts.appearance.irisHex ?? 0x382618,
        Boolean(opts.appearance.hasBeard),
        opts.appearance.headwear === 'hair' ? headwearMat : browHairMat,
      );

      if (opts.appearance.headwear === 'keffiyeh') {
        const scarf = new THREE.Mesh(keffiyehCrownGeo, headwearMat);
        scarf.position.set(0, 0.125, -0.015);
        scarf.rotation.x = -0.1;
        scarf.castShadow = true;
        const agal = new THREE.Mesh(agalGeo, agalMat);
        agal.position.set(0, 0.19, -0.008);
        agal.rotation.x = -0.1;
        head.add(scarf, agal);
      } else if (opts.appearance.headwear === 'hijab') {
        const underBand = new THREE.Mesh(hairCapGeo, shirtMat);
        underBand.position.set(0, 0.124, -0.002);
        underBand.rotation.x = -0.14;
        const hijab = new THREE.Mesh(hijabDrapeGeo, headwearMat);
        hijab.position.set(0, 0.122, -0.014);
        hijab.rotation.x = -0.09;
        hijab.castShadow = true;
        const pin = new THREE.Mesh(this.regGeo(new THREE.SphereGeometry(0.009, 8, 6)), buckleMat);
        pin.position.set(0.048, 0.04, 0.088);
        head.add(underBand, hijab, pin);
      } else if (opts.appearance.headwear === 'cap') {
        const capDome = new THREE.Mesh(capDomeGeo, headwearMat);
        capDome.position.set(0, 0.128, -0.004);
        capDome.rotation.x = -0.14;
        const capBrim = new THREE.Mesh(capBrimGeo, headwearMat);
        capBrim.position.set(0, 0.156, 0.068);
        capBrim.rotation.x = 0.12;
        head.add(capDome, capBrim);
      } else {
        const hairTop = new THREE.Mesh(hairCapGeo, headwearMat);
        hairTop.position.set(0, 0.128, -0.005);
        hairTop.rotation.x = -0.16;
        hairTop.castShadow = true;
        head.add(hairTop);
        if (opts.appearance.isFemale) {
          const hairBack = new THREE.Mesh(hairBackGeo, headwearMat);
          hairBack.position.set(0, 0.095, -0.014);
          head.add(hairBack);
        }
      }

      bodyPivot.add(leftArm, rightArm, neck, head);

      const actor: NpcActor = {
        id: opts.id,
        nameAr: opts.nameAr,
        roleAr: opts.roleAr,
        districtAr: opts.districtAr,
        isShopkeeper: opts.isShopkeeper,
        protected: opts.isShopkeeper,
        shopType: opts.shopType,
        root,
        bodyPivot,
        head,
        leftBrow,
        rightBrow,
        leftUpperLid,
        rightUpperLid,
        mouthGroup,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        position: opts.spawnPos.clone(),
        spawnPos: opts.spawnPos.clone(),
        yaw: opts.yaw,
        headYaw: 0,
        headPitch: 0,
        browMood: 'neutral',
        blinkTimer: 1.4 + Math.random() * 3.4,
        blinkProgress: 0,
        hp: opts.isShopkeeper ? 999 : 60,
        maxHp: opts.isShopkeeper ? 999 : 60,
        state: 'idle',
        stateTimer: 1 + Math.random() * 2,
        respawnTimer: 0,
        defeatHandled: false,
        hitFlashTimer: 0,
        walkPhase: Math.random() * Math.PI * 2,
        speed: opts.speed,
        waypoints: opts.waypoints,
        wpIndex: 0,
        navPath: [],
        navIndex: 0,
        navTimer: 0,
        navGoalX: opts.spawnPos.x,
        navGoalZ: opts.spawnPos.z,
        steerBias: Math.random() < 0.5 ? 1 : -1,
        stuckTimer: 0,
        lastProgressX: opts.spawnPos.x,
        lastProgressZ: opts.spawnPos.z,
        chatCooldown: 4 + Math.random() * 8,
        chatPartnerId: null,
        awarenessCooldown: 2 + Math.random() * 4,
        bumpCooldown: 0,
        bumpCount: 0,
        greetWaveTimer: 0,
        knockVelX: 0,
        knockVelZ: 0,
        bumpTiltX: 0,
        bumpTiltZ: 0,
        speechText: null,
        speechTimer: 0,
        dialogueLines: opts.dialogueLines,
        shirtMat,
      };
      this.actors.push(actor);
      return actor;
    };

    // 1. Protected Shopkeepers inside shops
    const keeperColors: Record<ShopType, number> = {
      food: 0x8f3f2c,
      hoodie: 0x2d4e4b,
      clothing: 0x6b3f5e,
      upgrade: 0x3b3530,
      market: 0x3a4f66,
    };
    for (const sk of shopkeepers) {
      const info = SHOPKEEPER_DIALOGUE[sk.shopType];
      spawnActor({
        id: sk.npcId,
        nameAr: sk.nameAr,
        roleAr: info.roleAr,
        districtAr: sk.buildingNameAr,
        isShopkeeper: true,
        shopType: sk.shopType,
        spawnPos: sk.position,
        yaw: sk.facingYaw,
        appearance: {
          skinHex: 0xc99c7c,
          shirtHex: keeperColors[sk.shopType],
          pantsHex: 0x262422,
          headwear: sk.shopType === 'clothing' ? 'hijab' : 'hair',
          headwearHex: sk.shopType === 'clothing' ? 0xe8d9be : 0x221a14,
          irisHex: 0x3b281c,
          hasBeard: sk.shopType === 'upgrade' || sk.shopType === 'market',
          isFemale: sk.shopType === 'clothing',
        },
        speed: 0,
        waypoints: [],
        dialogueLines: [info.greetingAr, ...info.linesAr],
      });
    }

    // 2. Civilian City NPCs
    for (const p of CIVILIAN_PRESETS) {
      const firstWp = p.waypoints[0];
      const spawnY = physics ? physics.getGroundAt(firstWp.x, firstWp.z, 12).height : 0.12;
      const actor = spawnActor({
        id: p.id,
        nameAr: p.nameAr,
        roleAr: p.roleAr,
        districtAr: p.districtAr,
        isShopkeeper: false,
        spawnPos: new THREE.Vector3(firstWp.x, spawnY, firstWp.z),
        yaw: Math.random() * Math.PI * 2,
        appearance: p.appearance,
        speed: p.speed,
        waypoints: p.waypoints,
        dialogueLines: p.dialogueLines,
      });
      actor.state = 'walk';
      actor.wpIndex = p.waypoints.length > 1 ? 1 : 0;
    }

    // 3. Enemy Bots (realistic armored warriors with visible fierce faces & open-face nasal helms)
    const pauldronGeo = this.regGeo(new THREE.SphereGeometry(0.088, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65));
    pauldronGeo.scale(1.1, 0.9, 1.15);
    const chestPlateGeo = this.regGeo(
      buildHumanLathe(
        [
          [0.145, 0.04],
          [0.162, 0.2],
          [0.178, 0.38],
          [0.155, 0.49],
        ],
        20,
        1.18,
        0.84,
      ),
    );
    const helmGeo = this.regGeo(
      new THREE.SphereGeometry(0.118, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    );
    helmGeo.scale(0.89, 1.04, 1.0);
    const nasalBarGeo = this.regGeo(new THREE.BoxGeometry(0.015, 0.068, 0.018));
    const cheekGuardGeo = this.regGeo(new THREE.BoxGeometry(0.018, 0.072, 0.056));
    const crestGeo = this.regGeo(new THREE.CapsuleGeometry(0.016, 0.14, 6, 10));
    crestGeo.rotateX(Math.PI / 2);
    const bladeGeo = this.regGeo(new THREE.BoxGeometry(0.028, 0.72, 0.058));
    const hiltGeo = this.regGeo(new THREE.BoxGeometry(0.16, 0.028, 0.036));
    const shieldGeo = this.regGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.036, 20));
    shieldGeo.rotateX(Math.PI / 2);

    const ironMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x454b54, metalness: 0.78, roughness: 0.32 }),
    );
    const bladeMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xd5dbe3, metalness: 0.9, roughness: 0.18 }),
    );
    const crimsonAccentMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x992b24,
        bumpMap: textures.fabricWeaveBump,
        bumpScale: 0.007,
        roughness: 0.58,
      }),
    );

    for (const ep of ENEMY_PRESETS) {
      const p0 = ep.patrolPoints[0];
      const spawnY = physics ? physics.getGroundAt(p0.x, p0.z, 12).height : 0.12;
      const spawnPos = new THREE.Vector3(p0.x, spawnY, p0.z);

      const root = new THREE.Group();
      root.position.copy(spawnPos);
      this.root.add(root);

      const bodyPivot = new THREE.Group();
      root.add(bodyPivot);

      const skinMat = getSkinMat(0xba8b69);
      const armorMat = this.regMat(
        new THREE.MeshStandardMaterial({ color: ep.armorHex, roughness: 0.62, metalness: 0.24 }),
      );
      const pantsMat = this.regMat(
        new THREE.MeshStandardMaterial({
          color: ep.pantsHex,
          map: textures.denimTrouserColor,
          bumpMap: textures.fabricWeaveBump,
          bumpScale: 0.008,
          roughness: 0.84,
        }),
      );

      const buildEnemyLeg = (xSign: -1 | 1) => {
        const leg = new THREE.Group();
        leg.position.set(xSign * 0.095, 0.78, 0);
        const thigh = new THREE.Mesh(thighGeo, pantsMat);
        thigh.castShadow = true;
        const calf = new THREE.Mesh(calfGeo, pantsMat);
        const bootUpper = new THREE.Mesh(shoeUpperGeo, ironMat);
        bootUpper.position.set(0, -0.742, 0.042);
        const bootSole = new THREE.Mesh(shoeSoleGeo, darkSoleMat);
        bootSole.position.set(0, -0.768, 0.044);
        leg.add(thigh, calf, bootUpper, bootSole);
        return leg;
      };

      const leftLeg = buildEnemyLeg(-1);
      const rightLeg = buildEnemyLeg(1);

      const torso = new THREE.Mesh(chestPlateGeo, armorMat);
      torso.position.y = 0.78;
      torso.castShadow = true;
      torso.receiveShadow = true;

      const belt = new THREE.Mesh(beltGeo, beltMat);
      belt.position.set(0, 0.815, 0);

      const buildEnemyArm = (xSign: -1 | 1) => {
        const arm = new THREE.Group();
        arm.position.set(xSign * 0.228, 1.24, 0);
        const pauldron = new THREE.Mesh(pauldronGeo, ironMat);
        pauldron.position.set(xSign * 0.015, 0.01, 0);
        const uArm = new THREE.Mesh(upperArmGeo, armorMat);
        uArm.castShadow = true;
        const fArm = new THREE.Mesh(forearmGeo, ironMat);
        const wrist = new THREE.Mesh(wristGeo, skinMat);
        wrist.position.set(0, -0.455, 0);
        const palm = new THREE.Mesh(handPalmGeo, skinMat);
        palm.position.set(0, -0.482, 0.004);
        const fingers = new THREE.Mesh(handFingersGeo, skinMat);
        fingers.position.set(-xSign * 0.004, -0.512, 0.004);
        fingers.rotation.z = xSign * 0.14;
        arm.add(pauldron, uArm, fArm, wrist, palm, fingers);
        return arm;
      };

      const leftArm = buildEnemyArm(-1);
      const shieldMesh = new THREE.Mesh(shieldGeo, crimsonAccentMat);
      shieldMesh.position.set(-0.065, -0.33, 0.14);
      shieldMesh.visible = false;
      leftArm.add(shieldMesh);

      const rightArm = buildEnemyArm(1);
      const swordGroup = new THREE.Group();
      swordGroup.position.set(0, -0.48, 0.04);
      swordGroup.rotation.x = Math.PI * 0.45;
      const hilt = new THREE.Mesh(hiltGeo, ironMat);
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.position.y = 0.38;
      swordGroup.add(hilt, blade);
      rightArm.add(swordGroup);

      const neck = new THREE.Mesh(neckGeo, skinMat);
      neck.position.set(0, 1.31, 0.002);

      const head = new THREE.Group();
      head.position.set(0, 1.385, 0.005);

      const {
        leftBrow,
        rightBrow,
        leftUpperLid: enemyLeftLid,
        rightUpperLid: enemyRightLid,
      } = buildRealisticFace(head, skinMat, 0x3b2214, true, browHairMat);
      // Fierce warrior brow default
      leftBrow.rotation.z = -0.18;
      rightBrow.rotation.z = 0.18;

      const helm = new THREE.Mesh(helmGeo, ironMat);
      helm.position.set(0, 0.128, -0.004);
      helm.rotation.x = -0.12;
      helm.castShadow = true;
      const nasal = new THREE.Mesh(nasalBarGeo, ironMat);
      nasal.position.set(0, 0.132, 0.106);
      const cheekL = new THREE.Mesh(cheekGuardGeo, ironMat);
      cheekL.position.set(0.088, 0.09, 0.025);
      const cheekR = new THREE.Mesh(cheekGuardGeo, ironMat);
      cheekR.position.set(-0.088, 0.09, 0.025);
      const crest = new THREE.Mesh(crestGeo, crimsonAccentMat);
      crest.position.set(0, 0.248, -0.018);
      head.add(helm, nasal, cheekL, cheekR, crest);

      bodyPivot.add(leftLeg, rightLeg, torso, belt, leftArm, rightArm, neck, head);

      this.enemies.push({
        id: ep.id,
        nameAr: ep.nameAr,
        roleAr: ep.roleAr,
        root,
        bodyPivot,
        head,
        leftBrow,
        rightBrow,
        leftUpperLid: enemyLeftLid,
        rightUpperLid: enemyRightLid,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        shieldMesh,
        position: spawnPos.clone(),
        spawnPos,
        patrolPoints: ep.patrolPoints.map((pt) => new THREE.Vector2(pt.x, pt.z)),
        patrolIndex: ep.patrolPoints.length > 1 ? 1 : 0,
        navPath: [],
        navIndex: 0,
        navTimer: 0,
        navGoalX: spawnPos.x,
        navGoalZ: spawnPos.z,
        steerBias: Math.random() < 0.5 ? 1 : -1,
        stuckTimer: 0,
        lastProgressX: spawnPos.x,
        lastProgressZ: spawnPos.z,
        yaw: 0,
        headYaw: 0,
        headPitch: 0,
        blinkTimer: 1.5 + Math.random() * 3.0,
        blinkProgress: 0,
        hp: ep.maxHp,
        maxHp: ep.maxHp,
        baseDamage: ep.baseDamage,
        rewardCoins: ep.rewardCoins,
        speed: ep.speed,
        state: 'patrol',
        stateTimer: 0,
        attackCooldown: 0,
        attackPattern: 'quick',
        attackHitDone: false,
        dodgeDirX: 0,
        dodgeDirZ: 0,
        circleDir: Math.random() > 0.5 ? 1 : -1,
        knockVelX: 0,
        knockVelZ: 0,
        bumpTiltX: 0,
        bumpTiltZ: 0,
        bumpCooldown: 0,
        hitFlashTimer: 0,
        respawnTimer: 0,
        defeatAnimTimer: 0,
        defeatReadyEmitted: false,
        walkPhase: Math.random() * Math.PI * 2,
        speechText: null,
        speechTimer: 0,
        armorMat,
      });
    }
  }

  private regGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.sharedGeos.push(g);
    return g;
  }

  private regMat<T extends THREE.Material>(m: T): T {
    this.sharedMats.push(m);
    return m;
  }

  public getActorPositions(): THREE.Vector3[] {
    const res: THREE.Vector3[] = [];
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.state !== 'defeated' && !a.isShopkeeper) {
        res.push(a.position);
      }
    }
    return res;
  }

  public getNearestCombatTarget(pos: THREE.Vector3, maxDist: number): EnemyActor | null {
    let best: EnemyActor | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.state === 'defeated') continue;
      const d = Math.hypot(e.position.x - pos.x, e.position.z - pos.z);
      if (d < bestDist && Math.abs(e.position.y - pos.y) < 3.6) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  public findNearestAttackableCitizen(
    origin: THREE.Vector3,
    maxRange: number,
    avoidCenter?: { x: number; z: number; radius: number },
  ): THREE.Vector3 | null {
    let bestPos: THREE.Vector3 | null = null;
    let bestDist = maxRange;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.isShopkeeper || a.protected || a.state === 'defeated') continue;
      if (
        avoidCenter &&
        Math.hypot(a.position.x - avoidCenter.x, a.position.z - avoidCenter.z) < avoidCenter.radius
      ) {
        continue;
      }
      const d = Math.hypot(a.position.x - origin.x, a.position.z - origin.z);
      if (d < bestDist) {
        bestDist = d;
        bestPos = a.position;
      }
    }
    return bestPos;
  }

  public applyMonsterAttackOnCitizen(
    attackerPos: THREE.Vector3,
    range: number,
    damage: number,
    onDefeatVfx: (pos: THREE.Vector3) => void,
    avoidCenter?: { x: number; z: number; radius: number },
  ): { hit: boolean; hitPos: THREE.Vector3 | null; appliedDamage: number } {
    let target: NpcActor | null = null;
    let bestDist = range;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.isShopkeeper || a.protected || a.state === 'defeated') continue;
      if (
        avoidCenter &&
        Math.hypot(a.position.x - avoidCenter.x, a.position.z - avoidCenter.z) < avoidCenter.radius
      ) {
        continue;
      }
      const d = Math.hypot(a.position.x - attackerPos.x, a.position.z - attackerPos.z);
      if (d <= bestDist) {
        bestDist = d;
        target = a;
      }
    }
    if (!target) {
      return { hit: false, hitPos: null, appliedDamage: 0 };
    }

    const cappedDamage = Math.max(8, Math.min(24, Math.round(damage * 0.65)));
    this.applyHit(
      target,
      cappedDamage,
      attackerPos,
      'other',
      () => {},
      onDefeatVfx,
    );

    // Alert nearby citizens to flee from the monster
    for (let i = 0; i < this.actors.length; i++) {
      const other = this.actors[i];
      if (other.isShopkeeper || other.state === 'defeated' || other === target) continue;
      const d = Math.hypot(other.position.x - attackerPos.x, other.position.z - attackerPos.z);
      if (d < 9.5) {
        const fx = other.position.x - attackerPos.x;
        const fz = other.position.z - attackerPos.z;
        const fl = Math.max(0.1, Math.hypot(fx, fz));
        other.knockVelX += (fx / fl) * 2.2;
        other.knockVelZ += (fz / fl) * 2.2;
        other.state = 'react';
        other.stateTimer = 2.4;
        other.browMood = 'alert';
        if (!other.speechText) {
          other.speechText = 'النجدة! الوحوش تهاجم المدينة!';
          other.speechTimer = 2.5;
        }
      }
    }

    return { hit: true, hitPos: target.position, appliedDamage: cappedDamage };
  }

  public findTalkTarget(playerPos: THREE.Vector3): NpcActor | null {
    let best: NpcActor | null = null;
    let bestDist = 2.9;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.isShopkeeper || a.state === 'defeated') continue;
      if (Math.abs(playerPos.y - a.position.y) >= 2.2) continue;
      const d = Math.hypot(playerPos.x - a.position.x, playerPos.z - a.position.z);
      if (d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    return best;
  }

  public getDialogueForNpc(npcId: string): NpcDialogueData | null {
    const a = this.actors.find((x) => x.id === npcId);
    if (!a) return null;
    a.speechTimer = Math.max(a.speechTimer, 2.5);
    a.browMood = 'friendly';
    if (!a.speechText) {
      a.speechText = 'أهلاً بك يا صديقي!';
    }
    return {
      npcId: a.id,
      nameAr: a.nameAr,
      roleAr: a.roleAr,
      districtAr: a.districtAr,
      isShopkeeper: a.isShopkeeper,
      shopType: a.shopType,
      greetingAr: a.dialogueLines[0] ?? 'أهلاً بك في المدينة الخام!',
      linesAr: a.dialogueLines,
    };
  }

  public facePlayer(npcId: string, playerPos: THREE.Vector3): void {
    const a = this.actors.find((x) => x.id === npcId);
    if (!a || a.state === 'defeated') return;
    a.yaw = Math.atan2(playerPos.x - a.position.x, playerPos.z - a.position.z);
    a.browMood = 'friendly';
    a.greetWaveTimer = 1.1;
    if (!a.isShopkeeper) {
      a.state = 'idle';
      a.stateTimer = 3.2;
    }
  }

  public notifyPlayerCombatNearby(playerPos: THREE.Vector3): void {
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.isShopkeeper || a.state === 'defeated') continue;
      if (Math.abs(a.position.y - playerPos.y) > 2.4) continue;
      const d = Math.hypot(a.position.x - playerPos.x, a.position.z - playerPos.z);
      if (d < 5.0 && a.state !== 'react') {
        a.state = 'react';
        a.stateTimer = 2.2;
        a.browMood = 'alert';
        a.yaw = Math.atan2(a.position.x - playerPos.x, a.position.z - playerPos.z);
        a.speechText = Math.random() > 0.5 ? 'على مهلك بسيفك!' : 'احذر، هنا مارة في الشارع!';
        a.speechTimer = 2.8;
      }
    }
  }

  /**
   * Resolves physical solid touch & collision between the main character and all NPCs/enemies.
   * Produces realistic push-apart, momentum transfer, stumble tilt, facial expression shift, and speech reaction.
   */
  public resolvePlayerTouchCollisions(
    playerPos: THREE.Vector3,
    playerVel: THREE.Vector3,
    delta: number,
    playerIsSprinting: boolean,
    skipPlayerPush: boolean,
    physics: CollisionWorld,
    onBumpFeedback?: (intensity: number) => void,
  ): void {
    const dt = Math.min(delta, 0.05);
    const playerSpeed = Math.hypot(playerVel.x, playerVel.z);

    // 1. Civilians & Shopkeepers
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.state === 'defeated') continue;
      if (Math.abs(playerPos.y - a.position.y) > 1.55) continue;

      const dx = playerPos.x - a.position.x;
      const dz = playerPos.z - a.position.z;
      const dist = Math.hypot(dx, dz);
      const minDist = a.isShopkeeper ? 0.68 : 0.72;

      if (dist < minDist) {
        let nx = 0;
        let nz = 1;
        if (dist > 0.001) {
          nx = dx / dist;
          nz = dz / dist;
        } else {
          nx = Math.sin(a.yaw);
          nz = Math.cos(a.yaw);
        }

        const overlap = minDist - dist;
        if (a.isShopkeeper) {
          if (!skipPlayerPush) {
            playerPos.x += nx * overlap;
            playerPos.z += nz * overlap;
          }
        } else {
          const prevAx = a.position.x;
          const prevAz = a.position.z;
          const playerShare = skipPlayerPush ? 0 : 0.38;
          const npcShare = skipPlayerPush ? 1.0 : 0.62;
          playerPos.x += nx * overlap * playerShare;
          playerPos.z += nz * overlap * playerShare;
          a.position.x -= nx * overlap * npcShare;
          a.position.z -= nz * overlap * npcShare;
          const postGround = physics.getGroundAt(a.position.x, a.position.z, a.position.y + 0.6);
          if (physics.isRiverWater(a.position.x, a.position.z, postGround.height)) {
            a.position.x = prevAx;
            a.position.z = prevAz;
            if (!skipPlayerPush) {
              playerPos.x += nx * overlap * (1 - playerShare);
              playerPos.z += nz * overlap * (1 - playerShare);
            }
          }
        }

        // Tactile bump impulse & reaction when player actively brushes or runs into them
        const relPush = Math.max(0, -(playerVel.x * nx + playerVel.z * nz));
        const impactStrength = THREE.MathUtils.clamp(
          (relPush + (playerIsSprinting ? 2.4 : 0.6)) / 7.5,
          0.25,
          1.0,
        );

        if (!a.isShopkeeper) {
          const knockImpulse = THREE.MathUtils.clamp(1.6 + relPush * 0.55, 1.4, 4.6);
          a.knockVelX -= nx * knockImpulse * dt * 8.5;
          a.knockVelZ -= nz * knockImpulse * dt * 8.5;
          physics.resolveHorizontal(a.position, 0.35, 1.72);
          const ground = physics.getGroundAt(a.position.x, a.position.z, a.position.y);
          if (!physics.isRiverWater(a.position.x, a.position.z, ground.height)) {
            a.position.y = ground.height;
          }
          a.root.position.copy(a.position);
        }

        if (a.bumpCooldown <= 0 && (playerSpeed > 0.35 || overlap > 0.04)) {
          a.bumpCooldown = 1.35;
          a.bumpCount += 1;
          onBumpFeedback?.(impactStrength);

          // Convert world knock direction into NPC local stumble tilt
          const sinY = Math.sin(a.yaw);
          const cosY = Math.cos(a.yaw);
          const localFwd = -nx * sinY - nz * cosY;
          const localRight = -nx * cosY + nz * sinY;
          const tiltScale = playerIsSprinting ? 0.32 : 0.18;
          a.bumpTiltX = THREE.MathUtils.clamp(localFwd * tiltScale, -0.34, 0.34);
          a.bumpTiltZ = THREE.MathUtils.clamp(-localRight * tiltScale, -0.28, 0.28);

          if (a.isShopkeeper) {
            a.browMood = 'alert';
            a.speechText = 'انتبه للطاولة يا صديقي!';
            a.speechTimer = 2.2;
          } else {
            // Stand up if seated and bumped firmly
            if (a.state === 'sit' && (playerIsSprinting || overlap > 0.08)) {
              a.state = 'idle';
              a.stateTimer = 2.4;
            } else if (a.state === 'chat') {
              a.state = 'idle';
              a.chatPartnerId = null;
              a.stateTimer = 2.2;
            }

            if (playerIsSprinting || a.bumpCount >= 2) {
              a.browMood = 'annoyed';
              a.speechText =
                BUMP_SPRINT_LINES[Math.floor(Math.random() * BUMP_SPRINT_LINES.length)];
              a.speechTimer = 2.6;
              a.state = 'react';
              a.stateTimer = 1.6;
              // Step aside orthogonally + away from player
              a.yaw = Math.atan2(-nx, -nz) + (Math.random() > 0.5 ? 0.55 : -0.55);
            } else {
              a.browMood = 'alert';
              a.speechText =
                BUMP_POLITE_LINES[Math.floor(Math.random() * BUMP_POLITE_LINES.length)];
              a.speechTimer = 2.4;
              if (a.state === 'walk') {
                a.state = 'idle';
                a.stateTimer = 1.6;
              }
              a.yaw = Math.atan2(playerPos.x - a.position.x, playerPos.z - a.position.z);
            }
          }
        }
      }
    }

    // 2. Enemy Warriors (solid tactile body contact + immediate combat wake-up)
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.state === 'defeated') continue;
      if (Math.abs(playerPos.y - e.position.y) > 1.55) continue;

      const dx = playerPos.x - e.position.x;
      const dz = playerPos.z - e.position.z;
      const dist = Math.hypot(dx, dz);
      const minDist = 0.76;

      if (dist < minDist) {
        const nx = dist > 0.001 ? dx / dist : Math.sin(e.yaw);
        const nz = dist > 0.001 ? dz / dist : Math.cos(e.yaw);
        const overlap = minDist - dist;

        const prevEx = e.position.x;
        const prevEz = e.position.z;
        const playerShare = skipPlayerPush ? 0 : 0.42;
        const enemyShare = skipPlayerPush ? 1.0 : 0.58;
        playerPos.x += nx * overlap * playerShare;
        playerPos.z += nz * overlap * playerShare;
        e.position.x -= nx * overlap * enemyShare;
        e.position.z -= nz * overlap * enemyShare;
        const postEnemyGround = physics.getGroundAt(e.position.x, e.position.z, e.position.y + 0.6);
        if (physics.isRiverWater(e.position.x, e.position.z, postEnemyGround.height)) {
          e.position.x = prevEx;
          e.position.z = prevEz;
          if (!skipPlayerPush) {
            playerPos.x += nx * overlap * (1 - playerShare);
            playerPos.z += nz * overlap * (1 - playerShare);
          }
        }

        const relPush = Math.max(0, -(playerVel.x * nx + playerVel.z * nz));
        e.knockVelX -= nx * Math.max(1.2, relPush * 0.45) * dt * 8;
        e.knockVelZ -= nz * Math.max(1.2, relPush * 0.45) * dt * 8;
        physics.resolveHorizontal(e.position, 0.38, 1.75);
        const ground = physics.getGroundAt(e.position.x, e.position.z, e.position.y);
        if (!physics.isRiverWater(e.position.x, e.position.z, ground.height)) {
          e.position.y = ground.height;
        }
        e.root.position.copy(e.position);

        if (e.bumpCooldown <= 0 && playerSpeed > 0.4) {
          e.bumpCooldown = 1.2;
          onBumpFeedback?.(THREE.MathUtils.clamp((relPush + 1.2) / 7.0, 0.3, 0.95));
          const sinY = Math.sin(e.yaw);
          const cosY = Math.cos(e.yaw);
          e.bumpTiltX = THREE.MathUtils.clamp((-nx * sinY - nz * cosY) * 0.24, -0.26, 0.26);
          e.bumpTiltZ = THREE.MathUtils.clamp((nx * cosY - nz * sinY) * 0.24, -0.22, 0.22);

          if (e.state === 'patrol' || e.state === 'return') {
            e.state = 'chase';
            e.speechText = 'تجرؤ على دفعي؟ واجهني!';
            e.speechTimer = 1.8;
          }
        }
      }
    }
  }

  /**
   * Applies fictional combat damage to a civilian NPC.
   * Ensures civilian defeat penalty fires strictly once per defeat and only when cause === 'player'.
   */
  public applyHit(
    actor: NpcActor,
    damage: number,
    attackerPos: THREE.Vector3,
    cause: 'player' | 'other',
    onCivilianDefeatedByPlayer: (npc: NpcActor) => void,
    onDefeatVfx: (pos: THREE.Vector3) => void,
  ): { hitApplied: boolean; defeatedNow: boolean } {
    if (actor.state === 'defeated') {
      return { hitApplied: false, defeatedNow: false };
    }

    actor.hitFlashTimer = 0.22;
    actor.yaw = Math.atan2(attackerPos.x - actor.position.x, attackerPos.z - actor.position.z);
    actor.browMood = 'annoyed';

    if (actor.protected) {
      actor.speechText = 'هذا متجر مسالم يا صديقي!';
      actor.speechTimer = 2.8;
      return { hitApplied: true, defeatedNow: false };
    }

    actor.hp = Math.max(0, actor.hp - damage);

    _npcTmpVec.set(actor.position.x - attackerPos.x, 0, actor.position.z - attackerPos.z);
    if (_npcTmpVec.lengthSq() > 0.001) {
      _npcTmpVec.normalize();
      actor.position.addScaledVector(_npcTmpVec, 0.38);
    }

    if (actor.hp <= 0) {
      actor.state = 'defeated';
      actor.respawnTimer = 18;
      actor.speechText = null;
      actor.speechTimer = 0;
      actor.root.visible = false;
      onDefeatVfx(actor.position);

      let defeatedNow = false;
      if (cause === 'player' && !actor.defeatHandled) {
        actor.defeatHandled = true;
        defeatedNow = true;
        onCivilianDefeatedByPlayer(actor);
      }
      return { hitApplied: true, defeatedNow };
    }

    actor.state = 'react';
    actor.stateTimer = 2.4;
    actor.speechText =
      cause === 'player'
        ? 'توقّف! لماذا تهاجم المدنيين؟'
        : Math.random() > 0.5
          ? 'النجدة! الوحوش تهاجمنا!'
          : 'أنقذونا! المدينة تتعرض لهجوم!';
    actor.speechTimer = 2.5;
    return { hitApplied: true, defeatedNow: false };
  }

  /**
   * Applies combat damage to an Enemy Bot.
   * Supports Guard mitigation (50% damage reduction), Dodge reaction, Stagger, and Coin Reward on defeat.
   * Never incurs civilian penalties.
   */
  public applyEnemyHit(
    enemy: EnemyActor,
    rawDamage: number,
    attackerPos: THREE.Vector3,
    isHeavy: boolean,
    onDefeated: (enemy: EnemyActor) => void,
    onDefeatVfx: (pos: THREE.Vector3) => void,
  ): { hitApplied: boolean; finalDamage: number; blocked: boolean; dodged: boolean; defeatedNow: boolean } {
    if (enemy.state === 'defeated') {
      return { hitApplied: false, finalDamage: 0, blocked: false, dodged: false, defeatedNow: false };
    }

    enemy.yaw = Math.atan2(attackerPos.x - enemy.position.x, attackerPos.z - enemy.position.z);

    if (enemy.state === 'dodge' && !isHeavy) {
      return { hitApplied: false, finalDamage: 0, blocked: false, dodged: true, defeatedNow: false };
    }

    const blocked = enemy.state === 'guard';
    const finalDamage = blocked ? Math.max(1, Math.round(rawDamage * 0.5)) : rawDamage;

    enemy.hitFlashTimer = 0.22;
    enemy.hp = Math.max(0, enemy.hp - finalDamage);

    _npcTmpVec.set(enemy.position.x - attackerPos.x, 0, enemy.position.z - attackerPos.z);
    if (_npcTmpVec.lengthSq() > 0.001) {
      _npcTmpVec.normalize();
      enemy.position.addScaledVector(_npcTmpVec, isHeavy ? 0.65 : 0.32);
    }

    if (enemy.hp <= 0) {
      enemy.state = 'defeated';
      enemy.shieldMesh.visible = false;
      enemy.respawnTimer = 22;
      enemy.defeatAnimTimer = 0.68;
      enemy.defeatReadyEmitted = false;
      enemy.speechText = null;
      enemy.speechTimer = 0;
      onDefeatVfx(enemy.position);
      onDefeated(enemy);
      return { hitApplied: true, finalDamage, blocked, dodged: false, defeatedNow: true };
    }

    if (!blocked && enemy.state !== 'stagger') {
      const roll = Math.random();
      if (roll < 0.18 && !isHeavy) {
        enemy.state = 'dodge';
        enemy.stateTimer = 0.34;
        const sideSign = Math.random() > 0.5 ? 1 : -1;
        const perpYaw = enemy.yaw + sideSign * (Math.PI / 2);
        enemy.dodgeDirX = Math.sin(perpYaw);
        enemy.dodgeDirZ = Math.cos(perpYaw);
        enemy.speechText = 'مراوغة!';
        enemy.speechTimer = 1.1;
      } else if (roll < 0.36) {
        enemy.state = 'guard';
        enemy.stateTimer = 1.05;
        enemy.shieldMesh.visible = true;
        enemy.speechText = 'دفاع!';
        enemy.speechTimer = 1.1;
      } else {
        enemy.state = 'stagger';
        enemy.stateTimer = isHeavy ? 0.45 : 0.28;
        enemy.shieldMesh.visible = false;
      }
    } else if (blocked) {
      enemy.speechText = 'صدّ الضربة!';
      enemy.speechTimer = 1.1;
    }

    return { hitApplied: true, finalDamage, blocked, dodged: false, defeatedNow: false };
  }

  private populateAvoidCircles(
    playerX: number,
    playerZ: number,
    playerY: number,
    includePlayer: boolean,
    extraAvoidCircles: AvoidCircle[],
  ): { withoutPlayer: AvoidCircle[]; withPlayer: AvoidCircle[] } {
    const base = this.dynamicAvoidScratch;
    base.length = 0;

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.state === 'defeated') continue;
      base.push({
        id: a.id,
        x: a.position.x,
        z: a.position.z,
        y: a.position.y,
        radius: a.isShopkeeper ? 1.05 : 0.96,
      });
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.state === 'defeated') continue;
      base.push({
        id: e.id,
        x: e.position.x,
        z: e.position.z,
        y: e.position.y,
        radius: 1.02,
      });
    }
    for (let i = 0; i < extraAvoidCircles.length; i++) {
      base.push(extraAvoidCircles[i]);
    }

    const withPlayer = this.dynamicAvoidWithPlayerScratch;
    withPlayer.length = 0;
    for (let i = 0; i < base.length; i++) {
      withPlayer.push(base[i]);
    }
    if (includePlayer) {
      withPlayer.push({
        id: '__player__',
        x: playerX,
        z: playerZ,
        y: playerY,
        radius: 1.25,
      });
    }
    return { withoutPlayer: base, withPlayer };
  }

  private getSteeredNavPoint(
    entity: {
      navPath: Array<{ x: number; z: number }>;
      navIndex: number;
      navTimer: number;
      navGoalX: number;
      navGoalZ: number;
      position: THREE.Vector3;
    },
    goalX: number,
    goalZ: number,
    goalY: number,
    physics: CollisionWorld,
    dt: number,
    repathInterval = 1.6,
  ): { x: number; z: number } {
    entity.navTimer -= dt;
    const goalMoved = Math.hypot(goalX - entity.navGoalX, goalZ - entity.navGoalZ) > 1.35;
    if (entity.navTimer <= 0 || goalMoved || entity.navPath.length === 0) {
      entity.navPath = physics.findPath(
        entity.position.x,
        entity.position.z,
        entity.position.y,
        goalX,
        goalZ,
        goalY,
      );
      entity.navIndex = 0;
      entity.navTimer = repathInterval;
      entity.navGoalX = goalX;
      entity.navGoalZ = goalZ;
    }

    while (entity.navIndex < entity.navPath.length - 1) {
      const cur = entity.navPath[entity.navIndex];
      const next = entity.navPath[entity.navIndex + 1];
      const distCur = Math.hypot(cur.x - entity.position.x, cur.z - entity.position.z);
      if (
        distCur < 0.85 ||
        physics.isSegmentClear(entity.position.x, entity.position.z, next.x, next.z, entity.position.y, 0.66)
      ) {
        entity.navIndex++;
      } else {
        break;
      }
    }

    return entity.navPath[entity.navIndex] ?? { x: goalX, z: goalZ };
  }

  private stepBotMotion(
    bot: {
      id: string;
      position: THREE.Vector3;
      yaw: number;
      steerBias: 1 | -1;
      stuckTimer: number;
      lastProgressX: number;
      lastProgressZ: number;
      navTimer: number;
    },
    targetX: number,
    targetZ: number,
    speed: number,
    turnRate: number,
    dt: number,
    physics: CollisionWorld,
    avoidCircles: AvoidCircle[],
    clearRadius = 0.64,
  ): { movedSpeed: number; stuck: boolean } {
    if (speed <= 0.01) {
      return { movedSpeed: 0, stuck: false };
    }

    const desiredYaw = Math.atan2(targetX - bot.position.x, targetZ - bot.position.z);
    const steer = steerAroundObstacles(
      bot.id,
      bot.position.x,
      bot.position.z,
      bot.position.y,
      desiredYaw,
      bot.yaw,
      bot.steerBias,
      speed,
      physics,
      avoidCircles,
      clearRadius,
    );
    bot.steerBias = steer.newBias;

    const blendX = Math.sin(steer.yaw) + steer.repulsionX * 0.68;
    const blendZ = Math.cos(steer.yaw) + steer.repulsionZ * 0.68;
    const blendedYaw =
      Math.hypot(blendX, blendZ) > 0.08 ? Math.atan2(blendX, blendZ) : steer.yaw;

    bot.yaw += wrapAngleDiff(blendedYaw, bot.yaw) * (1 - Math.exp(-turnRate * dt));

    const tryMove = (yaw: number): boolean => {
      const nextX = bot.position.x + Math.sin(yaw) * speed * dt;
      const nextZ = bot.position.z + Math.cos(yaw) * speed * dt;
      const nextG = physics.getGroundAt(nextX, nextZ, bot.position.y + 0.55);
      if (Math.abs(nextG.height - bot.position.y) > 0.85) return false;
      if (physics.isRiverWater(nextX, nextZ, nextG.height)) return false;
      if (physics.isPointBlocked(nextX, nextZ, bot.position.y, 0.46, 1.72, 0.45)) return false;
      bot.position.x = nextX;
      bot.position.z = nextZ;
      return true;
    };

    let moved = tryMove(bot.yaw);
    if (!moved) {
      moved = tryMove(steer.yaw);
    }

    const prog = Math.hypot(
      bot.position.x - bot.lastProgressX,
      bot.position.z - bot.lastProgressZ,
    );
    let stuck = false;
    if (prog > 0.25) {
      bot.lastProgressX = bot.position.x;
      bot.lastProgressZ = bot.position.z;
      bot.stuckTimer = 0;
    } else {
      bot.stuckTimer += dt;
      if (bot.stuckTimer > 1.35) {
        bot.steerBias = bot.steerBias === 1 ? -1 : 1;
        bot.navTimer = 0;
        stuck = true;
      }
    }

    return { movedSpeed: moved ? speed : 0, stuck };
  }

  public updateEnemies(
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerInsideBuilding: boolean,
    physics: CollisionWorld,
    onAttackPlayer: (rawDamage: number, reasonAr: string) => void,
    extraAvoidCircles: AvoidCircle[] = [],
    onShadowReady?: (enemy: EnemyActor) => void,
  ): void {
    const dt = Math.min(delta, 0.05);
    this.enemyFrameTick = (this.enemyFrameTick + 1) & 1023;
    const avoidSets = this.populateAvoidCircles(
      playerPos.x,
      playerPos.z,
      playerPos.y,
      !playerInsideBuilding,
      extraAvoidCircles,
    );

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];

      if (e.speechTimer > 0) {
        e.speechTimer -= dt;
        if (e.speechTimer <= 0) e.speechText = null;
      }
      if (e.bumpCooldown > 0) e.bumpCooldown = Math.max(0, e.bumpCooldown - dt);
      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
        e.armorMat.emissive.setHex(0xff6644);
        e.armorMat.emissiveIntensity = (e.hitFlashTimer / 0.22) * 0.85;
      } else if (e.armorMat.emissiveIntensity > 0) {
        e.armorMat.emissiveIntensity = 0;
      }

      if (e.state === 'defeated') {
        if (!e.defeatReadyEmitted) {
          e.defeatAnimTimer = Math.max(0, e.defeatAnimTimer - dt);
          const p = 1 - e.defeatAnimTimer / 0.68;
          const smooth = p * p * (3 - 2 * p);
          e.bodyPivot.position.y = -0.52 * smooth;
          e.bodyPivot.rotation.x = 1.15 * smooth;
          e.leftArm.rotation.x = -0.65 * smooth;
          e.rightArm.rotation.x = -0.8 * smooth;
          e.leftLeg.rotation.x = -0.55 * smooth;
          e.rightLeg.rotation.x = 0.28 * smooth;
          e.root.position.copy(e.position);

          if (e.defeatAnimTimer <= 0) {
            e.defeatReadyEmitted = true;
            e.root.visible = false;
            e.bodyPivot.position.y = 0;
            e.bodyPivot.rotation.set(0, 0, 0);
            e.leftArm.rotation.set(0, 0, 0);
            e.rightArm.rotation.set(0, 0, 0);
            e.leftLeg.rotation.set(0, 0, 0);
            e.rightLeg.rotation.set(0, 0, 0);
            onShadowReady?.(e);
          }
        }

        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          e.hp = e.maxHp;
          e.position.copy(e.spawnPos);
          e.position.y = physics.getGroundAt(e.spawnPos.x, e.spawnPos.z, e.spawnPos.y + 4).height;
          e.state = 'patrol';
          e.defeatAnimTimer = 0;
          e.defeatReadyEmitted = false;
          e.navPath = [];
          e.navIndex = 0;
          e.navTimer = 0;
          e.stuckTimer = 0;
          e.lastProgressX = e.position.x;
          e.lastProgressZ = e.position.z;
          e.shieldMesh.visible = false;
          e.bodyPivot.position.y = 0;
          e.bodyPivot.rotation.set(0, 0, 0);
          e.root.position.copy(e.position);
          e.root.visible = true;
          e.knockVelX = 0;
          e.knockVelZ = 0;
          e.bumpTiltX = 0;
          e.bumpTiltZ = 0;
        }
        continue;
      }

      // Apply knock momentum & decay bump tilt smoothly
      if (Math.abs(e.knockVelX) > 0.01 || Math.abs(e.knockVelZ) > 0.01) {
        const kx = e.position.x + e.knockVelX * dt;
        const kz = e.position.z + e.knockVelZ * dt;
        const kg = physics.getGroundAt(kx, kz, e.position.y + 0.6);
        if (
          !physics.isRiverWater(kx, kz, kg.height) &&
          !physics.isPointBlocked(kx, kz, e.position.y, 0.42, 1.75)
        ) {
          e.position.x = kx;
          e.position.z = kz;
          e.knockVelX = THREE.MathUtils.damp(e.knockVelX, 0, 12, dt);
          e.knockVelZ = THREE.MathUtils.damp(e.knockVelZ, 0, 12, dt);
        } else {
          e.knockVelX = 0;
          e.knockVelZ = 0;
        }
      }
      e.bumpTiltX = THREE.MathUtils.damp(e.bumpTiltX, 0, 10, dt);
      e.bumpTiltZ = THREE.MathUtils.damp(e.bumpTiltZ, 0, 10, dt);

      const distToPlayer = Math.hypot(playerPos.x - e.position.x, playerPos.z - e.position.z);
      if (
        e.state === 'patrol' &&
        distToPlayer > 40 &&
        Math.abs(e.knockVelX) <= 0.01 &&
        Math.abs(e.knockVelZ) <= 0.01
      ) {
        e.aiSkipAccum = (e.aiSkipAccum ?? 0) + dt;
        if ((i + this.enemyFrameTick) % 3 !== 0) {
          continue;
        }
      }
      const stepDt = Math.min(0.15, dt + (e.aiSkipAccum ?? 0));
      e.aiSkipAccum = 0;
      const distFromSpawn = Math.hypot(e.position.x - e.spawnPos.x, e.position.z - e.spawnPos.z);
      const heightDiff = Math.abs(playerPos.y - e.position.y);
      const canEngagePlayer = !playerInsideBuilding && heightDiff < 3.4;

      let moveSpeed = 0;
      e.shieldMesh.visible = e.state === 'guard';

      if (e.state === 'stagger') {
        e.stateTimer -= dt;
        e.bodyPivot.rotation.x = THREE.MathUtils.damp(e.bodyPivot.rotation.x, -0.24, 14, dt);
        e.bodyPivot.rotation.z = THREE.MathUtils.damp(e.bodyPivot.rotation.z, e.bumpTiltZ, 12, dt);
        if (e.stateTimer <= 0) {
          e.state = canEngagePlayer && distToPlayer < 13 ? 'chase' : 'patrol';
          e.navTimer = 0;
        }
      } else {
        e.bodyPivot.rotation.x = THREE.MathUtils.damp(e.bodyPivot.rotation.x, e.bumpTiltX, 12, dt);
        e.bodyPivot.rotation.z = THREE.MathUtils.damp(e.bodyPivot.rotation.z, e.bumpTiltZ, 12, dt);

        if (e.state === 'dodge') {
          e.stateTimer -= dt;
          const dodgeSpd = e.speed * 1.9;
          const nextX = e.position.x + e.dodgeDirX * dodgeSpd * dt;
          const nextZ = e.position.z + e.dodgeDirZ * dodgeSpd * dt;
          if (physics.isSegmentClear(e.position.x, e.position.z, nextX, nextZ, e.position.y, 0.48)) {
            e.position.x = nextX;
            e.position.z = nextZ;
            moveSpeed = dodgeSpd;
          }
          if (e.stateTimer <= 0) {
            e.state = canEngagePlayer && distToPlayer < 13 ? 'chase' : 'patrol';
            e.navTimer = 0;
          }
        } else if (e.state === 'guard') {
          e.stateTimer -= dt;
          const targetYaw = Math.atan2(playerPos.x - e.position.x, playerPos.z - e.position.z);
          e.yaw += wrapAngleDiff(targetYaw, e.yaw) * (1 - Math.exp(-9 * dt));
          e.leftArm.rotation.x = THREE.MathUtils.damp(e.leftArm.rotation.x, -1.15, 14, dt);
          e.rightArm.rotation.x = THREE.MathUtils.damp(e.rightArm.rotation.x, -0.65, 14, dt);
          if (e.stateTimer <= 0) {
            e.shieldMesh.visible = false;
            e.state = canEngagePlayer && distToPlayer < 13 ? 'chase' : 'patrol';
            e.navTimer = 0;
          }
        } else if (e.state === 'windup') {
          e.stateTimer -= dt;
          const targetYaw = Math.atan2(playerPos.x - e.position.x, playerPos.z - e.position.z);
          e.yaw += wrapAngleDiff(targetYaw, e.yaw) * (1 - Math.exp(-10 * dt));

          const raiseAngle = e.attackPattern === 'heavy' ? -2.25 : -1.75;
          e.rightArm.rotation.x = THREE.MathUtils.damp(e.rightArm.rotation.x, raiseAngle, 16, dt);
          e.leftArm.rotation.x = THREE.MathUtils.damp(e.leftArm.rotation.x, -0.5, 12, dt);

          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.28;
            e.attackHitDone = false;
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          if (e.attackPattern === 'lunge') {
            const lungeSpd = e.speed * 1.45;
            const nextX = e.position.x + Math.sin(e.yaw) * lungeSpd * dt;
            const nextZ = e.position.z + Math.cos(e.yaw) * lungeSpd * dt;
            const nextG = physics.getGroundAt(nextX, nextZ, e.position.y + 0.55);
            if (
              !physics.isRiverWater(nextX, nextZ, nextG.height) &&
              !physics.isPointBlocked(nextX, nextZ, e.position.y, 0.45)
            ) {
              e.position.x = nextX;
              e.position.z = nextZ;
              moveSpeed = lungeSpd;
            }
          }
          e.rightArm.rotation.x = THREE.MathUtils.damp(e.rightArm.rotation.x, 0.55, 22, dt);

          if (!e.attackHitDone && e.stateTimer <= 0.17) {
            e.attackHitDone = true;
            if (canEngagePlayer && distToPlayer <= 2.65) {
              const mult =
                e.attackPattern === 'heavy' ? 1.45 : e.attackPattern === 'lunge' ? 1.2 : 1.0;
              const label =
                e.attackPattern === 'heavy'
                  ? `ضربة ثقيلة من ${e.nameAr}`
                  : e.attackPattern === 'lunge'
                    ? `اندفاعة من ${e.nameAr}`
                    : `هجوم ${e.nameAr}`;
              onAttackPlayer(Math.round(e.baseDamage * mult), label);
            }
          }

          if (e.stateTimer <= 0) {
            e.attackCooldown = 0.95 + Math.random() * 0.55;
            if (Math.random() < 0.35) e.circleDir = e.circleDir === 1 ? -1 : 1;
            e.state = canEngagePlayer && distToPlayer < 13 ? 'chase' : 'return';
            e.navTimer = 0;
          }
        } else if (e.state === 'return') {
          const dx = e.spawnPos.x - e.position.x;
          const dz = e.spawnPos.z - e.position.z;
          const distHome = Math.hypot(dx, dz);
          e.hp = Math.min(e.maxHp, e.hp + dt * 8);
          if (distHome < 0.85) {
            e.state = 'patrol';
            e.hp = e.maxHp;
            e.navTimer = 0;
          } else {
            const navPt = this.getSteeredNavPoint(
              e,
              e.spawnPos.x,
              e.spawnPos.z,
              e.spawnPos.y,
              physics,
              dt,
              1.4,
            );
            const res = this.stepBotMotion(
              e,
              navPt.x,
              navPt.z,
              e.speed * 0.85,
              8,
              dt,
              physics,
              avoidSets.withPlayer,
              0.62,
            );
            moveSpeed = res.movedSpeed;
          }
        } else if (e.state === 'chase') {
          if (!canEngagePlayer || distToPlayer > 17.5 || distFromSpawn > 19) {
            e.state = 'return';
            e.navTimer = 0;
            e.speechText = 'سأعود إلى موقعي!';
            e.speechTimer = 1.6;
          } else if (distToPlayer <= 2.25 && e.attackCooldown <= 0) {
            const roll = Math.random();
            if (roll < 0.42) {
              e.attackPattern = 'quick';
              e.stateTimer = 0.28;
            } else if (roll < 0.74) {
              e.attackPattern = 'lunge';
              e.stateTimer = 0.36;
            } else {
              e.attackPattern = 'heavy';
              e.stateTimer = 0.54;
              e.speechText = 'احذر!';
              e.speechTimer = 0.8;
            }
            e.state = 'windup';
          } else {
            const desiredYaw = Math.atan2(playerPos.x - e.position.x, playerPos.z - e.position.z);
            if (distToPlayer <= 2.9 && e.attackCooldown > 0) {
              // Tactical combat strafe around the player without touching props/walls/water
              e.yaw += wrapAngleDiff(desiredYaw, e.yaw) * (1 - Math.exp(-10 * dt));
              const strafeYaw = desiredYaw + e.circleDir * (Math.PI * 0.5);
              const strafeSpd = e.speed * 0.55;
              const nextX = e.position.x + Math.sin(strafeYaw) * strafeSpd * dt;
              const nextZ = e.position.z + Math.cos(strafeYaw) * strafeSpd * dt;
              if (
                physics.isSegmentClear(e.position.x, e.position.z, nextX, nextZ, e.position.y, 0.54)
              ) {
                e.position.x = nextX;
                e.position.z = nextZ;
                moveSpeed = strafeSpd;
              } else {
                e.circleDir = e.circleDir === 1 ? -1 : 1;
              }
            } else if (distToPlayer > 1.7) {
              const navPt = this.getSteeredNavPoint(
                e,
                playerPos.x,
                playerPos.z,
                playerPos.y,
                physics,
                dt,
                0.7,
              );
              const res = this.stepBotMotion(
                e,
                navPt.x,
                navPt.z,
                e.speed,
                9,
                dt,
                physics,
                avoidSets.withoutPlayer,
                0.60,
              );
              moveSpeed = res.movedSpeed;
            }
          }
        } else {
          // Patrol
          if (canEngagePlayer && distToPlayer < 10.5) {
            e.state = 'chase';
            e.navTimer = 0;
            e.speechText = 'توقّف مكانك!';
            e.speechTimer = 1.6;
          } else if (e.patrolPoints.length > 0) {
            const target = e.patrolPoints[e.patrolIndex];
            const dx = target.x - e.position.x;
            const dz = target.y - e.position.z;
            if (Math.hypot(dx, dz) < 0.85) {
              e.patrolIndex = (e.patrolIndex + 1) % e.patrolPoints.length;
              e.navTimer = 0;
              e.stuckTimer = 0;
            } else {
              const goalY = physics.getGroundAt(target.x, target.y, e.position.y + 4).height;
              const navPt = this.getSteeredNavPoint(e, target.x, target.y, goalY, physics, stepDt, 1.8);
              const res = this.stepBotMotion(
                e,
                navPt.x,
                navPt.z,
                e.speed * 0.52,
                7,
                stepDt,
                physics,
                avoidSets.withPlayer,
                0.62,
              );
              moveSpeed = res.movedSpeed;
              if (e.stuckTimer > 2.3) {
                e.patrolIndex = (e.patrolIndex + 1) % e.patrolPoints.length;
                e.navTimer = 0;
                e.stuckTimer = 0;
              }
            }
          }
        }
      }

      if (distToPlayer < 22) {
        // Enemy head tracks nearby player naturally
        let targetHeadYaw = 0;
        let targetHeadPitch = 0;
        if (canEngagePlayer && distToPlayer < 12) {
          const toPlayerYaw = Math.atan2(playerPos.x - e.position.x, playerPos.z - e.position.z);
          targetHeadYaw = THREE.MathUtils.clamp(wrapAngleDiff(toPlayerYaw, e.yaw), -0.68, 0.68);
          targetHeadPitch = THREE.MathUtils.clamp((e.position.y - playerPos.y) * 0.15, -0.22, 0.22);
        }
        e.headYaw = THREE.MathUtils.damp(e.headYaw, targetHeadYaw, 10, stepDt);
        e.headPitch = THREE.MathUtils.damp(e.headPitch, targetHeadPitch, 10, stepDt);
        e.head.rotation.y = e.headYaw;
        e.head.rotation.x = e.headPitch;

        if (e.blinkProgress > 0) {
          e.blinkProgress += stepDt / 0.13;
          const blinkWave = Math.sin(Math.min(1, e.blinkProgress) * Math.PI);
          const lidX = THREE.MathUtils.lerp(-0.22, 0.36, blinkWave);
          e.leftUpperLid.rotation.x = lidX;
          e.rightUpperLid.rotation.x = lidX;
          if (e.blinkProgress >= 1) {
            e.blinkProgress = 0;
            e.blinkTimer = 2.6 + Math.random() * 2.8;
          }
        } else {
          e.blinkTimer -= stepDt;
          if (e.blinkTimer <= 0) e.blinkProgress = 0.001;
          e.leftUpperLid.rotation.x = THREE.MathUtils.damp(e.leftUpperLid.rotation.x, -0.18, 14, stepDt);
          e.rightUpperLid.rotation.x = THREE.MathUtils.damp(e.rightUpperLid.rotation.x, -0.18, 14, stepDt);
        }
      }

      physics.resolveHorizontal(e.position, 0.42, 1.75);
      const ground = physics.getGroundAt(e.position.x, e.position.z, e.position.y);
      e.position.y = ground.height;

      if (moveSpeed > 0.15) {
        e.walkPhase += stepDt * moveSpeed * 3.8;
        const swing = Math.sin(e.walkPhase) * 0.55;
        e.leftLeg.rotation.x = swing;
        e.rightLeg.rotation.x = -swing;
        if (e.state === 'patrol' || e.state === 'chase' || e.state === 'return') {
          e.leftArm.rotation.x = -swing * 0.55;
          e.rightArm.rotation.x = -0.35 + swing * 0.25;
        }
        e.bodyPivot.position.y = Math.abs(Math.cos(e.walkPhase)) * 0.04;
      } else if (e.state !== 'windup' && e.state !== 'attack' && e.state !== 'guard') {
        e.leftLeg.rotation.x = THREE.MathUtils.damp(e.leftLeg.rotation.x, 0, 10, stepDt);
        e.rightLeg.rotation.x = THREE.MathUtils.damp(e.rightLeg.rotation.x, 0, 10, stepDt);
        e.leftArm.rotation.x = THREE.MathUtils.damp(
          e.leftArm.rotation.x,
          Math.sin(elapsed * 2 + i) * 0.05,
          8,
          stepDt,
        );
        e.rightArm.rotation.x = THREE.MathUtils.damp(e.rightArm.rotation.x, -0.35, 8, stepDt);
        e.bodyPivot.position.y = THREE.MathUtils.damp(e.bodyPivot.position.y, 0, 10, stepDt);
      }

      e.root.position.copy(e.position);
      e.root.rotation.y = e.yaw;
    }
  }

  public update(
    delta: number,
    elapsed: number,
    playerCtx: NpcPlayerContext,
    physics: CollisionWorld,
    extraAvoidCircles: AvoidCircle[] = [],
  ): void {
    const dt = Math.min(delta, 0.05);
    this.npcFrameTick = (this.npcFrameTick + 1) & 1023;
    const playerPos = playerCtx.pos;
    if (this.globalProximitySpeechCooldown > 0) {
      this.globalProximitySpeechCooldown = Math.max(0, this.globalProximitySpeechCooldown - dt);
    }

    const predPlayerX = playerPos.x + playerCtx.vel.x * 0.35;
    const predPlayerZ = playerPos.z + playerCtx.vel.z * 0.35;
    const avoidAll = this.populateAvoidCircles(
      predPlayerX,
      predPlayerZ,
      playerPos.y,
      !playerCtx.insideBuildingId,
      extraAvoidCircles,
    ).withPlayer;

    // 1. Pairwise NPC chat triggers (only when near the player, height-checked & suppressed right beside player)
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.isShopkeeper || a.state === 'defeated') continue;
      if (a.chatCooldown > 0) a.chatCooldown = Math.max(0, a.chatCooldown - dt);
      if ((a.state === 'walk' || a.state === 'idle') && a.chatCooldown <= 0) {
        const dpA = Math.hypot(a.position.x - playerPos.x, a.position.z - playerPos.z);
        if (dpA < 3.4 || dpA > 35) continue;
        for (let j = i + 1; j < this.actors.length; j++) {
          const b = this.actors[j];
          if (b.isShopkeeper || b.state === 'defeated') continue;
          if ((b.state !== 'walk' && b.state !== 'idle') || b.chatCooldown > 0) continue;
          if (Math.abs(a.position.y - b.position.y) >= 1.5) continue;
          const dpB = Math.hypot(b.position.x - playerPos.x, b.position.z - playerPos.z);
          if (dpB < 3.4) continue;
          const dist = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
          if (dist < 2.35 && dist > 0.75) {
            const pair = MICRO_CHAT_PAIRS[Math.floor(Math.random() * MICRO_CHAT_PAIRS.length)];
            a.state = 'chat';
            b.state = 'chat';
            a.stateTimer = 4.2;
            b.stateTimer = 4.2;
            a.chatCooldown = 22 + Math.random() * 14;
            b.chatCooldown = 22 + Math.random() * 14;
            a.chatPartnerId = b.id;
            b.chatPartnerId = a.id;
            a.browMood = 'friendly';
            b.browMood = 'friendly';
            a.speechText = pair[0];
            b.speechText = pair[1];
            a.speechTimer = 3.8;
            b.speechTimer = 3.8;
            break;
          }
        }
      }
    }

    // 2. Step each NPC actor
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];

      if (a.speechTimer > 0) {
        a.speechTimer -= dt;
        if (a.speechTimer <= 0) a.speechText = null;
      }
      if (a.awarenessCooldown > 0) a.awarenessCooldown = Math.max(0, a.awarenessCooldown - dt);
      if (a.bumpCooldown > 0) a.bumpCooldown = Math.max(0, a.bumpCooldown - dt);
      if (a.greetWaveTimer > 0) a.greetWaveTimer = Math.max(0, a.greetWaveTimer - dt);
      if (a.bumpCount > 0 && a.bumpCooldown <= 0) a.bumpCount = 0;

      if (a.hitFlashTimer > 0) {
        a.hitFlashTimer = Math.max(0, a.hitFlashTimer - dt);
        a.shirtMat.emissive.setHex(0xff9966);
        a.shirtMat.emissiveIntensity = (a.hitFlashTimer / 0.22) * 0.7;
      } else if (a.shirtMat.emissiveIntensity > 0) {
        a.shirtMat.emissiveIntensity = 0;
      }

      if (a.state === 'defeated') {
        a.respawnTimer -= dt;
        if (a.respawnTimer <= 0) {
          a.hp = a.maxHp;
          a.defeatHandled = false;
          a.position.copy(a.spawnPos);
          a.position.y = physics.getGroundAt(a.spawnPos.x, a.spawnPos.z, a.spawnPos.y + 4).height;
          a.state = 'walk';
          a.wpIndex = a.waypoints.length > 1 ? 1 : 0;
          a.navPath = [];
          a.navIndex = 0;
          a.navTimer = 0;
          a.stuckTimer = 0;
          a.lastProgressX = a.position.x;
          a.lastProgressZ = a.position.z;
          a.root.visible = true;
          a.bodyPivot.position.y = 0;
          a.bodyPivot.position.z = 0;
          a.knockVelX = 0;
          a.knockVelZ = 0;
          a.bumpTiltX = 0;
          a.bumpTiltZ = 0;
          a.browMood = 'neutral';
        }
        continue;
      }

      const dxP = playerPos.x - a.position.x;
      const dzP = playerPos.z - a.position.z;
      const distPlayer = Math.hypot(dxP, dzP);
      if (
        !a.isShopkeeper &&
        distPlayer > 44 &&
        (a.state === 'walk' || a.state === 'idle') &&
        a.speechTimer <= 0 &&
        Math.abs(a.knockVelX) <= 0.01 &&
        Math.abs(a.knockVelZ) <= 0.01
      ) {
        a.aiSkipAccum = (a.aiSkipAccum ?? 0) + dt;
        if ((i + this.npcFrameTick) % 3 !== 0) {
          continue;
        }
      }
      const stepDt = Math.min(0.15, dt + (a.aiSkipAccum ?? 0));
      a.aiSkipAccum = 0;
      const dyPlayer = Math.abs(playerPos.y - a.position.y);
      const playerOnSameFloor = dyPlayer < 2.2;
      const angleToPlayer = Math.atan2(dxP, dzP);

      // Decay stumble tilt & apply knockback momentum
      a.bumpTiltX = THREE.MathUtils.damp(a.bumpTiltX, 0, 9, dt);
      a.bumpTiltZ = THREE.MathUtils.damp(a.bumpTiltZ, 0, 9, dt);
      a.bodyPivot.rotation.x = THREE.MathUtils.damp(a.bodyPivot.rotation.x, a.bumpTiltX, 14, dt);
      a.bodyPivot.rotation.z = THREE.MathUtils.damp(a.bodyPivot.rotation.z, a.bumpTiltZ, 14, dt);

      if (!a.isShopkeeper && (Math.abs(a.knockVelX) > 0.01 || Math.abs(a.knockVelZ) > 0.01)) {
        const kx = a.position.x + a.knockVelX * dt;
        const kz = a.position.z + a.knockVelZ * dt;
        const kg = physics.getGroundAt(kx, kz, a.position.y + 0.6);
        if (
          !physics.isRiverWater(kx, kz, kg.height) &&
          !physics.isPointBlocked(kx, kz, a.position.y, 0.42, 1.72)
        ) {
          a.position.x = kx;
          a.position.z = kz;
          a.knockVelX = THREE.MathUtils.damp(a.knockVelX, 0, 11, dt);
          a.knockVelZ = THREE.MathUtils.damp(a.knockVelZ, 0, 11, dt);
        } else {
          a.knockVelX = 0;
          a.knockVelZ = 0;
        }
      }

      // Smart Multi-Zone Proximity Awareness & Contextual Speech
      const seesPlayer =
        playerOnSameFloor &&
        distPlayer < 7.5 &&
        (distPlayer < 3.4 || Math.abs(wrapAngleDiff(angleToPlayer, a.yaw)) < 1.28);

      if (seesPlayer && a.state !== 'react') {
        if (playerCtx.isAttacking && distPlayer < 5.0 && !a.isShopkeeper) {
          a.state = 'react';
          a.stateTimer = 2.2;
          a.browMood = 'alert';
          a.speechText = 'انتبه! هل أنت في قتال هنا؟';
          a.speechTimer = 2.4;
          a.awarenessCooldown = 10;
        } else if (
          playerCtx.hasSword &&
          distPlayer < 3.8 &&
          a.awarenessCooldown <= 0 &&
          this.globalProximitySpeechCooldown <= 0 &&
          !a.isShopkeeper
        ) {
          a.awarenessCooldown = 14;
          this.globalProximitySpeechCooldown = 3.5;
          a.browMood = 'alert';
          a.speechText = SWORD_NEAR_LINES[Math.floor(Math.random() * SWORD_NEAR_LINES.length)];
          a.speechTimer = 2.6;
        } else if (
          playerCtx.isSprinting &&
          playerCtx.speed > 5.0 &&
          distPlayer < 3.4 &&
          a.awarenessCooldown <= 0 &&
          !a.isShopkeeper
        ) {
          a.awarenessCooldown = 10;
          a.browMood = 'alert';
          a.speechText = 'على مهلك يا بطل!';
          a.speechTimer = 2.0;
        } else if (
          distPlayer < (a.isShopkeeper ? 3.8 : 3.2) &&
          a.awarenessCooldown <= 0 &&
          this.globalProximitySpeechCooldown <= 0 &&
          !a.speechText
        ) {
          a.awarenessCooldown = 15 + Math.random() * 8;
          this.globalProximitySpeechCooldown = 3.8;
          a.browMood = 'friendly';
          a.greetWaveTimer = a.isShopkeeper ? 1.1 : 1.3;
          if (a.isShopkeeper) {
            a.speechText = `أهلاً بك في ${a.districtAr}! تفضل عندي.`;
          } else {
            const greetingPool =
              playerCtx.timeOfDay === 'dawn'
                ? ['صباح الخير يا بطل!', 'صباح النور، يوم مبارك!']
                : playerCtx.timeOfDay === 'dusk'
                  ? ['مساء النور يا صديقي!', 'طاب مساؤك في أحياء الشام!']
                  : ['أهلاً وسهلاً بك!', 'حياك الله في ساحتنا!'];
            a.speechText = greetingPool[Math.floor(Math.random() * greetingPool.length)];
            if (a.state === 'walk' && distPlayer < 2.75) {
              a.state = 'idle';
              a.stateTimer = 1.8;
            }
          }
          a.speechTimer = 2.6;
        }
      }

      // Articulated Head, Eyebrow & Blink tracking (active only within visible detail range < 22m)
      if (distPlayer < 22) {
        let targetHeadYaw = Math.sin(elapsed * 0.7 + i * 1.9) * 0.08;
        let targetHeadPitch = 0;
        if (seesPlayer) {
          targetHeadYaw = THREE.MathUtils.clamp(wrapAngleDiff(angleToPlayer, a.yaw), -0.72, 0.72);
          targetHeadPitch = THREE.MathUtils.clamp((a.position.y - playerPos.y) * 0.14, -0.22, 0.22);
        } else if (a.state === 'chat' && a.chatPartnerId) {
          const partner = this.actors.find((x) => x.id === a.chatPartnerId);
          if (partner) {
            const pYaw = Math.atan2(
              partner.position.x - a.position.x,
              partner.position.z - a.position.z,
            );
            targetHeadYaw = THREE.MathUtils.clamp(wrapAngleDiff(pYaw, a.yaw), -0.6, 0.6);
          }
        }
        a.headYaw = THREE.MathUtils.damp(a.headYaw, targetHeadYaw, 8, stepDt);
        a.headPitch = THREE.MathUtils.damp(a.headPitch, targetHeadPitch, 8, stepDt);
        a.head.rotation.y = a.headYaw;
        a.head.rotation.x = a.headPitch;

        if (a.speechTimer <= 0 && a.state !== 'react' && a.state !== 'chat') {
          a.browMood = seesPlayer && distPlayer < 4.0 ? 'friendly' : 'neutral';
        }
        const browTilt =
          a.browMood === 'annoyed'
            ? -0.24
            : a.browMood === 'alert'
              ? 0.14
              : a.browMood === 'friendly'
                ? 0.12
                : 0.04;
        const browY =
          a.browMood === 'annoyed' ? 0.138 : a.browMood === 'friendly' || a.browMood === 'alert' ? 0.145 : 0.141;
        a.leftBrow.rotation.z = THREE.MathUtils.damp(a.leftBrow.rotation.z, browTilt, 10, stepDt);
        a.rightBrow.rotation.z = THREE.MathUtils.damp(a.rightBrow.rotation.z, -browTilt, 10, stepDt);
        a.leftBrow.position.y = THREE.MathUtils.damp(a.leftBrow.position.y, browY, 10, stepDt);
        a.rightBrow.position.y = THREE.MathUtils.damp(a.rightBrow.position.y, browY, 10, stepDt);

        if (a.blinkProgress > 0) {
          a.blinkProgress += stepDt / 0.14;
          const blinkWave = Math.sin(Math.min(1, a.blinkProgress) * Math.PI);
          const lidX = THREE.MathUtils.lerp(-0.22, 0.36, blinkWave);
          a.leftUpperLid.rotation.x = lidX;
          a.rightUpperLid.rotation.x = lidX;
          if (a.blinkProgress >= 1) {
            a.blinkProgress = 0;
            a.blinkTimer = 2.6 + Math.random() * 3.0;
          }
        } else {
          a.blinkTimer -= stepDt;
          if (a.blinkTimer <= 0) a.blinkProgress = 0.001;
          a.leftUpperLid.rotation.x = THREE.MathUtils.damp(a.leftUpperLid.rotation.x, -0.22, 14, stepDt);
          a.rightUpperLid.rotation.x = THREE.MathUtils.damp(a.rightUpperLid.rotation.x, -0.22, 14, stepDt);
        }

        const isSpeaking = a.state === 'chat' || (a.speechTimer > 0 && Boolean(a.speechText));
        const targetMouthScaleY = isSpeaking ? 1.0 + Math.abs(Math.sin(elapsed * 11.5 + i * 1.7)) * 0.55 : 1.0;
        a.mouthGroup.scale.y = THREE.MathUtils.damp(a.mouthGroup.scale.y, targetMouthScaleY, 18, stepDt);
      }

      if (a.isShopkeeper) {
        if (playerOnSameFloor && distPlayer < 4.5) {
          a.yaw += wrapAngleDiff(angleToPlayer, a.yaw) * (1 - Math.exp(-5 * dt));
        }
        a.bodyPivot.position.y = Math.sin(elapsed * 2.1 + i) * 0.01;
        a.leftArm.rotation.x = THREE.MathUtils.damp(
          a.leftArm.rotation.x,
          Math.sin(elapsed * 1.5 + i) * 0.04,
          8,
          dt,
        );
        const waveR =
          a.greetWaveTimer > 0
            ? -1.25 + Math.sin(elapsed * 10) * 0.22
            : -Math.sin(elapsed * 1.5 + i) * 0.04;
        a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, waveR, 10, dt);
        a.rightArm.rotation.z = THREE.MathUtils.damp(
          a.rightArm.rotation.z,
          a.greetWaveTimer > 0 ? 0.25 : 0,
          10,
          dt,
        );
        a.root.position.copy(a.position);
        a.root.rotation.y = a.yaw;
        continue;
      }

      let moveSpeed = 0;
      const targetSeatZ = a.state === 'sit' ? -0.58 : 0;
      a.bodyPivot.position.z = THREE.MathUtils.damp(a.bodyPivot.position.z, targetSeatZ, 9, stepDt);

      if (a.state === 'idle' || a.state === 'chat') {
        a.stateTimer -= stepDt;
        if (a.state === 'chat' && a.chatPartnerId) {
          const partner = this.actors.find((x) => x.id === a.chatPartnerId);
          if (partner && partner.state === 'chat' && partner.chatPartnerId === a.id) {
            const chatYaw = Math.atan2(
              partner.position.x - a.position.x,
              partner.position.z - a.position.z,
            );
            a.yaw += wrapAngleDiff(chatYaw, a.yaw) * (1 - Math.exp(-6 * stepDt));
          } else {
            a.state = 'idle';
            a.chatPartnerId = null;
            a.stateTimer = Math.min(a.stateTimer, 0.8);
          }
        } else if (a.state === 'idle' && playerOnSameFloor && distPlayer < 3.4) {
          a.yaw += wrapAngleDiff(angleToPlayer, a.yaw) * (1 - Math.exp(-5 * stepDt));
        }

        const waveTargetX =
          a.greetWaveTimer > 0
            ? -1.2 + Math.sin(elapsed * 10 + i) * 0.22
            : a.state === 'chat'
              ? Math.cos(elapsed * 4.4 + i) * 0.18
              : 0;
        const waveTargetZ = a.greetWaveTimer > 0 ? 0.28 : 0;

        a.leftArm.rotation.x = THREE.MathUtils.damp(
          a.leftArm.rotation.x,
          a.state === 'chat' ? Math.sin(elapsed * 5 + i) * 0.16 : 0,
          8,
          stepDt,
        );
        a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, waveTargetX, 10, stepDt);
        a.rightArm.rotation.z = THREE.MathUtils.damp(a.rightArm.rotation.z, waveTargetZ, 10, stepDt);
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 10, stepDt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 10, stepDt);
        a.bodyPivot.position.y = THREE.MathUtils.damp(a.bodyPivot.position.y, 0, 10, stepDt);

        if (a.stateTimer <= 0) {
          a.state = 'walk';
          a.chatPartnerId = null;
          a.navTimer = 0;
        }
      } else if (a.state === 'sit') {
        a.stateTimer -= stepDt;
        a.bodyPivot.position.y = THREE.MathUtils.damp(a.bodyPivot.position.y, -0.26, 8, stepDt);
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, -1.25, 8, stepDt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, -1.25, 8, stepDt);
        a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, -0.35, 8, stepDt);
        a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, -0.35, 8, stepDt);
        a.rightArm.rotation.z = THREE.MathUtils.damp(a.rightArm.rotation.z, 0, 8, stepDt);
        if (a.stateTimer <= 0) {
          a.state = 'walk';
          a.navTimer = 0;
        }
      } else if (a.state === 'react') {
        a.stateTimer -= stepDt;
        const awayYaw = Math.atan2(a.position.x - playerPos.x, a.position.z - playerPos.z);
        const awayX = a.position.x + Math.sin(awayYaw) * 5.0;
        const awayZ = a.position.z + Math.cos(awayYaw) * 5.0;
        const res = this.stepBotMotion(
          a,
          awayX,
          awayZ,
          a.speed * 1.15,
          8,
          stepDt,
          physics,
          avoidAll,
          0.64,
        );
        moveSpeed = res.movedSpeed;
        a.rightArm.rotation.z = THREE.MathUtils.damp(a.rightArm.rotation.z, 0, 10, stepDt);
        if (a.stateTimer <= 0) {
          a.state = 'walk';
          a.browMood = 'neutral';
          a.navTimer = 0;
        }
      } else if (a.state === 'walk' && a.waypoints.length > 0) {
        const target = a.waypoints[a.wpIndex];
        const dx = target.x - a.position.x;
        const dz = target.z - a.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.8) {
          a.wpIndex = (a.wpIndex + 1) % a.waypoints.length;
          a.navTimer = 0;
          a.stuckTimer = 0;
          if (target.action === 'sit') {
            a.state = 'sit';
            a.stateTimer = 5.5 + Math.random() * 4;
            if (target.sitYaw !== undefined) a.yaw = target.sitYaw;
          } else if (target.action === 'idle') {
            a.state = 'idle';
            a.stateTimer = 2.6 + Math.random() * 2.5;
          }
        } else {
          const targetY = physics.getGroundAt(target.x, target.z, a.position.y + 4).height;
          const navPt = this.getSteeredNavPoint(a, target.x, target.z, targetY, physics, stepDt, 1.8);
          const res = this.stepBotMotion(
            a,
            navPt.x,
            navPt.z,
            a.speed,
            7,
            stepDt,
            physics,
            avoidAll,
            0.64,
          );
          moveSpeed = res.movedSpeed;
          a.rightArm.rotation.z = THREE.MathUtils.damp(a.rightArm.rotation.z, 0, 10, stepDt);
          if (a.stuckTimer > 2.6) {
            a.wpIndex = (a.wpIndex + 1) % a.waypoints.length;
            a.navTimer = 0;
            a.stuckTimer = 0;
          }
        }
      }

      // Soft separation between nearby civilian NPCs
      if (distPlayer < 36) {
        for (let j = i + 1; j < this.actors.length; j++) {
          const b = this.actors[j];
          if (b.isShopkeeper || b.state === 'defeated') continue;
          if (Math.abs(a.position.y - b.position.y) >= 1.5) continue;
          const dx = a.position.x - b.position.x;
          const dz = a.position.z - b.position.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.92 && d > 0.01) {
            const push = (0.92 - d) * 0.35;
            const ax = a.position.x + (dx / d) * push;
            const az = a.position.z + (dz / d) * push;
            const ag = physics.getGroundAt(ax, az, a.position.y + 0.6);
            if (
              !physics.isRiverWater(ax, az, ag.height) &&
              !physics.isPointBlocked(ax, az, a.position.y, 0.4)
            ) {
              a.position.x = ax;
              a.position.z = az;
            }
            const bx = b.position.x - (dx / d) * push;
            const bz = b.position.z - (dz / d) * push;
            const bg = physics.getGroundAt(bx, bz, b.position.y + 0.6);
            if (
              !physics.isRiverWater(bx, bz, bg.height) &&
              !physics.isPointBlocked(bx, bz, b.position.y, 0.4)
            ) {
              b.position.x = bx;
              b.position.z = bz;
            }
          }
        }
      }

      // Keep NPCs out of walls & grounded cleanly
      physics.resolveHorizontal(a.position, 0.42, 1.72);
      const ground = physics.getGroundAt(a.position.x, a.position.z, a.position.y);
      a.position.y = ground.height;

      if (moveSpeed > 0.1) {
        a.walkPhase += stepDt * moveSpeed * 4.2;
        const swing = Math.sin(a.walkPhase) * 0.52;
        a.leftLeg.rotation.x = swing;
        a.rightLeg.rotation.x = -swing;
        a.leftArm.rotation.x = -swing * 0.65;
        if (a.greetWaveTimer > 0) {
          a.rightArm.rotation.x = THREE.MathUtils.damp(
            a.rightArm.rotation.x,
            -1.2 + Math.sin(elapsed * 10 + i) * 0.22,
            10,
            stepDt,
          );
          a.rightArm.rotation.z = THREE.MathUtils.damp(a.rightArm.rotation.z, 0.28, 10, stepDt);
        } else {
          a.rightArm.rotation.x = swing * 0.65;
        }
        a.bodyPivot.position.y = Math.abs(Math.cos(a.walkPhase)) * 0.035;
      } else if (a.state === 'walk' || a.state === 'react') {
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 10, stepDt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 10, stepDt);
        a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, 0, 10, stepDt);
        a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, 0, 10, stepDt);
        a.bodyPivot.position.y = THREE.MathUtils.damp(a.bodyPivot.position.y, 0, 10, stepDt);
      }

      a.root.position.copy(a.position);
      a.root.rotation.y = a.yaw;
    }
  }

  public dispose(): void {
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
  }
}
