export type GraphicsQuality = 'low' | 'medium' | 'high';
export type TimeOfDay = 'dawn' | 'noon' | 'golden' | 'dusk';
export type ControlMode = 'auto' | 'pc' | 'mobile';
export type MovementState = 'idle' | 'walk' | 'run' | 'jump' | 'dodge';
export type SurfaceMaterial = 'stone' | 'asphalt' | 'wood' | 'grass';

export type ItemRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary';
export type ItemCategory =
  | 'hoodie'
  | 'shirt'
  | 'pants'
  | 'shoes'
  | 'sword'
  | 'crown'
  | 'food'
  | 'material'
  | 'other';

export interface ItemStats {
  defense?: number;
  damage?: number;
  attackSpeed?: number;
  healHp?: number;
  staminaRestore?: number;
  upgradeBonus?: number;
  speedBonusPct?: number;
  bonusHp?: number;
  defensePct?: number;
  attackPowerPct?: number;
  swordDamagePct?: number;
  specialEnergyPct?: number;
  weightKg: number;
}

export interface SwordAbilitySpec {
  id:
    | 'jump-combo'
    | 'lunge'
    | 'crescent-wave'
    | 'whirlwind'
    | 'guardian-execution'
    | 'brooks-fire-combo'
    | 'seismic-lava-smash'
    | 'crimson-blood-slash'
    | 'abyssal-void-cleave';
  nameAr: string;
  descriptionAr: string;
  cooldownSec: number;
  damageMultiplier: number;
}

export type HoodieAbilityId = 'guardian-anime-combo' | 'guardian-thunder';

export interface ImpactFrameSnapshot {
  key: number;
  tone:
    | 'execution'
    | 'thunder'
    | 'boss-defeat'
    | 'titan-transform'
    | 'electric-surge'
    | 'enraged'
    | 'giant-emerge'
    | 'shadow-summon';
  labelAr: string;
}

export interface GameItem {
  id: string;
  name: string;
  nameAr: string;
  rarity: ItemRarity;
  rarityAr: string;
  category: ItemCategory;
  description: string;
  descriptionAr: string;
  stats: ItemStats;
  specialAbility: SwordAbilitySpec | null;
  buyPrice?: number;
  sellPrice: number;
  quantity: number;
  upgradeLevel?: number;
  maxUpgradeLevel?: number;
}

