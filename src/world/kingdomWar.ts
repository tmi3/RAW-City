import * as THREE from 'three';
import {
  ActivePromptInfo,
  GuardOrder,
  KingdomWarHudSnapshot,
  KingdomWarPhase,
  KingdomWarSaveState,
  ShadowRank,
  ShopType,
  WarBossHudEntry,
  WarBossId,
  WarMonsterType,
} from '../types/game';
import {
  WAR_DARKNESS_BLADE_ID,
  WAR_DESTRUCTION_MACE_ID,
  WAR_HUNTER_SCYTHE_ID,
} from './items';
import {
  UPGRADE_TO_S_SHARD_COST,
  MERGE_SHADOW_SHARD_COST,
  SHADOW_RANK_ORDER,
} from './shadows';
import { CombatVfxSystem } from './combatVfx';
import { CollisionWorld } from './physics';
import {
  createDefaultKingdomWarState,
  WAR_COUNTDOWN_DURATION_MS,
} from '../systems/storage';
import { WarArmyModelPool, WarArticulatedRig } from './warArmyModels';

export const COMMANDER_SUMMON_COST = 8000;
export const WAR_BOSS_MAX_HP = 6000; // Strictly 2x Founding Titan HP (3000 * 2)
export const WAR_GUARD_COUNT = 8;
export const WAVE1_MONSTER_COUNTS: Record<WarMonsterType, number> = {
  fast: 20,
  massive: 18,
  ranged: 16,
  armored: 16,
}; // Total = 70
export const WAVE2_MONSTER_COUNTS: Record<WarMonsterType, number> = {
  fast: 26,
  massive: 22,
  ranged: 22,
  armored: 20,
}; // Total = 90 empowered monsters

export interface WarBossSpec {
  id: WarBossId;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  maxHp: number;
  lightDamage: number;
  heavyDamage: number;
  moveSpeed: number;
  rewardCoins: number;
  rewardWeaponId: string;
  extractionChancePct: number;
  accentHex: number;
}

export const WAR_BOSS_SPECS: Record<WarBossId, WarBossSpec> = {
  'war-boss-destruction': {
    id: 'war-boss-destruction',
    nameAr: 'زعيم التدمير — عملاق الحمم الساحق',
    nameEn: 'DESTRUCTION OVERLORD',
    roleAr: 'يحطم مباني المملكة ودفاعاتها بمطرقته البركانية',
    maxHp: WAR_BOSS_MAX_HP,
    lightDamage: 88, // 2x Founding light (~44)
    heavyDamage: 132, // 2x Founding heavy (~65)
    moveSpeed: 5.0,
    rewardCoins: 4000,
    rewardWeaponId: WAR_DESTRUCTION_MACE_ID,
    extractionChancePct: 100,
    accentHex: 0xff5a1f,
  },
  'war-boss-hunter': {
    id: 'war-boss-hunter',
    nameAr: 'زعيم الصياد — شبح المناجل القرمزية',
    nameEn: 'CRIMSON HUNTER',
    roleAr: 'يطارد اللاعب والحراس بسرعة خاطفة ومناجل مزدوجة',
    maxHp: WAR_BOSS_MAX_HP,
    lightDamage: 78,
    heavyDamage: 124,
    moveSpeed: 8.6,
    rewardCoins: 5000,
    rewardWeaponId: WAR_HUNTER_SCYTHE_ID,
    extractionChancePct: 70,
    accentHex: 0xf43f5e,
  },
  'war-boss-darkness': {
    id: 'war-boss-darkness',
    nameAr: 'زعيم الظلام — ملك الهاوية البنفسجية',
    nameEn: 'SOVEREIGN OF DARKNESS',
    roleAr: 'يطلق أعمدة الظلام وصواعق الفراغ على الجيش والقلعة',
    maxHp: WAR_BOSS_MAX_HP,
    lightDamage: 80,
    heavyDamage: 128,
    moveSpeed: 5.8,
    rewardCoins: 6500,
    rewardWeaponId: WAR_DARKNESS_BLADE_ID,
    extractionChancePct: 50,
    accentHex: 0xa855f7,
  },
};

export interface KingdomStructureAnchor {
  id: string;
  nameAr: string;
  pos: THREE.Vector3;
  radius: number;
}

export const PLAYER_SPAWN_SANCTUARY = {
  x: 0,
  z: 16,
  radius: 13.5,
} as const;

export const KINGDOM_STRUCTURE_ANCHORS: KingdomStructureAnchor[] = [
  { id: 'struct-gate', nameAr: 'بوابة باب السلام المركزية', pos: new THREE.Vector3(0, 0, -10), radius: 5.2 },
  { id: 'struct-upgrade', nameAr: 'ورشة الصقل والتطوير', pos: new THREE.Vector3(21, 0, -8), radius: 4.5 },
  { id: 'struct-mosque', nameAr: 'جامع النور الكبير', pos: new THREE.Vector3(36, 0, 10), radius: 6.5 },
  { id: 'struct-souq', nameAr: 'سوق الحرير التراثي', pos: new THREE.Vector3(-34, 0, 14), radius: 5.2 },
  { id: 'struct-market', nameAr: 'خان العاصي', pos: new THREE.Vector3(-22, 0, -40), radius: 4.8 },
  { id: 'struct-cafe', nameAr: 'مقهى الشام', pos: new THREE.Vector3(-22, 0, -19), radius: 4.5 },
  { id: 'struct-gallery', nameAr: 'دار الفنون', pos: new THREE.Vector3(18, 0, -19), radius: 4.5 },
];

export const OCCUPIED_DISTRICT_CONFIG: Array<{
  id: string;
  nameAr: string;
  centerX: number;
  centerZ: number;
  blockedShops: ShopType[];
}> = [
  {
    id: 'modern-boulevard',
    nameAr: 'جادة الجلاء الحديثة',
    centerX: 4,
    centerZ: -40,
    blockedShops: ['market'],
  },
  {
    id: 'bab-al-salam',
    nameAr: 'باب السلام وساحة الياسمين',
    centerX: 0,
    centerZ: 8,
    blockedShops: ['food', 'hoodie', 'upgrade'],
  },
  {
    id: 'souq-al-harir',
    nameAr: 'سوق الحرير وخان الجمرك',
    centerX: -36,
    centerZ: 14,
    blockedShops: ['clothing'],
  },
  {
    id: 'old-damascus',
    nameAr: 'حارات دمشق القديمة',
    centerX: 10,
    centerZ: 45,
    blockedShops: [],
  },
];

interface WarMonsterActor {
  id: string;
  type: WarMonsterType;
  districtId?: string;
  rig: WarArticulatedRig;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  damage: number;
  moveSpeed: number;
  armorReduction: number; // e.g., 0.48 for armored
  attackRange: number;
  attackCooldown: number;
  swingTimer: number;
  hitFlashTimer: number;
  targetStructureIdx: number;
  laneX: number;
  phaseOffset: number;
  alive: boolean;
  cachedTargetX: number;
  cachedTargetZ: number;
  cachedTargetKind: 'lane' | 'building' | 'citizen' | 'friendly';
  retargetTimer: number;
  lastGroundX: number;
  lastGroundZ: number;
}

interface WarBossActor {
  spec: WarBossSpec;
  rig: WarArticulatedRig;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  skillCooldown: number;
  swingTimer: number;
  telegraphTimer: number;
  telegraphKind: 'none' | 'lava-smash' | 'crimson-dash' | 'dark-pillar';
  telegraphPos: THREE.Vector3;
  telegraphMesh: THREE.Mesh;
  hitFlashTimer: number;
  targetStructureIdx: number;
  phaseOffset: number;
  alive: boolean;
  districtId?: string;
}

interface WarGuardActor {
  id: string;
  index: number;
  rig: WarArticulatedRig;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  damage: number;
  attackCooldown: number;
  swingTimer: number;
  respawnTimer: number;
  phaseOffset: number;
}

interface WarCommanderActor {
  rig: WarArticulatedRig;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  attackCooldown: number;
  skillCooldown: number;
  warCryCooldown: number;
  warCryBuffTimer: number;
  swingTimer: number;
  respawnTimer: number;
  phaseOffset: number;
}

interface WarProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  fromEnemy: boolean;
  life: number;
  active: boolean;
}

interface WarBossRemnant {
  bossId: WarBossId;
  pos: THREE.Vector3;
  group: THREE.Group;
  ring: THREE.Mesh;
  core: THREE.Mesh;
  chancePct: number;
}

interface RebuildBeacon {
  id: string;
  labelAr: string;
  pos: THREE.Vector3;
  repaired: boolean;
  group: THREE.Group;
  ring: THREE.Mesh;
}

export interface WarSimulationCallbacks {
  physics: CollisionWorld;
  combatVfx: CombatVfxSystem;
  playerPos: THREE.Vector3;
  playerRotY: number;
  inBossArena: boolean;
  onPlayerDamaged: (damage: number, reasonAr: string, knockDir: THREE.Vector3) => void;
  onFloatingDamage: (
    pos: THREE.Vector3,
    damage: number,
    labelAr: string,
    kind: 'normal' | 'combo' | 'special',
  ) => void;
  onGrantBossReward: (bossId: WarBossId, coins: number, weaponId: string, nameAr: string) => void;
  onApplyDefeatPenalty: (wave: 1 | 2) => { coinsLost: number; shardsLost: number };
  onGrantWarVictoryBonus: (wave: 1 | 2 | 'liberation', coins: number, shards: number) => void;
  onExtractBossShadow: (bossId: WarBossId, success: boolean, chancePct: number, nameAr: string) => void;
  onWarHornSound?: () => void;
  onDistantArmyAmbience?: () => void;
  onBossSkillSound?: (bossId: WarBossId) => void;
  onCommanderSkillSound?: () => void;
  onRebuildSound?: () => void;
  findNearestCitizen?: (origin: THREE.Vector3, maxRange: number) => THREE.Vector3 | null;
  onAttackCitizen?: (
    attackerPos: THREE.Vector3,
    range: number,
    damage: number,
  ) => { hit: boolean; hitPos: THREE.Vector3 | null; appliedDamage: number };
  onToast?: (msgAr: string) => void;
  onStateDirty: () => void;
}

const _tmpVec = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _dummyMatrix = new THREE.Matrix4();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3(1, 1, 1);

const MAX_CONTACT_SHADOWS = 110;
const PROJECTILE_POOL_SIZE = 36;

export class KingdomWarSystem {
  public readonly root = new THREE.Group();
  private readonly modelPool = new WarArmyModelPool();

  private state: KingdomWarSaveState = createDefaultKingdomWarState();
  private monsters: WarMonsterActor[] = [];
  private bosses: WarBossActor[] = [];
  private guards: WarGuardActor[] = [];
  private commander: WarCommanderActor | null = null;
  private remnants: WarBossRemnant[] = [];
  private rebuildBeacons: RebuildBeacon[] = [];
  private projectiles: WarProjectile[] = [];

  private readonly shadowDiscMesh: THREE.InstancedMesh;
  private readonly shadowDiscGeo: THREE.CircleGeometry;
  private readonly shadowDiscMat: THREE.MeshBasicMaterial;
  private readonly projGeo: THREE.OctahedronGeometry;
  private readonly enemyProjMat: THREE.MeshBasicMaterial;
  private readonly bossProjMat: THREE.MeshBasicMaterial;
  private readonly remnantGeo: THREE.OctahedronGeometry;
  private readonly remnantRingGeo: THREE.RingGeometry;
  private readonly remnantMat: THREE.MeshBasicMaterial;
  private readonly rebuildMat: THREE.MeshBasicMaterial;
  private readonly telegraphRingGeo: THREE.RingGeometry;
  private readonly telegraphMat: THREE.MeshBasicMaterial;

  private elapsed = 0;
  private animFrameTick = 0;
  private ambienceTimer = 8;
  private activeBannerTimer = 0;
  private resultBannerTimer = 0;
  private warResultBannerAr: string | null = null;
  private activeBannerAr: string | null = null;
  private spawnSequenceSeed = 1;
  private autoRearmTimer: number | null = null;

