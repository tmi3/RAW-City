import * as THREE from 'three';
import {
  ActiveCombatShadowHud,
  FoundingExtractionSnapshot,
  FoundingExtractionStage,
  RescuePhase,
  ShadowCompanion,
  ShadowExtractionFeedback,
  ShadowRank,
  ShadowRemnantSnapshot,
} from '../types/game';
import { ARENA_CENTER, BossArenaSystem } from './bossArena';
import { CombatVfxSystem } from './combatVfx';
import { BossUpdateCallbacks, FirstGuardianBoss } from './firstGuardian';
import {
  GiantInvasionCallbacks,
  GiantInvasionManager,
  GiantUnit,
} from './giantInvasion';
import { EnemyActor, NpcManager } from './npcs';
import { CollisionWorld } from './physics';
import { ArmoredGiantRig, buildArmoredGiantRig } from './giantModels';
import { buildFoundingTitanShadowRig, FoundingTitanShadowRig } from './titanModels';
import { WarArmyModelPool, WarArticulatedRig } from './warArmyModels';
import { WarBossId } from '../types/game';

export const MAX_ACTIVE_SHADOWS = 16;
export const BOSS_REPEAT_EXTRACTION_CHANCE_PCT = 50;
export const UPGRADE_TO_S_SHARD_COST = 10;
export const MERGE_SHADOW_SHARD_COST = 20;
export const SHADOW_RANK_ORDER: readonly ShadowRank[] = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
export const SHADOW_RANK_LABELS: Record<ShadowRank, string> = {
  E: 'رتبة E',
  D: 'رتبة D',
  C: 'رتبة C',
  B: 'رتبة B',
  A: 'رتبة A',
  S: 'رتبة S',
  SS: 'رتبة SS · خارق',
  SSS: 'رتبة SSS · أسطوري مطلق',
};

export function getShadowRankIndex(rank: ShadowRank): number {
  const idx = SHADOW_RANK_ORDER.indexOf(rank);
  return idx === -1 ? 0 : idx;
}

export function getNextShadowRank(rank: ShadowRank): ShadowRank | null {
  const idx = getShadowRankIndex(rank);
  if (idx < 0 || idx >= SHADOW_RANK_ORDER.length - 1) return null;
  return SHADOW_RANK_ORDER[idx + 1];
}

export const STARTER_S_SHADOW_ID = 'starter-shadow-s-rank';
export const STARTER_SUPPORT_SHADOW_ID = 'starter-shadow-support';
export const VARKON_SHADOW_ID = 'varkon-shadow';
export const VARKON_BOSS_SOURCE_ID = 'varkon-boss';
export const GIANT_MAIN_SHADOW_ID = 'shadow-giant-main';
export const GIANT_MAIN_SOURCE_ID = 'giant-main';
export const GIANT_SMALL_SHADOW_ID = 'shadow-giant-small';
export const GIANT_SMALL_SOURCE_ID = 'giant-small';

export function getRankLabelAr(rank: ShadowRank): string {
  switch (rank) {
    case 'E':
      return 'رتبة E';
    case 'D':
      return 'رتبة D';
    case 'C':
      return 'رتبة C';
    case 'B':
      return 'رتبة B';
    case 'A':
      return 'رتبة A';
    case 'S':
      return 'الرتبة S · خاص';
    case 'SS':
      return 'الرتبة SS · خارق';
    case 'SSS':
      return 'الرتبة SSS · أسطوري';
  }
}

export function createCanonicalStarterShadows(): [ShadowCompanion, ShadowCompanion] {
  const sRankCombat: ShadowCompanion = {
    id: STARTER_S_SHADOW_ID,
    sourceEnemyId: STARTER_S_SHADOW_ID,
    nameEn: 'AZRAEL — ABYSS DRAGON KNIGHT',
    nameAr: 'أزرايل — فارس الهاوية',
    roleAr: 'ظل قتالي فائق · يبارز العملاق المؤسس تلقائياً',
    rank: 'S',
    rankAr: 'الرتبة S · خاص',
    kind: 's-combat',
    permanentStarter: true,
    isBossShadow: false,
    attackPower: 46,
    hp: 1480,
    maxHp: 1480,
    level: 1,
    extractedAt: 1,
    accentHex: 0xf43f5e,
    abilities: [
      'ضربة المخالب المتتابعة (3 ضربات)',
      'مراوغة تكتيكية والتفاف خلفي',
      'تشتيت ومواجهة العملاق المؤسس مباشرة',
    ],
  };

  const normalSupport: ShadowCompanion = {
    id: STARTER_SUPPORT_SHADOW_ID,
    sourceEnemyId: STARTER_SUPPORT_SHADOW_ID,
    nameEn: 'UMBRA WING — SKY SAVIOR',
    nameAr: 'جناح السديم — ظل الإنقاذ',
    roleAr: 'ظل دعم وإنقاذ · طوارئ تلقائية دون زر',
    rank: 'E',
    rankAr: 'رتبة عادية · دعم',
    kind: 'rescue-support',
    permanentStarter: true,
    isBossShadow: false,
    attackPower: 14,
    hp: 360,
    maxHp: 360,
    level: 1,
    extractedAt: 1,
    accentHex: 0x38bdf8,
    abilities: [
      'تفعيل تلقائي ذكي عند انخفاض الصحة تحت 28%',
      'القتال التكتيكي والمساندة أثناء المعركة',
      'إخلاء لمنصة حجرية داخل القلعة وشفاء 100% صحة',
    ],
  };

  return [sRankCombat, normalSupport];
}

export interface ShadowTemplate {
  id: string;
  sourceEnemyId: string;
  nameEn: string;
  nameAr: string;
  roleAr: string;
  rank: ShadowRank;
  rankAr: string;
  isBossShadow: boolean;
  giantVariant?: 'main' | 'small';
  attackPower: number;
  maxHp: number;
  maxAttempts: number;
  successChancePct: number;
  accentHex: number;
}

export const SHADOW_TEMPLATES: Record<string, ShadowTemplate> = {
  'enemy-bab-1': {
    id: 'shadow-enemy-bab-1',
    sourceEnemyId: 'enemy-bab-1',
    nameEn: 'SHADOW DUELIST OF BAB AL-SALAM',
    nameAr: 'ظل مبارز باب السلام',
    roleAr: 'مبارز الظل السريع',
    rank: 'E',
    rankAr: 'رتبة E',
    isBossShadow: false,
    attackPower: 18,
    maxHp: 150,
    maxAttempts: 3,
    successChancePct: 75,
    accentHex: 0x3b82f6,
  },
  'enemy-hama-1': {
    id: 'shadow-enemy-hama-1',
    sourceEnemyId: 'enemy-hama-1',
    nameEn: 'SHADOW RAIDER OF ORONTES',
    nameAr: 'ظل قاطع ضفة العاصي',
    roleAr: 'مغير ضفاف النهر',
    rank: 'D',
    rankAr: 'رتبة D',
    isBossShadow: false,
    attackPower: 22,
    maxHp: 185,
    maxAttempts: 3,
    successChancePct: 70,
    accentHex: 0x6366f1,
  },
  'enemy-modern-1': {
    id: 'shadow-enemy-modern-1',
    sourceEnemyId: 'enemy-modern-1',
    nameEn: 'SHADOW SENTINEL OF AL-JALAA',
    nameAr: 'ظل حارس الجادة',
    roleAr: 'حارس الظل القتالي',
    rank: 'C',
    rankAr: 'رتبة C',
    isBossShadow: false,
    attackPower: 27,
    maxHp: 225,
    maxAttempts: 3,
    successChancePct: 65,
    accentHex: 0x7c3aed,
  },
  'enemy-citadel-1': {
    id: 'shadow-enemy-citadel-1',
    sourceEnemyId: 'enemy-citadel-1',
    nameEn: 'SHADOW KNIGHT OF ALEPPO',
    nameAr: 'ظل فارس قلعة حلب',
    roleAr: 'فارس الظل النخبوي',
    rank: 'B',
    rankAr: 'رتبة B',
    isBossShadow: false,
    attackPower: 35,
    maxHp: 290,
    maxAttempts: 3,
    successChancePct: 55,
    accentHex: 0x9333ea,
  },
  [GIANT_SMALL_SOURCE_ID]: {
    id: GIANT_SMALL_SHADOW_ID,
    sourceEnemyId: GIANT_SMALL_SOURCE_ID,
    nameEn: 'STONE RAIDER — WALL GIANT',
    nameAr: 'ظل عملاق الحجر الأصغر',
    roleAr: 'مقاتل السقف والجدران الصخري',
    rank: 'B',
    rankAr: 'رتبة B',
    isBossShadow: false,
    giantVariant: 'small',
    attackPower: 40,
    maxHp: 340,
    maxAttempts: 3,
    successChancePct: 80,
    accentHex: 0x6366f1,
  },
  [GIANT_MAIN_SOURCE_ID]: {
    id: GIANT_MAIN_SHADOW_ID,
    sourceEnemyId: GIANT_MAIN_SOURCE_ID,
    nameEn: 'IRONBOUND TITAN — WALL COLOSSUS',
    nameAr: 'ظل عملاق السور المدرع',
    roleAr: 'عملاق الحجر المظلم · محطم الصفوف',
    rank: 'A',
    rankAr: 'رتبة A · نخبة',
    isBossShadow: false,
    giantVariant: 'main',
    attackPower: 58,
    maxHp: 560,
    maxAttempts: 2,
    successChancePct: 75,
    accentHex: 0x8b5cf6,
  },
  [VARKON_BOSS_SOURCE_ID]: {
    id: VARKON_SHADOW_ID,
    sourceEnemyId: VARKON_BOSS_SOURCE_ID,
    nameEn: 'VARKON — SHADOW OF RAW',
    nameAr: 'فاركون — ظل راو',
    roleAr: 'العملاق المؤسس المظلم · قائد الظلال',
    rank: 'S',
    rankAr: 'رتبة S · خاص',
    isBossShadow: true,
    attackPower: 78,
    maxHp: 720,
    maxAttempts: 1,
    successChancePct: 80,
    accentHex: 0xa855f7,
  },
  'war-boss-destruction': {
    id: 'shadow-war-boss-destruction',
    sourceEnemyId: 'war-boss-destruction',
    nameEn: 'DESTRUCTION OVERLORD SHADOW',
    nameAr: 'ظل زعيم التدمير البركاني',
    roleAr: 'زعيم حرب أسطوري · سحق ساحق واسع المدى',
    rank: 'S',
    rankAr: 'الرتبة S · زعيم حرب',
    isBossShadow: true,
    attackPower: 96,
    maxHp: 940,
    maxAttempts: 1,
    successChancePct: 100,
    accentHex: 0xff5a1f,
  },
  'war-boss-hunter': {
    id: 'shadow-war-boss-hunter',
    sourceEnemyId: 'war-boss-hunter',
    nameEn: 'CRIMSON HUNTER SHADOW',
    nameAr: 'ظل زعيم الصياد القرمزي',
    roleAr: 'زعيم حرب أسطوري · اندفاع سريع ومناجل مزدوجة',
    rank: 'S',
    rankAr: 'الرتبة S · زعيم حرب',
    isBossShadow: true,
    attackPower: 106,
    maxHp: 880,
    maxAttempts: 1,
    successChancePct: 70,
    accentHex: 0xf43f5e,
  },
  'war-boss-darkness': {
    id: 'shadow-war-boss-darkness',
    sourceEnemyId: 'war-boss-darkness',
    nameEn: 'SOVEREIGN OF DARKNESS SHADOW',
    nameAr: 'ظل زعيم الظلام الملكي',
    roleAr: 'زعيم حرب أسطوري · سيف الظلام وأمواج الهاوية',
    rank: 'S',
    rankAr: 'الرتبة S · زعيم حرب',
    isBossShadow: true,
    attackPower: 118,
    maxHp: 1040,
    maxAttempts: 1,
    successChancePct: 50,
    accentHex: 0xa855f7,
  },
};

export function isEligibleShadowSource(sourceEnemyId: string): boolean {
  return Boolean(SHADOW_TEMPLATES[sourceEnemyId]);
}

interface ActiveRemnant {
  id: string;
  instanceKey?: string;
  mandatoryInvasionGate?: boolean;
  template: ShadowTemplate;
  position: THREE.Vector3;
  inBossArena: boolean;
  attemptsRemaining: number;
  maxAttempts: number;
  successChancePct: number;
  lifeRemaining: number;
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  coreMesh: THREE.Mesh;
  plumes: THREE.Mesh[];
  moteAngles: number[];
}

interface SCombatExtraRig {
  capeGroup: THREE.Group;
  runeOrbitGroup: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  bladeMat: THREE.MeshStandardMaterial;
  currentHp: number;
  dodgeCooldown: number;
  dodgeTimer: number;
  dodgeDirX: number;
  dodgeDirZ: number;
  comboIndex: number;
  strafeDir: number;
  strafeSwitchTimer: number;
  recoverTimer: number;
  repositionBurstTimer: number;
}

interface RescueFlyingRig {
  normalGroup: THREE.Group;
  flyingGroup: THREE.Group;
  wingLeftInner: THREE.Group;
  wingLeftOuter: THREE.Group;
  wingRightInner: THREE.Group;
  wingRightOuter: THREE.Group;
  tailGroup: THREE.Group;
  talonLeft: THREE.Group;
  talonRight: THREE.Group;
  carryAnchor: THREE.Object3D;
  eyeMat: THREE.MeshStandardMaterial;
  flapPhase: number;
}

export interface RescueControlOverride {
  active: boolean;
  phase: RescuePhase;
  wingWorldPos: THREE.Vector3;
  wingYaw: number;
  wingPitch: number;
  wingBank: number;
  transformed: boolean;
  carrying: boolean;
  flapSpeed: number;
}

interface SummonedShadowRig {
  shadowId: string;
  data: ShadowCompanion;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  foundingRig?: FoundingTitanShadowRig;
  giantRig?: ArmoredGiantRig;
  giantShadowMats?: THREE.MeshStandardMaterial[];
  warBossRig?: WarArticulatedRig;
  sCombatExtra?: SCombatExtraRig;
  rescueRig?: RescueFlyingRig;
  auraRing: THREE.Mesh;
  position: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  attackCooldown: number;
  swingTimer: number;
  emergeTimer: number;
  dismissTimer: number;
  inArena: boolean;
}

export interface ShadowCombatHooks {
  physics: CollisionWorld;
  npcs: NpcManager;
  bossArena: BossArenaSystem;
  firstGuardian: FirstGuardianBoss;
  bossCallbacks: BossUpdateCallbacks;
  giantInvasion?: GiantInvasionManager;
  giantCallbacks?: GiantInvasionCallbacks;
  combatVfx: CombatVfxSystem;
  inBossArena: boolean;
  rescueActive?: boolean;
  playerPos: THREE.Vector3;
  playerRotY: number;
  onEnemyDefeated: (enemy: EnemyActor) => void;
  onBossDefeatStart: () => void;
  onFloatingDamage: (
    pos: THREE.Vector3,
    damage: number,
    labelAr: string,
    kind: 'normal' | 'combo' | 'special',
  ) => void;
  onShadowAttackSound: () => void;
  onSRankSlashSound?: (comboIndex: number) => void;
  onSRankDodgeSound?: () => void;
  onFoundingSummonCommand?: () => void;
  onFoundingSummonVortex?: () => void;
  onFoundingSummonRise?: () => void;
  onFoundingSummonScream?: (sequenceId: string) => void;
  onFoundingSummonImpact?: () => void;
  onFoundingSummonComplete?: () => void;
  onFoundingExtractionSinkProgress?: (progress: number) => void;
  onFoundingExtractionImpact?: () => void;
  onFoundingExtractionSuccessSfx?: () => void;
  onFoundingExtractionComplete?: () => void;
  findWarTarget?: (
    origin: THREE.Vector3,
    maxRange: number,
    playerPos?: THREE.Vector3,
  ) => THREE.Vector3 | null;
  onHitWarTarget?: (
    origin: THREE.Vector3,
    range: number,
    damage: number,
    attackerPos: THREE.Vector3,
    labelAr: string,
  ) => boolean;
  onShadowProtectHeal?: (healedAmount: number) => void;
}

export interface ShadowToggleOutcome {
  ok: boolean;
  summoned: boolean;
  messageAr: string;
  startedFoundingSummon?: boolean;
  dismissedFoundingTitan?: boolean;
  foundingSequenceId?: string;
}

export interface FoundingSummonSnapshot {
  mode: 'summon' | 'extract';
  active: boolean;
  elapsed: number;
  duration: number;
  sequenceId: string;
  playerPos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  playerAimYaw: number;
  facingYaw: number;
}

export interface ShadowExtractOutcome {
  attempted: boolean;
  success: boolean;
  startedFoundingExtraction?: boolean;
  failedFoundingGateExtraction?: boolean;
  foundingSequenceId?: string;
  feedback: ShadowExtractionFeedback | null;
}

export const FOUNDING_SUMMON_DURATION = 6.85;
export const FOUNDING_SUMMON_RISE_AT = 3.85;
export const FOUNDING_SUMMON_SCREAM_AT = 4.75;
export const FOUNDING_SUMMON_SETTLE_AT = 6.2;

export const FOUNDING_EXTRACT_DURATION = 6.65;
export const FOUNDING_EXTRACT_VORTEX_AT = 1.25;
export const FOUNDING_EXTRACT_RISE_AT = 3.25;
export const FOUNDING_EXTRACT_SCREAM_AT = 4.05;
export const FOUNDING_EXTRACT_NOTIFY_AT = 4.95;
export const FOUNDING_EXTRACT_SETTLE_AT = 6.05;

const _projTmp = new THREE.Vector3();
const _targetTmp = new THREE.Vector3();
const _spawnCand = new THREE.Vector3();
const _carryTmp = new THREE.Vector3();

/**
 * Manages RAW SHADOWS:
 * - Post-defeat Dark-Blue & Purple Shadow Remnants (strictly eligible monsters & VARKON)
 * - Shadow Extraction attempts, permanent collection, and duplicate VARKON prevention
 * - 3D Shadow Companion actors with autonomous obstacle-safe follow & combat AI
 */
export class ShadowSystem {
  public readonly root = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly warRigPool = new WarArmyModelPool();

  private ownedShadows: ShadowCompanion[] = [];
  private summonedIds: string[] = [];
  private equippedShadowId: string | null = null;
  private retiredStarterIds = new Set<string>();
  private shadowInstanceSeq = 1;
  private varkonFirstClearAttemptUsed = false;
  private bossExtractionAttempts = new Map<string, number>();

  private remnants: ActiveRemnant[] = [];
  private summonedRigs: SummonedShadowRig[] = [];
  private dismissingRigs: SummonedShadowRig[] = [];
  private remnantSeq = 1;
  private feedbackSeq = 1;
  private summonSeq = 1;
  private lastFeedback: ShadowExtractionFeedback | null = null;
  private feedbackTimer = 0;
  private rescueOverride: RescueControlOverride | null = null;

  // Dedicated Founding Titan Summoning Sequence State
  private foundingSummonActive = false;
  private foundingSummonElapsed = 0;
  private foundingSummonSeqId = '';
  private activeFoundingSummonShadowId: string | null = null;
  private readonly foundingSummonPlayerPos = new THREE.Vector3();
  private readonly foundingSummonSpawnPos = new THREE.Vector3();
  private foundingSummonPlayerYaw = 0;
  private foundingSummonFacingYaw = 0;
  private summonFiredCommand = false;
  private summonFiredTendrils = false;
  private summonFiredRingSweep = false;
  private summonFiredVortex = false;
  private summonFiredRise = false;
  private summonFiredScream = false;
  private summonFiredImpact = false;
  private summonVortexPulseTimer = 0;

  // Dedicated Founding Titan Post-Defeat Shadow Extraction Sequence State
  private foundingExtractionActive = false;
  private foundingExtractionElapsed = 0;
  private foundingExtractionSeqId = '';
  private activeFoundingExtractionShadowId: string | null = null;
  private foundingExtractionIsReplay = false;
  private foundingExtractionLevel = 1;
  private readonly foundingExtractionPlayerPos = new THREE.Vector3();
  private readonly foundingExtractionSpawnPos = new THREE.Vector3();
  private foundingExtractionPlayerYaw = 0;
  private foundingExtractionFacingYaw = 0;
  private extractFiredCommand = false;
  private extractFiredTendrils = false;
  private extractFiredVortex = false;
  private extractFiredRise = false;
  private extractFiredScream = false;
  private extractFiredNotify = false;
  private extractVortexPulseTimer = 0;
  private protectWardTimer = 0;

  private readonly summonSealGroup: THREE.Group;
  private readonly summonSealOuterRing: THREE.Mesh;
  private readonly summonSealInnerRing: THREE.Mesh;
  private readonly summonSealOuterMat: THREE.MeshBasicMaterial;
  private readonly summonSealInnerMat: THREE.MeshBasicMaterial;
  private readonly summonStageLight: THREE.PointLight;

  // Shared materials & geometries for remnants & shadow rigs
  private readonly obsidianMat: THREE.MeshStandardMaterial;
  private readonly darkArmorMat: THREE.MeshStandardMaterial;
  private readonly blueGlowMat: THREE.MeshStandardMaterial;
  private readonly purpleGlowMat: THREE.MeshStandardMaterial;
  private readonly varkonCoreMat: THREE.MeshStandardMaterial;
  private readonly ringBlueMat: THREE.MeshBasicMaterial;
  private readonly ringPurpleMat: THREE.MeshBasicMaterial;
  private readonly bladeMat: THREE.MeshStandardMaterial;

  private readonly outerRingGeo: THREE.RingGeometry;
  private readonly innerRingGeo: THREE.RingGeometry;
  private readonly coreOrbGeo: THREE.OctahedronGeometry;
  private readonly moteGeo: THREE.OctahedronGeometry;
  private readonly auraDiscGeo: THREE.RingGeometry;