export interface EquippedGear {
  hoodieId: string | null;
  shirtId: string | null;
  pantsId: string | null;
  shoesId: string | null;
  swordId: string | null;
  crownId?: string | null;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  shadowsEnabled: boolean;
  fov: number;
  mouseSensitivity: number;
  masterVolume: number;
  ambientVolume: number;
  timeOfDay: TimeOfDay;
  showControlHints: boolean;
  showFps: boolean;
  controlMode: ControlMode;
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export type ShadowRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export type ShadowKind = 's-combat' | 'rescue-support' | 'extracted';

export interface ShadowCompanion {
  id: string;
  sourceEnemyId: string;
  nameEn: string;
  nameAr: string;
  roleAr: string;
  rank: ShadowRank;
  rankAr: string;
  kind?: ShadowKind;
  permanentStarter?: boolean;
  isBossShadow: boolean;
  attackPower: number;
  hp?: number;
  maxHp: number;
  level: number;
  extractedAt: number;
  accentHex: number;
  abilities?: string[];
}

export interface ActiveCombatShadowHud {
  id: string;
  nameAr: string;
  nameEn: string;
  rank: ShadowRank;
  rankAr: string;
  hp: number;
  maxHp: number;
  statusAr: string;
  isFightingBoss: boolean;
}

export type RescuePhase =
  | 'idle'
  | 'approaching'
  | 'lifting'
  | 'flying_to_gate'
  | 'healing'
  | 'pickup_return'
  | 'flying_to_battle'
  | 'landing';

export interface RescueStateSnapshot {
  active: boolean;
  phase: RescuePhase;
  progress: number;
  bannerAr: string | null;
}

export interface ShadowRemnantSnapshot {
  id: string;
  sourceEnemyId: string;
  nameEn: string;
  nameAr: string;
  rank: ShadowRank;
  rankAr: string;
  isBossShadow: boolean;
  attemptsRemaining: number;
  maxAttempts: number;
  successChancePct: number;
  alreadyOwned: boolean;
  screenX: number;
  screenY: number;
  distance: number;
}

export interface ShadowExtractionFeedback {
  key: number;
  success: boolean;
  nameAr: string;
  nameEn: string;
  rank: ShadowRank;
  rankAr: string;
  isBossShadow: boolean;
  messageAr: string;
}

export type WarMonsterType = 'fast' | 'massive' | 'ranged' | 'armored';

export type WarBossId =
  | 'war-boss-destruction'
  | 'war-boss-hunter'
  | 'war-boss-darkness';

export type GuardOrder = 'attack' | 'defend' | 'protect_gate' | 'protect_player';

export type KingdomWarPhase =
  | 'countdown'
  | 'attack_active'
  | 'rebuilding'
  | 'occupied'
  | 'victory'
  | 'liberated';

export interface KingdomWarSaveState {
  wave: 1 | 2;
  phase: KingdomWarPhase;
  attackStartAtEpochMs: number;
  warningBroadcastedWave: number;
  defeatedBossIds: WarBossId[];
  bossExtractionAttemptedIds: WarBossId[];
  bossRewardClaimedIds: WarBossId[];
  guardOrder: GuardOrder;
  commanderSummoned: boolean;
  commanderLevel: number;
  commanderRank: ShadowRank;
  kingdomIntegrity: number;
  rebuildProgress: number;
  occupiedDistrictsCleared: string[];
  warOutcomeProcessedWave: number;
}

export interface WarBossHudEntry {
  id: WarBossId;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  hp: number;
  maxHp: number;
  defeated: boolean;
  accentColor: string;
  extractionAttempted: boolean;
  extractionChancePct: number;
}

export interface KingdomWarHudSnapshot {
  wave: 1 | 2;
  phase: KingdomWarPhase;
  countdownMs: number;
  countdownFormatted: string;
  monstersAlive: number;
  monstersTotal: number;
  bosses: WarBossHudEntry[];
  guardOrder: GuardOrder;
  guardsAlive: number;
  guardsTotal: number;
  commanderSummoned: boolean;
  commanderLevel: number;
  commanderRank: ShadowRank;
  commanderHp: number;
  commanderMaxHp: number;
  commanderAlive: boolean;
  kingdomIntegrity: number;
  rebuildProgress: number;
  occupiedDistrictsTotal: number;
  occupiedDistrictsClearedCount: number;
  occupiedDistricts: Array<{
    id: string;
    nameAr: string;
    cleared: boolean;
    enemiesAlive: number;
  }>;
  activeBannerAr: string | null;
  warningNoticeAr: string | null;
  warResultBannerAr: string | null;
  nearCommanderChamberAltar: boolean;
}

export interface SaveData {
  version: number;
  playerPosition: Vec3Tuple;
  playerRotationY: number;
  cameraYaw: number;
  cameraPitch: number;
  currentDistrict: string;
  discoveredLandmarks: string[];
  playTimeSeconds: number;
  lastSavedAt: number;
  hp: number;
  maxHp: number;
  energy?: number;
  maxEnergy?: number;
  coins: number;
  xp?: number;
  level?: number;
  inventory: GameItem[];
  equipped: EquippedGear;
  starterChestOpened: boolean;
  starterChestClaimed: boolean;
  arsenalChestClaimed: boolean;
  preBossGiftOpened?: boolean;
  preBossGiftClaimed?: boolean;
  completedMissionIds?: string[];
  firstGuardianDefeated?: boolean;
  guardianClearCount?: number;
  shadows?: ShadowCompanion[];
  summonedShadowIds?: string[];
  equippedShadowId?: string | null;
  shadowShards?: number;
  retiredStarterShadowIds?: string[];
  varkonShadowFirstClearAttemptUsed?: boolean;
  bossExtractionAttempts?: Record<string, number>;
  kingdomWar?: KingdomWarSaveState;
  devCoinsClaimed?: boolean;
}

export interface ColliderBox {
  id?: string;
  tag?: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  kind: 'solid' | 'platform';
  surface?: SurfaceMaterial;
}

export interface RampSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  startY: number;
  endY: number;
  axis: 'x' | 'z';
  surface?: SurfaceMaterial;
}