  constructor() {
    this.shadowDiscGeo = new THREE.CircleGeometry(0.68, 12);
    this.shadowDiscGeo.rotateX(-Math.PI / 2);
    this.shadowDiscMat = new THREE.MeshBasicMaterial({
      color: 0x050508,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.shadowDiscMesh = new THREE.InstancedMesh(
      this.shadowDiscGeo,
      this.shadowDiscMat,
      MAX_CONTACT_SHADOWS,
    );
    this.shadowDiscMesh.count = 0;
    this.shadowDiscMesh.frustumCulled = false;
    this.root.add(this.shadowDiscMesh);

    this.projGeo = new THREE.OctahedronGeometry(0.24, 0);
    this.enemyProjMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
    this.bossProjMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
    for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
      const mesh = new THREE.Mesh(this.projGeo, this.enemyProjMat);
      mesh.visible = false;
      this.root.add(mesh);
      this.projectiles.push({
        mesh,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        damage: 20,
        fromEnemy: true,
        life: 0,
        active: false,
      });
    }

    this.remnantGeo = new THREE.OctahedronGeometry(0.42, 0);
    this.remnantRingGeo = new THREE.RingGeometry(0.9, 1.35, 24);
    this.remnantRingGeo.rotateX(-Math.PI / 2);
    this.remnantMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.rebuildMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });

    this.telegraphRingGeo = new THREE.RingGeometry(0.2, 1.0, 28);
    this.telegraphRingGeo.rotateX(-Math.PI / 2);
    this.telegraphMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
  }

  public loadState(saved: KingdomWarSaveState | undefined, nowEpochMs = Date.now()): void {
    this.clearDynamicEntities();
    this.state = saved ? {
      ...createDefaultKingdomWarState(nowEpochMs),
      ...saved,
      defeatedBossIds: [...(saved.defeatedBossIds ?? [])],
      bossRewardClaimedIds: [...(saved.bossRewardClaimedIds ?? [])],
      bossExtractionAttemptedIds: [...(saved.bossExtractionAttemptedIds ?? [])],
      occupiedDistrictsCleared: [...(saved.occupiedDistrictsCleared ?? [])],
    } : createDefaultKingdomWarState(nowEpochMs);

    this.spawnGuards();
    if (this.state.commanderSummoned) {
      this.spawnCommanderActor();
    }

    this.autoRearmTimer = null;

    if (this.state.phase === 'countdown') {
      if (this.state.attackStartAtEpochMs - nowEpochMs > WAR_COUNTDOWN_DURATION_MS) {
        this.state.attackStartAtEpochMs = nowEpochMs + WAR_COUNTDOWN_DURATION_MS;
      }
      const rem = this.state.attackStartAtEpochMs - nowEpochMs;
      if (rem <= 0) {
        this.beginAttackWave(this.state.wave, false);
      } else {
        this.spawnStagedArmy(this.state.wave);
      }
    } else if (this.state.phase === 'attack_active') {
      this.beginAttackWave(this.state.wave, true);
    } else if (this.state.phase === 'rebuilding') {
      this.spawnRebuildBeacons();
    } else if (this.state.phase === 'occupied') {
      this.spawnOccupiedGarrisons();
    } else if (this.state.phase === 'victory' || this.state.phase === 'liberated') {
      // Automatically queue the next invasion countdown when loading a completed war save
      if (this.state.phase === 'victory' && this.state.wave === 1) {
        this.state.wave = 2;
      } else {
        this.state.wave = 1;
        this.state.rebuildProgress = 0;
        this.state.occupiedDistrictsCleared = [];
        this.state.warOutcomeProcessedWave = 0;
        this.state.defeatedBossIds = [];
        this.state.bossRewardClaimedIds = [];
      }
      this.state.phase = 'countdown';
      this.state.kingdomIntegrity = 100;
      this.state.attackStartAtEpochMs = nowEpochMs + WAR_COUNTDOWN_DURATION_MS;
      this.spawnStagedArmy(this.state.wave);
    }
  }

  public exportState(): KingdomWarSaveState {
    return {
      ...this.state,
      defeatedBossIds: [...this.state.defeatedBossIds],
      bossRewardClaimedIds: [...this.state.bossRewardClaimedIds],
      bossExtractionAttemptedIds: [...this.state.bossExtractionAttemptedIds],
      occupiedDistrictsCleared: [...this.state.occupiedDistrictsCleared],
    };
  }

  public getPhase(): KingdomWarPhase {
    return this.state.phase;
  }

  public isBlockedShop(shopType: ShopType): { blocked: boolean; districtAr?: string } {
    if (this.state.phase !== 'occupied') return { blocked: false };
    for (const d of OCCUPIED_DISTRICT_CONFIG) {
      if (this.state.occupiedDistrictsCleared.includes(d.id)) continue;
      if (d.blockedShops.includes(shopType)) {
        return { blocked: true, districtAr: d.nameAr };
      }
    }
    return { blocked: false };
  }

  public setGuardOrder(order: GuardOrder): void {
    this.state.guardOrder = order;
    this.activeBannerAr =
      order === 'attack'
        ? 'أمر عسكري: هجوم شامل على جيش الوحوش!'
        : order === 'defend'
          ? 'أمر عسكري: الدفاع عن قلب المملكة والمباني!'
          : order === 'protect_gate'
            ? 'أمر عسكري: حماية بوابة باب السلام المركزية!'
            : 'أمر عسكري: مرافقة وحماية البطل!';
    this.activeBannerTimer = 2.8;
  }

  public getCommanderUpgradeCoinCost(): number {
    return 1200 * Math.max(1, this.state.commanderLevel);
  }

  public getCommanderNextRankShardCost(): { nextRank: ShadowRank | null; shardCost: number } {
    const idx = SHADOW_RANK_ORDER.indexOf(this.state.commanderRank);
    if (idx < 0 || idx >= SHADOW_RANK_ORDER.length - 1) {
      return { nextRank: null, shardCost: 0 };
    }
    const nextRank = SHADOW_RANK_ORDER[idx + 1];
    const shardCost = nextRank === 'S' ? UPGRADE_TO_S_SHARD_COST : MERGE_SHADOW_SHARD_COST;
    return { nextRank, shardCost };
  }

  public getCommanderStats(): { attackPower: number; maxHp: number } {
    const rankIdx = Math.max(5, SHADOW_RANK_ORDER.indexOf(this.state.commanderRank));
    const rankMult = 1 + (rankIdx - 5) * 0.45;
    const lvl = this.state.commanderLevel;
    return {
      attackPower: Math.round((135 + (lvl - 1) * 28) * rankMult),
      maxHp: Math.round((2400 + (lvl - 1) * 320) * rankMult),
    };
  }

  public summonCommander(
    availableCoins: number,
  ): { ok: boolean; coinsSpent: number; messageAr: string } {
    if (this.state.commanderSummoned) {
      return { ok: false, coinsSpent: 0, messageAr: 'قائد الجيش الأسطوري مستدعى بالفعل ويقاتل مع جيشك!' };
    }
    if (availableCoins < COMMANDER_SUMMON_COST) {
      return {
        ok: false,
        coinsSpent: 0,
        messageAr: `تحتاج إلى ${COMMANDER_SUMMON_COST.toLocaleString('en-US')} د.س لاستدعاء قائد الجيش`,
      };
    }
    this.state.commanderSummoned = true;
    this.spawnCommanderActor();
    this.activeBannerAr = 'تم استدعاء قائد الجيش الأسطوري لقيادة حراس المملكة!';
    this.activeBannerTimer = 3.8;
    return {
      ok: true,
      coinsSpent: COMMANDER_SUMMON_COST,
      messageAr: 'انضم قائد الجيش الأسطوري إلى المعركة بقيادتك!',
    };
  }

  public upgradeCommanderLevel(
    availableCoins: number,
  ): { ok: boolean; coinsSpent: number; messageAr: string } {
    if (!this.state.commanderSummoned) {
      return { ok: false, coinsSpent: 0, messageAr: 'استدعِ قائد الجيش أولاً من الغرفة!' };
    }
    if (this.state.commanderLevel >= 10) {
      return { ok: false, coinsSpent: 0, messageAr: 'وصل قائد الجيش إلى أقصى مستوى (+10)!' };
    }
    const cost = this.getCommanderUpgradeCoinCost();
    if (availableCoins < cost) {
      return {
        ok: false,
        coinsSpent: 0,
        messageAr: `تحتاج إلى ${cost.toLocaleString('en-US')} د.س لتطوير مستوى قائد الجيش`,
      };
    }
    this.state.commanderLevel += 1;
    const stats = this.getCommanderStats();
    if (this.commander) {
      this.commander.maxHp = stats.maxHp;
      this.commander.hp = stats.maxHp;
    }
    return {
      ok: true,
      coinsSpent: cost,
      messageAr: `ارتقى قائد الجيش إلى المستوى +${this.state.commanderLevel} (هجوم ${stats.attackPower})!`,
    };
  }

  public evolveCommanderRank(
    availableShards: number,
  ): { ok: boolean; shardsSpent: number; messageAr: string } {
    if (!this.state.commanderSummoned) {
      return { ok: false, shardsSpent: 0, messageAr: 'استدعِ قائد الجيش أولاً من الغرفة!' };
    }
    const { nextRank, shardCost } = this.getCommanderNextRankShardCost();
    if (!nextRank) {
      return { ok: false, shardsSpent: 0, messageAr: 'وصل قائد الجيش إلى أعلى رتبة أسطورية (SSS)!' };
    }
    if (availableShards < shardCost) {
      return {
        ok: false,
        shardsSpent: 0,
        messageAr: `تحتاج إلى ${shardCost} من شظايا الظلال لترقية رتبة القائد إلى ${nextRank}`,
      };
    }
    this.state.commanderRank = nextRank;
    const stats = this.getCommanderStats();
    if (this.commander) {
      this.commander.maxHp = stats.maxHp;
      this.commander.hp = stats.maxHp;
      this.commander.rig.root.scale.setScalar(1 + Math.max(0, SHADOW_RANK_ORDER.indexOf(nextRank) - 5) * 0.1);
    }
    return {
      ok: true,
      shardsSpent: shardCost,
      messageAr: `تطورت رتبة قائد الجيش إلى ${nextRank}!`,
    };
  }

  private clearDynamicEntities(): void {
    for (const m of this.monsters) this.root.remove(m.rig.root);
    this.monsters.length = 0;

    for (const b of this.bosses) {
      this.root.remove(b.rig.root);
      this.root.remove(b.telegraphMesh);
    }
    this.bosses.length = 0;

    for (const g of this.guards) this.root.remove(g.rig.root);
    this.guards.length = 0;

    if (this.commander) {
      this.root.remove(this.commander.rig.root);
      this.commander = null;
    }

    for (const r of this.remnants) this.root.remove(r.group);
    this.remnants.length = 0;

    for (const rb of this.rebuildBeacons) this.root.remove(rb.group);
    this.rebuildBeacons.length = 0;

    for (const p of this.projectiles) {
      p.active = false;
      p.mesh.visible = false;
    }
    this.shadowDiscMesh.count = 0;
  }

  private clearWaveEnemiesOnly(): void {
    for (const m of this.monsters) this.root.remove(m.rig.root);
    this.monsters.length = 0;
    for (const b of this.bosses) {
      this.root.remove(b.rig.root);
      this.root.remove(b.telegraphMesh);
    }
    this.bosses.length = 0;
    for (const p of this.projectiles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  private spawnGuards(): void {
    for (let i = 0; i < WAR_GUARD_COUNT; i++) {
      const rig = this.modelPool.createRoyalGuardRig();
      // Stage guards forward at Bab al-Salam Gate defense line (never clustering on player spawn at z=16)
      const col = i - (WAR_GUARD_COUNT - 1) * 0.5;
      const x = col * 2.5;
      const z = -12 - (i % 2) * 3.0;
      rig.root.position.set(x, 0, z);
      this.root.add(rig.root);
      this.guards.push({
        id: `royal-guard-${i + 1}`,
        index: i,
        rig,
        pos: new THREE.Vector3(x, 0, z),
        yaw: Math.PI,
        hp: 560,
        maxHp: 560,
        damage: 60,
        attackCooldown: 0.25 * (i % 3),
        swingTimer: 0,
        respawnTimer: 0,
        phaseOffset: i * 0.77,
      });
    }
  }

  private spawnCommanderActor(): void {
    if (this.commander) return;
    const rig = this.modelPool.createShadowCommanderRig();
    const rankScale = 1 + Math.max(0, SHADOW_RANK_ORDER.indexOf(this.state.commanderRank) - 5) * 0.1;
    rig.root.scale.setScalar(rankScale);
    const pos = new THREE.Vector3(0, 0, 2);
    rig.root.position.copy(pos);
    this.root.add(rig.root);
    const stats = this.getCommanderStats();
    this.commander = {
      rig,
      pos,
      yaw: Math.PI,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      attackCooldown: 0.25,
      skillCooldown: 4.5,
      warCryCooldown: 9.0,
      warCryBuffTimer: 0,
      swingTimer: 0,
      respawnTimer: 0,
      phaseOffset: 0.4,
    };
  }

  private createMonsterActor(
    type: WarMonsterType,
    x: number,
    z: number,
    wave: 1 | 2,
    districtId?: string,
    laneX?: number,
  ): WarMonsterActor {
    const rig = this.modelPool.createWarMonsterRig(type);
    const hpBoost = wave === 2 ? 1.45 : 1.0;
    const dmgBoost = wave === 2 ? 1.3 : 1.0;
    const baseStats =
      type === 'fast'
        ? { hp: 250, dmg: 26, spd: 7.4, armor: 0, range: 2.1 }
        : type === 'massive'
          ? { hp: 620, dmg: 44, spd: 4.2, armor: 0.12, range: 3.1 }
          : type === 'ranged'
            ? { hp: 300, dmg: 28, spd: 3.9, armor: 0, range: 15.5 }
            : { hp: 500, dmg: 34, spd: 4.1, armor: 0.48, range: 2.35 };

    const maxHp = Math.round(baseStats.hp * hpBoost);
    const damage = Math.round(baseStats.dmg * dmgBoost);
    rig.root.position.set(x, 0, z);
    this.root.add(rig.root);

    const assignedLane =
      laneX !== undefined
        ? laneX
        : x < -12
          ? -22
          : x > 12
            ? 22
            : 0;

    return {
      id: `war-mob-${this.spawnSequenceSeed++}`,
      type,
      districtId,
      rig,
      pos: new THREE.Vector3(x, 0, z),
      yaw: 0,
      hp: maxHp,
      maxHp,
      damage,
      moveSpeed: baseStats.spd,
      armorReduction: baseStats.armor,
      attackRange: baseStats.range,
      attackCooldown: 0.4 + Math.random() * 0.7,
      swingTimer: 0,
      hitFlashTimer: 0,
      targetStructureIdx: Math.floor(Math.random() * KINGDOM_STRUCTURE_ANCHORS.length),
      laneX: assignedLane,
      phaseOffset: Math.random() * Math.PI * 2,
      alive: true,
      cachedTargetX: assignedLane,
      cachedTargetZ: -18,
      cachedTargetKind: 'lane',
      retargetTimer: Math.random() * 0.25,
      lastGroundX: x,
      lastGroundZ: z,
    };
  }

  private createBossActor(bossId: WarBossId, x: number, z: number, districtId?: string): WarBossActor {
    const spec = WAR_BOSS_SPECS[bossId];
    const rig = this.modelPool.createWarBossRig(bossId, false);
    rig.root.position.set(x, 0, z);
    this.root.add(rig.root);
    const telegraphMesh = new THREE.Mesh(this.telegraphRingGeo, this.telegraphMat);
    telegraphMesh.visible = false;
    this.root.add(telegraphMesh);
    return {
      spec,
      rig,
      pos: new THREE.Vector3(x, 0, z),
      yaw: 0,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      attackCooldown: 1.0,
      skillCooldown: 4.5 + Math.random() * 2.5,
      swingTimer: 0,
      telegraphTimer: 0,
      telegraphKind: 'none',
      telegraphPos: new THREE.Vector3(),
      telegraphMesh,
      hitFlashTimer: 0,
      targetStructureIdx: 0,
      phaseOffset: Math.random() * Math.PI * 2,
      alive: true,
      districtId,
    };
  }

  private spawnStagedArmy(wave: 1 | 2): void {
    this.clearWaveEnemiesOnly();
    const counts = wave === 2 ? WAVE2_MONSTER_COUNTS : WAVE1_MONSTER_COUNTS;

    // Organized tactical echelons along 3 northern assault lanes (West -22, Center 0, East +22)
    // Echelon 1: Armored Shield Vanguard (front line z = -65)
    for (let i = 0; i < counts.armored; i++) {
      const laneIdx = i % 3;
      const laneCenter = laneIdx === 0 ? -24 : laneIdx === 1 ? 0 : 24;
      const withinLane = Math.floor(i / 3);
      const x = laneCenter + ((withinLane % 4) - 1.5) * 3.1;
      const z = -65 - Math.floor(withinLane / 4) * 2.8;
      this.monsters.push(this.createMonsterActor('armored', x, z, wave, undefined, laneCenter));
    }

    // Echelon 2: Massive Siege Ogres (second line z = -70)
    for (let i = 0; i < counts.massive; i++) {
      const laneIdx = i % 3;
      const laneCenter = laneIdx === 0 ? -24 : laneIdx === 1 ? 0 : 24;
      const withinLane = Math.floor(i / 3);
      const x = laneCenter + ((withinLane % 3) - 1) * 4.2;
      const z = -70 - Math.floor(withinLane / 3) * 3.4;
      this.monsters.push(this.createMonsterActor('massive', x, z, wave, undefined, laneCenter));
    }

    // Echelon 3: Fast Flanking Raiders (left & right wings z = -72)
    for (let i = 0; i < counts.fast; i++) {
      const isLeft = i % 2 === 0;
      const idxInWing = Math.floor(i / 2);
      const laneCenter = isLeft ? -26 : 26;
      const x = (isLeft ? -1 : 1) * (15 + (idxInWing % 5) * 5.2);
      const z = -72 - Math.floor(idxInWing / 5) * 2.8;
      this.monsters.push(this.createMonsterActor('fast', x, z, wave, undefined, laneCenter));
    }

    // Echelon 4: Ranged Void Warlocks (artillery backline z = -77)
    for (let i = 0; i < counts.ranged; i++) {
      const laneIdx = i % 3;
      const laneCenter = laneIdx === 0 ? -22 : laneIdx === 1 ? 0 : 22;
      const withinLane = Math.floor(i / 3);
      const x = laneCenter + ((withinLane % 4) - 1.5) * 3.5;
      const z = -77 - Math.floor(withinLane / 4) * 2.9;
      this.monsters.push(this.createMonsterActor('ranged', x, z, wave, undefined, laneCenter));
    }

    const livingBossIds = (['war-boss-destruction', 'war-boss-hunter', 'war-boss-darkness'] as WarBossId[])
      .filter((bid) => !this.state.defeatedBossIds.includes(bid));
    livingBossIds.forEach((bid) => {
      const bx =
        bid === 'war-boss-hunter' ? -15 : bid === 'war-boss-darkness' ? 15 : 0;
      this.bosses.push(this.createBossActor(bid, bx, -68));
    });
  }

  private beginAttackWave(wave: 1 | 2, freshSpawn: boolean): void {
    this.state.phase = 'attack_active';
    this.state.wave = wave;
    if (freshSpawn || this.monsters.length === 0) {
      this.spawnStagedArmy(wave);
    }
    this.activeBannerAr =
      wave === 2
        ? 'الموجة الثانية بدأت! الجيش الأقوى يقتحم المملكة الآن!'
        : 'بدأ الهجوم الأول على المملكة! 70 وحشاً والزعماء الثلاثة يقتحمون المدينة!';
    this.activeBannerTimer = 5.5;
  }

  public triggerAttackNow(cb: WarSimulationCallbacks, forceNewWave = false): boolean {
    this.autoRearmTimer = null;
    if ((this.state.phase === 'attack_active' || this.state.phase === 'occupied') && !forceNewWave) {
      const anyAlive = this.monsters.some((m) => m.alive) || this.bosses.some((b) => b.alive);
      if (anyAlive) {
        cb.onToast?.('الهجوم جارٍ بالفعل في أنحاء المملكة!');
        return false;
      }
    }

    if (this.state.phase === 'countdown') {
      this.state.attackStartAtEpochMs = Date.now();
      this.beginAttackWave(this.state.wave, this.monsters.length === 0);
      cb.onWarHornSound?.();
      cb.onToast?.(`انطلق الهجوم ${this.state.wave === 2 ? 'الثاني' : 'الأول'} على المملكة الآن!`);
      cb.onStateDirty();
      return true;
    }

    if (this.state.phase === 'rebuilding') {
      for (const rb of this.rebuildBeacons) {
        rb.repaired = true;
        rb.group.visible = false;
      }
      this.state.rebuildProgress = 100;
      this.state.kingdomIntegrity = 100;
      this.state.warOutcomeProcessedWave = 1;
      this.beginAttackWave(2, true);
      cb.onWarHornSound?.();
      cb.onToast?.('بدأت الموجة الثانية على المملكة فوراً!');
      cb.onStateDirty();
      return true;
    }

    if (this.state.phase === 'victory' && this.state.wave === 1) {
      this.state.kingdomIntegrity = 100;
      this.state.warOutcomeProcessedWave = 1;
      this.beginAttackWave(2, true);
      cb.onWarHornSound?.();
      cb.onToast?.('بدأت الموجة الثانية على المملكة الآن!');
      cb.onStateDirty();
      return true;
    }

    // Start a fresh Wave 1 invasion after Wave 2 victory or full liberation
    this.state.wave = 1;
    this.state.kingdomIntegrity = 100;
    this.state.rebuildProgress = 0;
    this.state.occupiedDistrictsCleared = [];
    this.state.warOutcomeProcessedWave = 0;
    this.state.defeatedBossIds = [];
    this.state.bossRewardClaimedIds = [];
    this.beginAttackWave(1, true);
    cb.onWarHornSound?.();
    cb.onToast?.('بدأ هجوم جديد على المملكة! استعد للدفاع!');
    cb.onStateDirty();
    return true;
  }

  private spawnRebuildBeacons(): void {
    for (const rb of this.rebuildBeacons) this.root.remove(rb.group);
    this.rebuildBeacons.length = 0;
    const spots = KINGDOM_STRUCTURE_ANCHORS.slice(0, 4);
    spots.forEach((s, idx) => {
      const done = idx < Math.floor(this.state.rebuildProgress / 25);
      const group = new THREE.Group();
      group.position.set(s.pos.x, 0.08, s.pos.z + 3.8);
      const ring = new THREE.Mesh(this.remnantRingGeo, this.rebuildMat);
      ring.scale.setScalar(1.3);
      group.add(ring);
      const pillar = new THREE.Mesh(this.remnantGeo, this.rebuildMat);
      pillar.position.y = 1.1;
      group.add(pillar);
      group.visible = !done;
      this.root.add(group);
      this.rebuildBeacons.push({
        id: `rebuild-${s.id}`,
        labelAr: `إصلاح وترميم ${s.nameAr}`,
        pos: new THREE.Vector3(s.pos.x, 0, s.pos.z + 3.8),
        repaired: done,
        group,
        ring,
      });
    });
  }

  private spawnOccupiedGarrisons(): void {
    this.clearWaveEnemiesOnly();
    const survivingBosses = (['war-boss-destruction', 'war-boss-hunter', 'war-boss-darkness'] as WarBossId[])
      .filter((bid) => !this.state.defeatedBossIds.includes(bid));

    let bossCursor = 0;
    for (const dist of OCCUPIED_DISTRICT_CONFIG) {
      if (this.state.occupiedDistrictsCleared.includes(dist.id)) continue;
      const garrisonTypes: WarMonsterType[] = [
        'armored',
        'armored',
        'fast',
        'fast',
        'massive',
        'massive',
        'ranged',
        'ranged',
      ];
      garrisonTypes.forEach((t, idx) => {
        const ang = (idx / garrisonTypes.length) * Math.PI * 2;
        const x = dist.centerX + Math.cos(ang) * 7.5;
        const z = dist.centerZ + Math.sin(ang) * 7.5;
        this.monsters.push(this.createMonsterActor(t, x, z, 2, dist.id));
      });
      if (bossCursor < survivingBosses.length) {
        this.bosses.push(
          this.createBossActor(survivingBosses[bossCursor++], dist.centerX, dist.centerZ - 4, dist.id),
        );
      }
    }
  }

  public contributeRebuild(playerPos: THREE.Vector3, cb: WarSimulationCallbacks): boolean {
    if (this.state.phase !== 'rebuilding') return false;
    for (const rb of this.rebuildBeacons) {
      if (rb.repaired) continue;
      if (Math.hypot(playerPos.x - rb.pos.x, playerPos.z - rb.pos.z) <= 5.2) {
        rb.repaired = true;
        rb.group.visible = false;
        this.state.rebuildProgress = Math.min(100, this.state.rebuildProgress + 25);
        cb.combatVfx.spawnShadowExtractBurst(rb.pos, true, false);
        cb.onRebuildSound?.();

        if (this.state.rebuildProgress >= 100) {
          this.state.kingdomIntegrity = 100;
          this.state.wave = 2;
          this.state.phase = 'countdown';
          this.state.attackStartAtEpochMs = Date.now() + WAR_COUNTDOWN_DURATION_MS;
          this.state.warningBroadcastedWave = 2;
          this.spawnStagedArmy(2);
          this.activeBannerAr =
            'اكتمل إعمار المملكة بنسبة 100%! تحذير: الموجة الثانية الأقوى قادمة خلال لحظات!';
          this.activeBannerTimer = 5.5;
          cb.onWarHornSound?.();
          cb.onToast?.('تم إعمار المملكة! استعد للموجة الثانية فوراً');
        } else {
          cb.onToast?.(`تم الترميم (${this.state.rebuildProgress}%) — أكمل بقية النقاط المتضررة`);
        }
        cb.onStateDirty();
        return true;
      }
    }
    return false;
  }

  public getNearestPrompt(playerPos: THREE.Vector3): ActivePromptInfo | null {
    // 1. Check Boss Extraction Remnant first
    for (const rem of this.remnants) {
      if (Math.hypot(playerPos.x - rem.pos.x, playerPos.z - rem.pos.z) <= 6.2) {
        const spec = WAR_BOSS_SPECS[rem.bossId];
        return {
          id: `war-extract-${rem.bossId}`,
          kind: 'war_commander',
          labelAr: `اضغط F · استخراج ظل ${spec.nameAr} (${rem.chancePct}% · محاولة واحدة)`,
          sublabelAr: 'ظل زعيم حرب أسطوري',
        };
      }
    }

    // 2. Check Rebuild beacons
    if (this.state.phase === 'rebuilding') {
      for (const rb of this.rebuildBeacons) {
        if (rb.repaired) continue;
        if (Math.hypot(playerPos.x - rb.pos.x, playerPos.z - rb.pos.z) <= 5.2) {
          return {
            id: rb.id,
            kind: 'war_rebuild',
            labelAr: `اضغط F · ${rb.labelAr} (+25% إعمار)`,
            sublabelAr: `التقدم الحالي: ${this.state.rebuildProgress}%`,
          };
        }
      }
    }
    return null;
  }

  public attemptExtractNearestBossRemnant(
    playerPos: THREE.Vector3,
    cb: WarSimulationCallbacks,
  ): boolean {
    for (let i = 0; i < this.remnants.length; i++) {
      const rem = this.remnants[i];
      if (Math.hypot(playerPos.x - rem.pos.x, playerPos.z - rem.pos.z) <= 6.2) {
        const spec = WAR_BOSS_SPECS[rem.bossId];
        this.root.remove(rem.group);
        this.remnants.splice(i, 1);

        if (this.state.bossExtractionAttemptedIds.includes(rem.bossId)) {
          cb.onToast?.('تمت محاولة استخراج ظل هذا الزعيم مسبقاً في هذه الحرب');
          return true;
        }
        this.state.bossExtractionAttemptedIds.push(rem.bossId);

        const success = rem.chancePct >= 100 || Math.random() * 100 <= rem.chancePct;
        cb.combatVfx.spawnShadowExtractBurst(rem.pos, success, true);
        cb.onExtractBossShadow(rem.bossId, success, rem.chancePct, spec.nameAr);
        cb.onStateDirty();
        return true;
      }
    }
    return false;
  }

  public getNearestCombatTarget(origin: THREE.Vector3, maxRange: number): THREE.Vector3 | null {
    if (this.state.phase !== 'attack_active' && this.state.phase !== 'occupied') return null;
    let bestPos: THREE.Vector3 | null = null;
    let bestDist = maxRange;

    for (const b of this.bosses) {
      if (!b.alive) continue;
      const d = Math.hypot(b.pos.x - origin.x, b.pos.z - origin.z);
      if (d < bestDist) {
        bestDist = d;
        bestPos = b.pos;
      }
    }
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const d = Math.hypot(m.pos.x - origin.x, m.pos.z - origin.z);
      if (d < bestDist) {
        bestDist = d;
        bestPos = m.pos;
      }
    }
    return bestPos;
  }

  /**
   * Bodyguard target selector for Shadows: strongly prioritizes invaders threatening the character first.
   */
  public getPriorityCombatTarget(
    playerPos: THREE.Vector3,
    origin: THREE.Vector3,
    maxRange: number,
  ): THREE.Vector3 | null {
    if (this.state.phase !== 'attack_active' && this.state.phase !== 'occupied') return null;

    let threatPos: THREE.Vector3 | null = null;
    let bestThreatDist = 18.0;

    for (const b of this.bosses) {
      if (!b.alive) continue;
      const dp = Math.hypot(b.pos.x - playerPos.x, b.pos.z - playerPos.z);
      const doDist = Math.hypot(b.pos.x - origin.x, b.pos.z - origin.z);
      if (dp < bestThreatDist && doDist <= maxRange + 8) {
        bestThreatDist = dp;
        threatPos = b.pos;
      }
    }
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const dp = Math.hypot(m.pos.x - playerPos.x, m.pos.z - playerPos.z);
      const doDist = Math.hypot(m.pos.x - origin.x, m.pos.z - origin.z);
      if (dp < bestThreatDist && doDist <= maxRange + 8) {
        bestThreatDist = dp;
        threatPos = m.pos;
      }
    }
    if (threatPos) return threatPos;

    return this.getNearestCombatTarget(origin, maxRange);
  }

  public applyPlayerOrShadowAoE(
    origin: THREE.Vector3,
    range: number,
    rawDamage: number,
    attackerPos: THREE.Vector3,
    isShadowOrSpecial: boolean,
    labelAr: string,
    cb: WarSimulationCallbacks,
    maxTargets = 8,
  ): { hitsApplied: number; totalDamage: number } {
    if (this.state.phase !== 'attack_active' && this.state.phase !== 'occupied') {
      return { hitsApplied: 0, totalDamage: 0 };
    }

    let hitsApplied = 0;
    let totalDamage = 0;

    for (const b of this.bosses) {
      if (!b.alive || hitsApplied >= maxTargets) continue;
      const dist = Math.hypot(b.pos.x - origin.x, b.pos.z - origin.z);
      if (dist <= range + 1.8) {
        const dmg = Math.max(10, Math.round(rawDamage));
        b.hp = Math.max(0, b.hp - dmg);
        b.hitFlashTimer = 0.16;
        hitsApplied += 1;
        totalDamage += dmg;
        cb.combatVfx.spawnHitSparks(b.pos, isShadowOrSpecial ? 'special' : 'combo', b.spec.accentHex);
        cb.onFloatingDamage(b.pos, dmg, labelAr, isShadowOrSpecial ? 'special' : 'normal');
        if (b.hp <= 0) {
          this.handleBossDefeated(b, cb);
        }
      }
    }

    for (const m of this.monsters) {
      if (!m.alive || hitsApplied >= maxTargets) continue;
      const dist = Math.hypot(m.pos.x - origin.x, m.pos.z - origin.z);
      const mobRadius = m.type === 'massive' ? 1.45 : 0.95;
      if (dist <= range + mobRadius) {
        const dmg = Math.max(8, Math.round(rawDamage * (1 - m.armorReduction)));
        m.hp = Math.max(0, m.hp - dmg);
        m.hitFlashTimer = 0.14;
        // Minor knockback away from attacker
        const kdx = m.pos.x - attackerPos.x;
        const kdz = m.pos.z - attackerPos.z;
        const kl = Math.max(0.1, Math.hypot(kdx, kdz));
        m.pos.x += (kdx / kl) * 0.45;
        m.pos.z += (kdz / kl) * 0.45;

        hitsApplied += 1;
        totalDamage += dmg;
        cb.combatVfx.spawnHitSparks(m.pos, isShadowOrSpecial ? 'combo' : 'normal', 0xf97316);
        cb.onFloatingDamage(m.pos, dmg, labelAr, isShadowOrSpecial ? 'combo' : 'normal');
        if (m.hp <= 0) {
          this.handleMonsterDefeated(m, cb);
        }
      }
    }

    return { hitsApplied, totalDamage };
  }

  private handleMonsterDefeated(m: WarMonsterActor, cb: WarSimulationCallbacks): void {
    m.alive = false;
    m.rig.root.visible = false;
    cb.combatVfx.spawnDefeatPuff(m.pos);

    if (this.state.phase === 'occupied' && m.districtId) {
      this.checkOccupiedDistrictCleared(m.districtId, cb);
    }
  }

  private handleBossDefeated(b: WarBossActor, cb: WarSimulationCallbacks): void {
    b.alive = false;
    b.rig.root.visible = false;
    b.telegraphTimer = 0;
    b.telegraphMesh.visible = false;
    cb.combatVfx.spawnShadowExtractBurst(b.pos, true, true);

    if (!this.state.defeatedBossIds.includes(b.spec.id)) {
      this.state.defeatedBossIds.push(b.spec.id);
    }

    // Strictly single-grant boss reward
    if (!this.state.bossRewardClaimedIds.includes(b.spec.id)) {
      this.state.bossRewardClaimedIds.push(b.spec.id);
      cb.onGrantBossReward(b.spec.id, b.spec.rewardCoins, b.spec.rewardWeaponId, b.spec.nameAr);
    }

    // Spawn 1-attempt extractable Boss Remnant if not already attempted in this war
    if (!this.state.bossExtractionAttemptedIds.includes(b.spec.id)) {
      const group = new THREE.Group();
      group.position.set(b.pos.x, b.pos.y + 0.08, b.pos.z);
      const ring = new THREE.Mesh(this.remnantRingGeo, this.remnantMat);
      ring.scale.setScalar(1.45);
      const core = new THREE.Mesh(this.remnantGeo, this.remnantMat);
      core.position.y = 1.25;
      group.add(ring, core);
      this.root.add(group);
      this.remnants.push({
        bossId: b.spec.id,
        pos: b.pos.clone(),
        group,
        ring,
        core,
        chancePct: b.spec.extractionChancePct,
      });
    }

    this.activeBannerAr = `تم القضاء على ${b.spec.nameAr}! اقترب واضغط F لاستخراج ظله (${b.spec.extractionChancePct}%)`;
    this.activeBannerTimer = 5.0;

    if (this.state.phase === 'occupied' && b.districtId) {
      this.checkOccupiedDistrictCleared(b.districtId, cb);
    }
    cb.onStateDirty();
  }

  private checkOccupiedDistrictCleared(districtId: string, cb: WarSimulationCallbacks): void {
    const anyLeft =
      this.monsters.some((m) => m.alive && m.districtId === districtId) ||
      this.bosses.some((b) => b.alive && b.districtId === districtId);
    if (!anyLeft && !this.state.occupiedDistrictsCleared.includes(districtId)) {
      this.state.occupiedDistrictsCleared.push(districtId);
      const cfg = OCCUPIED_DISTRICT_CONFIG.find((d) => d.id === districtId);
      cb.onToast?.(`تم تحرير ${cfg?.nameAr ?? districtId}!`);
      if (this.state.occupiedDistrictsCleared.length >= OCCUPIED_DISTRICT_CONFIG.length) {
        this.state.phase = 'liberated';
        this.state.kingdomIntegrity = 100;
        this.autoRearmTimer = 6.0;
        this.warResultBannerAr = 'تم تحرير المملكة بالكامل وعادت المتاجر! موجة جديدة ستبدأ خلال لحظات!';
        this.resultBannerTimer = 6.0;
        cb.onGrantWarVictoryBonus('liberation', 10000, 15);
        cb.onWarHornSound?.();
      }
      cb.onStateDirty();
    }
  }

  private spawnProjectile(
    origin: THREE.Vector3,
    target: THREE.Vector3,
    speed: number,
    damage: number,
    isBoss: boolean,
  ): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.life = 2.6;
    slot.damage = damage;
    slot.fromEnemy = true;
    slot.pos.set(origin.x, origin.y + 1.45, origin.z);
    _tmpDir.subVectors(target, origin);
    _tmpDir.y = 0;
    if (_tmpDir.lengthSq() < 0.01) _tmpDir.set(0, 0, 1);
    _tmpDir.normalize();
    slot.vel.copy(_tmpDir).multiplyScalar(speed);
    slot.mesh.material = isBoss ? this.bossProjMat : this.enemyProjMat;
    slot.mesh.scale.setScalar(isBoss ? 1.8 : 1.0);
    slot.mesh.position.copy(slot.pos);
    slot.mesh.visible = true;
  }

  public step(dt: number, cb: WarSimulationCallbacks, nowEpochMs = Date.now()): void {
    this.elapsed += dt;
    if (this.activeBannerTimer > 0) {
      this.activeBannerTimer = Math.max(0, this.activeBannerTimer - dt);
      if (this.activeBannerTimer === 0) this.activeBannerAr = null;
    }
    if (this.resultBannerTimer > 0) {
      this.resultBannerTimer = Math.max(0, this.resultBannerTimer - dt);
      if (this.resultBannerTimer === 0) this.warResultBannerAr = null;
    }

    // Rotate remnants & rebuild beacons
    for (const r of this.remnants) {
      r.ring.rotation.z += dt * 1.4;
      r.core.rotation.y += dt * 2.2;
      r.core.position.y = 1.2 + Math.sin(this.elapsed * 3.1) * 0.15;
    }
    for (const rb of this.rebuildBeacons) {
      if (rb.repaired) continue;
      rb.ring.rotation.z += dt * 1.5;
    }

    this.animFrameTick = (this.animFrameTick + 1) & 1023;

    // Auto-rearm next invasion after victory or liberation so attacks keep happening
    if (this.state.phase === 'victory' || this.state.phase === 'liberated') {
      if (this.autoRearmTimer === null) {
        this.autoRearmTimer = this.state.phase === 'victory' && this.state.wave === 1 ? 5.0 : 6.0;
      } else {
        this.autoRearmTimer -= dt;
      }
      if (this.autoRearmTimer <= 0) {
        this.autoRearmTimer = null;
        if (this.state.phase === 'victory' && this.state.wave === 1) {
          this.state.wave = 2;
          this.state.phase = 'countdown';
          this.state.kingdomIntegrity = 100;
          this.state.warningBroadcastedWave = 2;
          this.state.attackStartAtEpochMs = nowEpochMs + WAR_COUNTDOWN_DURATION_MS;
          this.spawnStagedArmy(2);
          this.activeBannerAr = 'تحذير: الموجة الثانية الأقوى تحتشد للهجوم الآن!';
          this.activeBannerTimer = 4.5;
          cb.onWarHornSound?.();
          cb.onToast?.('الموجة الثانية تقترب الآن!');
        } else {
          this.state.wave = 1;
          this.state.phase = 'countdown';
          this.state.kingdomIntegrity = 100;
          this.state.rebuildProgress = 0;
          this.state.occupiedDistrictsCleared = [];
          this.state.warOutcomeProcessedWave = 0;
          this.state.defeatedBossIds = [];
          this.state.bossRewardClaimedIds = [];
          this.state.warningBroadcastedWave = 1;
          this.state.attackStartAtEpochMs = nowEpochMs + WAR_COUNTDOWN_DURATION_MS;
          this.spawnStagedArmy(1);
          this.activeBannerAr = 'جيش جديد يحتشد شمال المملكة لهجوم وشيك!';
          this.activeBannerTimer = 4.5;
          cb.onWarHornSound?.();
          cb.onToast?.('جيش جديد يحتشد للهجوم على المملكة!');
        }
        cb.onStateDirty();
      }
    }

    // Countdown handling (strictly zero premature fighting before 0)
    if (this.state.phase === 'countdown') {
      const rem = this.state.attackStartAtEpochMs - nowEpochMs;
      if (rem <= 0) {
        this.beginAttackWave(this.state.wave, this.monsters.length === 0);
        cb.onWarHornSound?.();
        cb.onStateDirty();
      } else {
        this.ambienceTimer -= dt;
        if (this.ambienceTimer <= 0) {
          this.ambienceTimer = 9 + Math.random() * 5;
          cb.onDistantArmyAmbience?.();
        }
        // Distance-throttle idle animations for distant northern ridge staged army
        for (let i = 0; i < this.monsters.length; i++) {
          const m = this.monsters[i];
          const dx = m.pos.x - cb.playerPos.x;
          const dz = m.pos.z - cb.playerPos.z;
          const distSq = dx * dx + dz * dz;
          if (distSq <= 1600 && ((i + this.animFrameTick) & 1) === 0) {
            this.modelPool.animateRig(m.rig, 0, 0, this.elapsed, m.phaseOffset, dt * 2);
          } else if (distSq <= 6400 && (i + this.animFrameTick) % 5 === 0) {
            this.modelPool.animateRig(m.rig, 0, 0, this.elapsed, m.phaseOffset, dt * 5);
          }
        }
        for (let i = 0; i < this.bosses.length; i++) {
          const b = this.bosses[i];
          if (((i + this.animFrameTick) & 1) === 0) {
            this.modelPool.animateRig(b.rig, 0, 0, this.elapsed, b.phaseOffset, dt * 2);
          }
        }
      }
    }

    // Update Kingdom Guards + Commander (patrol/command during countdown & rebuilding, fight during attacking/occupied)
    this.updateGuardsAndCommander(dt, cb);

    // Update Attacking / Occupied Monsters, Bosses & Projectiles
    const isCombatPhase = this.state.phase === 'attack_active' || this.state.phase === 'occupied';
    if (isCombatPhase) {
      this.updateWarMonsters(dt, cb);
      this.updateWarBosses(dt, cb);
      this.updateProjectiles(dt, cb);
      this.checkWaveOutcome(cb);
    }

    // Update single pooled InstancedMesh contact shadows (every frame in combat, throttled otherwise)
    if (isCombatPhase || (this.animFrameTick & 3) === 0) {
      let shadowIdx = 0;
      const pushShadow = (pos: THREE.Vector3, scale: number) => {
        if (shadowIdx >= MAX_CONTACT_SHADOWS) return;
        _tmpVec.set(pos.x, Math.max(0.03, pos.y + 0.03), pos.z);
        _dummyScale.setScalar(scale);
        _dummyMatrix.compose(_tmpVec, _dummyQuat, _dummyScale);
        this.shadowDiscMesh.setMatrixAt(shadowIdx++, _dummyMatrix);
      };

      for (const m of this.monsters) {
        if (!m.alive) continue;
        pushShadow(m.pos, m.type === 'massive' ? 1.55 : 0.95);
      }
      for (const b of this.bosses) {
        if (!b.alive) continue;
        pushShadow(b.pos, 2.3);
      }
      for (const g of this.guards) {
        if (g.respawnTimer > 0) continue;
        pushShadow(g.pos, 0.9);
      }
      if (this.commander && this.commander.respawnTimer <= 0) {
        pushShadow(this.commander.pos, 1.45);
      }
      this.shadowDiscMesh.count = shadowIdx;
      this.shadowDiscMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private isInSpawnSanctuary(x: number, z: number, extraMargin = 0): boolean {
    const r = PLAYER_SPAWN_SANCTUARY.radius + extraMargin;
    const dx = x - PLAYER_SPAWN_SANCTUARY.x;
    const dz = z - PLAYER_SPAWN_SANCTUARY.z;
    return dx * dx + dz * dz < r * r;
  }

  private enforceOutsideSpawnSanctuary(pos: THREE.Vector3, margin = 0): void {
    const minR = PLAYER_SPAWN_SANCTUARY.radius + margin;
    const dx = pos.x - PLAYER_SPAWN_SANCTUARY.x;
    const dz = pos.z - PLAYER_SPAWN_SANCTUARY.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < minR * minR) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.01) {
        pos.x = PLAYER_SPAWN_SANCTUARY.x + (dx / dist) * minR;
        pos.z = PLAYER_SPAWN_SANCTUARY.z + (dz / dist) * minR;
      } else {
        pos.x = PLAYER_SPAWN_SANCTUARY.x;
        pos.z = PLAYER_SPAWN_SANCTUARY.z - minR;
      }
    }
  }

  private getGuardTargetPosition(guardIdx: number, cb: WarSimulationCallbacks): THREE.Vector3 {
    const order = this.state.guardOrder;
    const col = guardIdx - (WAR_GUARD_COUNT - 1) * 0.5;
    const playerInSpawn = this.isInSpawnSanctuary(cb.playerPos.x, cb.playerPos.z, -1.5);

    if (order === 'protect_gate') {
      _tmpVec.set(col * 2.3, 0, -11.5 - (guardIdx % 2) * 2.4);
    } else if (order === 'protect_player') {
      // Never crowd on the spawn point: guard the Bab al-Salam Gate line while player is at spawn,
      // and escort closely around the hero once they step out into the battle.
      if (playerInSpawn) {
        _tmpVec.set(col * 2.4, 0, -12 - (guardIdx % 2) * 2.5);
      } else {
        const ang = (guardIdx / WAR_GUARD_COUNT) * Math.PI * 2;
        _tmpVec.set(cb.playerPos.x + Math.cos(ang) * 4.2, 0, cb.playerPos.z + Math.sin(ang) * 4.2);
      }
    } else if (order === 'defend') {
      _tmpVec.set(col * 3.0, 0, -14 - (guardIdx % 2) * 3.0);
    } else {
      // 'attack' -> spearhead north of Central Gate
      _tmpVec.set(col * 3.5, 0, -28 - (guardIdx % 2) * 3.0);
    }
    return _tmpVec;
  }

  private findClosestActiveEnemy(
    origin: THREE.Vector3,
    maxSearchRange: number,
  ): { kind: 'boss'; actor: WarBossActor } | { kind: 'mob'; actor: WarMonsterActor } | null {
    let bestMob: WarMonsterActor | null = null;
    let bestBoss: WarBossActor | null = null;
    let bestDist = maxSearchRange;

    for (const b of this.bosses) {
      if (!b.alive) continue;
      const d = Math.hypot(b.pos.x - origin.x, b.pos.z - origin.z);
      if (d < bestDist) {
        bestDist = d;
        bestBoss = b;
      }
    }
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const d = Math.hypot(m.pos.x - origin.x, m.pos.z - origin.z);
      if (d < bestDist) {
        bestDist = d;
        bestMob = m;
        bestBoss = null;
      }
    }

    if (bestBoss) return { kind: 'boss', actor: bestBoss };
    if (bestMob) return { kind: 'mob', actor: bestMob };
    return null;
  }

  private findGuardHelpEnemy(
    guardPos: THREE.Vector3,
    cb: WarSimulationCallbacks,
    maxSearchRange: number,
  ): { kind: 'boss'; actor: WarBossActor } | { kind: 'mob'; actor: WarMonsterActor } | null {
    // Prioritize attackers threatening the character within 20m first
    let playerThreatMob: WarMonsterActor | null = null;
    let playerThreatBoss: WarBossActor | null = null;
    let bestPlayerThreatDist = 20.0;

    if (!cb.inBossArena) {
      for (const b of this.bosses) {
        if (!b.alive) continue;
        const dp = Math.hypot(b.pos.x - cb.playerPos.x, b.pos.z - cb.playerPos.z);
        const dg = Math.hypot(b.pos.x - guardPos.x, b.pos.z - guardPos.z);
        if (dp < bestPlayerThreatDist && dg <= maxSearchRange) {
          bestPlayerThreatDist = dp;
          playerThreatBoss = b;
          playerThreatMob = null;
        }
      }
      for (const m of this.monsters) {
        if (!m.alive) continue;
        const dp = Math.hypot(m.pos.x - cb.playerPos.x, m.pos.z - cb.playerPos.z);
        const dg = Math.hypot(m.pos.x - guardPos.x, m.pos.z - guardPos.z);
        if (dp < bestPlayerThreatDist && dg <= maxSearchRange) {
          bestPlayerThreatDist = dp;
          playerThreatMob = m;
          playerThreatBoss = null;
        }
      }
    }

    if (playerThreatBoss) return { kind: 'boss', actor: playerThreatBoss };
    if (playerThreatMob) return { kind: 'mob', actor: playerThreatMob };
    return this.findClosestActiveEnemy(guardPos, maxSearchRange);
  }

  private updateGuardsAndCommander(dt: number, cb: WarSimulationCallbacks): void {
    const isFighting = this.state.phase === 'attack_active' || this.state.phase === 'occupied';
    const cmdAlive = Boolean(this.commander && this.commander.respawnTimer <= 0);
    const buffMult =
      this.commander && this.commander.warCryBuffTimer > 0
        ? 1.25
        : cmdAlive
          ? 1.15
          : 1.0;

    // Update 8 Kingdom Guards — rally to help the character & defend the city
    for (const g of this.guards) {
      if (g.respawnTimer > 0) {
        g.respawnTimer = Math.max(0, g.respawnTimer - dt);
        if (g.respawnTimer === 0) {
          g.hp = g.maxHp;
          g.pos.set(((g.index % 4) - 1.5) * 4, 0, -12);
          g.rig.root.visible = true;
        }
        continue;
      }
      if (g.attackCooldown > 0) g.attackCooldown = Math.max(0, g.attackCooldown - dt);
      if (g.swingTimer > 0) g.swingTimer = Math.max(0, g.swingTimer - dt);

      const searchRadius =
        this.state.guardOrder === 'attack'
          ? 90
          : this.state.guardOrder === 'protect_player'
            ? 75
            : this.state.guardOrder === 'defend'
              ? 48
              : 32;
      const enemy = isFighting ? this.findGuardHelpEnemy(g.pos, cb, searchRadius) : null;
      let moveSpd = 0;

      if (enemy) {
        const ePos = enemy.actor.pos;
        const dx = ePos.x - g.pos.x;
        const dz = ePos.z - g.pos.z;
        const dist = Math.hypot(dx, dz);
        g.yaw = Math.atan2(dx, dz);
        const reach = enemy.kind === 'boss' ? 3.2 : 2.4;
        if (dist > reach) {
          moveSpd = 6.8;
          g.pos.x += (dx / dist) * moveSpd * dt;
          g.pos.z += (dz / dist) * moveSpd * dt;
        } else if (g.attackCooldown <= 0) {
          g.attackCooldown = 0.85;
          g.swingTimer = 0.34;
          const dmg = Math.round(g.damage * buffMult);
          if (enemy.kind === 'boss') {
            enemy.actor.hp = Math.max(0, enemy.actor.hp - dmg);
            if (enemy.actor.hp <= 0) this.handleBossDefeated(enemy.actor, cb);
          } else {
            const finalD = Math.max(8, Math.round(dmg * (1 - enemy.actor.armorReduction)));
            enemy.actor.hp = Math.max(0, enemy.actor.hp - finalD);
            if (enemy.actor.hp <= 0) this.handleMonsterDefeated(enemy.actor, cb);
          }
          cb.combatVfx.spawnHitSparks(ePos, 'normal', 0x22c55e);
        }
      } else {
        const goal = this.getGuardTargetPosition(g.index, cb);
        const dx = goal.x - g.pos.x;
        const dz = goal.z - g.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.7) {
          g.yaw = Math.atan2(dx, dz);
          moveSpd = dist > 5 ? 6.2 : 4.2;
          g.pos.x += (dx / dist) * moveSpd * dt;
          g.pos.z += (dz / dist) * moveSpd * dt;
        }
      }

      cb.physics.resolveHorizontal(g.pos, 0.36, 1.7);
      g.pos.y = cb.physics.getGroundAt(g.pos.x, g.pos.z, g.pos.y + 1.0).height;
      g.rig.root.position.copy(g.pos);
      g.rig.root.rotation.y = g.yaw;
      const sp = g.swingTimer > 0 ? 1 - g.swingTimer / 0.34 : 0;
      this.modelPool.animateRig(g.rig, moveSpd, sp, this.elapsed, g.phaseOffset, dt);
    }

    // Update Shadow Commander
    const cmd = this.commander;
    if (!cmd) return;
    if (cmd.respawnTimer > 0) {
      cmd.respawnTimer = Math.max(0, cmd.respawnTimer - dt);
      if (cmd.respawnTimer === 0) {
        cmd.hp = cmd.maxHp;
        cmd.pos.set(0, 0, -4);
        cmd.rig.root.visible = true;
      }
      return;
    }
    if (cmd.attackCooldown > 0) cmd.attackCooldown = Math.max(0, cmd.attackCooldown - dt);
    if (cmd.skillCooldown > 0) cmd.skillCooldown = Math.max(0, cmd.skillCooldown - dt);
    if (cmd.warCryCooldown > 0) cmd.warCryCooldown = Math.max(0, cmd.warCryCooldown - dt);
    if (cmd.warCryBuffTimer > 0) cmd.warCryBuffTimer = Math.max(0, cmd.warCryBuffTimer - dt);
    if (cmd.swingTimer > 0) cmd.swingTimer = Math.max(0, cmd.swingTimer - dt);

    const cmdStats = this.getCommanderStats();
    const enemy = isFighting ? this.findClosestActiveEnemy(cmd.pos, 90) : null;
    let cmdSpeed = 0;

    if (enemy) {
      const ePos = enemy.actor.pos;
      const dx = ePos.x - cmd.pos.x;
      const dz = ePos.z - cmd.pos.z;
      const dist = Math.hypot(dx, dz);
      cmd.yaw = Math.atan2(dx, dz);

      if (cmd.warCryCooldown <= 0) {
        cmd.warCryCooldown = 14;
        cmd.warCryBuffTimer = 6.5;
        cb.combatVfx.spawnShadowExtractBurst(cmd.pos, true, false);
        cb.onCommanderSkillSound?.();
      }

      if (dist > 3.2) {
        cmdSpeed = 7.2;
        cmd.pos.x += (dx / dist) * cmdSpeed * dt;
        cmd.pos.z += (dz / dist) * cmdSpeed * dt;
      } else if (cmd.skillCooldown <= 0) {
        cmd.skillCooldown = 5.5;
        cmd.attackCooldown = 1.1;
        cmd.swingTimer = 0.44;
        // Shadow Cleave AoE around Commander
        this.applyPlayerOrShadowAoE(
          cmd.pos,
          6.2,
          Math.round(cmdStats.attackPower * 1.65),
          cmd.pos,
          true,
          'موجة قائد الجيش',
          cb,
          10,
        );
        cb.combatVfx.spawnShadowSlash(cmd.pos, cmd.yaw, true);
        cb.onCommanderSkillSound?.();
      } else if (cmd.attackCooldown <= 0) {
        cmd.attackCooldown = 0.95;
        cmd.swingTimer = 0.36;
        this.applyPlayerOrShadowAoE(
          ePos,
          2.6,
          cmdStats.attackPower,
          cmd.pos,
          true,
          'قائد الجيش',
          cb,
          3,
        );
      }
    } else {
      const anchor =
        this.state.guardOrder === 'protect_player'
          ? _tmpVec.set(cb.playerPos.x + 2.5, 0, cb.playerPos.z - 2.2)
          : _tmpVec.set(0, 0, -6);
      const dx = anchor.x - cmd.pos.x;
      const dz = anchor.z - cmd.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.8) {
        cmd.yaw = Math.atan2(dx, dz);
        cmdSpeed = 5.4;
        cmd.pos.x += (dx / dist) * cmdSpeed * dt;
        cmd.pos.z += (dz / dist) * cmdSpeed * dt;
      }
    }

    cb.physics.resolveHorizontal(cmd.pos, 0.55, 2.2);
    cmd.pos.y = cb.physics.getGroundAt(cmd.pos.x, cmd.pos.z, cmd.pos.y + 1.0).height;
    cmd.rig.root.position.copy(cmd.pos);
    cmd.rig.root.rotation.y = cmd.yaw;
    const sp = cmd.swingTimer > 0 ? 1 - cmd.swingTimer / 0.4 : 0;
    this.modelPool.animateRig(cmd.rig, cmdSpeed, sp, this.elapsed, cmd.phaseOffset, dt);
  }

  private damageNearestFriendly(
    attackerPos: THREE.Vector3,
    damage: number,
    reasonAr: string,
    maxRange: number,
    cb: WarSimulationCallbacks,
  ): boolean {
    // Check Commander first if close
    if (
      this.commander &&
      this.commander.respawnTimer <= 0 &&
      Math.hypot(this.commander.pos.x - attackerPos.x, this.commander.pos.z - attackerPos.z) <= maxRange
    ) {
      this.commander.hp = Math.max(0, this.commander.hp - damage);
      cb.combatVfx.spawnHitSparks(this.commander.pos, 'normal', 0xef4444);
      if (this.commander.hp <= 0) {
        this.commander.respawnTimer = 14;
        this.commander.rig.root.visible = false;
      }
      return true;
    }

    // Check guards
    for (const g of this.guards) {
      if (g.respawnTimer > 0) continue;
      if (Math.hypot(g.pos.x - attackerPos.x, g.pos.z - attackerPos.z) <= maxRange) {
        g.hp = Math.max(0, g.hp - damage);
        cb.combatVfx.spawnHitSparks(g.pos, 'normal', 0xef4444);
        if (g.hp <= 0) {
          g.respawnTimer = 12;
          g.rig.root.visible = false;
        }
        return true;
      }
    }

    // Check player
    if (!cb.inBossArena && Math.hypot(cb.playerPos.x - attackerPos.x, cb.playerPos.z - attackerPos.z) <= maxRange) {
      _tmpDir.subVectors(cb.playerPos, attackerPos);
      _tmpDir.y = 0;
      if (_tmpDir.lengthSq() < 0.01) _tmpDir.set(0, 0, 1);
      _tmpDir.normalize();
      cb.onPlayerDamaged(damage, reasonAr, _tmpDir);
      return true;
    }
    return false;
  }

  private findClosestFriendlyTarget(
    origin: THREE.Vector3,
    cb: WarSimulationCallbacks,
    preferPlayer: boolean,
  ): THREE.Vector3 {
    let bestDist = Infinity;
    let bestPos: THREE.Vector3 | null = null;

    if (!preferPlayer) {
      for (const g of this.guards) {
        if (g.respawnTimer > 0) continue;
        const d = Math.hypot(g.pos.x - origin.x, g.pos.z - origin.z);
        if (d < bestDist) {
          bestDist = d;
          bestPos = g.pos;
        }
      }
      if (this.commander && this.commander.respawnTimer <= 0) {
        const d = Math.hypot(this.commander.pos.x - origin.x, this.commander.pos.z - origin.z);
        if (d < bestDist) {
          bestDist = d;
          bestPos = this.commander.pos;
        }
      }
    }

    // Never chase into the player spawn sanctuary; engage player once they step out to fight
    if (!cb.inBossArena && !this.isInSpawnSanctuary(cb.playerPos.x, cb.playerPos.z)) {
      const dp = Math.hypot(cb.playerPos.x - origin.x, cb.playerPos.z - origin.z);
      if (!bestPos || dp < bestDist + (preferPlayer ? 14 : 0)) {
        bestDist = dp;
        bestPos = cb.playerPos;
      }
    }

    if (!bestPos) {
      // Fallback to nearest guard or citizen or Bab al-Salam Gate
      for (const g of this.guards) {
        if (g.respawnTimer > 0) continue;
        const d = Math.hypot(g.pos.x - origin.x, g.pos.z - origin.z);
        if (d < bestDist) {
          bestDist = d;
          bestPos = g.pos;
        }
      }
    }
    if (!bestPos) {
      const citizen = cb.findNearestCitizen?.(origin, 65);
      if (citizen) return citizen;
      return KINGDOM_STRUCTURE_ANCHORS[0].pos;
    }
    return bestPos;
  }

  private updateWarMonsters(dt: number, cb: WarSimulationCallbacks): void {
    const mobCount = this.monsters.length;
    for (let i = 0; i < mobCount; i++) {
      const m = this.monsters[i];
      if (!m.alive) continue;
      if (m.attackCooldown > 0) m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      if (m.swingTimer > 0) m.swingTimer = Math.max(0, m.swingTimer - dt);
      if (m.hitFlashTimer > 0) m.hitFlashTimer = Math.max(0, m.hitFlashTimer - dt);
      m.retargetTimer -= dt;

      let targetX = m.cachedTargetX;
      let targetZ = m.cachedTargetZ;
      let isTargetingBuilding = m.cachedTargetKind === 'building';
      let isTargetingCitizen = m.cachedTargetKind === 'citizen';
      let structure: KingdomStructureAnchor | null = isTargetingBuilding
        ? KINGDOM_STRUCTURE_ANCHORS[m.targetStructureIdx % KINGDOM_STRUCTURE_ANCHORS.length]
        : null;

      // Phase 1: Organized lane march down the northern avenues before dispersing at z >= -26
      if (this.state.phase === 'attack_active' && m.pos.z < -26) {
        targetX = m.laneX;
        targetZ = -18;
        isTargetingBuilding = false;
        isTargetingCitizen = false;
        structure = null;
        m.cachedTargetKind = 'lane';
        m.cachedTargetX = targetX;
        m.cachedTargetZ = targetZ;
      } else if (m.retargetTimer <= 0 || m.cachedTargetKind === 'lane') {
        m.retargetTimer = 0.28 + (i % 5) * 0.04;
        if (m.type === 'massive' && this.state.phase === 'attack_active') {
          structure = KINGDOM_STRUCTURE_ANCHORS[m.targetStructureIdx % KINGDOM_STRUCTURE_ANCHORS.length];
          targetX = structure.pos.x;
          targetZ = structure.pos.z;
          isTargetingBuilding = true;
          isTargetingCitizen = false;
          m.cachedTargetKind = 'building';
        } else if (m.type === 'fast') {
          const nearbyDefenderDist =
            !cb.inBossArena && !this.isInSpawnSanctuary(cb.playerPos.x, cb.playerPos.z)
              ? Math.hypot(cb.playerPos.x - m.pos.x, cb.playerPos.z - m.pos.z)
              : Infinity;
          const citizenPos = nearbyDefenderDist > 9.5 ? cb.findNearestCitizen?.(m.pos, 52) ?? null : null;
          if (citizenPos) {
            targetX = citizenPos.x;
            targetZ = citizenPos.z;
            isTargetingCitizen = true;
            isTargetingBuilding = false;
            m.cachedTargetKind = 'citizen';
          } else {
            const fp = this.findClosestFriendlyTarget(m.pos, cb, true);
            targetX = fp.x;
            targetZ = fp.z;
            isTargetingCitizen = false;
            isTargetingBuilding = false;
            m.cachedTargetKind = 'friendly';
          }
        } else {
          const friendlyPos = this.findClosestFriendlyTarget(m.pos, cb, false);
          const fDist = Math.hypot(friendlyPos.x - m.pos.x, friendlyPos.z - m.pos.z);
          if (fDist > 16) {
            const citizenPos = cb.findNearestCitizen?.(m.pos, 24) ?? null;
            if (citizenPos) {
              targetX = citizenPos.x;
              targetZ = citizenPos.z;
              isTargetingCitizen = true;
              m.cachedTargetKind = 'citizen';
            } else {
              targetX = friendlyPos.x;
              targetZ = friendlyPos.z;
              isTargetingCitizen = false;
              m.cachedTargetKind = 'friendly';
            }
          } else {
            targetX = friendlyPos.x;
            targetZ = friendlyPos.z;
            isTargetingCitizen = false;
            m.cachedTargetKind = 'friendly';
          }
          isTargetingBuilding = false;
        }
        m.cachedTargetX = targetX;
        m.cachedTargetZ = targetZ;
      }

      const dx = targetX - m.pos.x;
      const dz = targetZ - m.pos.z;
      const dist = Math.hypot(dx, dz);
      m.yaw = Math.atan2(dx, dz);

      let moveSpd = 0;
      const stopDist =
        m.type === 'ranged' && m.pos.z >= -26
          ? 12.5
          : isTargetingBuilding && structure
            ? structure.radius + 1.2
            : m.attackRange - 0.35;

      if (dist > stopDist) {
        moveSpd = m.moveSpeed;
        m.pos.x += (dx / Math.max(0.01, dist)) * moveSpd * dt;
        m.pos.z += (dz / Math.max(0.01, dist)) * moveSpd * dt;
      } else if (m.type === 'ranged' && dist < 8.5 && m.pos.z >= -26) {
        // Kite backward slightly to maintain firing line
        moveSpd = m.moveSpeed * 0.65;
        m.pos.x -= (dx / Math.max(0.01, dist)) * moveSpd * dt;
        m.pos.z -= (dz / Math.max(0.01, dist)) * moveSpd * dt;
      }

      const dxCam = m.pos.x - cb.playerPos.x;
      const dzCam = m.pos.z - cb.playerPos.z;
      const distSqCam = dxCam * dxCam + dzCam * dzCam;

      // Organized separation steering within visible combat range (staggered at mid-range)
      if (distSqCam <= 2304 && (distSqCam <= 676 || ((i + this.animFrameTick) & 1) === 0)) {
        for (let j = i + 1; j < mobCount; j++) {
          const other = this.monsters[j];
          if (!other.alive) continue;
          const sdx = m.pos.x - other.pos.x;
          if (sdx > 2.0 || sdx < -2.0) continue;
          const sdz = m.pos.z - other.pos.z;
          if (sdz > 2.0 || sdz < -2.0) continue;
          const sSq = sdx * sdx + sdz * sdz;
          if (sSq > 0.0001 && sSq < 3.6) {
            const sDist = Math.sqrt(sSq);
            const push = (1.9 - sDist) * 0.35;
            const nx = sdx / sDist;
            const nz = sdz / sDist;
            m.pos.x += nx * push;
            m.pos.z += nz * push;
            other.pos.x -= nx * push;
            other.pos.z -= nz * push;
          }
        }
      }

      // Keep attackers out of the player's spawn sanctuary
      this.enforceOutsideSpawnSanctuary(m.pos, 0.4);

      if (
        m.pos.z >= -32 &&
        m.attackCooldown <= 0 &&
        dist <= m.attackRange + (isTargetingBuilding && structure ? structure.radius : 0.4)
      ) {
        m.attackCooldown = m.type === 'fast' ? 0.95 : m.type === 'ranged' ? 1.85 : 1.45;
        m.swingTimer = 0.36;
        if (m.type === 'ranged') {
          _tmpVec.set(targetX, m.pos.y, targetZ);
          this.spawnProjectile(m.pos, _tmpVec, 17.5, m.damage, false);
        } else if (isTargetingBuilding && structure && this.state.phase === 'attack_active') {
          this.state.kingdomIntegrity = Math.max(0, this.state.kingdomIntegrity - 0.38);
          cb.combatVfx.spawnHitSparks(structure.pos, 'combo', 0xf97316);
          this.damageNearestFriendly(m.pos, Math.round(m.damage * 0.7), 'وحش ضخم', m.attackRange + 0.8, cb);
        } else {
          const hitFriendly = this.damageNearestFriendly(
            m.pos,
            m.damage,
            m.type === 'fast' ? 'وحش سريع' : m.type === 'armored' ? 'وحش مدرع' : 'وحش غازٍ',
            m.attackRange + 0.8,
            cb,
          );
          if ((!hitFriendly || isTargetingCitizen) && cb.onAttackCitizen) {
            const citHit = cb.onAttackCitizen(m.pos, m.attackRange + 1.0, m.damage);
            if (citHit.hit && citHit.hitPos) {
              cb.combatVfx.spawnHitSparks(citHit.hitPos, 'normal', 0xef4444);
            }
          }
        }
      }

      // Clamp into playable valley while letting northern ridge army march inside z >= -74 cleanly
      m.pos.x = THREE.MathUtils.clamp(m.pos.x, -82, 86);
      m.pos.z = THREE.MathUtils.clamp(m.pos.z, -110, 64);

      const gdx = m.pos.x - m.lastGroundX;
      const gdz = m.pos.z - m.lastGroundZ;
      if (gdx * gdx + gdz * gdz > (distSqCam <= 576 ? 0.015 : 0.12)) {
        m.lastGroundX = m.pos.x;
        m.lastGroundZ = m.pos.z;
        m.pos.y = cb.physics.getGroundAt(m.pos.x, m.pos.z, m.pos.y + 1.0).height;
      }

      m.rig.root.position.copy(m.pos);
      m.rig.root.rotation.y = m.yaw;

      const sp = m.swingTimer > 0 ? 1 - m.swingTimer / 0.36 : 0;
      if (distSqCam <= 900) {
        this.modelPool.animateRig(m.rig, moveSpd, sp, this.elapsed, m.phaseOffset, dt);
      } else if (distSqCam <= 2500 && ((i + this.animFrameTick) & 1) === 0) {
        this.modelPool.animateRig(m.rig, moveSpd, sp, this.elapsed, m.phaseOffset, dt * 2);
      } else if (distSqCam <= 5625 && ((i + this.animFrameTick) & 3) === 0) {
        this.modelPool.animateRig(m.rig, moveSpd, sp, this.elapsed, m.phaseOffset, dt * 4);
      }
    }
  }

  private updateWarBosses(dt: number, cb: WarSimulationCallbacks): void {
    for (const b of this.bosses) {
      if (!b.alive) {
        b.telegraphMesh.visible = false;
        continue;
      }
      if (b.attackCooldown > 0) b.attackCooldown = Math.max(0, b.attackCooldown - dt);
      if (b.skillCooldown > 0) b.skillCooldown = Math.max(0, b.skillCooldown - dt);
      if (b.swingTimer > 0) b.swingTimer = Math.max(0, b.swingTimer - dt);

      // Handle active telegraph skill windup
      if (b.telegraphTimer > 0) {
        b.telegraphTimer = Math.max(0, b.telegraphTimer - dt);
        b.telegraphMesh.position.set(b.telegraphPos.x, 0.08, b.telegraphPos.z);
        b.telegraphMesh.scale.setScalar(5.8);
        b.telegraphMesh.visible = true;

        if (b.telegraphTimer === 0) {
          b.telegraphMesh.visible = false;
          if (b.telegraphKind === 'crimson-dash') {
            const dashDx = b.telegraphPos.x - b.pos.x;
            const dashDz = b.telegraphPos.z - b.pos.z;
            const dashDist = Math.hypot(dashDx, dashDz);
            const stopShort = dashDist > 1.6 ? (dashDist - 1.2) / dashDist : 1;
            b.pos.x = THREE.MathUtils.clamp(b.pos.x + dashDx * stopShort, -82, 86);
            b.pos.z = THREE.MathUtils.clamp(b.pos.z + dashDz * stopShort, -108, 64);
            this.enforceOutsideSpawnSanctuary(b.pos, 1.0);
            b.pos.y = cb.physics.getGroundAt(b.pos.x, b.pos.z, b.pos.y + 1.2).height;
            b.yaw = Math.atan2(dashDx, dashDz);
            b.rig.root.position.copy(b.pos);
            b.rig.root.rotation.y = b.yaw;
            b.swingTimer = 0.4;
          }
          cb.combatVfx.spawnShadowExtractBurst(b.telegraphPos, true, true);
          cb.onBossSkillSound?.(b.spec.id);
          if (b.telegraphKind === 'lava-smash' && this.state.phase === 'attack_active') {
            this.state.kingdomIntegrity = Math.max(0, this.state.kingdomIntegrity - 4.5);
          }
          this.damageNearestFriendly(
            b.telegraphPos,
            b.spec.heavyDamage,
            b.spec.nameAr,
            6.2,
            cb,
          );
          cb.onAttackCitizen?.(b.telegraphPos, 6.0, 22);
          b.telegraphKind = 'none';
        }
        this.modelPool.animateRig(b.rig, 0, 0.28, this.elapsed, b.phaseOffset, dt);
        continue;
      }

      b.telegraphMesh.visible = false;
      let targetPos: THREE.Vector3;
      let structure: KingdomStructureAnchor | null = null;
      if (b.spec.id === 'war-boss-destruction' && this.state.phase === 'attack_active') {
        structure = KINGDOM_STRUCTURE_ANCHORS[b.targetStructureIdx % KINGDOM_STRUCTURE_ANCHORS.length];
        targetPos = structure.pos;
      } else {
        targetPos = this.findClosestFriendlyTarget(b.pos, cb, b.spec.id === 'war-boss-hunter');
      }

      const dx = targetPos.x - b.pos.x;
      const dz = targetPos.z - b.pos.z;
      const dist = Math.hypot(dx, dz);
      b.yaw = Math.atan2(dx, dz);

      let moveSpd = 0;
      const desiredStop =
        b.spec.id === 'war-boss-darkness'
          ? 14
          : structure
            ? structure.radius + 1.8
            : 3.4;

      if (dist > desiredStop) {
        moveSpd = b.spec.moveSpeed;
        b.pos.x += (dx / Math.max(0.01, dist)) * moveSpd * dt;
        b.pos.z += (dz / Math.max(0.01, dist)) * moveSpd * dt;
      }

      this.enforceOutsideSpawnSanctuary(b.pos, 1.0);

      if (b.skillCooldown <= 0 && dist <= (b.spec.id === 'war-boss-darkness' ? 20 : 8.5)) {
        b.skillCooldown = 6.5;
        b.telegraphTimer = 1.05;
        b.telegraphPos.copy(targetPos);
        this.enforceOutsideSpawnSanctuary(b.telegraphPos, 1.0);
        b.telegraphKind =
          b.spec.id === 'war-boss-destruction'
            ? 'lava-smash'
            : b.spec.id === 'war-boss-hunter'
              ? 'crimson-dash'
              : 'dark-pillar';
      } else if (b.attackCooldown <= 0 && dist <= desiredStop + 1.4) {
        b.attackCooldown = b.spec.id === 'war-boss-hunter' ? 1.0 : 1.5;
        b.swingTimer = 0.45;
        if (b.spec.id === 'war-boss-darkness') {
          this.spawnProjectile(b.pos, targetPos, 20, b.spec.lightDamage, true);
        } else if (structure && this.state.phase === 'attack_active') {
          this.state.kingdomIntegrity = Math.max(0, this.state.kingdomIntegrity - 2.6);
          cb.combatVfx.spawnHitSparks(structure.pos, 'special', 0xff5a1f);
          this.damageNearestFriendly(b.pos, b.spec.lightDamage, b.spec.nameAr, 4.8, cb);
        } else {
          const hitFriendly = this.damageNearestFriendly(b.pos, b.spec.lightDamage, b.spec.nameAr, 4.4, cb);
          if (!hitFriendly) {
            cb.onAttackCitizen?.(b.pos, 4.4, 22);
          }
        }
        cb.onBossSkillSound?.(b.spec.id);
      }

      b.pos.x = THREE.MathUtils.clamp(b.pos.x, -82, 86);
      b.pos.z = THREE.MathUtils.clamp(b.pos.z, -108, 64);
      b.pos.y = cb.physics.getGroundAt(b.pos.x, b.pos.z, b.pos.y + 1.2).height;
      b.rig.root.position.copy(b.pos);
      b.rig.root.rotation.y = b.yaw;

      const sp = b.swingTimer > 0 ? 1 - b.swingTimer / 0.45 : 0;
      this.modelPool.animateRig(b.rig, moveSpd, sp, this.elapsed, b.phaseOffset, dt);
    }
  }

  private updateProjectiles(dt: number, cb: WarSimulationCallbacks): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y += dt * 7;

      const hit =
        this.damageNearestFriendly(p.pos, p.damage, 'قذيفة ظل بعيدة المدى', 1.25, cb) ||
        Boolean(cb.onAttackCitizen?.(p.pos, 1.35, 18).hit);
      if (hit || p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
      }
    }
  }

  private checkWaveOutcome(cb: WarSimulationCallbacks): void {
    if (this.state.phase !== 'attack_active') return;

    // Defeat Condition: Kingdom integrity drops to 0
    if (this.state.kingdomIntegrity <= 0) {
      const wave = this.state.wave;
      if (this.state.warOutcomeProcessedWave !== wave) {
        this.state.warOutcomeProcessedWave = wave;
        const loss = cb.onApplyDefeatPenalty(wave);
        this.clearWaveEnemiesOnly();

        if (wave === 1) {
          this.state.phase = 'rebuilding';
          this.state.rebuildProgress = 0;
          this.spawnRebuildBeacons();
          this.warResultBannerAr = `انهارت دفاعات الموجة الأولى! خسرت ${loss.coinsLost} عملة و${loss.shardsLost} شظية — رمّم المملكة لإطلاق الموجة الثانية`;
          this.resultBannerTimer = 8.0;
        } else {
          this.state.phase = 'occupied';
          this.state.occupiedDistrictsCleared = [];
          this.spawnOccupiedGarrisons();
          this.warResultBannerAr =
            'تم احتلال أحياء المملكة! انطلق مع جيشك في مهمة تحرير الأحياء الأربعة وإعادة فتح المتاجر!';
          this.resultBannerTimer = 8.0;
        }
        cb.onStateDirty();
      }
      return;
    }

    // Victory Condition: All wave monsters and bosses defeated
    const mobsLeft = this.monsters.some((m) => m.alive);
    const bossesLeft = this.bosses.some((b) => b.alive);
    if (!mobsLeft && !bossesLeft) {
      const wave = this.state.wave;
      if (this.state.warOutcomeProcessedWave !== wave) {
        this.state.warOutcomeProcessedWave = wave;
        this.state.phase = 'victory';
        this.autoRearmTimer = wave === 1 ? 5.0 : 6.0;
        this.warResultBannerAr =
          wave === 2
            ? 'نصر أسطوري! سحقت الموجة الثانية! هجوم جديد سيبدأ قريباً!'
            : 'تم صد الهجوم الأول بنجاح! الموجة الثانية تقترب خلال لحظات!';
        this.resultBannerTimer = 6.0;
        cb.onGrantWarVictoryBonus(wave, wave === 2 ? 9000 : 5000, wave === 2 ? 12 : 6);
        cb.onWarHornSound?.();
        cb.onStateDirty();
      }
    }
  }

  public getHudSnapshot(
    nearCommanderAltar: boolean,
    nowEpochMs = Date.now(),
  ): KingdomWarHudSnapshot {
    const countdownMs =
      this.state.phase === 'countdown'
        ? Math.max(0, this.state.attackStartAtEpochMs - nowEpochMs)
        : 0;
    const totalSec = Math.ceil(countdownMs / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const countdownFormatted = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const monstersAlive = this.monsters.reduce((acc, m) => acc + (m.alive ? 1 : 0), 0);
    const monstersTotal =
      this.state.phase === 'occupied'
        ? OCCUPIED_DISTRICT_CONFIG.length * 8
        : this.state.wave === 2
          ? 90
          : 70;

    const bossesHud: WarBossHudEntry[] = (
      ['war-boss-destruction', 'war-boss-hunter', 'war-boss-darkness'] as WarBossId[]
    ).map((bid) => {
      const spec = WAR_BOSS_SPECS[bid];
      const actor = this.bosses.find((b) => b.spec.id === bid);
      const defeated =
        this.state.defeatedBossIds.includes(bid) || (actor ? !actor.alive : false);
      return {
        id: bid,
        nameAr: spec.nameAr,
        nameEn: spec.nameEn,
        roleAr: spec.roleAr,
        hp: defeated ? 0 : actor ? Math.round(actor.hp) : spec.maxHp,
        maxHp: spec.maxHp,
        defeated,
        accentColor: `#${spec.accentHex.toString(16).padStart(6, '0')}`,
        extractionAttempted: this.state.bossExtractionAttemptedIds.includes(bid),
        extractionChancePct: spec.extractionChancePct,
      };
    });

    const cmdStats = this.getCommanderStats();
    const warningNoticeAr =
      this.state.phase === 'countdown'
        ? `تحذير عاجل: جيش الوحوش والزعماء الثلاثة يحتشد على مشارف المدينة! الهجوم خلال ${countdownFormatted}`
        : null;

    const guardsAlive = this.guards.filter((g) => g.respawnTimer <= 0).length;

    return {
      phase: this.state.phase,
      wave: this.state.wave,
      countdownMs,
      countdownFormatted,
      monstersAlive,
      monstersTotal,
      bosses: bossesHud,
      guardOrder: this.state.guardOrder,
      guardsAlive,
      guardsTotal: WAR_GUARD_COUNT,
      commanderSummoned: this.state.commanderSummoned,
      commanderLevel: this.state.commanderLevel,
      commanderRank: this.state.commanderRank,
      commanderHp: this.commander ? Math.round(this.commander.hp) : 0,
      commanderMaxHp: this.commander ? this.commander.maxHp : cmdStats.maxHp,
      commanderAlive: Boolean(this.commander && this.commander.respawnTimer <= 0),
      kingdomIntegrity: Math.round(this.state.kingdomIntegrity),
      rebuildProgress: this.state.rebuildProgress,
      occupiedDistrictsTotal: OCCUPIED_DISTRICT_CONFIG.length,
      occupiedDistrictsClearedCount: this.state.occupiedDistrictsCleared.length,
      occupiedDistricts: OCCUPIED_DISTRICT_CONFIG.map((d) => ({
        id: d.id,
        nameAr: d.nameAr,
        cleared: this.state.occupiedDistrictsCleared.includes(d.id),
        enemiesAlive:
          this.monsters.filter((m) => m.alive && m.districtId === d.id).length +
          this.bosses.filter((b) => b.alive && b.districtId === d.id).length,
      })),
      activeBannerAr: this.activeBannerAr,
      warningNoticeAr,
      warResultBannerAr: this.warResultBannerAr,
      nearCommanderChamberAltar: nearCommanderAltar,
    };
  }

  public dispose(): void {
    this.clearDynamicEntities();
    this.modelPool.dispose();
    this.shadowDiscGeo.dispose();
    this.shadowDiscMat.dispose();
    this.projGeo.dispose();
    this.enemyProjMat.dispose();
    this.bossProjMat.dispose();
    this.remnantGeo.dispose();
    this.remnantRingGeo.dispose();
    this.remnantMat.dispose();
    this.rebuildMat.dispose();
    this.telegraphRingGeo.dispose();
    this.telegraphMat.dispose();
  }
}