  constructor() {
    this.obsidianMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x090b12,
        roughness: 0.45,
        metalness: 0.55,
      }),
    );
    this.darkArmorMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x111626,
        emissive: 0x1e3a8a,
        emissiveIntensity: 0.28,
        roughness: 0.38,
        metalness: 0.65,
      }),
    );
    this.blueGlowMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        emissive: 0x2563eb,
        emissiveIntensity: 1.85,
        roughness: 0.2,
      }),
    );
    this.purpleGlowMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x6d28d9,
        emissive: 0x9333ea,
        emissiveIntensity: 2.0,
        roughness: 0.2,
      }),
    );
    this.varkonCoreMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x581c87,
        emissive: 0xa855f7,
        emissiveIntensity: 2.4,
        roughness: 0.18,
      }),
    );
    this.bladeMat = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x6366f1,
        emissiveIntensity: 0.95,
        metalness: 0.85,
        roughness: 0.18,
      }),
    );
    this.ringBlueMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x2563eb,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.ringPurpleMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x9333ea,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
    );

    this.outerRingGeo = this.regGeo(new THREE.RingGeometry(0.68, 0.92, 24));
    this.outerRingGeo.rotateX(-Math.PI / 2);
    this.innerRingGeo = this.regGeo(new THREE.RingGeometry(0.36, 0.52, 20));
    this.innerRingGeo.rotateX(-Math.PI / 2);
    this.coreOrbGeo = this.regGeo(new THREE.OctahedronGeometry(0.22, 0));
    this.moteGeo = this.regGeo(new THREE.OctahedronGeometry(0.075, 0));
    this.auraDiscGeo = this.regGeo(new THREE.RingGeometry(0.42, 0.62, 20));
    this.auraDiscGeo.rotateX(-Math.PI / 2);

    // Magic Summoning Seal & Stage Light (visible only during Founding Titan summon cinematic)
    this.summonSealGroup = new THREE.Group();
    this.summonSealGroup.visible = false;
    const sealOuterGeo = this.regGeo(new THREE.RingGeometry(1.75, 2.15, 36));
    sealOuterGeo.rotateX(-Math.PI / 2);
    const sealInnerGeo = this.regGeo(new THREE.RingGeometry(0.95, 1.28, 28));
    sealInnerGeo.rotateX(-Math.PI / 2);
    this.summonSealOuterMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.summonSealInnerMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x9333ea,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.summonSealOuterRing = new THREE.Mesh(sealOuterGeo, this.summonSealOuterMat);
    this.summonSealInnerRing = new THREE.Mesh(sealInnerGeo, this.summonSealInnerMat);
    this.summonSealInnerRing.position.y = 0.03;
    this.summonSealGroup.add(this.summonSealOuterRing, this.summonSealInnerRing);

    this.summonStageLight = new THREE.PointLight(0x60a5fa, 0, 22, 1.4);
    this.summonStageLight.position.set(0, 2.2, 0);
    this.summonSealGroup.add(this.summonStageLight);
    this.root.add(this.summonSealGroup);
  }

  private regGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private regMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private isBossShadowCompanion(shadow: ShadowCompanion): boolean {
    return Boolean(
      shadow.isBossShadow ||
        shadow.id === VARKON_SHADOW_ID ||
        shadow.id.startsWith(`${VARKON_SHADOW_ID}-`) ||
        shadow.sourceEnemyId === VARKON_BOSS_SOURCE_ID ||
        shadow.sourceEnemyId.startsWith('war-boss-'),
    );
  }

  public hasActiveBossCopySummoned(sourceEnemyId: string, excludeShadowId?: string): boolean {
    for (let i = 0; i < this.summonedIds.length; i++) {
      const id = this.summonedIds[i];
      if (excludeShadowId && id === excludeShadowId) continue;
      const owned = this.ownedShadows.find((s) => s.id === id);
      if (owned && this.isBossShadowCompanion(owned) && owned.sourceEnemyId === sourceEnemyId) {
        return true;
      }
    }
    return false;
  }

  public getBossExtractionChancePct(sourceEnemyId: string): number {
    const attempts = this.bossExtractionAttempts.get(sourceEnemyId) ?? 0;
    return attempts < 2 ? 100 : BOSS_REPEAT_EXTRACTION_CHANCE_PCT;
  }

  public loadFromSave(
    shadows: ShadowCompanion[],
    summonedIds: string[],
    equippedShadowId: string | null,
    varkonFirstClearUsed: boolean,
    playerPos: THREE.Vector3,
    inBossArena: boolean,
    retiredStarterIds: string[] = [],
    bossExtractionAttempts?: Record<string, number>,
  ): void {
    this.clearAllRemnants();
    this.disposeDismissingRigs();
    this.retiredStarterIds = new Set(retiredStarterIds);
    this.bossExtractionAttempts.clear();
    if (bossExtractionAttempts) {
      for (const [k, v] of Object.entries(bossExtractionAttempts)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          this.bossExtractionAttempts.set(k, Math.floor(v));
        }
      }
    }
    if (varkonFirstClearUsed && !this.bossExtractionAttempts.has(VARKON_BOSS_SOURCE_ID)) {
      this.bossExtractionAttempts.set(VARKON_BOSS_SOURCE_ID, 1);
    }

    const [starterS, starterSupport] = createCanonicalStarterShadows();
    const seenIds = new Set<string>();
    const cleanShadows: ShadowCompanion[] = [];

    for (const s of shadows) {
      if (!s || !s.id || seenIds.has(s.id)) continue;
      seenIds.add(s.id);
      if (this.isBossShadowCompanion(s)) {
        const preservedRank = SHADOW_RANK_ORDER.includes(s.rank) ? s.rank : 'S';
        const tpl = SHADOW_TEMPLATES[s.sourceEnemyId];
        cleanShadows.push({
          ...s,
          sourceEnemyId: s.sourceEnemyId || VARKON_BOSS_SOURCE_ID,
          isBossShadow: true,
          rank: preservedRank,
          rankAr: s.rankAr || SHADOW_RANK_LABELS[preservedRank],
          kind: 'extracted',
          nameEn: s.nameEn || tpl?.nameEn || 'VARKON — SHADOW OF RAW',
          nameAr: s.nameAr || tpl?.nameAr || 'فاركون — ظل راو',
        });
      } else if (s.id === STARTER_S_SHADOW_ID) {
        const preservedRank = SHADOW_RANK_ORDER.includes(s.rank) ? s.rank : starterS.rank;
        cleanShadows.push({
          ...starterS,
          ...s,
          id: STARTER_S_SHADOW_ID,
          rank: preservedRank,
          rankAr: s.rankAr || SHADOW_RANK_LABELS[preservedRank],
          kind: 's-combat',
          permanentStarter: true,
          abilities: starterS.abilities,
          hp: Math.min(s.maxHp || starterS.maxHp, s.hp ?? (s.maxHp || starterS.maxHp)),
        });
      } else if (s.id === STARTER_SUPPORT_SHADOW_ID) {
        const preservedRank = SHADOW_RANK_ORDER.includes(s.rank) ? s.rank : starterSupport.rank;
        cleanShadows.push({
          ...starterSupport,
          ...s,
          id: STARTER_SUPPORT_SHADOW_ID,
          rank: preservedRank,
          rankAr: s.rankAr || SHADOW_RANK_LABELS[preservedRank],
          kind: 'rescue-support',
          permanentStarter: true,
          abilities: starterSupport.abilities,
        });
      } else {
        const preservedRank = SHADOW_RANK_ORDER.includes(s.rank) ? s.rank : 'E';
        cleanShadows.push({
          ...s,
          rank: preservedRank,
          rankAr: s.rankAr || SHADOW_RANK_LABELS[preservedRank],
        });
      }
    }

    // Ensure non-retired canonical starting shadows exist permanently without wiping player data
    const addedStarterIds: string[] = [];
    if (!seenIds.has(STARTER_S_SHADOW_ID) && !this.retiredStarterIds.has(STARTER_S_SHADOW_ID)) {
      seenIds.add(STARTER_S_SHADOW_ID);
      cleanShadows.unshift(starterS);
      addedStarterIds.push(STARTER_S_SHADOW_ID);
    }
    if (!seenIds.has(STARTER_SUPPORT_SHADOW_ID) && !this.retiredStarterIds.has(STARTER_SUPPORT_SHADOW_ID)) {
      seenIds.add(STARTER_SUPPORT_SHADOW_ID);
      const insertAt = Math.min(1, cleanShadows.length);
      cleanShadows.splice(insertAt, 0, starterSupport);
      addedStarterIds.push(STARTER_SUPPORT_SHADOW_ID);
    }

    this.ownedShadows = cleanShadows;
    const seenBossSources = new Set<string>();
    const mergedSummoned: string[] = [];
    for (const id of summonedIds) {
      if (!seenIds.has(id) || mergedSummoned.includes(id)) continue;
      const match = cleanShadows.find((s) => s.id === id);
      if (match && this.isBossShadowCompanion(match)) {
        if (seenBossSources.has(match.sourceEnemyId)) continue;
        seenBossSources.add(match.sourceEnemyId);
      }
      mergedSummoned.push(id);
    }
    for (const addId of addedStarterIds) {
      if (!mergedSummoned.includes(addId) && mergedSummoned.length < MAX_ACTIVE_SHADOWS) {
        mergedSummoned.push(addId);
      }
    }
    this.summonedIds = mergedSummoned.slice(0, MAX_ACTIVE_SHADOWS);

    if (equippedShadowId && seenIds.has(equippedShadowId)) {
      this.equippedShadowId = equippedShadowId;
    } else if (seenIds.has(STARTER_S_SHADOW_ID)) {
      this.equippedShadowId = STARTER_S_SHADOW_ID;
    } else {
      const firstBoss = cleanShadows.find((s) => this.isBossShadowCompanion(s));
      this.equippedShadowId = firstBoss?.id ?? cleanShadows[0]?.id ?? null;
    }

    this.varkonFirstClearAttemptUsed = varkonFirstClearUsed;
    this.lastFeedback = null;
    this.feedbackTimer = 0;
    this.rescueOverride = null;
    this.cancelFoundingSummonCinematic();
    this.rebuildSummonedRigs(playerPos, inBossArena);
  }

  public ensureRescueSupportReady(playerPos: THREE.Vector3, inBossArena: boolean): void {
    if (!this.summonedIds.includes(STARTER_SUPPORT_SHADOW_ID)) {
      if (this.summonedIds.length >= MAX_ACTIVE_SHADOWS) {
        const dropIdx = this.summonedIds.findIndex((id) => id !== STARTER_S_SHADOW_ID);
        if (dropIdx !== -1) {
          const [dropped] = this.summonedIds.splice(dropIdx, 1);
          this.queueRigDismissal(dropped);
        }
      }
      this.summonedIds.push(STARTER_SUPPORT_SHADOW_ID);
      this.rebuildSummonedRigs(playerPos, inBossArena);
    }
  }

  public ensureSRankCombatReady(playerPos: THREE.Vector3, inBossArena: boolean): void {
    if (!this.summonedIds.includes(STARTER_S_SHADOW_ID)) {
      if (this.summonedIds.length >= MAX_ACTIVE_SHADOWS) {
        const dropIdx = this.summonedIds.findIndex((id) => id !== STARTER_SUPPORT_SHADOW_ID);
        if (dropIdx !== -1) {
          const [dropped] = this.summonedIds.splice(dropIdx, 1);
          this.queueRigDismissal(dropped);
        }
      }
      this.summonedIds.unshift(STARTER_S_SHADOW_ID);
      this.rebuildSummonedRigs(playerPos, inBossArena);
    }
  }

  private readonly rescueOverrideBuf: RescueControlOverride = {
    active: false,
    phase: 'approaching',
    transformed: false,
    carrying: false,
    wingWorldPos: new THREE.Vector3(),
    wingYaw: 0,
    wingPitch: 0,
    wingBank: 0,
    flapSpeed: 1,
  };

  public setRescueControlOverride(override: RescueControlOverride | null): void {
    if (!override) {
      this.rescueOverride = null;
      return;
    }
    this.rescueOverrideBuf.active = override.active;
    this.rescueOverrideBuf.phase = override.phase;
    this.rescueOverrideBuf.transformed = override.transformed;
    this.rescueOverrideBuf.carrying = override.carrying;
    this.rescueOverrideBuf.wingWorldPos.copy(override.wingWorldPos);
    this.rescueOverrideBuf.wingYaw = override.wingYaw;
    this.rescueOverrideBuf.wingPitch = override.wingPitch;
    this.rescueOverrideBuf.wingBank = override.wingBank;
    this.rescueOverrideBuf.flapSpeed = override.flapSpeed;
    this.rescueOverride = this.rescueOverrideBuf;
  }

  public getSupportShadowWorldPos(out: THREE.Vector3): boolean {
    const rig = this.summonedRigs.find((r) => r.shadowId === STARTER_SUPPORT_SHADOW_ID);
    if (!rig) return false;
    out.copy(rig.position);
    return true;
  }

  public getCarryPlayerWorldPos(out: THREE.Vector3): boolean {
    const rig = this.summonedRigs.find((r) => r.shadowId === STARTER_SUPPORT_SHADOW_ID);
    if (!rig?.rescueRig) return false;
    rig.root.updateMatrixWorld(true);
    rig.rescueRig.carryAnchor.getWorldPosition(_carryTmp);
    out.copy(_carryTmp);
    return true;
  }

  public getSRankCombatTarget(): { pos: THREE.Vector3; radius: number } | null {
    const rig = this.summonedRigs.find((r) => r.shadowId === STARTER_S_SHADOW_ID);
    if (!rig || !rig.sCombatExtra || rig.sCombatExtra.recoverTimer > 0) return null;
    return { pos: rig.position, radius: 0.95 };
  }

  public applyDamageToSRankShadow(
    rawDamage: number,
    combatVfx: CombatVfxSystem,
    onDamaged?: (dmg: number) => void,
  ): number {
    const rig = this.summonedRigs.find((r) => r.shadowId === STARTER_S_SHADOW_ID);
    if (!rig?.sCombatExtra) return 0;
    const extra = rig.sCombatExtra;
    if (extra.recoverTimer > 0) return 0;

    // Tactical dodge reduces incoming burst damage cleanly
    const dodgeMult = extra.dodgeTimer > 0 ? 0.25 : 1.0;
    const dmg = Math.max(4, Math.round(rawDamage * dodgeMult));
    extra.currentHp = Math.max(0, extra.currentHp - dmg);
    const owned = this.ownedShadows.find((s) => s.id === STARTER_S_SHADOW_ID);
    if (owned) owned.hp = extra.currentHp;

    combatVfx.spawnHitSparks(rig.position, 'combo', extra.dodgeTimer > 0 ? 0x38bdf8 : 0xf43f5e);
    onDamaged?.(dmg);

    if (extra.currentHp <= 0) {
      extra.recoverTimer = 6.5;
      combatVfx.spawnShadowExtractBurst(rig.position, false, false);
    }
    return dmg;
  }

  public healSRankShadowOutOfBattle(dt: number): void {
    const rig = this.summonedRigs.find((r) => r.shadowId === STARTER_S_SHADOW_ID);
    if (!rig?.sCombatExtra) return;
    if (rig.sCombatExtra.currentHp < rig.data.maxHp) {
      rig.sCombatExtra.currentHp = Math.min(
        rig.data.maxHp,
        rig.sCombatExtra.currentHp + rig.data.maxHp * 0.08 * dt,
      );
      const owned = this.ownedShadows.find((s) => s.id === STARTER_S_SHADOW_ID);
      if (owned) owned.hp = Math.round(rig.sCombatExtra.currentHp);
    }
  }

  public getSRankCombatShadowHud(
    inBossArena: boolean,
    bossStatus: string | undefined,
  ): ActiveCombatShadowHud | null {
    const owned = this.ownedShadows.find((s) => s.id === STARTER_S_SHADOW_ID);
    if (!owned) return null;
    const rig = this.summonedRigs.find((r) => r.shadowId === STARTER_S_SHADOW_ID);
    const currentHp = Math.round(rig?.sCombatExtra?.currentHp ?? owned.hp ?? owned.maxHp);
    const maxHp = owned.maxHp;
    const recovering = (rig?.sCombatExtra?.recoverTimer ?? 0) > 0;
    const isFightingBoss = inBossArena && bossStatus === 'fighting';
    const statusAr = recovering
      ? 'إعادة تشكيل الظل...'
      : isFightingBoss
        ? 'يشتبك مع العملاق المؤسس'
        : this.summonedIds.includes(STARTER_S_SHADOW_ID)
          ? 'مستعد للمواجهة'
          : 'في عالم الظلال';

    return {
      id: owned.id,
      nameAr: owned.nameAr,
      nameEn: owned.nameEn,
      rank: owned.rank,
      rankAr: owned.rankAr,
      hp: Math.max(0, Math.min(maxHp, currentHp)),
      maxHp,
      statusAr,
      isFightingBoss,
    };
  }

  public exportState(): {
    shadows: ShadowCompanion[];
    summonedShadowIds: string[];
    equippedShadowId: string | null;
    retiredStarterShadowIds: string[];
    varkonShadowFirstClearAttemptUsed: boolean;
    bossExtractionAttempts: Record<string, number>;
  } {
    // Sync latest S-rank HP before exporting save
    for (const rig of this.summonedRigs) {
      if (rig.shadowId === STARTER_S_SHADOW_ID && rig.sCombatExtra) {
        const owned = this.ownedShadows.find((s) => s.id === STARTER_S_SHADOW_ID);
        if (owned) owned.hp = Math.round(rig.sCombatExtra.currentHp);
      }
    }
    return {
      shadows: this.ownedShadows.map((s) => ({ ...s })),
      summonedShadowIds: [...this.summonedIds],
      equippedShadowId: this.equippedShadowId,
      retiredStarterShadowIds: Array.from(this.retiredStarterIds),
      varkonShadowFirstClearAttemptUsed: this.varkonFirstClearAttemptUsed,
      bossExtractionAttempts: Object.fromEntries(this.bossExtractionAttempts),
    };
  }

  public getOwnedShadows(): ShadowCompanion[] {
    return this.ownedShadows.map((s) => ({ ...s }));
  }

  public getSummonedShadowIds(): string[] {
    return [...this.summonedIds];
  }

  public getEquippedShadowId(): string | null {
    return this.equippedShadowId;
  }

  public equipShadow(shadowId: string): { ok: boolean; messageAr: string } {
    const owned = this.ownedShadows.find((s) => s.id === shadowId);
    if (!owned) {
      return { ok: false, messageAr: 'هذا الظل غير مملوك بعد' };
    }
    this.equippedShadowId = shadowId;
    return { ok: true, messageAr: `تم تجهيز ${owned.nameAr} للاستدعاء السريع` };
  }

  public getUpgradeCost(shadow: ShadowCompanion): number {
    return 120 * Math.max(1, shadow.level);
  }

  public upgradeShadow(
    shadowId: string,
    availableCoins: number,
  ): { ok: boolean; cost: number; messageAr: string } {
    const owned = this.ownedShadows.find((s) => s.id === shadowId);
    if (!owned) {
      return { ok: false, cost: 0, messageAr: 'هذا الظل غير مملوك بعد' };
    }
    if (owned.level >= 10) {
      return { ok: false, cost: 0, messageAr: `${owned.nameAr} وصل إلى الحد الأقصى للترقية` };
    }
    const cost = this.getUpgradeCost(owned);
    if (availableCoins < cost) {
      return {
        ok: false,
        cost: 0,
        messageAr: `تحتاج إلى ${cost} د.س لترقية ${owned.nameAr}`,
      };
    }

    owned.level += 1;
    owned.attackPower = Math.round(owned.attackPower * 1.15) + 2;
    owned.maxHp = Math.round(owned.maxHp * 1.12) + 15;

    for (const rig of this.summonedRigs) {
      if (rig.shadowId === shadowId) {
        rig.data = { ...owned };
      }
    }

    return {
      ok: true,
      cost,
      messageAr: `تمت ترقية ${owned.nameAr} إلى المستوى +${owned.level}!`,
    };
  }

  public upgradeShadowToS(
    shadowId: string,
    availableShards: number,
  ): {
    ok: boolean;
    shardsSpent: number;
    updated?: ShadowCompanion;
    messageAr: string;
  } {
    const owned = this.ownedShadows.find((s) => s.id === shadowId);
    if (!owned) {
      return { ok: false, shardsSpent: 0, messageAr: 'الظل المحدد غير مملوك' };
    }
    if (getShadowRankIndex(owned.rank) >= getShadowRankIndex('S')) {
      return {
        ok: false,
        shardsSpent: 0,
        messageAr: `${owned.nameAr} يحمل بالفعل رتبة S أو أعلى!`,
      };
    }
    if (availableShards < UPGRADE_TO_S_SHARD_COST) {
      return {
        ok: false,
        shardsSpent: 0,
        messageAr: `تحتاج إلى ${UPGRADE_TO_S_SHARD_COST} من شظايا الظلال لترقية هذا الظل إلى S`,
      };
    }

    // Preserve shadow's identity, level, abilities, and existing data while elevating rank directly to S
    owned.rank = 'S';
    owned.rankAr = getRankLabelAr('S');
    owned.attackPower = Math.max(54, Math.round(owned.attackPower * 1.9));
    owned.maxHp = Math.max(480, Math.round(owned.maxHp * 1.9));
    owned.hp = owned.maxHp;

    this.refreshActiveRigForShadow(owned);

    return {
      ok: true,
      shardsSpent: UPGRADE_TO_S_SHARD_COST,
      updated: { ...owned },
      messageAr: `تمت ترقية ${owned.nameAr} مباشرة إلى الرتبة S!`,
    };
  }

  public mergeShadows(
    primaryId: string,
    secondaryId: string,
    availableShards: number,
    playerPos: THREE.Vector3,
    inBossArena: boolean,
  ): {
    ok: boolean;
    shardsSpent: number;
    merged?: ShadowCompanion;
    messageAr: string;
  } {
    if (!primaryId || !secondaryId || primaryId === secondaryId) {
      return { ok: false, shardsSpent: 0, messageAr: 'اختر ظلين مختلفين لإتمام الدمج' };
    }
    const primaryIdx = this.ownedShadows.findIndex((s) => s.id === primaryId);
    const secondaryIdx = this.ownedShadows.findIndex((s) => s.id === secondaryId);
    if (primaryIdx === -1 || secondaryIdx === -1) {
      return { ok: false, shardsSpent: 0, messageAr: 'يجب أن تمتلك كلا الظلين قبل الدمج' };
    }

    const primary = this.ownedShadows[primaryIdx];
    const secondary = this.ownedShadows[secondaryIdx];

    if (primary.rank !== secondary.rank) {
      return {
        ok: false,
        shardsSpent: 0,
        messageAr: `يجب أن يكون الظلان بنفس الرتبة للدمج (${primary.rank} ≠ ${secondary.rank})`,
      };
    }

    const nextRank = getNextShadowRank(primary.rank);
    if (!nextRank) {
      return {
        ok: false,
        shardsSpent: 0,
        messageAr: 'الرتبة SSS هي أقصى رتبة ممكنة ولا يمكن دمجها مجدداً',
      };
    }

    if (availableShards < MERGE_SHADOW_SHARD_COST) {
      return {
        ok: false,
        shardsSpent: 0,
        messageAr: `تحتاج إلى ${MERGE_SHADOW_SHARD_COST} من شظايا الظلال لإتمام الدمج`,
      };
    }

    // Create merged shadow preserving primary shadow's identity & doubling power strictly
    const doubledPower = Math.max(primary.attackPower, secondary.attackPower) * 2;
    const mergedMaxHp = Math.round(Math.max(primary.maxHp, secondary.maxHp) * 1.85);
    const mergedCompanion: ShadowCompanion = {
      ...primary,
      rank: nextRank,
      rankAr: getRankLabelAr(nextRank),
      attackPower: doubledPower,
      maxHp: mergedMaxHp,
      hp: mergedMaxHp,
      level: Math.max(primary.level, secondary.level),
      abilities: primary.abilities ? [...primary.abilities] : undefined,
    };

    // Consume secondary shadow and update primary in-place (preserving slot order, never duplicating)
    this.ownedShadows[primaryIdx] = mergedCompanion;
    this.ownedShadows.splice(secondaryIdx, 1);

    if (secondary.id === STARTER_S_SHADOW_ID || secondary.id === STARTER_SUPPORT_SHADOW_ID) {
      this.retiredStarterIds.add(secondary.id);
    }

    this.summonedIds = this.summonedIds.filter((id) => id !== secondary.id);
    if (this.equippedShadowId === secondary.id) {
      this.equippedShadowId = mergedCompanion.id;
    }

    this.queueRigDismissal(secondary.id);
    this.rebuildSummonedRigs(playerPos, inBossArena);

    return {
      ok: true,
      shardsSpent: MERGE_SHADOW_SHARD_COST,
      merged: { ...mergedCompanion },
      messageAr: `نجح الدمج! تطور ${mergedCompanion.nameAr} إلى ${mergedCompanion.rankAr} بقوة مضاعفة (${mergedCompanion.attackPower})`,
    };
  }

  private refreshActiveRigForShadow(shadow: ShadowCompanion): void {
    const rigIdx = this.summonedRigs.findIndex((r) => r.shadowId === shadow.id);
    if (rigIdx === -1) return;
    const oldRig = this.summonedRigs[rigIdx];
    const keepPos = oldRig.position.clone();
    const keepYaw = oldRig.yaw;
    const keepArena = oldRig.inArena;
    this.disposeRigResources(oldRig);
    const rebuilt = this.buildShadowRig(shadow, keepPos, keepArena);
    rebuilt.yaw = keepYaw;
    rebuilt.root.rotation.y = keepYaw;
    this.summonedRigs[rigIdx] = rebuilt;
  }

  public hasVarkonShadow(): boolean {
    return this.ownedShadows.some(
      (s) => this.isBossShadowCompanion(s) && s.sourceEnemyId === VARKON_BOSS_SOURCE_ID,
    );
  }

  public isShadowSummoned(shadowId: string): boolean {
    return this.summonedIds.includes(shadowId);
  }

  public isFoundingSummonCinematicActive(): boolean {
    return this.foundingSummonActive || this.foundingExtractionActive;
  }

  public isFoundingExtractionActive(): boolean {
    return this.foundingExtractionActive;
  }

  public getFoundingExtractionHudSnapshot(): FoundingExtractionSnapshot | null {
    if (!this.foundingExtractionActive) return null;
    const et = this.foundingExtractionElapsed;
    let stage: Exclude<FoundingExtractionStage, 'idle'> = 'command';
    if (et >= FOUNDING_EXTRACT_NOTIFY_AT) {
      stage = 'notification';
    } else if (et >= FOUNDING_EXTRACT_RISE_AT) {
      stage = 'arise';
    } else if (et >= FOUNDING_EXTRACT_VORTEX_AT) {
      stage = 'vortex';
    }
    const tpl = SHADOW_TEMPLATES[VARKON_BOSS_SOURCE_ID];
    return {
      active: true,
      stage,
      progress: THREE.MathUtils.clamp(et / FOUNDING_EXTRACT_DURATION, 0, 1),
      elapsed: Number(et.toFixed(2)),
      duration: FOUNDING_EXTRACT_DURATION,
      isReplay: this.foundingExtractionIsReplay,
      shadowNameAr: tpl.nameAr,
      shadowNameEn: tpl.nameEn,
      rankAr: tpl.rankAr,
      empoweredLevel: this.foundingExtractionLevel,
    };
  }

  public getFoundingSummonSnapshot(): FoundingSummonSnapshot | null {
    if (this.foundingExtractionActive) {
      return {
        mode: 'extract',
        active: true,
        elapsed: this.foundingExtractionElapsed,
        duration: FOUNDING_EXTRACT_DURATION,
        sequenceId: this.foundingExtractionSeqId,
        playerPos: this.foundingExtractionPlayerPos,
        spawnPos: this.foundingExtractionSpawnPos,
        playerAimYaw: this.foundingExtractionPlayerYaw,
        facingYaw: this.foundingExtractionFacingYaw,
      };
    }
    if (!this.foundingSummonActive) return null;
    return {
      mode: 'summon',
      active: true,
      elapsed: this.foundingSummonElapsed,
      duration: FOUNDING_SUMMON_DURATION,
      sequenceId: this.foundingSummonSeqId,
      playerPos: this.foundingSummonPlayerPos,
      spawnPos: this.foundingSummonSpawnPos,
      playerAimYaw: this.foundingSummonPlayerYaw,
      facingYaw: this.foundingSummonFacingYaw,
    };
  }

  public cancelFoundingSummonCinematic(): void {
    this.foundingSummonActive = false;
    this.foundingSummonElapsed = 0;
    this.foundingExtractionActive = false;
    this.foundingExtractionElapsed = 0;
    this.activeFoundingSummonShadowId = null;
    this.activeFoundingExtractionShadowId = null;
    this.summonSealGroup.visible = false;
    this.summonStageLight.intensity = 0;
    for (const rig of this.summonedRigs) {
      if (rig.foundingRig) {
        rig.root.visible = true;
        rig.root.scale.setScalar(1);
        for (const m of rig.foundingRig.shadowMaterials) {
          m.opacity = 0.94;
        }
      }
    }
  }

  public hasVarkonRemnant(): boolean {
    return this.remnants.some((r) => r.template.id === VARKON_SHADOW_ID);
  }

  public getFeedback(): ShadowExtractionFeedback | null {
    return this.lastFeedback;
  }

  public clearArenaRemnants(): void {
    for (let i = this.remnants.length - 1; i >= 0; i--) {
      if (this.remnants[i].inBossArena) {
        this.root.remove(this.remnants[i].group);
        this.remnants.splice(i, 1);
      }
    }
  }

  public clearAllRemnants(): void {
    for (const r of this.remnants) {
      this.root.remove(r.group);
    }
    this.remnants.length = 0;
  }

  public spawnMonsterRemnant(
    sourceEnemyId: string,
    pos: THREE.Vector3,
    inBossArena: boolean,
    _isFirstBossClear = false,
    instanceKey?: string,
  ): boolean {
    const template = SHADOW_TEMPLATES[sourceEnemyId];
    if (!template) return false;

    // Prevent duplicate remnant at exact same boss defeat
    if (template.isBossShadow && this.hasVarkonRemnant()) {
      return false;
    }

    // For non-boss enemies, replace stale remnant for the same enemy instance (or sourceEnemyId if no instanceKey)
    if (!template.isBossShadow) {
      for (let i = this.remnants.length - 1; i >= 0; i--) {
        const existing = this.remnants[i];
        const sameTarget = instanceKey
          ? existing.instanceKey === instanceKey
          : existing.template.sourceEnemyId === sourceEnemyId;
        if (sameTarget) {
          this.root.remove(existing.group);
          this.remnants.splice(i, 1);
        }
      }
    }

    const group = new THREE.Group();
    group.position.set(pos.x, pos.y + 0.04, pos.z);
    const scaleMult = template.isBossShadow
      ? 1.75
      : template.giantVariant === 'main'
        ? 1.48
        : template.giantVariant === 'small'
          ? 1.18
          : 1.0;

    const outerRing = new THREE.Mesh(this.outerRingGeo, this.ringBlueMat);
    outerRing.scale.setScalar(scaleMult);
    group.add(outerRing);

    const innerRing = new THREE.Mesh(this.innerRingGeo, this.ringPurpleMat);
    innerRing.position.y = 0.02;
    innerRing.scale.setScalar(scaleMult);
    group.add(innerRing);

    const coreMesh = new THREE.Mesh(
      this.coreOrbGeo,
      template.isBossShadow || template.giantVariant === 'main' ? this.varkonCoreMat : this.purpleGlowMat,
    );
    coreMesh.position.y = template.isBossShadow ? 1.25 : template.giantVariant === 'main' ? 1.08 : 0.78;
    coreMesh.scale.setScalar(template.isBossShadow ? 1.45 : template.giantVariant === 'main' ? 1.28 : 1.0);
    group.add(coreMesh);

    const plumes: THREE.Mesh[] = [];
    const moteAngles: number[] = [];
    const plumeCount = template.isBossShadow || template.giantVariant === 'main' ? 8 : 5;
    for (let i = 0; i < plumeCount; i++) {
      const m = new THREE.Mesh(
        this.moteGeo,
        i % 2 === 0 ? this.blueGlowMat : this.purpleGlowMat,
      );
      const ang = (i / plumeCount) * Math.PI * 2;
      moteAngles.push(ang);
      m.position.set(
        Math.cos(ang) * 0.52 * scaleMult,
        0.25 + (i % 3) * 0.25,
        Math.sin(ang) * 0.52 * scaleMult,
      );
      group.add(m);
      plumes.push(m);
    }

    this.root.add(group);

    // Boss extraction progression: 1st = 100%, 2nd = 100%, 3rd+ = BOSS_REPEAT_EXTRACTION_CHANCE_PCT
    const bossChance = template.isBossShadow
      ? this.getBossExtractionChancePct(template.sourceEnemyId)
      : template.successChancePct;

    this.remnants.push({
      id: `remnant-${this.remnantSeq++}`,
      instanceKey,
      template,
      position: pos.clone(),
      inBossArena,
      attemptsRemaining: template.maxAttempts,
      maxAttempts: template.maxAttempts,
      successChancePct: bossChance,
      lifeRemaining: template.isBossShadow || inBossArena ? 9999 : 21.0,
      group,
      outerRing,
      innerRing,
      coreMesh,
      plumes,
      moteAngles,
    });

    return true;
  }

  /**
   * Spawns the mandatory Founding Titan Shadow Extraction remnant immediately
   * upon Founding Titan defeat so the player must extract its shadow before
   * the ceiling & wall giants descend. Works on both first clear and replays
   * with guaranteed success to prevent any arena progression softlock.
   */
  public spawnFoundingBossInvasionRemnant(
    pos: THREE.Vector3,
    _isFirstBossClear: boolean,
  ): boolean {
    const template = SHADOW_TEMPLATES[VARKON_BOSS_SOURCE_ID];
    if (!template) return false;

    for (let i = this.remnants.length - 1; i >= 0; i--) {
      if (this.remnants[i].template.isBossShadow) {
        this.root.remove(this.remnants[i].group);
        this.remnants.splice(i, 1);
      }
    }

    const group = new THREE.Group();
    group.position.set(pos.x, pos.y + 0.05, pos.z);
    const scaleMult = 2.05;

    const outerRing = new THREE.Mesh(this.outerRingGeo, this.ringBlueMat);
    outerRing.scale.setScalar(scaleMult);
    group.add(outerRing);

    const innerRing = new THREE.Mesh(this.innerRingGeo, this.ringPurpleMat);
    innerRing.position.y = 0.03;
    innerRing.scale.setScalar(scaleMult);
    group.add(innerRing);

    const coreMesh = new THREE.Mesh(this.coreOrbGeo, this.blueGlowMat);
    coreMesh.position.y = 1.45;
    coreMesh.scale.setScalar(1.65);
    group.add(coreMesh);

    const plumes: THREE.Mesh[] = [];
    const moteAngles: number[] = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(
        this.moteGeo,
        i % 2 === 0 ? this.blueGlowMat : this.purpleGlowMat,
      );
      const ang = (i / 10) * Math.PI * 2;
      moteAngles.push(ang);
      m.position.set(
        Math.cos(ang) * 0.62 * scaleMult,
        0.28 + (i % 3) * 0.28,
        Math.sin(ang) * 0.62 * scaleMult,
      );
      group.add(m);
      plumes.push(m);
    }

    this.root.add(group);

    this.remnants.push({
      id: `remnant-${this.remnantSeq++}`,
      instanceKey: 'founding-invasion-gate',
      mandatoryInvasionGate: true,
      template,
      position: pos.clone(),
      inBossArena: true,
      attemptsRemaining: 1,
      maxAttempts: 1,
      successChancePct: this.getBossExtractionChancePct(VARKON_BOSS_SOURCE_ID),
      lifeRemaining: 99999,
      group,
      outerRing,
      innerRing,
      coreMesh,
      plumes,
      moteAngles,
    });

    return true;
  }

  public getNearestRemnant(
    playerPos: THREE.Vector3,
    inBossArena: boolean,
  ): ActiveRemnant | null {
    let best: ActiveRemnant | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.remnants.length; i++) {
      const r = this.remnants[i];
      if (r.inBossArena !== inBossArena) continue;
      if (Math.abs(r.position.y - playerPos.y) > 4.2) continue;
      const d = Math.hypot(r.position.x - playerPos.x, r.position.z - playerPos.z);
      const reach =
        r.mandatoryInvasionGate || r.template.isBossShadow
          ? 5.8
          : r.template.giantVariant === 'main'
            ? 4.8
            : r.template.giantVariant === 'small'
              ? 4.1
              : 3.7;
      if (d <= reach && d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
    return best;
  }

  private beginFoundingExtractionCinematic(
    corpsePos: THREE.Vector3,
    playerPos: THREE.Vector3,
    playerRotY: number,
    isReplay: boolean,
    empoweredLevel: number,
    targetShadowId: string,
  ): string {
    const dx = playerPos.x - corpsePos.x;
    const dz = playerPos.z - corpsePos.z;
    const dist = Math.hypot(dx, dz);
    const spawnPos = corpsePos.clone();
    spawnPos.y = playerPos.y;
    const facingYaw = dist > 0.05 ? Math.atan2(dx, dz) : playerRotY + Math.PI;
    const playerAimYaw = dist > 0.05 ? Math.atan2(-dx, -dz) : playerRotY;

    this.foundingSummonActive = false;
    this.foundingExtractionActive = true;
    this.foundingExtractionElapsed = 0;
    this.foundingExtractionSeqId = `varkon-extract-${this.summonSeq++}`;
    this.activeFoundingExtractionShadowId = targetShadowId;
    this.foundingExtractionIsReplay = isReplay;
    this.foundingExtractionLevel = empoweredLevel;
    this.foundingExtractionPlayerPos.copy(playerPos);
    this.foundingExtractionSpawnPos.copy(spawnPos);
    this.foundingExtractionPlayerYaw = playerAimYaw;
    this.foundingExtractionFacingYaw = facingYaw;
    this.extractFiredCommand = false;
    this.extractFiredTendrils = false;
    this.extractFiredVortex = false;
    this.extractFiredRise = false;
    this.extractFiredScream = false;
    this.extractFiredNotify = false;
    this.extractVortexPulseTimer = 0;

    this.summonSealGroup.position.set(spawnPos.x, spawnPos.y + 0.05, spawnPos.z);
    this.summonSealGroup.scale.setScalar(0.55);
    this.summonSealOuterMat.opacity = 0;
    this.summonSealInnerMat.opacity = 0;
    this.summonStageLight.intensity = 0;
    this.summonSealGroup.visible = true;

    const rig = this.summonedRigs.find((r) => r.shadowId === targetShadowId);
    if (rig) {
      rig.position.copy(spawnPos);
      rig.yaw = facingYaw;
      rig.emergeTimer = 0;
      rig.swingTimer = 0;
      rig.attackCooldown = 1.4;
      rig.inArena = true;
      rig.root.position.copy(spawnPos);
      rig.root.rotation.y = facingYaw;
      rig.root.scale.setScalar(1);
      rig.root.visible = false;
      if (rig.foundingRig) {
        for (const m of rig.foundingRig.shadowMaterials) {
          m.opacity = 0;
        }
      }
    }

    return this.foundingExtractionSeqId;
  }

  public attemptExtractNearest(
    playerPos: THREE.Vector3,
    inBossArena: boolean,
    combatVfx: CombatVfxSystem,
    playerRotY = 0,
  ): ShadowExtractOutcome {
    const remnant = this.getNearestRemnant(playerPos, inBossArena);
    if (!remnant) {
      return { attempted: false, success: false, feedback: null };
    }

    const tpl = remnant.template;

    // Mandatory Founding Titan Boss Shadow Extraction Gate (triggers Solo Leveling cinematic -> Wall Giants!)
    if (remnant.mandatoryInvasionGate && tpl.isBossShadow) {
      const remnantPos = remnant.position.clone();
      this.removeRemnant(remnant.id);
      this.varkonFirstClearAttemptUsed = true;

      const prevAttempts = this.bossExtractionAttempts.get(tpl.sourceEnemyId) ?? 0;
      const nextAttempts = prevAttempts + 1;
      this.bossExtractionAttempts.set(tpl.sourceEnemyId, nextAttempts);

      const chancePct = prevAttempts < 2 ? 100 : remnant.successChancePct;
      const succeeded = chancePct >= 100 || Math.random() * 100 <= chancePct;

      if (!succeeded) {
        combatVfx.spawnShadowExtractBurst(remnantPos, false, true);
        const feedback: ShadowExtractionFeedback = {
          key: this.feedbackSeq++,
          success: false,
          nameAr: tpl.nameAr,
          nameEn: tpl.nameEn,
          rank: tpl.rank,
          rankAr: tpl.rankAr,
          isBossShadow: true,
          messageAr: `فشل استخراج نسخة إضافية من ${tpl.nameAr} (${Math.round(chancePct)}%) — يمكنك تحدي الزعيم مجدداً!`,
        };
        this.lastFeedback = feedback;
        this.feedbackTimer = 4.5;
        return {
          attempted: true,
          success: false,
          failedFoundingGateExtraction: true,
          feedback,
        };
      }

      const existingCopies = this.ownedShadows.filter(
        (s) => s.sourceEnemyId === tpl.sourceEnemyId || s.id === tpl.id,
      );
      const copyNumber = existingCopies.length + 1;
      const isDuplicateCopy = existingCopies.length > 0;
      const uniqueId = isDuplicateCopy
        ? `${tpl.id}-${Date.now().toString(36)}-${this.shadowInstanceSeq++}`
        : tpl.id;

      // Always create a new independent boss shadow copy with original identity, appearance, rank & abilities
      const companion: ShadowCompanion = {
        id: uniqueId,
        sourceEnemyId: tpl.sourceEnemyId,
        nameEn: tpl.nameEn,
        nameAr: tpl.nameAr,
        roleAr: tpl.roleAr,
        rank: tpl.rank,
        rankAr: tpl.rankAr,
        kind: 'extracted',
        isBossShadow: true,
        attackPower: tpl.attackPower,
        hp: tpl.maxHp,
        maxHp: tpl.maxHp,
        level: 1,
        extractedAt: Date.now(),
        accentHex: tpl.accentHex,
      };
      this.ownedShadows.push(companion);

      // Enforce max 1 active summoned copy per boss sourceEnemyId
      const alreadyHasActiveCopy = this.hasActiveBossCopySummoned(
        companion.sourceEnemyId,
        companion.id,
      );
      if (!alreadyHasActiveCopy) {
        this.equippedShadowId = companion.id;
        if (!this.summonedIds.includes(companion.id)) {
          if (this.summonedIds.length < MAX_ACTIVE_SHADOWS) {
            this.summonedIds.push(companion.id);
          } else {
            const dropIdx = this.summonedIds.findIndex((id) => {
              const s = this.ownedShadows.find((x) => x.id === id);
              return !s || !this.isBossShadowCompanion(s);
            });
            if (dropIdx !== -1) {
              const [dropped] = this.summonedIds.splice(dropIdx, 1);
              this.queueRigDismissal(dropped);
            }
            this.summonedIds.push(companion.id);
          }
        }
      }

      this.rebuildSummonedRigs(playerPos, inBossArena);

      // Anchor the extraction rise cinematic on the newly summoned copy (or existing active copy if capped to 1)
      const cinematicTargetId =
        this.summonedIds.find((id) => {
          const s = this.ownedShadows.find((x) => x.id === id);
          return s && this.isBossShadowCompanion(s) && s.sourceEnemyId === companion.sourceEnemyId;
        }) ?? companion.id;

      combatVfx.spawnFoundingExtractionTendrils(remnantPos, 2.3, 1.1);
      const seqId = this.beginFoundingExtractionCinematic(
        remnantPos,
        playerPos,
        playerRotY,
        isDuplicateCopy,
        copyNumber,
        cinematicTargetId,
      );

      const feedback: ShadowExtractionFeedback = {
        key: this.feedbackSeq++,
        success: true,
        nameAr: companion.nameAr,
        nameEn: companion.nameEn,
        rank: companion.rank,
        rankAr: companion.rankAr,
        isBossShadow: true,
        messageAr: isDuplicateCopy
          ? `أَنهَض! استخرجت نسخة #${copyNumber} من ${companion.nameAr} وحُفظت في جيش ظلالك!`
          : `أَنهَض! انضم ${companion.nameAr} (${companion.nameEn}) إلى جيش ظلالك!`,
      };
      this.lastFeedback = feedback;
      this.feedbackTimer = 6.8;

      return {
        attempted: true,
        success: true,
        startedFoundingExtraction: true,
        foundingSequenceId: seqId,
        feedback,
      };
    }

    if (tpl.isBossShadow) {
      this.varkonFirstClearAttemptUsed = true;
      const prevAttempts = this.bossExtractionAttempts.get(tpl.sourceEnemyId) ?? 0;
      this.bossExtractionAttempts.set(tpl.sourceEnemyId, prevAttempts + 1);
    }

    remnant.attemptsRemaining = Math.max(0, remnant.attemptsRemaining - 1);
    const roll = Math.random() * 100;
    const succeeded = remnant.successChancePct >= 100 || roll <= remnant.successChancePct;

    if (succeeded) {
      combatVfx.spawnShadowExtractBurst(remnant.position, true, tpl.isBossShadow);

      const existingSameId = this.ownedShadows.some(
        (s) => s.id === tpl.id || s.sourceEnemyId === tpl.sourceEnemyId,
      );

      const newId = existingSameId
        ? `${tpl.id}-${Date.now().toString(36)}-${this.shadowInstanceSeq++}`
        : tpl.id;
      const companion: ShadowCompanion = {
        id: newId,
        sourceEnemyId: tpl.sourceEnemyId,
        nameEn: tpl.nameEn,
        nameAr: tpl.nameAr,
        roleAr: tpl.roleAr,
        rank: tpl.rank,
        rankAr: tpl.rankAr,
        kind: tpl.isBossShadow ? 'extracted' : undefined,
        isBossShadow: tpl.isBossShadow,
        attackPower: tpl.attackPower,
        hp: tpl.maxHp,
        maxHp: tpl.maxHp,
        level: 1,
        extractedAt: Date.now(),
        accentHex: tpl.accentHex,
      };
      this.ownedShadows.push(companion);

      const blockedBySameBossLimit =
        companion.isBossShadow &&
        this.hasActiveBossCopySummoned(companion.sourceEnemyId, companion.id);

      if (!blockedBySameBossLimit && (!this.equippedShadowId || companion.isBossShadow)) {
        this.equippedShadowId = companion.id;
      }

      // Automatically summon newly extracted shadow if allowed & under active companion cap
      if (!blockedBySameBossLimit && !this.summonedIds.includes(companion.id)) {
        if (this.summonedIds.length < MAX_ACTIVE_SHADOWS) {
          this.summonedIds.push(companion.id);
        } else if (companion.isBossShadow) {
          this.summonedIds[this.summonedIds.length - 1] = companion.id;
        }
      }
      this.rebuildSummonedRigs(playerPos, inBossArena);

      const messageAr = tpl.isBossShadow
        ? existingSameId
          ? `تم استخراج نسخة جديدة من ${tpl.nameAr} وحفظها بشكل دائم!`
          : `انضم ${tpl.nameAr} (${tpl.nameEn}) إلى جيش ظلالك بشكل دائم!`
        : existingSameId
          ? `تم استخراج نسخة جديدة من ${tpl.nameAr} (${tpl.rankAr}) — يمكنك دمجها في بيت تطوير الظلال!`
          : `تم استخراج ${tpl.nameAr} بنجاح وإضافته إلى رفاق الظل!`;

      this.removeRemnant(remnant.id);
      const feedback: ShadowExtractionFeedback = {
        key: this.feedbackSeq++,
        success: true,
        nameAr: companion.nameAr,
        nameEn: companion.nameEn,
        rank: companion.rank,
        rankAr: companion.rankAr,
        isBossShadow: companion.isBossShadow,
        messageAr,
      };
      this.lastFeedback = feedback;
      this.feedbackTimer = 4.2;
      return { attempted: true, success: true, feedback };
    }

    // Extraction failed
    combatVfx.spawnShadowExtractBurst(remnant.position, false, tpl.isBossShadow);

    const exhausted = remnant.attemptsRemaining <= 0;
    if (exhausted) {
      this.removeRemnant(remnant.id);
    }

    const failMsg = tpl.isBossShadow
      ? 'فشل استخراج ظل فاركون — احتفظت بمكافآت الزعيم ويمكنك تحديه مجدداً لإعادة المحاولة'
      : exhausted
        ? `فشل استخراج الظل — تلاشت طاقة ${tpl.nameAr} المظلمة`
        : `فشلت المحاولة — تبقّت ${remnant.attemptsRemaining} محاولات لاستخراج الظل`;

    const feedback: ShadowExtractionFeedback = {
      key: this.feedbackSeq++,
      success: false,
      nameAr: tpl.nameAr,
      nameEn: tpl.nameEn,
      rank: tpl.rank,
      rankAr: tpl.rankAr,
      isBossShadow: tpl.isBossShadow,
      messageAr: failMsg,
    };
    this.lastFeedback = feedback;
    this.feedbackTimer = 3.4;

    return { attempted: true, success: false, feedback };
  }

  public addExtractedWarBossShadow(
    bossId: WarBossId,
    playerPos: THREE.Vector3,
  ): ShadowCompanion | null {
    const tpl = SHADOW_TEMPLATES[bossId];
    if (!tpl) return null;

    const existingSame = this.ownedShadows.some(
      (s) => s.id === tpl.id || s.sourceEnemyId === tpl.sourceEnemyId,
    );
    const uniqueId = existingSame
      ? `${tpl.id}-${Date.now().toString(36)}-${this.shadowInstanceSeq++}`
      : tpl.id;

    const companion: ShadowCompanion = {
      id: uniqueId,
      sourceEnemyId: tpl.sourceEnemyId,
      nameEn: tpl.nameEn,
      nameAr: tpl.nameAr,
      roleAr: tpl.roleAr,
      rank: tpl.rank,
      rankAr: tpl.rankAr,
      kind: 'extracted',
      isBossShadow: true,
      attackPower: tpl.attackPower,
      hp: tpl.maxHp,
      maxHp: tpl.maxHp,
      level: 1,
      extractedAt: Date.now(),
      accentHex: tpl.accentHex,
    };
    this.ownedShadows.push(companion);

    const blockedBySameBossLimit = this.hasActiveBossCopySummoned(
      companion.sourceEnemyId,
      companion.id,
    );
    if (!blockedBySameBossLimit && !this.summonedIds.includes(companion.id)) {
      if (this.summonedIds.length < MAX_ACTIVE_SHADOWS) {
        this.summonedIds.push(companion.id);
      }
      this.equippedShadowId = companion.id;
    }
    this.rebuildSummonedRigs(playerPos, false);

    this.lastFeedback = {
      key: this.feedbackSeq++,
      success: true,
      nameAr: companion.nameAr,
      nameEn: companion.nameEn,
      rank: companion.rank,
      rankAr: companion.rankAr,
      isBossShadow: true,
      messageAr: `أَنهَض! استخرجت ${companion.nameAr} إلى جيش ظلالك بشكل دائم!`,
    };
    this.feedbackTimer = 5.2;
    return companion;
  }

  private findSafeFoundingSpawnPos(
    playerPos: THREE.Vector3,
    playerRotY: number,
    inBossArena: boolean,
    physics?: CollisionWorld,
    bossArena?: BossArenaSystem,
  ): THREE.Vector3 {
    const dists = [3.85, 3.15, 4.45, 2.45];
    const angleOffsets = [0, 0.35, -0.35, 0.72, -0.72, 1.25, -1.25, Math.PI];

    for (let dIdx = 0; dIdx < dists.length; dIdx++) {
      const dist = dists[dIdx];
      for (let aIdx = 0; aIdx < angleOffsets.length; aIdx++) {
        const ang = playerRotY + angleOffsets[aIdx];
        _spawnCand.set(
          playerPos.x + Math.sin(ang) * dist,
          playerPos.y,
          playerPos.z + Math.cos(ang) * dist,
        );

        if (inBossArena) {
          if (bossArena) {
            bossArena.resolveArenaConstraints(_spawnCand, 0.95, false);
          }
          _spawnCand.y = playerPos.y;
          const playerGap = Math.hypot(_spawnCand.x - playerPos.x, _spawnCand.z - playerPos.z);
          if (playerGap >= 2.25) {
            return _spawnCand.clone();
          }
        } else if (physics) {
          if (physics.isRiverWater(_spawnCand.x, _spawnCand.z, playerPos.y)) continue;
          const ground = physics.getGroundAt(_spawnCand.x, _spawnCand.z, playerPos.y + 1.4);
          if (Math.abs(ground.height - playerPos.y) > 2.2) continue;
          _spawnCand.y = ground.height;
          if (!physics.isPointBlocked(_spawnCand.x, _spawnCand.z, _spawnCand.y, 0.85, 2.8)) {
            return _spawnCand.clone();
          }
        } else {
          return _spawnCand.clone();
        }
      }
    }

    return new THREE.Vector3(
      playerPos.x + Math.sin(playerRotY) * 3.4,
      playerPos.y,
      playerPos.z + Math.cos(playerRotY) * 3.4,
    );
  }

  private beginFoundingSummonCinematic(
    targetShadowId: string,
    playerPos: THREE.Vector3,
    playerRotY: number,
    inBossArena: boolean,
    physics?: CollisionWorld,
    bossArena?: BossArenaSystem,
  ): string {
    const safeSpawn = this.findSafeFoundingSpawnPos(
      playerPos,
      playerRotY,
      inBossArena,
      physics,
      bossArena,
    );
    const dx = playerPos.x - safeSpawn.x;
    const dz = playerPos.z - safeSpawn.z;
    const facingYaw = Math.hypot(dx, dz) > 0.05 ? Math.atan2(dx, dz) : playerRotY + Math.PI;
    const playerAimYaw = Math.hypot(dx, dz) > 0.05 ? Math.atan2(-dx, -dz) : playerRotY;

    this.foundingSummonActive = true;
    this.foundingSummonElapsed = 0;
    this.foundingSummonSeqId = `varkon-summon-${this.summonSeq++}`;
    this.activeFoundingSummonShadowId = targetShadowId;
    this.foundingSummonPlayerPos.copy(playerPos);
    this.foundingSummonSpawnPos.copy(safeSpawn);
    this.foundingSummonPlayerYaw = playerAimYaw;
    this.foundingSummonFacingYaw = facingYaw;
    this.summonFiredCommand = false;
    this.summonFiredTendrils = false;
    this.summonFiredRingSweep = false;
    this.summonFiredVortex = false;
    this.summonFiredRise = false;
    this.summonFiredScream = false;
    this.summonFiredImpact = false;
    this.summonVortexPulseTimer = 0;

    this.summonSealGroup.position.set(safeSpawn.x, safeSpawn.y + 0.05, safeSpawn.z);
    this.summonSealGroup.scale.setScalar(0.35);
    this.summonSealOuterMat.opacity = 0;
    this.summonSealInnerMat.opacity = 0;
    this.summonStageLight.intensity = 0;
    this.summonSealGroup.visible = true;

    const rig = this.summonedRigs.find((r) => r.shadowId === targetShadowId);
    if (rig) {
      rig.position.copy(safeSpawn);
      rig.yaw = facingYaw;
      rig.emergeTimer = 0;
      rig.swingTimer = 0;
      rig.attackCooldown = 1.2;
      rig.root.position.copy(safeSpawn);
      rig.root.rotation.y = facingYaw;
      rig.root.scale.setScalar(1);
      rig.root.visible = false;
      if (rig.foundingRig) {
        for (const m of rig.foundingRig.shadowMaterials) {
          m.opacity = 0;
        }
      }
    }

    return this.foundingSummonSeqId;
  }

  public toggleSummon(
    shadowId: string,
    playerPos: THREE.Vector3,
    inBossArena: boolean,
    playerRotY = 0,
    physics?: CollisionWorld,
    bossArena?: BossArenaSystem,
  ): ShadowToggleOutcome {
    const owned = this.ownedShadows.find((s) => s.id === shadowId);
    if (!owned) {
      return { ok: false, summoned: false, messageAr: 'هذا الظل غير مملوك بعد' };
    }

    if (this.foundingSummonActive) {
      return {
        ok: false,
        summoned: false,
        messageAr: 'طقوس استدعاء العملاق المؤسس قيد التنفيذ بالفعل',
      };
    }

    const isBoss = this.isBossShadowCompanion(owned);
    const idx = this.summonedIds.indexOf(shadowId);
    if (idx !== -1) {
      this.summonedIds.splice(idx, 1);
      this.queueRigDismissal(shadowId);
      this.rebuildSummonedRigs(playerPos, inBossArena);
      return {
        ok: true,
        summoned: false,
        dismissedFoundingTitan: isBoss,
        messageAr: `تم إرجاع ${owned.nameAr} إلى عالم الظلال`,
      };
    }

    // Strict summoning restriction: never summon a second active copy of the same boss
    if (isBoss && this.hasActiveBossCopySummoned(owned.sourceEnemyId, owned.id)) {
      return {
        ok: false,
        summoned: false,
        messageAr: `لا يمكن استدعاء أكثر من نسخة واحدة من ${owned.nameAr} في نفس الوقت — أرجِع النسخة النشطة أولاً`,
      };
    }

    if (this.summonedIds.length >= MAX_ACTIVE_SHADOWS) {
      return {
        ok: false,
        summoned: false,
        messageAr: `الحد الأقصى للظلال المستدعاة هو ${MAX_ACTIVE_SHADOWS} — قم بإلغاء استدعاء ظل أولاً`,
      };
    }

    this.summonedIds.push(shadowId);
    this.rebuildSummonedRigs(playerPos, inBossArena);

    if (isBoss) {
      const seqId = this.beginFoundingSummonCinematic(
        shadowId,
        playerPos,
        playerRotY,
        inBossArena,
        physics,
        bossArena,
      );
      return {
        ok: true,
        summoned: true,
        startedFoundingSummon: true,
        foundingSequenceId: seqId,
        messageAr: `أَنهَض · استدعاء ${owned.nameAr}...`,
      };
    }

    return { ok: true, summoned: true, messageAr: `تم استدعاء ${owned.nameAr} للقتال بجانبك` };
  }

  public toggleSummonEquippedShadow(
    playerPos: THREE.Vector3,
    inBossArena: boolean,
    playerRotY = 0,
    physics?: CollisionWorld,
    bossArena?: BossArenaSystem,
  ): ShadowToggleOutcome {
    if (this.ownedShadows.length === 0) {
      return {
        ok: false,
        summoned: false,
        messageAr: 'لا تملك ظلالاً مستخرجة بعد — اهزم الأعداء أو الزعيم واستخرج ظلهم (F)',
      };
    }

    if (this.foundingSummonActive) {
      return {
        ok: false,
        summoned: false,
        messageAr: 'طقوس استدعاء العملاق المؤسس قيد التنفيذ بالفعل',
      };
    }

    const firstBoss = this.ownedShadows.find((s) => this.isBossShadowCompanion(s));
    const targetId =
      this.equippedShadowId && this.ownedShadows.some((s) => s.id === this.equippedShadowId)
        ? this.equippedShadowId
        : (firstBoss?.id ?? this.ownedShadows[0].id);

    this.equippedShadowId = targetId;
    const owned = this.ownedShadows.find((s) => s.id === targetId)!;
    const isBoss = this.isBossShadowCompanion(owned);

    const existingIdx = this.summonedIds.indexOf(targetId);
    if (existingIdx !== -1) {
      this.summonedIds.splice(existingIdx, 1);
      this.queueRigDismissal(targetId);
      this.rebuildSummonedRigs(playerPos, inBossArena);
      return {
        ok: true,
        summoned: false,
        dismissedFoundingTitan: isBoss,
        messageAr: `تم إرجاع ${owned.nameAr} إلى عالم الظلال`,
      };
    }

    if (isBoss && this.hasActiveBossCopySummoned(owned.sourceEnemyId, owned.id)) {
      return {
        ok: false,
        summoned: false,
        messageAr: `لا يمكن استدعاء أكثر من نسخة واحدة من ${owned.nameAr} في نفس الوقت — أرجِع النسخة النشطة أولاً`,
      };
    }

    if (this.summonedIds.length >= MAX_ACTIVE_SHADOWS) {
      const dropId = this.summonedIds.shift();
      if (dropId) this.queueRigDismissal(dropId);
    }

    this.summonedIds.push(targetId);
    this.rebuildSummonedRigs(playerPos, inBossArena);

    if (isBoss) {
      const seqId = this.beginFoundingSummonCinematic(
        targetId,
        playerPos,
        playerRotY,
        inBossArena,
        physics,
        bossArena,
      );
      return {
        ok: true,
        summoned: true,
        startedFoundingSummon: true,
        foundingSequenceId: seqId,
        messageAr: `أَنهَض · استدعاء ${owned.nameAr}...`,
      };
    }

    return { ok: true, summoned: true, messageAr: `تم استدعاء ${owned.nameAr} للقتال بجانبك!` };
  }

  public toggleSummonAllShadows(
    playerPos: THREE.Vector3,
    inBossArena: boolean,
    playerRotY = 0,
    physics?: CollisionWorld,
    bossArena?: BossArenaSystem,
  ): ShadowToggleOutcome {
    if (this.ownedShadows.length === 0) {
      return {
        ok: false,
        summoned: false,
        messageAr: 'لا تملك ظلالاً بعد — اهزم الأعداء أو الزعيم واستخرج ظلهم (F)',
      };
    }

    if (this.foundingSummonActive) {
      return {
        ok: false,
        summoned: false,
        messageAr: 'طقوس استدعاء العملاق المؤسس قيد التنفيذ بالفعل',
      };
    }

    // If any shadows are currently visible, hide ALL of them without resetting stats, ownership, ranks, levels, or HP
    if (this.summonedIds.length > 0) {
      const hadVarkon = this.summonedIds.some((id) => {
        const s = this.ownedShadows.find((x) => x.id === id);
        return s ? this.isBossShadowCompanion(s) : false;
      });
      const idsToHide = [...this.summonedIds];
      this.summonedIds = [];
      for (const id of idsToHide) {
        this.queueRigDismissal(id);
      }
      this.rebuildSummonedRigs(playerPos, inBossArena);
      return {
        ok: true,
        summoned: false,
        dismissedFoundingTitan: hadVarkon,
        messageAr: `تم إخفاء جميع الظلال (${idsToHide.length}) في عالم الظلال`,
      };
    }

    // Summon owned shadows together while strictly allowing AT MOST ONE active copy per boss
    const nextSummoned: string[] = [];
    const seenBossSources = new Set<string>();
    const equippedBoss = this.equippedShadowId
      ? this.ownedShadows.find((s) => s.id === this.equippedShadowId && this.isBossShadowCompanion(s))
      : undefined;
    if (equippedBoss) {
      nextSummoned.push(equippedBoss.id);
      seenBossSources.add(equippedBoss.sourceEnemyId);
    }
    for (const s of this.ownedShadows) {
      if (nextSummoned.length >= MAX_ACTIVE_SHADOWS) break;
      if (nextSummoned.includes(s.id)) continue;
      if (this.isBossShadowCompanion(s)) {
        if (seenBossSources.has(s.sourceEnemyId)) continue;
        seenBossSources.add(s.sourceEnemyId);
      }
      nextSummoned.push(s.id);
    }

    this.summonedIds = nextSummoned;
    this.rebuildSummonedRigs(playerPos, inBossArena);

    const varkonRig = this.summonedRigs.find((r) => Boolean(r.foundingRig));
    if (varkonRig) {
      const safeSpawn = this.findSafeFoundingSpawnPos(
        playerPos,
        playerRotY,
        inBossArena,
        physics,
        bossArena,
      );
      varkonRig.position.copy(safeSpawn);
      varkonRig.root.position.copy(safeSpawn);
      varkonRig.emergeTimer = 0.52;
    }

    return {
      ok: true,
      summoned: true,
      messageAr: `تم استدعاء الظلال (${this.summonedIds.length}) للقتال بجانبك!`,
    };
  }

  public syncPlayerZoneTransition(playerPos: THREE.Vector3, inBossArena: boolean): void {
    this.cancelFoundingSummonCinematic();
    this.repositionRigsNearPlayer(playerPos, inBossArena);
  }

  private disposeRigResources(rig: SummonedShadowRig): void {
    this.root.remove(rig.root);
    rig.foundingRig?.dispose();
    rig.giantRig?.dispose();
  }

  private disposeDismissingRigs(): void {
    for (const d of this.dismissingRigs) {
      this.disposeRigResources(d);
    }
    this.dismissingRigs.length = 0;
  }

  private queueRigDismissal(shadowId: string): void {
    const rigIdx = this.summonedRigs.findIndex((r) => r.shadowId === shadowId);
    if (rigIdx === -1) return;
    const [rig] = this.summonedRigs.splice(rigIdx, 1);
    if (rig.sCombatExtra) {
      const owned = this.ownedShadows.find((s) => s.id === shadowId);
      if (owned) {
        owned.hp = Math.max(0, Math.min(owned.maxHp, Math.round(rig.sCombatExtra.currentHp)));
      }
    }
    rig.dismissTimer = 0.42;
    this.dismissingRigs.push(rig);
  }

  private removeRemnant(id: string): void {
    const idx = this.remnants.findIndex((r) => r.id === id);
    if (idx !== -1) {
      this.root.remove(this.remnants[idx].group);
      this.remnants.splice(idx, 1);
    }
  }

  private buildShadowRig(shadow: ShadowCompanion, spawnPos: THREE.Vector3, inArena: boolean): SummonedShadowRig {
    // Dedicated War Boss 3D Shadow Rig preserving boss identity & silhouette
    if (
      shadow.sourceEnemyId === 'war-boss-destruction' ||
      shadow.sourceEnemyId === 'war-boss-hunter' ||
      shadow.sourceEnemyId === 'war-boss-darkness'
    ) {
      const warBossRig = this.warRigPool.createWarBossRig(shadow.sourceEnemyId, true);
      warBossRig.root.position.copy(spawnPos);
      this.root.add(warBossRig.root);
      const auraRing = warBossRig.auraRing ?? new THREE.Mesh(this.auraDiscGeo, this.ringPurpleMat);
      return {
        shadowId: shadow.id,
        data: { ...shadow },
        root: warBossRig.root,
        bodyPivot: warBossRig.bodyPivot,
        leftArm: warBossRig.leftArm,
        rightArm: warBossRig.rightArm,
        leftLeg: warBossRig.leftLeg,
        rightLeg: warBossRig.rightLeg,
        warBossRig,
        auraRing,
        position: spawnPos.clone(),
        yaw: 0,
        walkPhase: Math.random() * Math.PI * 2,
        attackCooldown: 0.35,
        swingTimer: 0,
        emergeTimer: 0.45,
        dismissTimer: 0,
        inArena,
      };
    }

    const isBoss = shadow.isBossShadow || shadow.id === VARKON_SHADOW_ID;

    // Dedicated Founding Titan skeletal shadow rig for VARKON — SHADOW OF RAW
    if (isBoss) {
      const root = new THREE.Group();
      root.position.copy(spawnPos);

      const auraRing = new THREE.Mesh(this.auraDiscGeo, this.ringPurpleMat);
      auraRing.scale.setScalar(1.85);
      auraRing.position.y = 0.035;
      root.add(auraRing);

      const foundingRig = buildFoundingTitanShadowRig(shadow.accentHex);
      root.add(foundingRig.root);
      this.root.add(root);

      return {
        shadowId: shadow.id,
        data: { ...shadow },
        root,
        bodyPivot: foundingRig.root,
        leftArm: foundingRig.leftShoulder,
        rightArm: foundingRig.rightShoulder,
        leftLeg: foundingRig.leftHip,
        rightLeg: foundingRig.rightHip,
        foundingRig,
        auraRing,
        position: spawnPos.clone(),
        yaw: 0,
        walkPhase: Math.random() * Math.PI * 2,
        attackCooldown: 0.35,
        swingTimer: 0,
        emergeTimer: 0.48,
        dismissTimer: 0,
        inArena,
      };
    }

    // Dedicated Armored Stone Giant Shadow Rig for extracted Wall Giants
    const giantVariant: 'main' | 'small' | null =
      shadow.id === GIANT_MAIN_SHADOW_ID || shadow.sourceEnemyId === GIANT_MAIN_SOURCE_ID
        ? 'main'
        : shadow.id === GIANT_SMALL_SHADOW_ID || shadow.sourceEnemyId === GIANT_SMALL_SOURCE_ID
          ? 'small'
          : null;

    if (giantVariant) {
      const root = new THREE.Group();
      root.position.copy(spawnPos);

      const auraRing = new THREE.Mesh(
        this.auraDiscGeo,
        giantVariant === 'main' ? this.ringPurpleMat : this.ringBlueMat,
      );
      auraRing.scale.setScalar(giantVariant === 'main' ? 1.48 : 1.12);
      auraRing.position.y = 0.035;
      root.add(auraRing);

      const gRig = buildArmoredGiantRig(giantVariant, giantVariant === 'main' ? 0.65 : 0.46);
      const shadowMats: THREE.MeshStandardMaterial[] = [];
      const seenMats = new Set<THREE.Material>();
      gRig.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const m = mesh.material as THREE.MeshStandardMaterial;
        if (seenMats.has(m)) return;
        seenMats.add(m);
        if (m === gRig.eyeMat) {
          m.color.setHex(shadow.accentHex);
          m.emissive.setHex(giantVariant === 'main' ? 0xa855f7 : 0x60a5fa);
          m.emissiveIntensity = 2.4;
        } else if (m === gRig.armorMat) {
          m.color.setHex(0x11172a);
          m.emissive.setHex(giantVariant === 'main' ? 0x5b21b6 : 0x1d4ed8);
          m.emissiveIntensity = 0.38;
        } else {
          m.color.setHex(0x090b14);
          m.emissive.setHex(giantVariant === 'main' ? 0x31145e : 0x132758);
          m.emissiveIntensity = 0.22;
        }
        m.transparent = true;
        m.opacity = 0.94;
        shadowMats.push(m);
      });

      root.add(gRig.root);
      this.root.add(root);

      return {
        shadowId: shadow.id,
        data: { ...shadow },
        root,
        bodyPivot: gRig.root,
        leftArm: gRig.leftShoulder,
        rightArm: gRig.rightShoulder,
        leftLeg: gRig.leftHip,
        rightLeg: gRig.rightHip,
        giantRig: gRig,
        giantShadowMats: shadowMats,
        auraRing,
        position: spawnPos.clone(),
        yaw: 0,
        walkPhase: Math.random() * Math.PI * 2,
        attackCooldown: 0.35,
        swingTimer: 0,
        emergeTimer: 0.46,
        dismissTimer: 0,
        inArena,
      };
    }

    // Dedicated S-Rank Abyss Dragon Knight Rig (Azrael)
    if (shadow.id === STARTER_S_SHADOW_ID) {
      const root = new THREE.Group();
      root.position.copy(spawnPos);

      const sCrimsonMat = this.regMat(
        new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xe11d48,
          emissiveIntensity: 2.35,
          roughness: 0.18,
          toneMapped: false,
        }),
      );
      const sBladeMat = this.regMat(
        new THREE.MeshStandardMaterial({
          color: 0x0b0e18,
          emissive: 0xf43f5e,
          emissiveIntensity: 1.45,
          metalness: 0.9,
          roughness: 0.14,
        }),
      );
      const sObsidianArmor = this.regMat(
        new THREE.MeshStandardMaterial({
          color: 0x0b0c14,
          emissive: 0x3b0d1e,
          emissiveIntensity: 0.35,
          metalness: 0.72,
          roughness: 0.32,
        }),
      );
      const sRingMat = this.regMat(
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.86,
          depthWrite: false,
        }),
      );

      const auraRing = new THREE.Mesh(this.auraDiscGeo, sRingMat);
      auraRing.scale.setScalar(1.42);
      auraRing.position.y = 0.04;
      root.add(auraRing);

      const bodyPivot = new THREE.Group();
      bodyPivot.scale.setScalar(1.26);
      root.add(bodyPivot);

      const legGeo = this.regGeo(new THREE.BoxGeometry(0.16, 0.78, 0.18));
      const buildSLeg = (xOff: number) => {
        const leg = new THREE.Group();
        leg.position.set(xOff, 0.82, 0);
        const shin = new THREE.Mesh(legGeo, sObsidianArmor);
        shin.position.y = -0.39;
        shin.castShadow = true;
        const knee = new THREE.Mesh(this.regGeo(new THREE.OctahedronGeometry(0.085, 0)), sCrimsonMat);
        knee.position.set(0, -0.25, 0.08);
        leg.add(shin, knee);
        return leg;
      };
      const leftLeg = buildSLeg(-0.14);
      const rightLeg = buildSLeg(0.14);

      const torso = new THREE.Mesh(
        this.regGeo(new THREE.CylinderGeometry(0.28, 0.2, 0.72, 8)),
        sObsidianArmor,
      );
      torso.position.y = 1.18;
      torso.scale.set(1.15, 1, 0.78);
      torso.castShadow = true;

      const core = new THREE.Mesh(this.regGeo(new THREE.OctahedronGeometry(0.11, 0)), sCrimsonMat);
      core.position.set(0, 1.24, 0.19);

      // Dragon-knight twin winged pauldrons + billowing segmented shadow cape
      const capeGroup = new THREE.Group();
      capeGroup.position.set(0, 1.48, -0.15);
      const mainCape = new THREE.Mesh(
        this.regGeo(new THREE.BoxGeometry(0.62, 1.12, 0.045)),
        sObsidianArmor,
      );
      mainCape.position.set(0, -0.56, -0.05);
      mainCape.rotation.x = 0.16;
      const capeTrim = new THREE.Mesh(
        this.regGeo(new THREE.BoxGeometry(0.66, 0.08, 0.055)),
        sCrimsonMat,
      );
      capeTrim.position.set(0, -1.1, -0.13);
      capeGroup.add(mainCape, capeTrim);

      // Orbiting S-rank runes around waist
      const runeOrbitGroup = new THREE.Group();
      runeOrbitGroup.position.y = 1.22;
      const runeGeo = this.regGeo(new THREE.OctahedronGeometry(0.075, 0));
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        const ang = (rIdx / 3) * Math.PI * 2;
        const rMesh = new THREE.Mesh(runeGeo, sCrimsonMat);
        rMesh.position.set(Math.cos(ang) * 0.68, 0, Math.sin(ang) * 0.68);
        runeOrbitGroup.add(rMesh);
      }

      // Horned dragon-knight helm
      const helm = new THREE.Mesh(this.regGeo(new THREE.BoxGeometry(0.28, 0.3, 0.3)), sObsidianArmor);
      helm.position.set(0, 1.72, 0.02);
      const visor = new THREE.Mesh(this.regGeo(new THREE.BoxGeometry(0.2, 0.045, 0.05)), sCrimsonMat);
      visor.position.set(0, 1.73, 0.165);
      const hornGeo = this.regGeo(new THREE.ConeGeometry(0.055, 0.38, 6));
      const hornL = new THREE.Mesh(hornGeo, sCrimsonMat);
      hornL.position.set(-0.14, 1.94, -0.04);
      hornL.rotation.set(-0.35, 0, 0.42);
      const hornR = new THREE.Mesh(hornGeo, sCrimsonMat);
      hornR.position.set(0.14, 1.94, -0.04);
      hornR.rotation.set(-0.35, 0, -0.42);

      const buildSArm = (xOff: number) => {
        const arm = new THREE.Group();
        arm.position.set(xOff, 1.48, 0);
        const pauldron = new THREE.Mesh(
          this.regGeo(new THREE.ConeGeometry(0.16, 0.3, 6)),
          sObsidianArmor,
        );
        pauldron.position.set(Math.sign(xOff) * 0.06, 0.06, 0);
        pauldron.rotation.z = -Math.sign(xOff) * 0.55;
        const limb = new THREE.Mesh(this.regGeo(new THREE.BoxGeometry(0.14, 0.6, 0.15)), sObsidianArmor);
        limb.position.y = -0.3;
        const scytheBlade = new THREE.Mesh(
          this.regGeo(new THREE.BoxGeometry(0.05, 0.96, 0.12)),
          sBladeMat,
        );
        scytheBlade.position.set(0, -0.58, 0.44);
        scytheBlade.rotation.x = Math.PI * 0.44;
        arm.add(pauldron, limb, scytheBlade);
        return arm;
      };
      const leftArm = buildSArm(-0.37);
      const rightArm = buildSArm(0.37);

      bodyPivot.add(
        leftLeg,
        rightLeg,
        torso,
        core,
        capeGroup,
        runeOrbitGroup,
        helm,
        visor,
        hornL,
        hornR,
        leftArm,
        rightArm,
      );
      this.root.add(root);

      const initialHp = Math.min(shadow.maxHp, shadow.hp ?? shadow.maxHp);
      return {
        shadowId: shadow.id,
        data: { ...shadow },
        root,
        bodyPivot,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        sCombatExtra: {
          capeGroup,
          runeOrbitGroup,
          coreMat: sCrimsonMat,
          bladeMat: sBladeMat,
          currentHp: initialHp,
          dodgeCooldown: 0.4,
          dodgeTimer: 0,
          dodgeDirX: 1,
          dodgeDirZ: 0,
          comboIndex: 0,
          strafeDir: 1,
          strafeSwitchTimer: 2.2,
          recoverTimer: initialHp <= 0 ? 4.0 : 0,
          repositionBurstTimer: 0,
        },
        auraRing,
        position: spawnPos.clone(),
        yaw: 0,
        walkPhase: 0,
        attackCooldown: 0.35,
        swingTimer: 0,
        emergeTimer: 0.45,
        dismissTimer: 0,
        inArena,
      };
    }

    // Dedicated Normal-Rank Rescue Support Shadow (Umbra Wing — Hovering Raven Spirit + Huge Winged Rescue Creature)
    if (shadow.id === STARTER_SUPPORT_SHADOW_ID) {
      const root = new THREE.Group();
      root.position.copy(spawnPos);

      const eyeMat = this.regMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 2.2,
          roughness: 0.16,
          toneMapped: false,
        }),
      );
      const wingFeatherMat = this.regMat(
        new THREE.MeshStandardMaterial({
          color: 0x080a12,
          emissive: 0x1e1b4b,
          emissiveIntensity: 0.42,
          roughness: 0.5,
          metalness: 0.32,
          side: THREE.DoubleSide,
        }),
      );
      const auraRing = new THREE.Mesh(this.auraDiscGeo, this.ringBlueMat);
      auraRing.scale.setScalar(0.85);
      auraRing.position.y = 0.03;
      root.add(auraRing);

      const bodyPivot = new THREE.Group();
      root.add(bodyPivot);

      // 1. Compact Normal Form (agile hooded dark shadow bird-spirit hovering near player)
      const normalGroup = new THREE.Group();
      const sTorso = new THREE.Mesh(
        this.regGeo(new THREE.ConeGeometry(0.22, 0.72, 8)),
        this.obsidianMat,
      );
      sTorso.position.y = 1.25;
      const sHood = new THREE.Mesh(
        this.regGeo(new THREE.SphereGeometry(0.16, 10, 8)),
        this.darkArmorMat,
      );
      sHood.position.set(0, 1.66, 0.03);
      const sEyeL = new THREE.Mesh(this.regGeo(new THREE.BoxGeometry(0.04, 0.025, 0.03)), eyeMat);
      sEyeL.position.set(-0.05, 1.67, 0.17);
      const sEyeR = sEyeL.clone();
      sEyeR.position.x = 0.05;
      const smallWingGeo = this.regGeo(new THREE.BoxGeometry(0.55, 0.04, 0.24));
      const smallWingL = new THREE.Mesh(smallWingGeo, wingFeatherMat);
      smallWingL.position.set(-0.34, 1.45, -0.08);
      smallWingL.rotation.set(0.25, 0, -0.35);
      const smallWingR = new THREE.Mesh(smallWingGeo, wingFeatherMat);
      smallWingR.position.set(0.34, 1.45, -0.08);
      smallWingR.rotation.set(0.25, 0, 0.35);
      normalGroup.add(sTorso, sHood, sEyeL, sEyeR, smallWingL, smallWingR);
      bodyPivot.add(normalGroup);

      // 2. Transformed Large Dark Flying Rescue Creature (5.4m wingspan + lower talons + carryAnchor)
      const flyingGroup = new THREE.Group();
      flyingGroup.visible = false;

      const fBody = new THREE.Mesh(
        this.regGeo(new THREE.CapsuleGeometry(0.42, 1.45, 8, 12)),
        this.obsidianMat,
      );
      fBody.rotation.x = Math.PI * 0.5;
      fBody.castShadow = true;
      flyingGroup.add(fBody);

      const fChestPlate = new THREE.Mesh(
        this.regGeo(new THREE.OctahedronGeometry(0.36, 0)),
        this.purpleGlowMat,
      );
      fChestPlate.scale.set(1.1, 0.72, 1.4);
      fChestPlate.position.set(0, -0.12, 0.42);
      flyingGroup.add(fChestPlate);

      const fNeck = new THREE.Mesh(
        this.regGeo(new THREE.CylinderGeometry(0.2, 0.34, 0.85, 8)),
        this.obsidianMat,
      );
      fNeck.rotation.x = Math.PI * 0.35;
      fNeck.position.set(0, 0.32, 0.96);
      flyingGroup.add(fNeck);

      const fHead = new THREE.Mesh(
        this.regGeo(new THREE.ConeGeometry(0.28, 0.78, 6)),
        this.darkArmorMat,
      );
      fHead.rotation.x = Math.PI * 0.54;
      fHead.position.set(0, 0.56, 1.45);
      flyingGroup.add(fHead);

      const fEyeGeo = this.regGeo(new THREE.BoxGeometry(0.08, 0.045, 0.06));
      const fEyeL = new THREE.Mesh(fEyeGeo, eyeMat);
      fEyeL.position.set(-0.13, 0.58, 1.56);
      const fEyeR = new THREE.Mesh(fEyeGeo, eyeMat);
      fEyeR.position.set(0.13, 0.58, 1.56);
      flyingGroup.add(fEyeL, fEyeR);

      // Articulated twin-jointed large shadow wings (left & right)
      const buildFlightWing = (side: -1 | 1) => {
        const inner = new THREE.Group();
        inner.position.set(side * 0.36, 0.22, 0.22);
        const innerMesh = new THREE.Mesh(
          this.regGeo(new THREE.BoxGeometry(1.45, 0.08, 0.92)),
          wingFeatherMat,
        );
        innerMesh.position.set(side * 0.72, 0, -0.15);
        innerMesh.castShadow = true;
        const spar = new THREE.Mesh(
          this.regGeo(new THREE.BoxGeometry(1.48, 0.1, 0.14)),
          this.darkArmorMat,
        );
        spar.position.set(side * 0.74, 0.02, 0.28);
        inner.add(innerMesh, spar);

        const outer = new THREE.Group();
        outer.position.set(side * 1.42, 0, 0);
        const outerMesh = new THREE.Mesh(
          this.regGeo(new THREE.BoxGeometry(1.42, 0.06, 0.76)),
          wingFeatherMat,
        );
        outerMesh.position.set(side * 0.7, 0, -0.2);
        outerMesh.castShadow = true;
        const tipGlow = new THREE.Mesh(
          this.regGeo(new THREE.ConeGeometry(0.12, 0.45, 4)),
          eyeMat,
        );
        tipGlow.rotation.z = -side * Math.PI * 0.5;
        tipGlow.position.set(side * 1.52, 0, -0.05);
        outer.add(outerMesh, tipGlow);
        inner.add(outer);
        return { inner, outer };
      };

      const leftW = buildFlightWing(-1);
      const rightW = buildFlightWing(1);
      flyingGroup.add(leftW.inner, rightW.inner);

      const tailGroup = new THREE.Group();
      tailGroup.position.set(0, 0.02, -0.92);
      const tailMesh = new THREE.Mesh(
        this.regGeo(new THREE.ConeGeometry(0.24, 1.55, 6)),
        wingFeatherMat,
      );
      tailMesh.rotation.x = -Math.PI * 0.5;
      tailMesh.position.z = -0.75;
      tailGroup.add(tailMesh);
      flyingGroup.add(tailGroup);

      // Grasping Talons & Carry Mount underneath flying beast
      const buildTalon = (xOff: number) => {
        const t = new THREE.Group();
        t.position.set(xOff, -0.34, 0.08);
        const leg = new THREE.Mesh(
          this.regGeo(new THREE.CylinderGeometry(0.08, 0.06, 0.65, 6)),
          this.darkArmorMat,
        );
        leg.position.y = -0.32;
        const claw = new THREE.Mesh(
          this.regGeo(new THREE.ConeGeometry(0.1, 0.28, 5)),
          eyeMat,
        );
        claw.position.set(0, -0.68, 0.08);
        claw.rotation.x = 0.6;
        t.add(leg, claw);
        return t;
      };
      const talonLeft = buildTalon(-0.28);
      const talonRight = buildTalon(0.28);
      flyingGroup.add(talonLeft, talonRight);

      // Socket where the player's body visibly hangs while gripped by the shadow creature
      const carryAnchor = new THREE.Object3D();
      carryAnchor.position.set(0, -1.62, 0.05);
      flyingGroup.add(carryAnchor);

      bodyPivot.add(flyingGroup);
      this.root.add(root);

      const dummyArmL = new THREE.Group();
      const dummyArmR = new THREE.Group();
      const dummyLegL = new THREE.Group();
      const dummyLegR = new THREE.Group();

      return {
        shadowId: shadow.id,
        data: { ...shadow },
        root,
        bodyPivot,
        leftArm: dummyArmL,
        rightArm: dummyArmR,
        leftLeg: dummyLegL,
        rightLeg: dummyLegR,
        rescueRig: {
          normalGroup,
          flyingGroup,
          wingLeftInner: leftW.inner,
          wingLeftOuter: leftW.outer,
          wingRightInner: rightW.inner,
          wingRightOuter: rightW.outer,
          tailGroup,
          talonLeft,
          talonRight,
          carryAnchor,
          eyeMat,
          flapPhase: 0,
        },
        auraRing,
        position: spawnPos.clone(),
        yaw: 0,
        walkPhase: 0,
        attackCooldown: 0.5,
        swingTimer: 0,
        emergeTimer: 0.35,
        dismissTimer: 0,
        inArena,
      };
    }

    const root = new THREE.Group();
    root.position.copy(spawnPos);

    const auraRing = new THREE.Mesh(
      this.auraDiscGeo,
      shadow.rank === 'SS' || shadow.rank === 'SSS' ? this.ringPurpleMat : this.ringBlueMat,
    );
    auraRing.position.y = 0.03;
    const rankScale = shadow.rank === 'SSS' ? 1.24 : shadow.rank === 'SS' ? 1.14 : shadow.rank === 'S' ? 1.08 : 1.0;
    auraRing.scale.setScalar(rankScale);
    root.add(auraRing);

    const bodyPivot = new THREE.Group();
    bodyPivot.scale.setScalar(rankScale);
    root.add(bodyPivot);

    // Legs
    const legGeo = this.regGeo(new THREE.BoxGeometry(0.14, 0.72, 0.16));
    const buildLeg = (xOffset: number) => {
      const leg = new THREE.Group();
      leg.position.set(xOffset, 0.76, 0);
      const mesh = new THREE.Mesh(legGeo, this.obsidianMat);
      mesh.position.y = -0.36;
      leg.add(mesh);
      const kneeGlow = new THREE.Mesh(
        this.regGeo(new THREE.BoxGeometry(0.08, 0.12, 0.18)),
        this.blueGlowMat,
      );
      kneeGlow.position.set(0, -0.26, 0.02);
      leg.add(kneeGlow);
      return leg;
    };
    const leftLeg = buildLeg(-0.11);
    const rightLeg = buildLeg(0.11);

    // Armored Torso
    const torso = new THREE.Mesh(
      this.regGeo(new THREE.BoxGeometry(0.46, 0.6, 0.26)),
      this.darkArmorMat,
    );
    torso.position.y = 1.08;
    const chestCore = new THREE.Mesh(
      this.regGeo(new THREE.OctahedronGeometry(0.075, 0)),
      this.purpleGlowMat,
    );
    chestCore.position.set(0, 1.14, 0.135);

    // Spectral cloak plates
    const cloak = new THREE.Mesh(
      this.regGeo(new THREE.BoxGeometry(0.44, 0.84, 0.05)),
      this.obsidianMat,
    );
    cloak.position.set(0, 0.92, -0.16);
    cloak.rotation.x = 0.12;

    // Head + Shadow Helm Crest
    const head = new THREE.Mesh(
      this.regGeo(new THREE.BoxGeometry(0.24, 0.26, 0.24)),
      this.obsidianMat,
    );
    head.position.set(0, 1.54, 0);

    const eyeGeo = this.regGeo(new THREE.BoxGeometry(0.055, 0.028, 0.03));
    const leftEye = new THREE.Mesh(eyeGeo, this.purpleGlowMat);
    leftEye.position.set(-0.055, 1.56, 0.122);
    const rightEye = new THREE.Mesh(eyeGeo, this.purpleGlowMat);
    rightEye.position.set(0.055, 1.56, 0.122);

    const crest = new THREE.Mesh(
      this.regGeo(new THREE.BoxGeometry(0.05, 0.14, 0.22)),
      this.purpleGlowMat,
    );
    crest.position.set(0, 1.69, -0.02);
    bodyPivot.add(crest);

    // Arms + Pauldrons + Shadow Sword
    const armGeo = this.regGeo(new THREE.BoxGeometry(0.13, 0.58, 0.14));
    const pauldronGeo = this.regGeo(new THREE.SphereGeometry(0.11, 10, 8));
    const buildArm = (xOffset: number, withSword: boolean) => {
      const arm = new THREE.Group();
      arm.position.set(xOffset, 1.32, 0);
      const pdr = new THREE.Mesh(pauldronGeo, this.blueGlowMat);
      pdr.position.set(Math.sign(xOffset) * 0.02, 0.02, 0);
      const limb = new THREE.Mesh(armGeo, this.darkArmorMat);
      limb.position.y = -0.28;
      arm.add(pdr, limb);

      if (withSword) {
        const blade = new THREE.Mesh(
          this.regGeo(new THREE.BoxGeometry(0.045, 0.82, 0.1)),
          this.bladeMat,
        );
        blade.position.set(0, -0.56, 0.38);
        blade.rotation.x = Math.PI * 0.44;
        arm.add(blade);
      }
      return arm;
    };

    const leftArm = buildArm(-0.31, false);
    const rightArm = buildArm(0.31, true);

    bodyPivot.add(leftLeg, rightLeg, torso, chestCore, cloak, head, leftEye, rightEye, leftArm, rightArm);
    this.root.add(root);

    return {
      shadowId: shadow.id,
      data: { ...shadow },
      root,
      bodyPivot,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      auraRing,
      position: spawnPos.clone(),
      yaw: 0,
      walkPhase: Math.random() * Math.PI * 2,
      attackCooldown: 0.4,
      swingTimer: 0,
      emergeTimer: 0.44,
      dismissTimer: 0,
      inArena,
    };
  }

  private rebuildSummonedRigs(playerPos: THREE.Vector3, inBossArena: boolean): void {
    // Keep existing rigs that are still summoned to prevent re-spawning duplicates!
    const desiredSet = new Set(this.summonedIds);
    for (let i = this.summonedRigs.length - 1; i >= 0; i--) {
      if (!desiredSet.has(this.summonedRigs[i].shadowId)) {
        this.disposeRigResources(this.summonedRigs[i]);
        this.summonedRigs.splice(i, 1);
      }
    }

    const activeIds = new Set(this.summonedRigs.map((r) => r.shadowId));
    for (let i = 0; i < this.summonedIds.length; i++) {
      const id = this.summonedIds[i];
      if (activeIds.has(id)) continue;
      const data = this.ownedShadows.find((s) => s.id === id);
      if (!data) continue;
      const angle = (i - (this.summonedIds.length - 1) * 0.5) * 1.15;
      const sx = playerPos.x + Math.sin(angle) * 2.4;
      const sz = playerPos.z + Math.cos(angle) * 2.4;
      const spawn = new THREE.Vector3(sx, playerPos.y, sz);
      this.summonedRigs.push(this.buildShadowRig(data, spawn, inBossArena));
    }
  }

  private repositionRigsNearPlayer(playerPos: THREE.Vector3, inBossArena: boolean): void {
    for (let i = 0; i < this.summonedRigs.length; i++) {
      const rig = this.summonedRigs[i];
      const angle = (i - (this.summonedRigs.length - 1) * 0.5) * 1.15;
      rig.position.set(
        playerPos.x + Math.sin(angle) * 2.2,
        playerPos.y,
        playerPos.z + Math.cos(angle) * 2.2,
      );
      rig.inArena = inBossArena;
      rig.root.position.copy(rig.position);
    }
  }

  public hasActiveGuardianNearPlayer(playerPos: THREE.Vector3, maxDist = 11): boolean {
    const maxSq = maxDist * maxDist;
    for (let i = 0; i < this.summonedRigs.length; i++) {
      const rig = this.summonedRigs[i];
      if (!rig.root.visible) continue;
      const dx = rig.position.x - playerPos.x;
      const dz = rig.position.z - playerPos.z;
      if (dx * dx + dz * dz <= maxSq) {
        return true;
      }
    }
    return false;
  }

  public update(delta: number, elapsed: number, hooks: ShadowCombatHooks): void {
    const dt = Math.min(delta, 0.05);

    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      if (this.feedbackTimer <= 0) {
        this.lastFeedback = null;
      }
    }

    // 1. Animate and expire active shadow remnants
    for (let i = this.remnants.length - 1; i >= 0; i--) {
      const r = this.remnants[i];
      r.lifeRemaining -= dt;
      if (r.lifeRemaining <= 0) {
        this.root.remove(r.group);
        this.remnants.splice(i, 1);
        continue;
      }
      r.group.visible = r.inBossArena === hooks.inBossArena;
      if (!r.group.visible) continue;

      r.outerRing.rotation.z += dt * 1.35;
      r.innerRing.rotation.z -= dt * 2.1;
      r.coreMesh.rotation.y += dt * 2.4;
      r.coreMesh.position.y =
        (r.template.isBossShadow ? 1.25 : 0.78) + Math.sin(elapsed * 3.1 + i) * 0.14;
      const scaleMult = r.template.isBossShadow ? 1.75 : 1.0;

      for (let m = 0; m < r.plumes.length; m++) {
        const ang = r.moteAngles[m] + elapsed * 1.9;
        const rise = ((elapsed * 1.15 + m * 0.37) % 1.0);
        r.plumes[m].position.set(
          Math.cos(ang) * (0.48 + (1 - rise) * 0.18) * scaleMult,
          (0.18 + rise * 1.45) * (r.template.isBossShadow ? 1.3 : 1.0),
          Math.sin(ang) * (0.48 + (1 - rise) * 0.18) * scaleMult,
        );
        r.plumes[m].scale.setScalar(1.15 - rise * 0.6);
      }
    }

    // 1b. Animate dismissing rigs sinking & fading cleanly before disposal
    for (let i = this.dismissingRigs.length - 1; i >= 0; i--) {
      const d = this.dismissingRigs[i];
      d.dismissTimer -= dt;
      if (d.dismissTimer <= 0) {
        this.disposeRigResources(d);
        this.dismissingRigs.splice(i, 1);
        continue;
      }
      const fadeRatio = THREE.MathUtils.clamp(d.dismissTimer / 0.42, 0, 1);
      d.root.scale.setScalar(0.35 + fadeRatio * 0.65);
      d.root.position.y = d.position.y - (1 - fadeRatio) * 1.1;
      d.auraRing.rotation.z -= dt * 4.5;
      if (d.foundingRig) {
        for (const m of d.foundingRig.shadowMaterials) {
          m.opacity = fadeRatio * 0.92;
        }
      }
      if (d.giantShadowMats) {
        for (const m of d.giantShadowMats) {
          m.opacity = fadeRatio * 0.94;
        }
      }
    }

    // 1c. Advance Founding Titan Summoning Cinematic Sequence (beats + ground seal + lighting + audio/VFX triggers)
    if (this.foundingSummonActive) {
      this.foundingSummonElapsed += dt;
      const st = this.foundingSummonElapsed;
      const spawn = this.foundingSummonSpawnPos;

      this.summonSealGroup.position.set(spawn.x, spawn.y + 0.05, spawn.z);
      this.summonSealOuterRing.rotation.z += dt * (st >= 2.35 ? 3.8 : 1.5);
      this.summonSealInnerRing.rotation.z -= dt * (st >= 2.35 ? 5.2 : 2.3);

      if (!this.summonFiredCommand) {
        this.summonFiredCommand = true;
        hooks.onFoundingSummonCommand?.();
      }
      if (st >= 1.15 && !this.summonFiredTendrils) {
        this.summonFiredTendrils = true;
        hooks.combatVfx.spawnFoundingSummonTendrils(this.foundingSummonPlayerPos, 1.35, 0.85);
        hooks.combatVfx.spawnFoundingSummonTendrils(spawn, 2.1, 1.15);
      }
      if (st >= 1.85 && !this.summonFiredRingSweep) {
        this.summonFiredRingSweep = true;
        hooks.combatVfx.spawnFoundingSummonTendrils(spawn, 2.35, 1.35);
        hooks.combatVfx.spawnFoundingSummonVortex(spawn, 0.8);
      }
      if (st >= 2.35 && !this.summonFiredVortex) {
        this.summonFiredVortex = true;
        this.summonVortexPulseTimer = 0.28;
        hooks.onFoundingSummonVortex?.();
        hooks.combatVfx.spawnFoundingSummonVortex(spawn, 1.35);
      }
      if (st >= 2.35 && st < FOUNDING_SUMMON_RISE_AT) {
        this.summonVortexPulseTimer -= dt;
        if (this.summonVortexPulseTimer <= 0) {
          this.summonVortexPulseTimer = 0.3;
          hooks.combatVfx.spawnFoundingSummonVortex(spawn, 1.05);
        }
      }
      if (st >= FOUNDING_SUMMON_RISE_AT && !this.summonFiredRise) {
        this.summonFiredRise = true;
        hooks.onFoundingSummonRise?.();
        hooks.combatVfx.spawnFoundingSummonTendrils(spawn, 2.5, 1.55);
      }
      if (st >= FOUNDING_SUMMON_SCREAM_AT && !this.summonFiredScream) {
        this.summonFiredScream = true;
        hooks.onFoundingSummonScream?.(this.foundingSummonSeqId);
        hooks.combatVfx.spawnFoundingSummonScreamShockwave(spawn);
      }
      if (st >= FOUNDING_SUMMON_SETTLE_AT && !this.summonFiredImpact) {
        this.summonFiredImpact = true;
        hooks.onFoundingSummonImpact?.();
      }

      // Dynamic seal & lighting envelope
      const sealScale = st < 1.85
        ? THREE.MathUtils.lerp(0.35, 1.05, Math.min(1, st / 1.85))
        : st < FOUNDING_SUMMON_SETTLE_AT
          ? 1.15 + Math.sin(st * 12) * 0.05
          : THREE.MathUtils.lerp(1.15, 0.85, (st - FOUNDING_SUMMON_SETTLE_AT) / (FOUNDING_SUMMON_DURATION - FOUNDING_SUMMON_SETTLE_AT));
      this.summonSealGroup.scale.setScalar(sealScale);
      const sealAlpha = st < 0.6
        ? st / 0.6
        : st >= FOUNDING_SUMMON_SETTLE_AT
          ? Math.max(0, 1 - (st - FOUNDING_SUMMON_SETTLE_AT) / (FOUNDING_SUMMON_DURATION - FOUNDING_SUMMON_SETTLE_AT))
          : 1.0;
      this.summonSealOuterMat.opacity = 0.85 * sealAlpha;
      this.summonSealInnerMat.opacity = 0.82 * sealAlpha;

      const lightIntensity =
        st < 1.15
          ? (st / 1.15) * 1.8
          : st < 2.35
            ? 2.2
            : st < FOUNDING_SUMMON_RISE_AT
              ? 3.8 + Math.sin(st * 28) * 1.1
              : st < FOUNDING_SUMMON_SETTLE_AT
                ? 5.6 + Math.sin(st * 18) * 0.8
                : Math.max(0, 5.6 * (1 - (st - FOUNDING_SUMMON_SETTLE_AT) / (FOUNDING_SUMMON_DURATION - FOUNDING_SUMMON_SETTLE_AT)));
      this.summonStageLight.intensity = lightIntensity;
      this.summonStageLight.color.setHex(st >= FOUNDING_SUMMON_SCREAM_AT ? 0x93c5fd : 0x7c3aed);

      if (st >= FOUNDING_SUMMON_DURATION) {
        this.foundingSummonActive = false;
        this.summonSealGroup.visible = false;
        this.summonStageLight.intensity = 0;
        hooks.onFoundingSummonComplete?.();
      }
    }

    // 1d. Advance Founding Titan Post-Defeat Shadow Extraction Sequence ("ARISE" -> Vortex -> Rise -> Notification)
    if (this.foundingExtractionActive) {
      this.foundingExtractionElapsed += dt;
      const et = this.foundingExtractionElapsed;
      const spawn = this.foundingExtractionSpawnPos;

      this.summonSealGroup.position.set(spawn.x, spawn.y + 0.05, spawn.z);
      this.summonSealOuterRing.rotation.z += dt * (et >= FOUNDING_EXTRACT_VORTEX_AT ? 4.4 : 1.8);
      this.summonSealInnerRing.rotation.z -= dt * (et >= FOUNDING_EXTRACT_VORTEX_AT ? 5.8 : 2.6);

      if (!this.extractFiredCommand) {
        this.extractFiredCommand = true;
        hooks.onFoundingSummonCommand?.();
        hooks.combatVfx.spawnFoundingExtractionTendrils(this.foundingExtractionPlayerPos, 1.55, 0.9);
        hooks.combatVfx.spawnFoundingExtractionTendrils(spawn, 2.4, 1.2);
      }
      if (et >= 0.65 && !this.extractFiredTendrils) {
        this.extractFiredTendrils = true;
        hooks.combatVfx.spawnFoundingExtractionTendrils(spawn, 2.7, 1.45);
      }
      if (et >= FOUNDING_EXTRACT_VORTEX_AT && !this.extractFiredVortex) {
        this.extractFiredVortex = true;
        this.extractVortexPulseTimer = 0.25;
        hooks.onFoundingSummonVortex?.();
        hooks.combatVfx.spawnFoundingExtractionVortex(spawn, 1.4);
      }
      if (et >= FOUNDING_EXTRACT_VORTEX_AT && et < FOUNDING_EXTRACT_RISE_AT) {
        this.extractVortexPulseTimer -= dt;
        if (this.extractVortexPulseTimer <= 0) {
          this.extractVortexPulseTimer = 0.28;
          hooks.combatVfx.spawnFoundingExtractionVortex(spawn, 1.25);
        }
        // Sink/dissolve fallen physical Founding Titan smoothly into the shadow extraction vortex
        const sinkP = THREE.MathUtils.clamp((et - 1.75) / 1.35, 0, 1);
        hooks.onFoundingExtractionSinkProgress?.(sinkP);
      }
      if (et >= FOUNDING_EXTRACT_RISE_AT && !this.extractFiredRise) {
        this.extractFiredRise = true;
        hooks.onFoundingExtractionSinkProgress?.(1);
        hooks.onFoundingSummonRise?.();
        hooks.combatVfx.spawnFoundingExtractionTendrils(spawn, 2.8, 1.65);
      }
      if (et >= FOUNDING_EXTRACT_SCREAM_AT && !this.extractFiredScream) {
        this.extractFiredScream = true;
        hooks.onFoundingSummonScream?.(this.foundingExtractionSeqId);
        hooks.combatVfx.spawnFoundingSummonScreamShockwave(spawn);
        hooks.onFoundingExtractionImpact?.();
      }
      if (et >= FOUNDING_EXTRACT_NOTIFY_AT && !this.extractFiredNotify) {
        this.extractFiredNotify = true;
        hooks.onFoundingExtractionSuccessSfx?.();
      }

      const sealScale = et < FOUNDING_EXTRACT_VORTEX_AT
        ? THREE.MathUtils.lerp(0.55, 1.22, et / FOUNDING_EXTRACT_VORTEX_AT)
        : et < FOUNDING_EXTRACT_SETTLE_AT
          ? 1.32 + Math.sin(et * 14) * 0.06
          : THREE.MathUtils.lerp(
              1.32,
              0.92,
              (et - FOUNDING_EXTRACT_SETTLE_AT) / (FOUNDING_EXTRACT_DURATION - FOUNDING_EXTRACT_SETTLE_AT),
            );
      this.summonSealGroup.scale.setScalar(sealScale);

      const sealAlpha = et < 0.45
        ? et / 0.45
        : et >= FOUNDING_EXTRACT_SETTLE_AT
          ? Math.max(0, 1 - (et - FOUNDING_EXTRACT_SETTLE_AT) / (FOUNDING_EXTRACT_DURATION - FOUNDING_EXTRACT_SETTLE_AT))
          : 1.0;
      this.summonSealOuterMat.opacity = 0.92 * sealAlpha;
      this.summonSealInnerMat.opacity = 0.85 * sealAlpha;

      const lightIntensity =
        et < FOUNDING_EXTRACT_VORTEX_AT
          ? 2.2
          : et < FOUNDING_EXTRACT_RISE_AT
            ? 4.6 + Math.sin(et * 30) * 1.2
            : et < FOUNDING_EXTRACT_SETTLE_AT
              ? 6.4 + Math.sin(et * 20) * 0.9
              : Math.max(0, 6.4 * (1 - (et - FOUNDING_EXTRACT_SETTLE_AT) / (FOUNDING_EXTRACT_DURATION - FOUNDING_EXTRACT_SETTLE_AT)));
      this.summonStageLight.intensity = lightIntensity;
      this.summonStageLight.color.setHex(et >= FOUNDING_EXTRACT_RISE_AT ? 0x38bdf8 : 0x0ea5e9);

      if (et >= FOUNDING_EXTRACT_DURATION) {
        this.foundingExtractionActive = false;
        this.summonSealGroup.visible = false;
        this.summonStageLight.intensity = 0;
        hooks.onFoundingExtractionComplete?.();
      }
    }

    // 2. Update active summoned Shadow Companions
    for (let i = 0; i < this.summonedRigs.length; i++) {
      const rig = this.summonedRigs[i];

      // Dedicated Normal-Rank Support Rescue Creature Choreography
      if (rig.rescueRig) {
        const rRig = rig.rescueRig;
        if (this.rescueOverride && this.rescueOverride.active) {
          const ov = this.rescueOverride;
          rig.inArena = hooks.inBossArena;
          rig.position.copy(ov.wingWorldPos);
          rig.yaw = ov.wingYaw;
          rig.root.visible = true;
          rig.root.position.copy(ov.wingWorldPos);
          rig.root.rotation.set(0, ov.wingYaw, 0);
          rig.bodyPivot.rotation.set(ov.wingPitch, 0, ov.wingBank);

          rRig.normalGroup.visible = !ov.transformed;
          rRig.flyingGroup.visible = ov.transformed;
          rig.auraRing.visible = !ov.transformed;
          rig.auraRing.rotation.z += dt * 3.8;

          if (ov.transformed) {
            rRig.flapPhase += dt * ov.flapSpeed;
            const flap = Math.sin(rRig.flapPhase);
            const outerLag = Math.sin(rRig.flapPhase - 0.55);
            rRig.wingLeftInner.rotation.z = flap * 0.62 - 0.08;
            rRig.wingLeftOuter.rotation.z = outerLag * 0.44;
            rRig.wingRightInner.rotation.z = -flap * 0.62 + 0.08;
            rRig.wingRightOuter.rotation.z = -outerLag * 0.44;
            rRig.tailGroup.rotation.x = Math.sin(rRig.flapPhase * 0.5) * 0.14 - 0.12;
            const gripPitch = ov.carrying ? -0.35 : 0.25;
            rRig.talonLeft.rotation.x = gripPitch;
            rRig.talonRight.rotation.x = gripPitch;
            rRig.eyeMat.emissiveIntensity = 2.8 + Math.abs(flap) * 0.7;
          } else {
            rRig.normalGroup.position.y = Math.sin(elapsed * 5.2) * 0.14;
          }
          continue;
        } else {
          // Non-rescue mode: actively participate in combat when threats are present, or stay alert beside player
          rRig.normalGroup.visible = true;
          rRig.flyingGroup.visible = rig.swingTimer > 0;
          rig.auraRing.visible = true;
          if (rig.attackCooldown > 0) rig.attackCooldown = Math.max(0, rig.attackCooldown - dt);
          if (rig.swingTimer > 0) rig.swingTimer = Math.max(0, rig.swingTimer - dt);

          if (rig.inArena !== hooks.inBossArena && !hooks.rescueActive) {
            this.repositionRigsNearPlayer(hooks.playerPos, hooks.inBossArena);
          }

          let supportEnemy: EnemyActor | null = null;
          let supportBoss = false;
          let supportGiant: GiantUnit | null = null;
          let supportWarTarget = false;

          if (hooks.inBossArena) {
            if (hooks.firstGuardian.status === 'fighting') {
              supportBoss = true;
              _targetTmp.copy(hooks.firstGuardian.position);
            } else if (hooks.giantInvasion && hooks.giantInvasion.isCombatActive()) {
              let bestDist = Infinity;
              for (let gIdx = 0; gIdx < hooks.giantInvasion.allGiants.length; gIdx++) {
                const g = hooks.giantInvasion.allGiants[gIdx];
                if (g.status === 'defeated' || g.status === 'hidden' || g.status === 'emerging') continue;
                const dG = Math.hypot(g.position.x - hooks.playerPos.x, g.position.z - hooks.playerPos.z);
                if (dG < bestDist) {
                  bestDist = dG;
                  supportGiant = g;
                }
              }
              if (supportGiant) _targetTmp.copy(supportGiant.position);
            }
          } else {
            const warTarget = hooks.findWarTarget?.(rig.position, 24, hooks.playerPos);
            if (warTarget) {
              supportWarTarget = true;
              _targetTmp.copy(warTarget);
            } else {
              // Prioritize city enemies closest to the player so the support shadow protects the character
              let bestPlayerDist = 17.5;
              for (let eIdx = 0; eIdx < hooks.npcs.enemies.length; eIdx++) {
                const enemy = hooks.npcs.enemies[eIdx];
                if (enemy.state === 'defeated') continue;
                if (Math.abs(enemy.position.y - hooks.playerPos.y) > 4.0) continue;
                const distFromPlayer = Math.hypot(
                  enemy.position.x - hooks.playerPos.x,
                  enemy.position.z - hooks.playerPos.z,
                );
                if (distFromPlayer < bestPlayerDist) {
                  bestPlayerDist = distFromPlayer;
                  supportEnemy = enemy;
                }
              }
              if (supportEnemy) _targetTmp.copy(supportEnemy.position);
            }
          }

          if (this.protectWardTimer > 0) {
            this.protectWardTimer = Math.max(0, this.protectWardTimer - dt);
          }

          if (supportBoss || supportGiant || supportEnemy || supportWarTarget) {
            if (this.protectWardTimer <= 0 && !hooks.rescueActive) {
              this.protectWardTimer = 4.2;
              hooks.onShadowProtectHeal?.(8);
            }

            const dx = _targetTmp.x - rig.position.x;
            const dz = _targetTmp.z - rig.position.z;
            const distT = Math.hypot(dx, dz);
            const combatReach = supportBoss
              ? hooks.firstGuardian.getCombatRadius() + 2.35
              : supportGiant
                ? supportGiant.radius + 1.85
                : supportWarTarget
                  ? 2.8
                  : 2.35;

            const desiredYaw = Math.atan2(dx, dz);
            let yDiff = desiredYaw - rig.yaw;
            while (yDiff > Math.PI) yDiff -= Math.PI * 2;
            while (yDiff < -Math.PI) yDiff += Math.PI * 2;
            rig.yaw += yDiff * (1 - Math.exp(-13 * dt));

            // Dart in to intercept threats closing in on the player
            if (distT > combatReach + 0.3) {
              const approachSpd = Math.min(10.8, 6.8 + distT * 0.25);
              const nx = rig.position.x + Math.sin(rig.yaw) * approachSpd * dt;
              const nz = rig.position.z + Math.cos(rig.yaw) * approachSpd * dt;
              if (
                hooks.inBossArena ||
                (!hooks.physics.isRiverWater(nx, nz, rig.position.y) &&
                  !hooks.physics.isPointBlocked(nx, nz, rig.position.y, 0.36, 1.7))
              ) {
                rig.position.x = nx;
                rig.position.z = nz;
              }
            } else {
              const len = Math.max(0.1, distT);
              const orbitSpd = rig.swingTimer > 0 ? 5.8 : 4.2;
              const side = Math.sin(elapsed * 0.9) >= 0 ? 1 : -1;
              rig.position.x += (-dz / len) * orbitSpd * side * dt;
              rig.position.z += (dx / len) * orbitSpd * side * dt;
            }

            if (distT <= combatReach + 1.1 && rig.attackCooldown <= 0) {
              rig.attackCooldown = 1.2;
              rig.swingTimer = 0.34;
              hooks.onShadowAttackSound();
              const hitDmg = Math.max(12, rig.data.attackPower);

              if (supportBoss && hooks.firstGuardian.status === 'fighting') {
                hooks.combatVfx.spawnShadowSlash(hooks.firstGuardian.position, rig.yaw, false);
                const res = hooks.firstGuardian.applyHit(
                  hitDmg,
                  rig.position,
                  false,
                  hooks.bossArena,
                  hooks.bossCallbacks,
                  hooks.onBossDefeatStart,
                  'other',
                );
                if (res.hitApplied) {
                  hooks.onFloatingDamage(
                    hooks.firstGuardian.position,
                    res.finalDamage,
                    rig.data.nameAr,
                    'combo',
                  );
                }
              } else if (supportGiant && hooks.giantInvasion && hooks.giantCallbacks) {
                hooks.combatVfx.spawnShadowSlash(supportGiant.position, rig.yaw, false);
                const res = hooks.giantInvasion.applyHit(
                  supportGiant.id,
                  hitDmg,
                  rig.position,
                  false,
                  hooks.bossArena,
                  hooks.giantCallbacks,
                );
                if (res.appliedDamage > 0) {
                  hooks.onFloatingDamage(
                    supportGiant.position,
                    res.appliedDamage,
                    rig.data.nameAr,
                    'combo',
                  );
                }
              } else if (supportWarTarget && hooks.onHitWarTarget) {
                hooks.combatVfx.spawnShadowSlash(_targetTmp, rig.yaw, false);
                hooks.onHitWarTarget(
                  _targetTmp,
                  3.2,
                  hitDmg,
                  rig.position,
                  rig.data.nameAr,
                );
              } else if (supportEnemy && supportEnemy.state !== 'defeated') {
                hooks.combatVfx.spawnShadowSlash(supportEnemy.position, rig.yaw, false);
                const res = hooks.npcs.applyEnemyHit(
                  supportEnemy,
                  hitDmg,
                  rig.position,
                  false,
                  hooks.onEnemyDefeated,
                  (pos) => hooks.combatVfx.spawnDefeatPuff(pos),
                );
                if (res.hitApplied) {
                  hooks.onFloatingDamage(
                    supportEnemy.position,
                    res.finalDamage,
                    rig.data.nameAr,
                    'combo',
                  );
                }
              }
            }
          } else {
            const formAngle = hooks.playerRotY - Math.PI * 0.72;
            const goalX = hooks.playerPos.x + Math.sin(formAngle) * 1.95;
            const goalZ = hooks.playerPos.z + Math.cos(formAngle) * 1.95;
            const dx = goalX - rig.position.x;
            const dz = goalZ - rig.position.z;
            const d = Math.hypot(dx, dz);
            if (d > 22 || Math.abs(hooks.playerPos.y - rig.position.y) > 7) {
              rig.position.set(goalX, hooks.playerPos.y, goalZ);
            } else if (d > 0.35) {
              const spd = Math.min(8.5, 4.0 + d * 1.1);
              rig.position.x += (dx / d) * spd * dt;
              rig.position.z += (dz / d) * spd * dt;
              rig.yaw = Math.atan2(dx, dz);
            } else {
              rig.yaw = hooks.playerRotY;
            }
          }

          if (hooks.inBossArena) {
            hooks.bossArena.resolveArenaConstraints(rig.position, 0.42, false);
            rig.position.y = ARENA_CENTER.y + (rig.swingTimer > 0 ? 1.1 : 0.45);
          } else {
            hooks.physics.resolveHorizontal(rig.position, 0.36, 1.75);
            rig.position.y = hooks.physics.getGroundAt(rig.position.x, rig.position.z, rig.position.y + 1.2).height;
          }

          if (rig.swingTimer > 0) {
            rRig.flapPhase += dt * 1.9;
            const flap = Math.sin(rRig.flapPhase);
            rRig.wingLeftInner.rotation.z = flap * 0.55 - 0.1;
            rRig.wingLeftOuter.rotation.z = Math.sin(rRig.flapPhase - 0.5) * 0.35;
            rRig.wingRightInner.rotation.z = -flap * 0.55 + 0.1;
            rRig.wingRightOuter.rotation.z = -Math.sin(rRig.flapPhase - 0.5) * 0.35;
            rig.bodyPivot.rotation.set(0.24, 0, Math.sin(elapsed * 8) * 0.14);
          } else {
            rig.bodyPivot.rotation.set(0, 0, 0);
            rRig.normalGroup.position.y = Math.sin(elapsed * 3.4) * 0.12;
          }
          rig.auraRing.rotation.z += dt * (rig.swingTimer > 0 ? 3.2 : 1.5);
          rig.root.position.copy(rig.position);
          rig.root.rotation.y = rig.yaw;
          continue;
        }
      }

      const isActiveFoundingCinematicRig =
        Boolean(rig.foundingRig) &&
        ((this.foundingSummonActive && rig.shadowId === this.activeFoundingSummonShadowId) ||
          (this.foundingExtractionActive && rig.shadowId === this.activeFoundingExtractionShadowId));

      if (
        rig.inArena !== hooks.inBossArena &&
        !isActiveFoundingCinematicRig &&
        !(rig.sCombatExtra && hooks.rescueActive)
      ) {
        this.repositionRigsNearPlayer(hooks.playerPos, hooks.inBossArena);
      }

      // Dedicated Founding Titan Summoning OR Extraction Emergence Pose (STRICTLY NO COMBAT/FOLLOW until done)
      if (isActiveFoundingCinematicRig && rig.foundingRig) {
        const fRig = rig.foundingRig;
        const isExtract = this.foundingExtractionActive;
        const st = isExtract ? this.foundingExtractionElapsed : this.foundingSummonElapsed;
        const riseAt = isExtract ? FOUNDING_EXTRACT_RISE_AT : FOUNDING_SUMMON_RISE_AT;
        const screamAt = isExtract ? FOUNDING_EXTRACT_SCREAM_AT : FOUNDING_SUMMON_SCREAM_AT;
        const settleAt = isExtract ? FOUNDING_EXTRACT_SETTLE_AT : FOUNDING_SUMMON_SETTLE_AT;
        const totalDur = isExtract ? FOUNDING_EXTRACT_DURATION : FOUNDING_SUMMON_DURATION;

        rig.position.copy(isExtract ? this.foundingExtractionSpawnPos : this.foundingSummonSpawnPos);
        rig.yaw = isExtract ? this.foundingExtractionFacingYaw : this.foundingSummonFacingYaw;
        rig.root.position.copy(rig.position);
        rig.root.rotation.y = rig.yaw;
        rig.auraRing.rotation.z += dt * 4.5;

        if (st < riseAt) {
          rig.root.visible = false;
          for (const m of fRig.shadowMaterials) {
            m.opacity = 0;
          }
        } else {
          rig.root.visible = true;
          const riseElapsed = st - riseAt;
          const riseDur = screamAt - riseAt;
          const fadeIn = Math.min(1, riseElapsed / 0.32);
          rig.root.scale.setScalar(1);
          for (const m of fRig.shadowMaterials) {
            m.opacity = fadeIn * 0.95;
          }

          if (st < screamAt) {
            // Kneeling inside shadow vortex -> surging upright
            const rp = Math.min(1, riseElapsed / riseDur);
            if (rp < 0.52) {
              const kp = rp / 0.52;
              const kEase = 1 - Math.pow(1 - kp, 2);
              fRig.hips.position.y = THREE.MathUtils.lerp(1.78, 2.08, kEase);
              fRig.leftHip.rotation.x = THREE.MathUtils.lerp(-1.42, -1.22, kEase);
              fRig.leftKnee.rotation.x = THREE.MathUtils.lerp(1.42, 1.32, kEase);
              fRig.rightHip.rotation.x = THREE.MathUtils.lerp(0.25, 0.14, kEase);
              fRig.rightKnee.rotation.x = THREE.MathUtils.lerp(1.35, 1.15, kEase);
              fRig.lowerSpine.rotation.set(THREE.MathUtils.lerp(0.48, 0.32, kEase), 0, 0);
              fRig.upperSpine.rotation.set(THREE.MathUtils.lerp(0.38, 0.22, kEase), 0, 0);
              fRig.head.rotation.set(THREE.MathUtils.lerp(0.42, 0.15, kEase), 0, 0);
              fRig.jawPivot.rotation.x = 0.06;
              fRig.leftShoulder.rotation.set(-0.22, 0, 0.48);
              fRig.rightShoulder.rotation.set(-0.22, 0, -0.48);
              fRig.leftElbow.rotation.x = -0.75;
              fRig.rightElbow.rotation.x = -0.75;
            } else {
              const sp = (rp - 0.52) / 0.48;
              const standEase = 1 - Math.pow(1 - sp, 3);
              fRig.hips.position.y = THREE.MathUtils.lerp(2.08, 3.55, standEase);
              fRig.leftHip.rotation.x = THREE.MathUtils.lerp(-1.22, -0.04, standEase);
              fRig.leftKnee.rotation.x = THREE.MathUtils.lerp(1.32, 0.08, standEase);
              fRig.rightHip.rotation.x = THREE.MathUtils.lerp(0.14, -0.04, standEase);
              fRig.rightKnee.rotation.x = THREE.MathUtils.lerp(1.15, 0.08, standEase);
              fRig.lowerSpine.rotation.set(THREE.MathUtils.lerp(0.32, -0.06, standEase), 0, 0);
              fRig.upperSpine.rotation.set(THREE.MathUtils.lerp(0.22, -0.14, standEase), 0, 0);
              fRig.head.rotation.set(THREE.MathUtils.lerp(0.15, -0.18, standEase), 0, 0);
              fRig.jawPivot.rotation.x = THREE.MathUtils.lerp(0.06, 0.24, standEase);
              fRig.leftShoulder.rotation.set(-0.35, 0, THREE.MathUtils.lerp(0.48, 0.72, standEase));
              fRig.rightShoulder.rotation.set(-0.35, 0, THREE.MathUtils.lerp(-0.48, -0.72, standEase));
              fRig.leftElbow.rotation.x = -0.62;
              fRig.rightElbow.rotation.x = -0.62;
            }
            fRig.coreMat.emissiveIntensity = 3.0;
            fRig.eyeMat.emissiveIntensity = 3.8;
          } else if (st < settleAt) {
            // Jaw snaps open wide in full Founding Titan roar
            const roarP = (st - screamAt) / (settleAt - screamAt);
            const vib = Math.sin(st * 44) * 0.028;
            fRig.hips.position.y = 3.55;
            fRig.leftHip.rotation.x = -0.06;
            fRig.leftKnee.rotation.x = 0.08;
            fRig.rightHip.rotation.x = -0.06;
            fRig.rightKnee.rotation.x = 0.08;
            fRig.lowerSpine.rotation.set(-0.08, 0, 0);
            fRig.upperSpine.rotation.set(-0.24 + vib, 0, 0);
            fRig.head.rotation.set(-0.34 + vib * 1.4, 0, 0);
            fRig.jawPivot.rotation.x = 0.68 + Math.sin(st * 36) * 0.04;
            fRig.leftShoulder.rotation.set(-0.58, 0, 0.96 + Math.sin(roarP * Math.PI) * 0.14);
            fRig.rightShoulder.rotation.set(-0.58, 0, -0.96 - Math.sin(roarP * Math.PI) * 0.14);
            fRig.leftElbow.rotation.x = -0.46;
            fRig.rightElbow.rotation.x = -0.46;
            fRig.coreMat.emissiveIntensity = 4.1 + Math.sin(st * 22) * 0.45;
            fRig.eyeMat.emissiveIntensity = 4.9;
          } else {
            // Settle smoothly into towering combat-ready stance
            const sp = (st - settleAt) / (totalDur - settleAt);
            const ease = 1 - Math.pow(1 - Math.min(1, sp), 2);
            fRig.hips.position.y = 3.55;
            fRig.lowerSpine.rotation.set(THREE.MathUtils.lerp(-0.08, 0.08, ease), 0, 0);
            fRig.upperSpine.rotation.set(THREE.MathUtils.lerp(-0.24, 0.06, ease), 0, 0);
            fRig.head.rotation.set(THREE.MathUtils.lerp(-0.34, 0, ease), 0, 0);
            fRig.jawPivot.rotation.x = THREE.MathUtils.lerp(0.68, 0.12, ease);
            fRig.leftShoulder.rotation.set(THREE.MathUtils.lerp(-0.58, -0.22, ease), 0, THREE.MathUtils.lerp(0.96, 0.24, ease));
            fRig.rightShoulder.rotation.set(THREE.MathUtils.lerp(-0.58, -0.22, ease), 0, THREE.MathUtils.lerp(-0.96, -0.24, ease));
            fRig.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.46, -0.35, ease);
            fRig.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.46, -0.35, ease);
            fRig.coreMat.emissiveIntensity = THREE.MathUtils.lerp(4.1, 1.8, ease);
            fRig.eyeMat.emissiveIntensity = THREE.MathUtils.lerp(4.9, 2.8, ease);
          }
        }
        continue;
      }

      if (rig.attackCooldown > 0) rig.attackCooldown = Math.max(0, rig.attackCooldown - dt);
      if (rig.swingTimer > 0) rig.swingTimer = Math.max(0, rig.swingTimer - dt);
      if (rig.emergeTimer > 0) rig.emergeTimer = Math.max(0, rig.emergeTimer - dt);

      rig.auraRing.rotation.z += dt * 1.6;

      // S-Rank Abyss Dragon Knight tactical timers & recovery state
      if (rig.sCombatExtra) {
        const extra = rig.sCombatExtra;
        if (extra.dodgeCooldown > 0) extra.dodgeCooldown = Math.max(0, extra.dodgeCooldown - dt);
        if (extra.dodgeTimer > 0) extra.dodgeTimer = Math.max(0, extra.dodgeTimer - dt);
        if (extra.repositionBurstTimer > 0) extra.repositionBurstTimer = Math.max(0, extra.repositionBurstTimer - dt);
        extra.strafeSwitchTimer -= dt;
        if (extra.strafeSwitchTimer <= 0) {
          extra.strafeDir *= -1;
          extra.strafeSwitchTimer = 1.9 + Math.random() * 1.4;
        }
        extra.runeOrbitGroup.rotation.y += dt * 2.4;

        if (extra.recoverTimer > 0) {
          extra.recoverTimer = Math.max(0, extra.recoverTimer - dt);
          rig.root.scale.setScalar(0.55);
          rig.bodyPivot.position.y = -0.35 + Math.sin(elapsed * 5) * 0.06;
          extra.coreMat.emissiveIntensity = 0.6;
          if (extra.recoverTimer === 0) {
            extra.currentHp = Math.round(rig.data.maxHp * 0.72);
            const owned = this.ownedShadows.find((s) => s.id === STARTER_S_SHADOW_ID);
            if (owned) owned.hp = extra.currentHp;
            rig.emergeTimer = 0.45;
            hooks.combatVfx.spawnShadowExtractBurst(rig.position, true, false);
          }
          rig.root.position.copy(rig.position);
          rig.root.rotation.y = rig.yaw;
          continue;
        }
      }

      // Determine combat target (STRICTLY enemies, fighting boss, or active giants; NEVER civilians)
      // S-Rank keeps fighting Founding Titan uninterrupted even while rescue is active on the city gate!
      const sRankLockedInBossArena =
        Boolean(rig.sCombatExtra) && hooks.firstGuardian.status === 'fighting' && (hooks.inBossArena || hooks.rescueActive);

      let combatEnemy: EnemyActor | null = null;
      let combatBoss = false;
      let combatGiant: GiantUnit | null = null;
      let combatWarTarget = false;

      if (hooks.inBossArena || sRankLockedInBossArena) {
        if (hooks.firstGuardian.status === 'fighting') {
          combatBoss = true;
          _targetTmp.copy(hooks.firstGuardian.position);
        } else if (hooks.giantInvasion && hooks.giantInvasion.isCombatActive()) {
          let bestDist = Infinity;
          for (let gIdx = 0; gIdx < hooks.giantInvasion.allGiants.length; gIdx++) {
            const g = hooks.giantInvasion.allGiants[gIdx];
            if (g.status === 'defeated' || g.status === 'hidden' || g.status === 'emerging') continue;
            const dG = Math.hypot(g.position.x - rig.position.x, g.position.z - rig.position.z);
            if (dG < bestDist) {
              bestDist = dG;
              combatGiant = g;
            }
          }
          if (combatGiant) {
            _targetTmp.copy(combatGiant.position);
          }
        }
      } else {
        // Bodyguard targeting: prioritize Kingdom War invaders & city enemies closest to the player
        const warTarget = hooks.findWarTarget?.(rig.position, 28, hooks.playerPos);
        if (warTarget) {
          combatWarTarget = true;
          _targetTmp.copy(warTarget);
        } else {
          let bestPlayerDist = 18.5;
          for (let eIdx = 0; eIdx < hooks.npcs.enemies.length; eIdx++) {
            const enemy = hooks.npcs.enemies[eIdx];
            if (enemy.state === 'defeated') continue;
            if (Math.abs(enemy.position.y - hooks.playerPos.y) > 4.0) continue;
            const distFromPlayer = Math.hypot(
              enemy.position.x - hooks.playerPos.x,
              enemy.position.z - hooks.playerPos.z,
            );
            if (distFromPlayer < bestPlayerDist) {
              bestPlayerDist = distFromPlayer;
              combatEnemy = enemy;
            }
          }
          if (combatEnemy) {
            _targetTmp.copy(combatEnemy.position);
          }
        }
      }

      let moveSpeed = 0;
      const distPlayer = Math.hypot(
        hooks.playerPos.x - rig.position.x,
        hooks.playerPos.z - rig.position.z,
      );

      // Leash teleport if player teleported or moved very far away (NEVER teleport S-rank away during rescue!)
      if (!sRankLockedInBossArena && !hooks.rescueActive && (distPlayer > 30 || Math.abs(hooks.playerPos.y - rig.position.y) > 7.5)) {
        const ang = hooks.playerRotY + Math.PI + (i - 1) * 0.9;
        rig.position.set(
          hooks.playerPos.x + Math.sin(ang) * 2.4,
          hooks.playerPos.y,
          hooks.playerPos.z + Math.cos(ang) * 2.4,
        );
      } else if (combatBoss || combatGiant || combatEnemy || combatWarTarget) {
        const dx = _targetTmp.x - rig.position.x;
        const dz = _targetTmp.z - rig.position.z;
        const distT = Math.hypot(dx, dz);
        const reach = combatBoss
          ? hooks.firstGuardian.getCombatRadius() + (rig.sCombatExtra ? 2.15 : 1.8)
          : combatGiant
            ? combatGiant.radius + 1.65
            : combatWarTarget
              ? 3.1
              : 2.3;

        const desiredYaw = Math.atan2(dx, dz);
        let yDiff = desiredYaw - rig.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        rig.yaw += yDiff * (1 - Math.exp(-12 * dt));

        // Tactical dodge-step if S-rank sees Founding Titan telegraphing heavy attack
        if (rig.sCombatExtra && combatBoss) {
          const extra = rig.sCombatExtra;
          if (
            extra.dodgeTimer <= 0 &&
            extra.dodgeCooldown <= 0 &&
            hooks.firstGuardian.isTelegraphingAttack() &&
            distT < reach + 4.2
          ) {
            extra.dodgeTimer = 0.34;
            extra.dodgeCooldown = 2.6;
            const len = Math.max(0.1, distT);
            // Evade radially outward + lateral flank
            const perpX = -dz / len;
            const perpZ = dx / len;
            extra.dodgeDirX = perpX * extra.strafeDir * 0.72 - (dx / len) * 0.68;
            extra.dodgeDirZ = perpZ * extra.strafeDir * 0.72 - (dz / len) * 0.68;
            hooks.onSRankDodgeSound?.();
          }

          if (extra.dodgeTimer > 0) {
            const dodgeSpd = 14.5;
            rig.position.x += extra.dodgeDirX * dodgeSpd * dt;
            rig.position.z += extra.dodgeDirZ * dodgeSpd * dt;
            moveSpeed = dodgeSpd;
          }
        }

        if ((!rig.sCombatExtra || rig.sCombatExtra.dodgeTimer <= 0) && distT > reach) {
          const targetNearPlayer =
            Math.hypot(_targetTmp.x - hooks.playerPos.x, _targetTmp.z - hooks.playerPos.z) < 11.5;
          const baseSpd = rig.sCombatExtra ? 8.4 : rig.data.isBossShadow ? 7.2 : 6.2;
          const stepSpd = targetNearPlayer ? baseSpd + 1.8 : baseSpd;
          const nx = rig.position.x + Math.sin(rig.yaw) * stepSpd * dt;
          const nz = rig.position.z + Math.cos(rig.yaw) * stepSpd * dt;
          if (
            hooks.inBossArena ||
            sRankLockedInBossArena ||
            (!hooks.physics.isRiverWater(nx, nz, rig.position.y) &&
              !hooks.physics.isPointBlocked(nx, nz, rig.position.y, 0.4, 1.75))
          ) {
            rig.position.x = nx;
            rig.position.z = nz;
            moveSpeed = stepSpd;
          }
        } else if (rig.sCombatExtra && rig.sCombatExtra.dodgeTimer <= 0 && rig.attackCooldown > 0) {
          // Tactical flank/circle around Founding Titan between strikes so it pressures from changing angles
          const len = Math.max(0.1, distT);
          const strafeSpd = 4.2 * rig.sCombatExtra.strafeDir;
          rig.position.x += (-dz / len) * strafeSpd * dt;
          rig.position.z += (dx / len) * strafeSpd * dt;
          moveSpeed = Math.abs(strafeSpd);
        }

        if (distT <= reach + 0.6 && rig.attackCooldown <= 0 && (!rig.sCombatExtra || rig.sCombatExtra.dodgeTimer <= 0)) {
          if (rig.sCombatExtra) {
            rig.sCombatExtra.comboIndex = (rig.sCombatExtra.comboIndex + 1) % 3;
            const isFinisher = rig.sCombatExtra.comboIndex === 2;
            rig.attackCooldown = isFinisher ? 1.38 : 0.72;
            rig.swingTimer = isFinisher ? 0.42 : 0.3;
            hooks.onSRankSlashSound?.(rig.sCombatExtra.comboIndex);
          } else {
            rig.attackCooldown = rig.data.isBossShadow ? 1.0 : 1.25;
            rig.swingTimer = 0.34;
            hooks.onShadowAttackSound();
          }

          if (combatBoss && hooks.firstGuardian.status === 'fighting') {
            hooks.combatVfx.spawnShadowSlash(hooks.firstGuardian.position, rig.yaw, true);
            const hitDamage = rig.sCombatExtra
              ? Math.round(rig.data.attackPower * (rig.sCombatExtra.comboIndex === 2 ? 1.32 : 0.92))
              : rig.data.attackPower;
            const res = hooks.firstGuardian.applyHit(
              hitDamage,
              rig.position,
              rig.data.isBossShadow || Boolean(rig.sCombatExtra),
              hooks.bossArena,
              hooks.bossCallbacks,
              hooks.onBossDefeatStart,
              rig.sCombatExtra ? 's-rank-shadow' : 'other',
            );
            if (res.hitApplied) {
              hooks.onFloatingDamage(
                hooks.firstGuardian.position,
                res.finalDamage,
                `${rig.data.nameAr}`,
                rig.data.isBossShadow || Boolean(rig.sCombatExtra) ? 'special' : 'combo',
              );
            }
          } else if (combatGiant && hooks.giantInvasion && hooks.giantCallbacks) {
            hooks.combatVfx.spawnShadowSlash(combatGiant.position, rig.yaw, rig.data.isBossShadow);
            const res = hooks.giantInvasion.applyHit(
              combatGiant.id,
              rig.data.attackPower,
              rig.position,
              rig.data.isBossShadow,
              hooks.bossArena,
              hooks.giantCallbacks,
            );
            if (res.appliedDamage > 0) {
              hooks.onFloatingDamage(
                combatGiant.position,
                res.appliedDamage,
                `${rig.data.nameAr}`,
                rig.data.isBossShadow ? 'special' : 'combo',
              );
            }
          } else if (combatWarTarget && hooks.onHitWarTarget) {
            hooks.combatVfx.spawnShadowSlash(_targetTmp, rig.yaw, rig.data.isBossShadow);
            hooks.onHitWarTarget(
              _targetTmp,
              3.4,
              rig.data.attackPower,
              rig.position,
              rig.data.nameAr,
            );
          } else if (combatEnemy && combatEnemy.state !== 'defeated') {
            hooks.combatVfx.spawnShadowSlash(combatEnemy.position, rig.yaw, rig.data.isBossShadow);
            const res = hooks.npcs.applyEnemyHit(
              combatEnemy,
              rig.data.attackPower,
              rig.position,
              rig.data.isBossShadow,
              hooks.onEnemyDefeated,
              (pos) => hooks.combatVfx.spawnDefeatPuff(pos),
            );
            if (res.hitApplied) {
              hooks.onFloatingDamage(
                combatEnemy.position,
                res.finalDamage,
                `${rig.data.nameAr}`,
                rig.data.isBossShadow ? 'special' : 'combo',
              );
            }
          }
        }
      } else {
        // Follow player smoothly in formation without blocking player movement
        const formAngle =
          hooks.playerRotY + Math.PI + (i - (this.summonedRigs.length - 1) * 0.5) * 0.95;
        const followRadius = rig.data.isBossShadow ? 2.9 : 2.2;
        const goalX = hooks.playerPos.x + Math.sin(formAngle) * followRadius;
        const goalZ = hooks.playerPos.z + Math.cos(formAngle) * followRadius;
        const dx = goalX - rig.position.x;
        const dz = goalZ - rig.position.z;
        const distG = Math.hypot(dx, dz);

        if (distG > 0.55) {
          const desiredYaw = Math.atan2(dx, dz);
          let yDiff = desiredYaw - rig.yaw;
          while (yDiff > Math.PI) yDiff -= Math.PI * 2;
          while (yDiff < -Math.PI) yDiff += Math.PI * 2;
          rig.yaw += yDiff * (1 - Math.exp(-10 * dt));

          const followSpd = distG > 5.0 ? 7.4 : distG > 2.2 ? 5.4 : 3.7;
          const nx = rig.position.x + Math.sin(rig.yaw) * followSpd * dt;
          const nz = rig.position.z + Math.cos(rig.yaw) * followSpd * dt;
          if (
            hooks.inBossArena ||
            (!hooks.physics.isRiverWater(nx, nz, rig.position.y) &&
              !hooks.physics.isPointBlocked(nx, nz, rig.position.y, 0.36, 1.7))
          ) {
            rig.position.x = nx;
            rig.position.z = nz;
            moveSpeed = followSpd;
          }
        } else {
          let yDiff = hooks.playerRotY - rig.yaw;
          while (yDiff > Math.PI) yDiff -= Math.PI * 2;
          while (yDiff < -Math.PI) yDiff += Math.PI * 2;
          rig.yaw += yDiff * (1 - Math.exp(-6 * dt));
        }
      }

      // Yield personal space around player so summoned shadows never trap or block player movement
      const pDx = rig.position.x - hooks.playerPos.x;
      const pDz = rig.position.z - hooks.playerPos.z;
      const pDist = Math.hypot(pDx, pDz);
      const minPersonalRadius = rig.data.isBossShadow ? 1.85 : 1.35;
      if (pDist < minPersonalRadius && pDist > 0.001) {
        const pushOut = (minPersonalRadius - pDist) * Math.min(1, dt * 8.5);
        rig.position.x += (pDx / pDist) * pushOut;
        rig.position.z += (pDz / pDist) * pushOut;
      }

      // Grounding & obstacle bounds
      if (hooks.inBossArena || (rig.sCombatExtra && hooks.rescueActive && hooks.firstGuardian.status === 'fighting')) {
        hooks.bossArena.resolveArenaConstraints(rig.position, 0.45, false);
        const dxA = rig.position.x - ARENA_CENTER.x;
        const dzA = rig.position.z - ARENA_CENTER.z;
        if (Math.hypot(dxA, dzA) < 25) {
          rig.position.y = -40;
        }
      } else {
        hooks.physics.resolveHorizontal(rig.position, 0.36, 1.75);
        rig.position.y = hooks.physics.getGroundAt(rig.position.x, rig.position.z, rig.position.y + 1.2).height;
      }

      // Emerge/Summon Animation curve
      if (rig.emergeTimer > 0) {
        const ep = 1 - rig.emergeTimer / (rig.foundingRig ? 0.48 : 0.44);
        const s = 0.28 + ep * 0.72;
        rig.root.scale.setScalar(s);
        rig.position.y -= (1 - ep) * 0.45;
      } else {
        rig.root.scale.setScalar(1);
      }

      // Limb & Skeletal Animations (idle, walk, run, attack, summon)
      if (rig.warBossRig) {
        const sp = rig.swingTimer > 0 ? 1 - rig.swingTimer / 0.38 : 0;
        this.warRigPool.animateRig(rig.warBossRig, moveSpeed, sp, elapsed, i * 0.9, dt);
      } else if (rig.foundingRig) {
        const fRig = rig.foundingRig;
        const isRun = moveSpeed > 6.0;
        if (rig.emergeTimer > 0) {
          const ep = 1 - rig.emergeTimer / 0.48;
          fRig.upperSpine.rotation.x = THREE.MathUtils.lerp(0.45, -0.18 * Math.sin(ep * Math.PI), ep);
          fRig.jawPivot.rotation.x = 0.55 * Math.sin(ep * Math.PI);
          fRig.leftShoulder.rotation.set(-0.4, 0, 0.65);
          fRig.rightShoulder.rotation.set(-0.4, 0, -0.65);
        } else if (moveSpeed > 0.25) {
          rig.walkPhase += dt * (isRun ? 9.2 : 6.4);
          const swing = Math.sin(rig.walkPhase) * (isRun ? 0.52 : 0.38);
          fRig.leftHip.rotation.x = swing;
          fRig.leftKnee.rotation.x = Math.max(0.08, -swing * 0.65);
          fRig.rightHip.rotation.x = -swing;
          fRig.rightKnee.rotation.x = Math.max(0.08, swing * 0.65);
          fRig.lowerSpine.rotation.set(isRun ? 0.22 : 0.12, -swing * 0.14, 0);
          fRig.upperSpine.rotation.set(isRun ? 0.14 : 0.08, -swing * 0.1, 0);
          fRig.leftShoulder.rotation.set(-0.2 - swing * 0.45, 0, 0.22);
          fRig.leftElbow.rotation.x = -0.35;
          if (rig.swingTimer <= 0) {
            fRig.rightShoulder.rotation.set(-0.2 + swing * 0.45, 0, -0.22);
            fRig.rightElbow.rotation.x = -0.35;
          }
          fRig.hips.position.y = 3.5 + Math.abs(Math.cos(rig.walkPhase)) * 0.1;
        } else {
          const heave = Math.sin(elapsed * 2.2 + i);
          fRig.hips.position.y = 3.55 + heave * 0.05;
          fRig.leftHip.rotation.x = THREE.MathUtils.damp(fRig.leftHip.rotation.x, -0.04, 8, dt);
          fRig.rightHip.rotation.x = THREE.MathUtils.damp(fRig.rightHip.rotation.x, -0.04, 8, dt);
          fRig.lowerSpine.rotation.set(0.08 + heave * 0.03, 0, 0);
          fRig.upperSpine.rotation.set(0.06 + heave * 0.025, 0, 0);
          fRig.jawPivot.rotation.x = 0.12 + Math.max(0, heave) * 0.06;
          fRig.leftShoulder.rotation.set(-0.22, 0, 0.24 + heave * 0.04);
          if (rig.swingTimer <= 0) {
            fRig.rightShoulder.rotation.set(-0.22, 0, -0.24 - heave * 0.04);
          }
        }

        if (rig.swingTimer > 0) {
          const sp = 1 - rig.swingTimer / 0.34;
          fRig.upperSpine.rotation.y = sp < 0.35 ? -0.45 : THREE.MathUtils.lerp(-0.45, 0.58, (sp - 0.35) / 0.65);
          fRig.rightShoulder.rotation.set(
            sp < 0.35 ? -1.85 : THREE.MathUtils.lerp(-1.85, 0.65, (sp - 0.35) / 0.65),
            0,
            -0.35,
          );
          fRig.leftShoulder.rotation.set(
            sp < 0.35 ? -1.35 : THREE.MathUtils.lerp(-1.35, 0.35, (sp - 0.35) / 0.65),
            0,
            0.35,
          );
          fRig.jawPivot.rotation.x = 0.42;
        }

        fRig.coreMat.emissiveIntensity = 1.65 + Math.sin(elapsed * 4.2 + i) * 0.35;
      } else if (rig.giantRig) {
        const gRig = rig.giantRig;
        if (rig.emergeTimer > 0) {
          const ep = 1 - rig.emergeTimer / 0.46;
          gRig.spine.rotation.x = THREE.MathUtils.lerp(0.38, -0.2 * Math.sin(ep * Math.PI), ep);
          gRig.jawPivot.rotation.x = 0.5 * Math.sin(ep * Math.PI);
          gRig.leftShoulder.rotation.set(-0.45, 0, 0.68);
          gRig.rightShoulder.rotation.set(-0.45, 0, -0.68);
        } else if (moveSpeed > 0.25) {
          rig.walkPhase += dt * 7.2;
          const swing = Math.sin(rig.walkPhase) * 0.52;
          gRig.leftHip.rotation.x = swing;
          gRig.leftKnee.rotation.x = Math.max(0.05, -swing * 0.55 + 0.22);
          gRig.rightHip.rotation.x = -swing;
          gRig.rightKnee.rotation.x = Math.max(0.05, swing * 0.55 + 0.22);
          gRig.hips.position.y = 2.34 + Math.abs(Math.cos(rig.walkPhase)) * 0.08;
          gRig.spine.rotation.set(0.14, -swing * 0.12, 0);
          gRig.leftShoulder.rotation.set(-0.15 - swing * 0.48, 0, 0.2);
          if (rig.swingTimer <= 0) {
            gRig.rightShoulder.rotation.set(-0.15 + swing * 0.48, 0, -0.2);
          }
        } else {
          const breath = Math.sin(elapsed * 2.3 + i);
          gRig.hips.position.y = 2.36 + breath * 0.03;
          gRig.leftHip.rotation.x = THREE.MathUtils.damp(gRig.leftHip.rotation.x, 0, 8, dt);
          gRig.rightHip.rotation.x = THREE.MathUtils.damp(gRig.rightHip.rotation.x, 0, 8, dt);
          gRig.leftKnee.rotation.x = 0.08;
          gRig.rightKnee.rotation.x = 0.08;
          gRig.spine.rotation.set(0.06 + breath * 0.03, 0, 0);
          gRig.jawPivot.rotation.x = 0.08 + Math.max(0, breath) * 0.06;
          gRig.leftShoulder.rotation.set(-0.12, 0, 0.18 + breath * 0.03);
          if (rig.swingTimer <= 0) {
            gRig.rightShoulder.rotation.set(-0.12, 0, -0.18 - breath * 0.03);
          }
        }

        if (rig.swingTimer > 0) {
          const sp = 1 - rig.swingTimer / 0.34;
          gRig.spine.rotation.set(0.28, sp < 0.35 ? -0.58 : THREE.MathUtils.lerp(-0.58, 0.72, (sp - 0.35) / 0.65), 0);
          gRig.rightShoulder.rotation.set(
            sp < 0.35 ? -2.05 : THREE.MathUtils.lerp(-2.05, 0.65, (sp - 0.35) / 0.65),
            0,
            -0.32,
          );
          gRig.leftShoulder.rotation.set(
            sp < 0.35 ? -1.45 : THREE.MathUtils.lerp(-1.45, 0.3, (sp - 0.35) / 0.65),
            0,
            0.32,
          );
          gRig.jawPivot.rotation.x = 0.45;
        }
      } else {
        if (moveSpeed > 0.25) {
          rig.walkPhase += dt * moveSpeed * 2.2;
          const swing = Math.sin(rig.walkPhase) * 0.58;
          rig.leftLeg.rotation.x = swing;
          rig.rightLeg.rotation.x = -swing;
          rig.leftArm.rotation.x = -swing * 0.65;
          if (rig.swingTimer <= 0) {
            rig.rightArm.rotation.x = swing * 0.65;
          }
          rig.bodyPivot.position.y = Math.abs(Math.cos(rig.walkPhase)) * 0.05;
        } else {
          rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 10, dt);
          rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 10, dt);
          rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 10, dt);
          if (rig.swingTimer <= 0) {
            rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.18, 10, dt);
          }
          rig.bodyPivot.position.y = Math.sin(elapsed * 2.4 + i) * 0.04;
        }

        if (rig.swingTimer > 0) {
          const sp = 1 - rig.swingTimer / 0.34;
          rig.rightArm.rotation.x = sp < 0.35 ? -1.9 : THREE.MathUtils.lerp(-1.9, 0.72, (sp - 0.35) / 0.65);
        }
        if (rig.sCombatExtra) {
          const extra = rig.sCombatExtra;
          const capeFlutter = moveSpeed > 0.5 ? 0.32 + Math.sin(elapsed * 11) * 0.14 : 0.14 + Math.sin(elapsed * 3.2) * 0.06;
          extra.capeGroup.rotation.x = capeFlutter;
          extra.coreMat.emissiveIntensity = 2.0 + Math.sin(elapsed * 5.2) * 0.5;
          if (rig.swingTimer > 0) {
            const comboSpin = extra.comboIndex === 2 ? Math.sin((1 - rig.swingTimer / 0.42) * Math.PI) * 0.9 : 0;
            rig.leftArm.rotation.x = extra.comboIndex >= 1 ? rig.rightArm.rotation.x * 0.95 : -0.45;
            rig.bodyPivot.rotation.y = comboSpin;
          } else {
            rig.bodyPivot.rotation.y = THREE.MathUtils.damp(rig.bodyPivot.rotation.y, 0, 10, dt);
          }
          rig.bodyPivot.rotation.z = extra.dodgeTimer > 0 ? extra.strafeDir * 0.35 : THREE.MathUtils.damp(rig.bodyPivot.rotation.z, 0, 12, dt);
        }
      }

      rig.root.position.copy(rig.position);
      rig.root.rotation.y = rig.yaw;
    }
  }

  public getHudRemnantData(
    playerPos: THREE.Vector3,
    inBossArena: boolean,
    camera: THREE.Camera,
    viewportW: number,
    viewportH: number,
  ): {
    nearShadowRemnant: ShadowRemnantSnapshot | null;
    shadowRemnantMarkers: ShadowRemnantSnapshot[];
  } {
    const nearest = this.getNearestRemnant(playerPos, inBossArena);
    let nearSnap: ShadowRemnantSnapshot | null = null;
    const markers: ShadowRemnantSnapshot[] = [];

    for (let i = 0; i < this.remnants.length; i++) {
      const r = this.remnants[i];
      if (r.inBossArena !== inBossArena) continue;
      const dist = Math.hypot(r.position.x - playerPos.x, r.position.z - playerPos.z);
      if (dist > 28) continue;

      _projTmp
        .set(
          r.position.x,
          r.position.y + (r.template.isBossShadow ? 2.45 : 1.72),
          r.position.z,
        )
        .project(camera);

      const onScreen = _projTmp.z > 0 && _projTmp.z < 1;
      const snap: ShadowRemnantSnapshot = {
        id: r.id,
        sourceEnemyId: r.template.sourceEnemyId,
        nameEn: r.template.nameEn,
        nameAr: r.template.nameAr,
        rank: r.template.rank,
        rankAr: r.template.rankAr,
        isBossShadow: r.template.isBossShadow,
        attemptsRemaining: r.attemptsRemaining,
        maxAttempts: r.maxAttempts,
        successChancePct: r.successChancePct,
        alreadyOwned: this.ownedShadows.some(
          (s) => s.id === r.template.id || s.sourceEnemyId === r.template.sourceEnemyId,
        ),
        screenX: onScreen ? ((_projTmp.x + 1) * 0.5) * viewportW : -999,
        screenY: onScreen ? ((-_projTmp.y + 1) * 0.5) * viewportH : -999,
        distance: Number(dist.toFixed(1)),
      };

      if (onScreen && markers.length < 6) {
        markers.push(snap);
      }
      if (nearest && nearest.id === r.id) {
        nearSnap = snap;
      }
    }

    return { nearShadowRemnant: nearSnap, shadowRemnantMarkers: markers };
  }

  public dispose(): void {
    this.clearAllRemnants();
    this.disposeDismissingRigs();
    for (const rig of this.summonedRigs) {
      this.disposeRigResources(rig);
    }
    this.summonedRigs.length = 0;
    this.warRigPool.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