export interface DistrictZone {
  id: string;
  name: string;
  arabicName: string;
  subtitle: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  accentColor: string;
}

export interface LandmarkInfo {
  id: string;
  name: string;
  arabicName: string;
  districtId: string;
  description: string;
  position: Vec3Tuple;
  radius: number;
}

export interface ActorStateSnapshot {
  actorId: string;
  position: Vec3Tuple;
  rotationY: number;
  velocity: Vec3Tuple;
  movementState: MovementState;
  equipped: EquippedGear;
  isAttacking: boolean;
  timestamp: number;
}

export interface FloatingDamageEvent {
  id: number;
  damage: number;
  labelAr: string;
  kind: 'normal' | 'combo' | 'special';
  screenX: number;
  screenY: number;
  createdAt: number;
}

export type ShopType = 'food' | 'hoodie' | 'clothing' | 'upgrade' | 'market';

export type BuildingInteractionKind =
  | 'shop'
  | 'door'
  | 'home_bed'
  | 'home_storage'
  | 'shadow_evolution'
  | 'war_commander'
  | 'war_rebuild'
  | 'npc'
  | 'arena_enter'
  | 'arena_exit';

export interface ActivePromptInfo {
  id: string;
  kind: BuildingInteractionKind;
  labelAr: string;
  sublabelAr?: string;
  shopType?: ShopType;
  buildingId?: string;
  npcId?: string;
}

export interface SpeechBubbleSnapshot {
  id: string;
  speakerNameAr: string;
  textAr: string;
  screenX: number;
  screenY: number;
  isShopkeeper: boolean;
}

export interface NpcHealthBarSnapshot {
  id: string;
  nameAr: string;
  hp: number;
  maxHp: number;
  screenX: number;
  screenY: number;
  isEnemy?: boolean;
}

export interface NpcDialogueData {
  npcId: string;
  nameAr: string;
  roleAr: string;
  districtAr: string;
  isShopkeeper: boolean;
  shopType?: ShopType;
  greetingAr: string;
  linesAr: string[];
}

export interface CityMission {
  id: string;
  titleAr: string;
  descriptionAr: string;
  rewardCoins: number;
  completed: boolean;
  progressTextAr: string;
}

export type BossPhase = 1 | 2;
export type BossStatus = 'dormant' | 'awakening' | 'transforming' | 'fighting' | 'defeated';

export interface BossHudSnapshot {
  status: BossStatus;
  nameEn: string;
  nameAr: string;
  hp: number;
  maxHp: number;
  phase: BossPhase;
  warningAr: string | null;
  phaseBannerAr: string | null;
  entranceBannerActive: boolean;
  isTransforming?: boolean;
  transformRevealActive?: boolean;
  isEnraged?: boolean;
  gateLocked: boolean;
  exitUnlocked: boolean;
  awaitingFoundingExtraction?: boolean;
  invasionPhase?:
    | 'idle'
    | 'wall_shaking'
    | 'wall_cracking'
    | 'main_emerging'
    | 'small_emerging'
    | 'fighting'
    | 'victory';
  invasionBannerAr?: string | null;
  mainGiant?: {
    nameAr: string;
    nameEn: string;
    hp: number;
    maxHp: number;
    defeated: boolean;
  } | null;
  smallGiantsAlive?: number;
  smallGiantsTotal?: number;
}

export type FoundingExtractionStage =
  | 'idle'
  | 'command'
  | 'vortex'
  | 'arise'
  | 'notification';

export interface FoundingExtractionSnapshot {
  active: boolean;
  stage: Exclude<FoundingExtractionStage, 'idle'>;
  progress: number;
  elapsed: number;
  duration: number;
  isReplay: boolean;
  shadowNameAr: string;
  shadowNameEn: string;
  rankAr: string;
  empoweredLevel?: number;
}

export type AnimeComboStage =
  | 'idle'
  | 'opening'
  | 'dash'
  | 'strike1'
  | 'strike2'
  | 'strike3'
  | 'aerial'
  | 'finisher'
  | 'recover';

export interface BossRewardDropEntry {
  item: GameItem;
  obtained: boolean;
  chanceLabelAr: string;
}

export interface BossVictoryRewards {
  isFirstClear: boolean;
  guaranteedCoins: number;
  bonusCoinsWon: boolean;
  bonusCoins10kWon?: boolean;
  bonusCoins50kWon?: boolean;
  bonusCoinsAmount: number;
  totalCoinsEarned: number;
  xpEarned: number;
  newLevel: number;
  leveledUp: boolean;
  shadowShardsEarned: number;
  dropEntries: BossRewardDropEntry[];
}

export interface HudSnapshot {
  districtName: string;
  districtArabic: string;
  nearbyLandmark: LandmarkInfo | null;
  discoveredCount: number;
  totalLandmarks: number;
  discoveredIds: string[];
  movementState: MovementState;
  stamina: number;
  energy: number;
  maxEnergy: number;
  hp: number;
  maxHp: number;
  coins: number;
  devCoinsClaimed?: boolean;
  shadowShards: number;
  xp: number;
  level: number;
  xpToNextLevel: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  headingDeg: number;
  fps: number;
  frameTimeMs: number;
  isPointerLocked: boolean;
  nearStarterChest: boolean;
  starterChestOpened: boolean;
  starterChestClaimed: boolean;
  nearArsenalChest: boolean;
  arsenalChestClaimed: boolean;
  nearPreBossChest: boolean;
  preBossChestOpened: boolean;
  preBossChestClaimed: boolean;
  preBossChestLabelScreen: { x: number; y: number } | null;
  towerBeaconScreen: { x: number; y: number; distance: number; onScreen: boolean } | null;
  bossGateEntering: boolean;
  nearTrainingDummy: boolean;
  insideBuildingName: string | null;
  inBossArena: boolean;
  boss: BossHudSnapshot | null;
  activePrompt: ActivePromptInfo | null;
  speechBubbles: SpeechBubbleSnapshot[];
  npcHealthBars: NpcHealthBarSnapshot[];
  inventory: GameItem[];
  equipped: EquippedGear;
  isAttacking: boolean;
  isDodging: boolean;
  comboStep: number;
  abilityCooldownRemaining: number;
  abilityCooldownTotal: number;
  activeAbility: SwordAbilitySpec | null;
  isGuardianHoodieEquipped: boolean;
  hoodieAbilityId: HoodieAbilityId | null;
  hoodieAbilityNameAr: string | null;
  hoodieAbilityCooldownRemaining: number;
  hoodieAbilityCooldownTotal: number;
  isGuardianAnimeComboActive: boolean;
  isGuardianThunderActive: boolean;
  animeComboStage: AnimeComboStage;
  animeComboStrikeCount: number;
  impactFrame: ImpactFrameSnapshot | null;
  completedMissionIds: string[];
  firstGuardianDefeated: boolean;
  shadows: ShadowCompanion[];
  summonedShadowIds: string[];
  equippedShadowId: string | null;
  activeCombatShadow: ActiveCombatShadowHud | null;
  rescueState: RescueStateSnapshot | null;
  nearShadowRemnant: ShadowRemnantSnapshot | null;
  shadowRemnantMarkers: ShadowRemnantSnapshot[];
  shadowFeedback: ShadowExtractionFeedback | null;
  foundingExtraction: FoundingExtractionSnapshot | null;
  inBossGateCinematic?: boolean;
  kingdomWar?: KingdomWarHudSnapshot | null;
}
