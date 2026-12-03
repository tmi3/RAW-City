import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioEngine } from '../systems/audio';
import type { CustomMapData } from '../types/collab';
import {
  ActivePromptInfo,
  ActorStateSnapshot,
  AnimeComboStage,
  BossRewardDropEntry,
  BossVictoryRewards,
  CityMission,
  EquippedGear,
  FloatingDamageEvent,
  GameItem,
  GameSettings,
  GuardOrder,
  HoodieAbilityId,
  HudSnapshot,
  ImpactFrameSnapshot,
  LandmarkInfo,
  MovementState,
  NpcDialogueData,
  NpcHealthBarSnapshot,
  RescuePhase,
  RescueStateSnapshot,
  SaveData,
  ShadowRank,
  ShopType,
  SpeechBubbleSnapshot,
  SurfaceMaterial,
  SwordAbilitySpec,
  WarBossId,
} from '../types/game';
import {
  COMMANDER_SUMMON_COST,
  KingdomWarSystem,
  PLAYER_SPAWN_SANCTUARY,
  WarSimulationCallbacks,
} from './kingdomWar';
import { AtmosphereSystem } from './atmosphere';
import {
  ARENA_CENTER,
  ARENA_ENTRY_SPAWN,
  ARENA_RADIUS,
  ARENA_RESCUE_FACING_YAW,
  ARENA_RESCUE_PLATFORM_POS,
  BossArenaSystem,
  buildArenaSafeFlightPath,
  clampPointInsideBossArena,
  sampleArenaFlightPath,
  SURFACE_PORTAL_POS,
  SURFACE_RETURN_SPAWN,
  TOWER_BEACON_WORLD,
  TOWER_CENTER_POS,
} from './bossArena';
import { CityBuildingsSystem } from './buildings';
import { PlayerCharacter } from './character';
import { buildSyrianCity, BuiltCity } from './cityBuilder';
import {
  findDistrictAt,
  LANDMARKS,
} from './cityData';
import { CombatVfxSystem } from './combatVfx';
import { CustomMapRuntime } from './customMapRuntime';
import { BossUpdateCallbacks, FirstGuardianBoss } from './firstGuardian';
import {
  GiantInvasionCallbacks,
  GiantInvasionManager,
} from './giantInvasion';
import {
  ALEPPO_HOODIE_ITEM,
  ALEPPO_WHETSTONE_ID,
  ALEPPO_WHETSTONE_ITEM,
  BASIC_HOODIE_ID,
  BASIC_HOODIE_ITEM,
  BASIC_SWORD_ID,
  BASIC_SWORD_ITEM,
  BROOKS_SWORD_DAMAGE_BY_LEVEL,
  BROOKS_SWORD_ID,
  CITADEL_SABRE_ITEM,
  createEquipmentMaterials,
  DAMASCUS_SILK_ID,
  DAMASCUS_SILK_ITEM,
  DAMASCUS_SWORD_ITEM,
  EquipmentMaterialSet,
  getUpgradePreview,
  GUARDIAN_CROWN_ID,
  GUARDIAN_CROWN_ITEM,
  GUARDIAN_HOODIE_ID,
  GUARDIAN_HOODIE_ITEM,
  GUARDIAN_HUNTER_HOODIE_ID,
  GUARDIAN_HUNTER_HOODIE_ITEM,
  GUARDIAN_SLAYER_SWORD_ID,
  GUARDIAN_SLAYER_SWORD_ITEM,
  GUARDIAN_SWORD_ID,
  GUARDIAN_SWORD_ITEM,
  ITEM_CATALOG,
  JASMINE_TONIC_ID,
  JASMINE_TONIC_ITEM,
  PRO_HOODIE_ID,
  PRO_HOODIE_SECOND_UPGRADE_CONFIG,
} from './items';
import { createMaterialLibrary, MaterialLibrary } from './materials';
import { AvoidCircle, EnemyActor, NpcManager, NpcPlayerContext } from './npcs';
import { CollisionWorld } from './physics';
import {
  GIANT_MAIN_SOURCE_ID,
  GIANT_SMALL_SOURCE_ID,
  ShadowSystem,
} from './shadows';
import {
  ArsenalChestObject,
  PRE_BOSS_CHEST_POS,
  PreBossGiftChestObject,
  StarterChestObject,
  TrainingDummyObject,
} from './starterChest';
import { createProceduralTextures, ProceduralTextureSet } from './textures';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onLandmarkDiscovered: (landmark: LandmarkInfo) => void;
  onChestOpened: () => void;
  onChestClaimed: (items: GameItem[]) => void;
  onOpenPreBossGift: () => void;
  onItemCollected: (item: GameItem, countAdded: number) => void;
  onFloatingDamage: (event: FloatingDamageEvent) => void;
  onToast: (message: string) => void;
  onOpenShop: (shopType: ShopType, npcNameAr: string, buildingNameAr: string) => void;
  onOpenHomeMenu: () => void;
  onOpenShadowEvolution: () => void;
  onOpenWarCommander: () => void;
  onOpenNpcDialogue: (dialogue: NpcDialogueData) => void;
  onBossVictory: (rewards: BossVictoryRewards) => void;
  onProgressChanged: () => void;
  onPauseRequested: () => void;
  onContextLost: () => void;
}

// Pre-allocated math helpers outside the render loop (Zero GC)
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _camOrigin = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camClamped = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _npcImpactTmp = new THREE.Vector3();
const _carryPos = new THREE.Vector3();
const _wingTargetPos = new THREE.Vector3();
const _brooksBladeWorldTmp = new THREE.Vector3();
const _npcPlayerCtx: NpcPlayerContext = {
  pos: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  speed: 0,
  isSprinting: false,
  hasSword: false,
  isAttacking: false,
  insideBuildingId: null,
  timeOfDay: 'noon',
};

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class RawCityEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly audio: AudioEngine;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;

  private textures: ProceduralTextureSet;
  private materials: MaterialLibrary;
  private equipMaterials: EquipmentMaterialSet;
  private physics: CollisionWorld;
  private atmosphere: AtmosphereSystem;
  private city: BuiltCity;
  private buildings: CityBuildingsSystem;
  private npcs: NpcManager;
  private starterChest: StarterChestObject;
  private arsenalChest: ArsenalChestObject;
  private preBossChest: PreBossGiftChestObject;
  private trainingDummy: TrainingDummyObject;
  private combatVfx: CombatVfxSystem;
  private character: PlayerCharacter;
  private bossArena: BossArenaSystem;
  private firstGuardian: FirstGuardianBoss;
  private giantInvasion: GiantInvasionManager;
  private shadows: ShadowSystem;
  private customMap: CustomMapRuntime;
  private war: KingdomWarSystem;
  private readonly bossCallbacks: BossUpdateCallbacks;
  private readonly giantCallbacks: GiantInvasionCallbacks;
  private readonly warCallbacks: WarSimulationCallbacks;
  private preBossModalTimer = 0;

  // Small non-blocking Training Ember Brazier for flat-ground HP/healing testing
  private readonly brazierPos = new THREE.Vector3(3.8, 0.1, 19.6);
  private readonly brazierAvoidCircles: AvoidCircle[] = [
    { id: '__brazier__', x: 3.8, z: 19.6, y: 0.1, radius: 1.25 },
  ];
  private brazierGroup = new THREE.Group();
  private brazierGeos: THREE.BufferGeometry[] = [];
  private brazierMats: THREE.Material[] = [];
  private brazierTickCooldown = 0;

  private settings: GameSettings;
  private mode: 'menu' | 'playing' | 'paused' = 'menu';

  // Player kinematics
  private playerPos = new THREE.Vector3(0, 0.12, 16);
  private playerVel = new THREE.Vector3();
  private playerRotY = Math.PI;
  private prevPlayerRotY = Math.PI;
  private sprintStreakTimer = 0;
  private isGrounded = true;
  private currentSurface: SurfaceMaterial = 'stone';
  private movementState: MovementState = 'idle';
  private stamina = 1.0;

  // Player health, progression, currency & combat cooldowns
  private baseMaxHp = 100;
  private hp = 100;
  private maxHp = 100;
  private baseMaxEnergy = 100;
  private energy = 100;
  private maxEnergy = 100;
  private coins = 120;
  private shadowShards = 0;
  private xp = 0;
  private level = 1;
  private firstGuardianDefeated = false;
  private guardianClearCount = 0;

  // Automatic Rescue Flight & Raised Stone Sanctuary state
  private rescuePhase: RescuePhase = 'idle';
  private rescueTimer = 0;
  private rescueUsedForCurrentBoss = false;
  private pendingRescueTrigger = false;
  private rescueOriginPos = new THREE.Vector3();
  private rescueSupportStartPos = new THREE.Vector3();
  private rescueReturnArenaPos = new THREE.Vector3();
  private rescueWingPos = new THREE.Vector3();
  private rescuePrevWingPos = new THREE.Vector3();
  private rescueFlightWaypoints: THREE.Vector3[] = [];
  private rescueReturnWaypoints: THREE.Vector3[] = [];
  private rescuePreHealHp = 0;
  private rescueFlapAudioTick = 0;
  private rescueTrailTick = 0;
  private rescueHealVfxTick = 0;

  private abilityCooldownRemaining = 0;
  private abilityCooldownTotal = 0;
  private hoodieAbilityCooldownRemaining = 0;
  private hoodieAbilityCooldownTotal = 30;
  private dodgeCooldown = 0;
  private dodgeTimer = 0;
  private dodgeDir = new THREE.Vector3(0, 0, 1);
  private bossBumpCooldown = 0;
  private comboTargetPos: THREE.Vector3 | null = null;
  private comboJumpTriggered = false;
  private comboCamBlend = 0;
  private cameraShake = 0;
  private floatingDmgId = 1;

  // Guardian Anime Combo, Execution, Thunder & Boss Arena state
  private inBossArena = false;
  private bossSeqCounter = 1;
  private animeComboTarget: { kind: 'boss' | 'giant' | 'enemy' | 'war_enemy' | 'dummy' | 'evolution_guardian'; id?: string } | null = null;
  private animeCamBlend = 0;
  private animeDashTrailTimer = 0;
  private animeDashSfxPlayed = false;
  private animeAerialJumpTriggered = false;
  private animeStrikeCount = 0;

  private executionTarget: { kind: 'boss' | 'giant' | 'enemy' | 'war_enemy' | 'dummy' | 'evolution_guardian'; id?: string } | null = null;
  private executionDashSfxPlayed = false;
  private executionDashTrailTimer = 0;
  private thunderTarget: { kind: 'boss' | 'giant' | 'enemy' | 'war_enemy' | 'dummy' | 'evolution_guardian'; id?: string } | null = null;
  private brooksComboTarget: { kind: 'boss' | 'giant' | 'enemy' | 'war_enemy' | 'dummy' | 'evolution_guardian'; id?: string } | null = null;
  private brooksJumpTriggered = false;
  private brooksCamBlend = 0;
  private impactFrame: ImpactFrameSnapshot | null = null;
  private impactFrameTimer = 0;
  private impactFrameSeq = 1;
  private bossDefeatCinematicTimer = 0;
  private currentBossRunIsFirstClear = false;
  private bossRewardGrantedForRun = false;
  private rewardedGiantIdsForRun = new Set<string>();
  private varkonShadowRemnantSpawnedForRun = false;
  private foundingShadowExtractedForRun = false;
  private giantInvasionTriggeredForRun = false;
  private encounterCompletedForRun = false;
  private giantInvasionSinkProgress = 0;

  // Smooth cinematic 3rd-method Boss Gate entry state (no loading screen)
  private bossGateEntryPhase: 'idle' | 'opening' | 'walking' = 'idle';
  private bossGateEntryTimer = 0;
  private bossGateStepTick = 0;
  private bossGateStartPos = new THREE.Vector3();

  // Inventory, Equipment & Missions state
  private inventory: GameItem[] = [];
  private equipped: EquippedGear = {
    hoodieId: null,
    shirtId: null,
    pantsId: null,
    shoesId: null,
    swordId: null,
    crownId: null,
  };
  private completedMissionIds = new Set<string>();

  // Third-person camera state
  private cameraYaw = Math.PI;
  private cameraPitch = 0.28;
  private cameraDistance = 5.4;
  private effectiveCamDistance = 5.4;
  private currentCamPos = new THREE.Vector3(0, 3.2, 21);
  private currentLookAt = new THREE.Vector3(0, 1.4, 16);
  private menuOrbitAngle = 0.35;

  // Discovery & progression
  private discoveredIds = new Set<string>(['sahat-al-yasmin']);
  private nearbyLandmark: LandmarkInfo | null = null;
  private playTimeSeconds = 0;

  // Input state (PC + Mobile)
  private keys = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private hasLastPointer = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private isPointerLocked = false;

  // Loop & timing
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private hudTimer = 0;
  private hudInventoryDirty = true;
  private cachedInventoryHud: GameItem[] = [];
  private hudLandmarksDirty = true;
  private cachedDiscoveredIds: string[] = [];
  private hudMissionsDirty = true;
  private cachedCompletedMissionIds: string[] = [];
  private readonly fpsFrameTimes = new Float64Array(512);
  private fpsHead = 0;
  private fpsSampleCount = 0;
  private fpsLastSampleMs = 0;
  private fpsLastUiRefreshMs = 0;
  private currentFps = 0;
  private currentFrameTimeMs = 0;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    audio: AudioEngine,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.audio = audio;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyQualityAndSize();

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, w / h, 0.15, 650);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.materials = createMaterialLibrary(this.textures, this.isSoftwareGl);
    this.equipMaterials = createEquipmentMaterials(maxAniso);
    this.physics = new CollisionWorld();
    this.atmosphere = new AtmosphereSystem(this.scene, this.isSoftwareGl);

    this.city = buildSyrianCity(this.materials, this.physics);
    this.scene.add(this.city.root);

    this.buildings = new CityBuildingsSystem(
      this.materials,
      this.equipMaterials,
      this.physics,
    );
    this.scene.add(this.buildings.root);

    this.npcs = new NpcManager(this.buildings.getShopkeeperAnchors(), this.textures, this.physics);
    this.scene.add(this.npcs.root);

    this.starterChest = new StarterChestObject(
      this.materials,
      this.equipMaterials,
      this.physics,
    );
    this.scene.add(this.starterChest.root);

    this.arsenalChest = new ArsenalChestObject(
      this.materials,
      this.equipMaterials,
      this.physics,
    );
    this.scene.add(this.arsenalChest.root);

    this.preBossChest = new PreBossGiftChestObject(
      this.materials,
      this.equipMaterials,
      this.physics,
    );
    this.scene.add(this.preBossChest.root);

    this.trainingDummy = new TrainingDummyObject(this.materials, this.physics);
    this.scene.add(this.trainingDummy.root);

    this.buildTrainingBrazier();
    this.scene.add(this.brazierGroup);

    this.combatVfx = new CombatVfxSystem();
    this.scene.add(this.combatVfx.root);

    this.character = new PlayerCharacter(this.textures, this.equipMaterials);
    this.character.root.position.copy(this.playerPos);
    this.character.root.rotation.y = this.playerRotY;
    this.scene.add(this.character.root);

    this.bossArena = new BossArenaSystem(this.materials, this.physics);
    this.scene.add(this.bossArena.root);

    this.physics.buildNavGrid(this.brazierAvoidCircles);

    this.firstGuardian = new FirstGuardianBoss();
    this.scene.add(this.firstGuardian.root);

    this.giantInvasion = new GiantInvasionManager();
    this.scene.add(this.giantInvasion.root);

    this.shadows = new ShadowSystem();
    this.scene.add(this.shadows.root);

    this.customMap = new CustomMapRuntime(this.materials, this.physics);
    this.scene.add(this.customMap.root);

    this.war = new KingdomWarSystem();
    this.scene.add(this.war.root);

    this.bossCallbacks = {
      onBossEncounterStart: () => {
        this.audio.startBossBattleMusic();
      },
      onRoarStart: (seqId) => {
        this.audio.playBossRoarOnce(String(seqId));
      },
      onFiftyPercentHealthAudio: (seqId) => {
        this.audio.playBossTransformationOnce(`transform-${seqId}`);
      },
      onPhaseChange: (_phase, bannerAr) => {
        this.callbacks.onToast(bannerAr);
      },
      onPlayerHit: (rawDamage, reasonAr, knockbackDir) => {
        if (
          this.rescuePhase !== 'idle' ||
          this.firstGuardian.isTransformCinematicActive() ||
          this.giantInvasion.isCinematicLocked()
        ) {
          return;
        }
        if (this.dodgeTimer <= 0) {
          this.playerVel.x += knockbackDir.x * 7.5;
          this.playerVel.z += knockbackDir.z * 7.5;
        }
        this.applyPlayerDamage(rawDamage, reasonAr);
      },
      onShadowHit: (rawDamage, _reasonAr) => {
        const dmg = this.shadows.applyDamageToSRankShadow(rawDamage, this.combatVfx);
        if (dmg > 0 && !this.shadows.getSRankCombatTarget()) {
          this.callbacks.onToast('فارس الهاوية أزرايل تراجع مؤقتاً لإعادة شحن ظله!');
        }
      },
      onBossSlamVfx: (pos, radius, intensity, colorHex) => {
        this.combatVfx.spawnBossShockwave(
          pos,
          colorHex ?? 0xff5a36,
          Math.max(9, radius * 2.1 * Math.max(0.8, intensity * 0.7)),
        );
      },
      onAreaTelegraph: (pos, radius, colorHex) => {
        this.combatVfx.spawnAreaTelegraph(pos, radius, colorHex ?? 0x38bdf8);
      },
      onAdaptiveDefenseFlare: (pos) => {
        this.audio.playBossAdaptiveFlare();
        this.combatVfx.spawnBlueWhiteLightningBurst(pos, 4.6, 2);
      },
      onBossDefeatPulse: (pos, isFinal) => {
        this.combatVfx.spawnBossDefeatPulse(pos, isFinal);
        if (isFinal) {
          this.audio.playBossDefeatCollapse();
          this.triggerImpactFrame('boss-defeat', 'نهاية العملاق المؤسس!', 0.22);
        }
      },
      onCameraShake: (amount) => {
        this.cameraShake = Math.max(this.cameraShake, amount);
      },
      onParrySound: () => {
        this.audio.playBossParry();
      },
      onSlamSound: () => {
        this.audio.playBossSlam();
      },
      onFootstep: (pos, isFounding) => {
        this.audio.playTitanFootstep(isFounding);
        this.combatVfx.spawnFootstepDust(pos, true, isFounding ? 0xdfd1b8 : 0xd5c4ae);
      },
      onAttackingStrikeSound: (kind) => {
        this.audio.playAttackingTitanAttack(kind);
      },
      onFoundingAttackSound: (kind) => {
        if (kind === 'shadow-counter') {
          this.audio.playBossCounterSlam();
          return;
        }
        this.audio.playFoundingTitanAttack(kind);
      },
      onTransformBuildup: (pos) => {
        this.combatVfx.spawnTitanTransformBurst(pos, 'buildup');
      },
      onTransformSwap: (pos) => {
        this.audio.playTitanTransformBurst();
        this.combatVfx.spawnTitanTransformBurst(pos, 'eruption');
        this.triggerImpactFrame('titan-transform', 'THE FOUNDING TITAN · العملاق المؤسس', 0.34);
      },
      onFiftyPercentElectricEvent: (pos) => {
        this.audio.playFiftyPercentElectricEvent();
        this.combatVfx.spawnBlueWhiteLightningBurst(pos, 7.6, 5);
        this.bossArena.triggerBluePulse(2.5);
        this.cameraShake = Math.max(this.cameraShake, 0.72);
        this.triggerImpactFrame('electric-surge', 'تفريغ كهربائي 50% · طاقة العملاق!', 0.24);
      },
      onPhase2BattleMusicStart: () => {
        this.audio.startBossBattleMusic();
      },
      onEnragedStart: (pos) => {
        this.audio.setFoundingBattleMusicEnraged(true);
        this.combatVfx.spawnBlueWhiteLightningBurst(pos, 7.6, 4);
        this.cameraShake = Math.max(this.cameraShake, 0.62);
        this.triggerImpactFrame('enraged', 'وضع الهيجان · ENRAGED (+15% سرعة)', 0.26);
        this.callbacks.onToast('تحذير: العملاق المؤسس دخل وضع الهيجان (+15% سرعة هجوم)!');
      },
      onLightningTelegraph: (targetPos, radius) => {
        this.combatVfx.spawnLightningTelegraph(targetPos, radius);
      },
      onFoundingLightningStrike: (targetPos) => {
        this.combatVfx.spawnFoundingLightningStrike(targetPos);
      },
      onElectricBurstVfx: (pos, radius, boltCount) => {
        this.combatVfx.spawnBlueWhiteLightningBurst(pos, radius, boltCount);
      },
      onElectricAuraSpark: (pos) => {
        this.combatVfx.spawnEnragedElectricSpark(pos, 3.0);
      },
      onSteamVfx: (pos, radius, colorHex, count) => {
        this.combatVfx.spawnTitanSteamBurst(pos, radius, colorHex, count);
      },
    };

    this.giantCallbacks = {
      onWallShakeStart: () => {
        this.audio.playWallShakeRumble();
        this.cameraShake = Math.max(this.cameraShake, 0.42);
        this.callbacks.onToast('تحذير: سقف وجدران الساحة تهتز بعنف!');
      },
      onWallCrackStart: () => {
        this.audio.playWallCrackShatter();
        this.cameraShake = Math.max(this.cameraShake, 0.58);
        this.callbacks.onToast('السقف والجدران تتشقق! عمالقة الحجر على وشك السقوط!');
      },
      onWallBreachImpact: (wallPos, inwardDir, isMain) => {
        this.combatVfx.spawnWallBreachDebris(wallPos, inwardDir, isMain, ARENA_CENTER.y);
        this.cameraShake = Math.max(this.cameraShake, isMain ? 0.68 : 0.42);
      },
      onMainGiantEmerge: () => {
        this.audio.playMainGiantEmergeRoar();
        this.triggerImpactFrame('giant-emerge', 'عملاق السور يسقط من السقف!', 0.28);
        this.callbacks.onToast('تحطّم السقف! عملاق السور المدرع يهبط بقوة!');
      },
      onSmallGiantEmerge: (idx) => {
        this.audio.playSmallGiantEmergeGrowl(idx);
        this.cameraShake = Math.max(this.cameraShake, 0.36);
      },
      onCeilingDropImpact: (giant) => {
        const isMain = giant.variant === 'main';
        this.audio.playGiantCeilingImpact(isMain);
        this.combatVfx.spawnGiantStompDust(giant.position, isMain ? 5.6 : 3.4, ARENA_CENTER.y);
        _npcImpactTmp.set(0, 1, 0);
        this.combatVfx.spawnWallBreachDebris(giant.position, _npcImpactTmp, isMain, ARENA_CENTER.y);
        this.cameraShake = Math.max(this.cameraShake, isMain ? 0.85 : 0.48);
      },
      onFightBegin: () => {
        this.callbacks.onToast('تصدّى لعملاق السور والعمالقة الصغار لفتح بوابة الخروج وإيقاف المعركة!');
      },
      onGiantFootstep: (isMain, pos) => {
        this.audio.playGiantFootstep(isMain);
        if (isMain) {
          this.combatVfx.spawnFootstepDust(pos, true, 0xc7bba6);
        }
      },
      onGiantAttackStart: (giant, kind) => {
        const soundKind =
          kind === 'giant-pauldron-rush'
            ? 'rush'
            : kind === 'giant-stomp-quake' || kind === 'giant-earth-slam' || kind === 'heavy-smash'
              ? 'smash'
              : kind === 'quick-swipe'
                ? 'swipe'
                : 'cleave';
        this.audio.playGiantAttack(giant.variant === 'main', soundKind);
      },
      onGiantAttackImpact: (giant, kind, damage, hitPos, isAoE, aoeRadius) => {
        if (this.giantInvasion.isCinematicLocked()) return;
        const isGroundImpact =
          isAoE ||
          kind === 'giant-stomp-quake' ||
          kind === 'giant-earth-slam' ||
          kind === 'heavy-smash';
        if (isGroundImpact) {
          this.combatVfx.spawnGiantStompDust(hitPos, aoeRadius, ARENA_CENTER.y);
          this.cameraShake = Math.max(this.cameraShake, giant.variant === 'main' ? 0.45 : 0.25);
        }

        const dx = this.playerPos.x - hitPos.x;
        const dz = this.playerPos.z - hitPos.z;
        const distToHit = Math.hypot(dx, dz);
        const reach = isAoE ? aoeRadius : Math.max(2.6, aoeRadius * 0.75);
        if (distToHit <= reach && Math.abs(this.playerPos.y - ARENA_CENTER.y) < 3.4) {
          if (this.dodgeTimer <= 0) {
            const kb = giant.variant === 'main' ? 7.2 : 4.8;
            const kLen = Math.max(0.01, Math.hypot(this.playerPos.x - giant.position.x, this.playerPos.z - giant.position.z));
            this.playerVel.x += ((this.playerPos.x - giant.position.x) / kLen) * kb;
            this.playerVel.z += ((this.playerPos.z - giant.position.z) / kLen) * kb;
          }
          this.applyPlayerDamage(damage, giant.nameAr);
        }
      },
      onGiantDamaged: (_giant, _amount, defeatedNow) => {
        if (defeatedNow) {
          this.emitHud();
        }
      },
      onGiantDefeated: (giant) => {
        this.audio.playGiantDefeat(giant.variant === 'main');
        this.combatVfx.spawnGiantStompDust(
          giant.position,
          giant.variant === 'main' ? 3.4 : 2.1,
          ARENA_CENTER.y,
        );
        this.cameraShake = Math.max(this.cameraShake, giant.variant === 'main' ? 0.56 : 0.34);

        const wallTitanRewardCoins = 500;
        let coinRewardGrantedNow = false;
        if (!this.rewardedGiantIdsForRun.has(giant.id)) {
          this.rewardedGiantIdsForRun.add(giant.id);
          this.coins += wallTitanRewardCoins;
          coinRewardGrantedNow = true;
          this.audio.playCoin();
          this.callbacks.onProgressChanged();
        }

        // Spawn extractable Shadow Remnant right where this wall giant fell!
        if (this.inBossArena) {
          const sourceId =
            giant.variant === 'main' ? GIANT_MAIN_SOURCE_ID : GIANT_SMALL_SOURCE_ID;
          const remnantPos = giant.position.clone();
          remnantPos.y = ARENA_CENTER.y;
          this.bossArena.resolveArenaConstraints(remnantPos, 0.9, false);
          if (this.shadows.spawnMonsterRemnant(sourceId, remnantPos, true, false, giant.id)) {
            this.audio.playShadowRemnantAppear();
          }
        }

        const coinNote = coinRewardGrantedNow ? ` (+${wallTitanRewardCoins} د.س)` : '';
        this.callbacks.onToast(
          giant.variant === 'main'
            ? `سقط عملاق السور المدرع${coinNote}! يمكنك استخراج ظله (F)!`
            : `تم إسقاط ${giant.nameAr}${coinNote}! اقترب لاستخراج ظله (F)`,
        );
      },
      onEncounterVictory: () => {
        this.completeFullArenaEncounter();
      },
    };

    this.warCallbacks = {
      physics: this.physics,
      combatVfx: this.combatVfx,
      playerPos: this.playerPos,
      playerRotY: this.playerRotY,
      inBossArena: this.inBossArena,
      onPlayerDamaged: (damage, reasonAr, knockDir) => {
        if (!this.inBossArena) {
          this.applyPlayerDamage(damage, reasonAr);
          this.playerVel.x += knockDir.x * 3.8;
          this.playerVel.z += knockDir.z * 3.8;
        }
      },
      onFloatingDamage: (pos, damage, labelAr, kind) => {
        this.emitProjectedDamage(pos, damage, labelAr, kind);
      },
      onGrantBossReward: (_bossId: WarBossId, coins: number, weaponId: string, nameAr: string) => {
        this.coins += coins;
        const tpl = ITEM_CATALOG[weaponId];
        if (tpl && !this.inventory.some((i) => i.id === tpl.id)) {
          const added = this.addItemToInventory(tpl, 1);
          this.callbacks.onItemCollected(added, 1);
        }
        this.grantXp(260);
        this.audio.playCoin();
        this.callbacks.onToast(
          `هزمت ${nameAr}! +${coins.toLocaleString('en-US')} عملة وسلاح أسطوري!`,
        );
        this.callbacks.onProgressChanged();
        this.emitHud();
      },
      onApplyDefeatPenalty: (wave) => {
        const coinsLost = Math.min(
          Math.max(0, this.coins),
          Math.round(Math.max(0, this.coins) * (wave === 2 ? 0.3 : 0.22)),
        );
        const shardsLost = Math.min(
          this.shadowShards,
          Math.round(this.shadowShards * (wave === 2 ? 0.25 : 0.18)),
        );
        this.coins = Math.max(0, this.coins - coinsLost);
        this.shadowShards = Math.max(0, this.shadowShards - shardsLost);
        this.audio.playPenaltyWarning();
        this.callbacks.onProgressChanged();
        this.emitHud();
        return { coinsLost, shardsLost };
      },
      onGrantWarVictoryBonus: (_wave, coins, shards) => {
        this.coins += coins;
        this.shadowShards += shards;
        this.grantXp(500);
        this.audio.playUpgradeSuccess();
        this.callbacks.onToast(
          `نصر المملكة! +${coins.toLocaleString('en-US')} عملة و+${shards} شظايا ظلال`,
        );
        this.callbacks.onProgressChanged();
        this.emitHud();
      },
      onExtractBossShadow: (bossId, success, chancePct, nameAr) => {
        if (success) {
          this.shadows.addExtractedWarBossShadow(bossId, this.playerPos);
          this.audio.playShadowExtractSuccess(true);
          this.callbacks.onToast(`نجح استخراج ظل ${nameAr} بنسبة ${chancePct}%!`);
        } else {
          this.audio.playShadowExtractFail();
          this.callbacks.onToast(
            `فشل استخراج ظل ${nameAr} (${chancePct}%) — انتهت المحاولة الوحيدة`,
          );
        }
        this.callbacks.onProgressChanged();
        this.emitHud();
      },
      onWarHornSound: () => this.audio.playWarHorn(),
      onDistantArmyAmbience: () => this.audio.playDistantWarArmyAmbience(),
      onBossSkillSound: (bossId) => {
        this.audio.playSpecialAbility(
          bossId === 'war-boss-destruction'
            ? 'seismic-lava-smash'
            : bossId === 'war-boss-hunter'
              ? 'crimson-blood-slash'
              : 'abyssal-void-cleave',
        );
      },
      onCommanderSkillSound: () => this.audio.playCommanderWarCry(),
      onRebuildSound: () => this.audio.playWarRebuild(),
      findNearestCitizen: (origin, maxRange) =>
        this.npcs.findNearestAttackableCitizen(origin, maxRange, PLAYER_SPAWN_SANCTUARY),
      onAttackCitizen: (attackerPos, range, damage) =>
        this.npcs.applyMonsterAttackOnCitizen(
          attackerPos,
          range,
          damage,
          (pos) => this.combatVfx.spawnDefeatPuff(pos),
          PLAYER_SPAWN_SANCTUARY,
        ),
      onToast: (msgAr) => this.callbacks.onToast(msgAr),
      onStateDirty: () => {
        this.callbacks.onProgressChanged();
        this.emitHud();
      },
    };

    this.audio.preloadBossRoar();
    this.audio.preloadBossTransformationAudio();
    this.audio.preloadFoundingBattleMusic();

    this.atmosphere.applyTimeOfDay(
      this.settings.timeOfDay,
      this.scene,
      this.renderer,
      this.materials,
      this.settings.shadowsEnabled,
      this.isSoftwareGl,
    );
    const lowPowerMode = this.settings.graphicsQuality === 'low' || this.isSoftwareGl;
    this.atmosphere.setShadowQuality(this.settings.graphicsQuality, this.isSoftwareGl);
    this.character.setLowPowerLights(lowPowerMode);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private buildTrainingBrazier(): void {
    this.brazierGroup.position.copy(this.brazierPos);
    const bowlGeo = new THREE.CylinderGeometry(0.46, 0.3, 0.24, 12);
    this.brazierGeos.push(bowlGeo);
    const bowl = new THREE.Mesh(bowlGeo, this.materials.wroughtIron);
    bowl.position.y = 0.12;
    bowl.castShadow = true;
    bowl.receiveShadow = true;
    this.brazierGroup.add(bowl);

    const emberGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.08, 10);
    this.brazierGeos.push(emberGeo);
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xb83814,
      emissive: 0xff5a1f,
      emissiveIntensity: 1.5,
      roughness: 0.75,
    });
    this.brazierMats.push(emberMat);
    const embers = new THREE.Mesh(emberGeo, emberMat);
    embers.position.y = 0.23;
    this.brazierGroup.add(embers);
  }

  private applyQualityAndSize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    let maxDpr = 2;
    if (this.settings.graphicsQuality === 'low') maxDpr = 1;
    else if (this.settings.graphicsQuality === 'medium') maxDpr = 1.5;

    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxDpr));
    this.renderer.setSize(w, h, false);
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    const lowPowerMode = this.settings.graphicsQuality === 'low' || this.isSoftwareGl;
    this.atmosphere?.setShadowQuality(this.settings.graphicsQuality, this.isSoftwareGl);
    this.character?.setLowPowerLights(lowPowerMode);
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.camera.fov = next.fov;
    this.camera.updateProjectionMatrix();
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.shadowsEnabled;
    this.applyQualityAndSize();
    this.atmosphere.applyTimeOfDay(
      next.timeOfDay,
      this.scene,
      this.renderer,
      this.materials,
      next.shadowsEnabled,
      this.isSoftwareGl,
    );
    this.audio.setVolumes(next.masterVolume, next.ambientVolume);
  }

  public applyCustomMapData(data: CustomMapData | null): void {
    this.customMap.applyMapData(data);
    if (data?.environment?.timeOfDayOverride) {
      this.atmosphere.applyTimeOfDay(
        data.environment.timeOfDayOverride,
        this.scene,
        this.renderer,
        this.materials,
        this.settings.shadowsEnabled,
        this.isSoftwareGl,
      );
    } else {
      this.atmosphere.applyTimeOfDay(
        this.settings.timeOfDay,
        this.scene,
        this.renderer,
        this.materials,
        this.settings.shadowsEnabled,
        this.isSoftwareGl,
      );
    }
    this.emitHud();
  }

  public getPlayerCoordinates(): { x: number; y: number; z: number; yaw: number } {
    return {
      x: Number(this.playerPos.x.toFixed(1)),
      y: Number(this.playerPos.y.toFixed(1)),
      z: Number(this.playerPos.z.toFixed(1)),
      yaw: Number(this.playerRotY.toFixed(2)),
    };
  }

  public setMode(mode: 'menu' | 'playing' | 'paused'): void {
    this.mode = mode;
    this.hasLastPointer = false;
    this.renderer.domElement.style.cursor = mode === 'playing' ? 'none' : '';
    if (mode === 'menu') {
      this.shadows.cancelFoundingSummonCinematic();
      this.audio.stopFoundingSummonAudio();
      this.audio.stopFoundingBattleMusic();
      this.audio.stopBossTransformationAudio();
    } else {
      this.audio.setFoundingBattleMusicPaused(mode !== 'playing');
    }
    if (mode === 'playing') {
      this.requestPointerLock();
    } else {
      this.keys.clear();
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
      this.virtualSprint = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
  }

  public loadSave(save: SaveData): void {
    this.audio.stopFoundingBattleMusic();
    this.audio.stopBossTransformationAudio();
    this.bossArena.setEnragedAtmosphere(false);
    // Always exit boss arena cleanly on save load so player isn't trapped in a stale arena state
    if (this.inBossArena) {
      this.inBossArena = false;
      this.audio.stopBossRoar();
      this.audio.stopBossTransformationAudio();
      this.audio.stopFoundingBattleMusic();
      this.bossArena.setGateLocked(false);
      this.firstGuardian.resetToDormant();
      this.giantInvasion.reset(this.bossArena);
      this.giantInvasionTriggeredForRun = false;
      this.foundingShadowExtractedForRun = false;
      this.encounterCompletedForRun = false;
      this.giantInvasionSinkProgress = 0;
      this.physics.resetCityBounds();
      this.atmosphere.setUndergroundArenaMode(
        false,
        this.settings.timeOfDay,
        this.scene,
        this.renderer,
        this.materials,
        this.settings.shadowsEnabled,
        this.isSoftwareGl,
      );
    }

    const bounds = this.physics.getPlayBounds();
    const rawPos = save.playerPosition.y < -20 ? SURFACE_RETURN_SPAWN : save.playerPosition;
    const clampedX = THREE.MathUtils.clamp(rawPos.x, bounds.minX + 2, bounds.maxX - 2);
    const clampedZ = THREE.MathUtils.clamp(rawPos.z, bounds.minZ + 2, bounds.maxZ - 2);
    const groundAtSave = this.physics.getGroundAt(clampedX, clampedZ, rawPos.y + 3);
    const loadedY =
      clampedX !== rawPos.x || clampedZ !== rawPos.z
        ? groundAtSave.height
        : rawPos.y;
    this.playerPos.set(clampedX, loadedY, clampedZ);
    this.physics.resolveHorizontal(this.playerPos, 0.38, 2.08);
    this.playerVel.set(0, 0, 0);
    this.playerRotY = save.playerRotationY;
    this.cameraYaw = save.cameraYaw;
    this.cameraPitch = THREE.MathUtils.clamp(save.cameraPitch, -0.25, 1.1);
    this.discoveredIds = new Set(save.discoveredLandmarks);
    this.hudLandmarksDirty = true;
    this.playTimeSeconds = save.playTimeSeconds;
    this.baseMaxHp = save.maxHp || 100;
    this.coins = typeof save.coins === 'number' && Number.isFinite(save.coins) ? save.coins : 120;
    this.shadowShards =
      typeof save.shadowShards === 'number' && Number.isFinite(save.shadowShards)
        ? Math.max(0, Math.floor(save.shadowShards))
        : 0;
    this.xp = typeof save.xp === 'number' && Number.isFinite(save.xp) ? save.xp : 0;
    this.level = typeof save.level === 'number' && save.level >= 1 ? save.level : 1;
    this.firstGuardianDefeated = Boolean(save.firstGuardianDefeated);
    this.guardianClearCount = typeof save.guardianClearCount === 'number' ? save.guardianClearCount : 0;
    this.bossGateEntryPhase = 'idle';
    this.bossGateEntryTimer = 0;
    this.bossRewardGrantedForRun = false;
    this.rewardedGiantIdsForRun.clear();
    this.bossArena.setSurfaceGateOpen(false, true);

    this.resetRescueSequenceState();
    this.rescueUsedForCurrentBoss = false;
    this.abilityCooldownRemaining = 0;
    this.abilityCooldownTotal = 0;
    this.hoodieAbilityCooldownRemaining = 0;
    this.hoodieAbilityCooldownTotal = 30;
    this.dodgeTimer = 0;
    this.comboTargetPos = null;
    this.comboJumpTriggered = false;
    this.comboCamBlend = 0;
    this.animeComboTarget = null;
    this.animeCamBlend = 0;
    this.animeStrikeCount = 0;
    this.executionTarget = null;
    this.executionDashSfxPlayed = false;
    this.executionDashTrailTimer = 0;
    this.thunderTarget = null;
    this.brooksComboTarget = null;
    this.brooksJumpTriggered = false;
    this.brooksCamBlend = 0;
    this.impactFrame = null;
    this.impactFrameTimer = 0;
    this.bossDefeatCinematicTimer = 0;
    this.character.resetCombatPose();

    this.inventory = Array.isArray(save.inventory) ? save.inventory.map((i) => ({ ...i })) : [];
    this.hudInventoryDirty = true;
    this.equipped = {
      hoodieId: save.equipped?.hoodieId ?? null,
      shirtId: save.equipped?.shirtId ?? null,
      pantsId: save.equipped?.pantsId ?? null,
      shoesId: save.equipped?.shoesId ?? null,
      swordId: save.equipped?.swordId ?? null,
      crownId: save.equipped?.crownId ?? null,
    };
    this.completedMissionIds = new Set(save.completedMissionIds ?? []);
    this.hudMissionsDirty = true;
    this.starterChest.setState(save.starterChestOpened, save.starterChestClaimed);
    this.arsenalChest.setClaimed(Boolean(save.arsenalChestClaimed));
    this.preBossChest.setState(
      Boolean(save.preBossGiftOpened),
      Boolean(save.preBossGiftClaimed),
    );
    this.syncCharacterEquipment();
    this.syncPlayerDerivedStats(false);
    this.hp = THREE.MathUtils.clamp(save.hp ?? this.maxHp, 1, this.maxHp);
    const savedMaxEnergy = typeof save.maxEnergy === 'number' && save.maxEnergy >= 50 ? save.maxEnergy : this.maxEnergy;
    this.energy = THREE.MathUtils.clamp(
      typeof save.energy === 'number' ? (save.energy / Math.max(1, savedMaxEnergy)) * this.maxEnergy : this.maxEnergy,
      0,
      this.maxEnergy,
    );

    this.shadows.loadFromSave(
      Array.isArray(save.shadows) ? save.shadows : [],
      Array.isArray(save.summonedShadowIds) ? save.summonedShadowIds : [],
      save.equippedShadowId ?? null,
      Boolean(save.varkonShadowFirstClearAttemptUsed),
      this.playerPos,
      this.inBossArena,
      Array.isArray(save.retiredStarterShadowIds) ? save.retiredStarterShadowIds : [],
      save.bossExtractionAttempts,
    );
    this.war.loadState(save.kingdomWar);
    this.currentBossRunIsFirstClear = false;
    this.varkonShadowRemnantSpawnedForRun = false;
    this.foundingShadowExtractedForRun = false;

    this.character.root.position.copy(this.playerPos);
    this.character.root.rotation.y = this.playerRotY;

    const dist = this.cameraDistance;
    this.currentCamPos.set(
      this.playerPos.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * dist,
      this.playerPos.y + 1.74 + Math.sin(this.cameraPitch) * dist,
      this.playerPos.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * dist,
    );
    this.currentLookAt.set(this.playerPos.x, this.playerPos.y + 1.6, this.playerPos.z);
    this.emitHud();
  }

  public exportSaveData(): SaveData {
    const savePos = this.inBossArena ? SURFACE_RETURN_SPAWN : this.playerPos;
    const district = findDistrictAt(savePos.x, savePos.z);
    const shadowExport = this.shadows.exportState();
    return {
      version: 4,
      playerPosition: {
        x: Number(savePos.x.toFixed(2)),
        y: Number(savePos.y.toFixed(2)),
        z: Number(savePos.z.toFixed(2)),
      },
      playerRotationY: Number(this.playerRotY.toFixed(3)),
      cameraYaw: Number(this.cameraYaw.toFixed(3)),
      cameraPitch: Number(this.cameraPitch.toFixed(3)),
      currentDistrict: district.arabicName,
      discoveredLandmarks: Array.from(this.discoveredIds),
      playTimeSeconds: Math.round(this.playTimeSeconds),
      lastSavedAt: Date.now(),
      hp: Math.round(this.hp),
      maxHp: this.baseMaxHp,
      energy: Math.round(this.energy),
      maxEnergy: this.maxEnergy,
      coins: this.coins,
      shadowShards: this.shadowShards,
      xp: this.xp,
      level: this.level,
      firstGuardianDefeated: this.firstGuardianDefeated,
      guardianClearCount: this.guardianClearCount,
      inventory: this.inventory.map((i) => ({ ...i })),
      equipped: { ...this.equipped },
      starterChestOpened: this.starterChest.isOpened(),
      starterChestClaimed: this.starterChest.isClaimed(),
      arsenalChestClaimed: this.arsenalChest.isClaimed(),
      preBossGiftOpened: this.preBossChest.isOpened(),
      preBossGiftClaimed: this.preBossChest.isClaimed(),
      completedMissionIds: Array.from(this.completedMissionIds),
      ...shadowExport,
      kingdomWar: this.war.exportState(),
    };
  }

  private getEquippedSword(): GameItem | null {
    if (!this.equipped.swordId) return null;
    return this.inventory.find((i) => i.id === this.equipped.swordId) ?? null;
  }

  private getEquippedHoodie(): GameItem | null {
    if (!this.equipped.hoodieId) return null;
    return this.inventory.find((i) => i.id === this.equipped.hoodieId) ?? null;
  }

  private getEquippedItems(): GameItem[] {
    const ids = [
      this.equipped.hoodieId,
      this.equipped.shirtId,
      this.equipped.pantsId,
      this.equipped.shoesId,
      this.equipped.swordId,
      this.equipped.crownId,
    ];
    const items: GameItem[] = [];
    for (const id of ids) {
      if (!id) continue;
      const it = this.inventory.find((i) => i.id === id);
      if (it) items.push(it);
    }
    return items;
  }

  private getTotalDefense(): number {
    let total = 0;
    for (const it of this.getEquippedItems()) {
      if (it.stats.defense) total += it.stats.defense;
    }
    return total;
  }

  private getDefensePercent(): number {
    let pct = 0;
    for (const it of this.getEquippedItems()) {
      if (it.stats.defensePct) pct += it.stats.defensePct;
    }
    return Math.min(65, pct);
  }

  private getAttackMultiplier(): number {
    let pct = 0;
    const hasSword = Boolean(this.equipped.swordId);
    for (const it of this.getEquippedItems()) {
      if (it.stats.attackPowerPct) pct += it.stats.attackPowerPct;
      if (hasSword && it.stats.swordDamagePct) pct += it.stats.swordDamagePct;
    }
    return 1 + pct / 100;
  }

  private getSpecialEnergyMultiplier(): number {
    let pct = 0;
    for (const it of this.getEquippedItems()) {
      if (it.stats.specialEnergyPct) pct += it.stats.specialEnergyPct;
    }
    return 1 + pct / 100;
  }

  private getSpeedMultiplier(): number {
    let pct = 0;
    for (const it of this.getEquippedItems()) {
      if (it.stats.speedBonusPct) pct += it.stats.speedBonusPct;
    }
    return 1 + pct / 100;
  }

  private syncPlayerDerivedStats(scaleHpDelta = true): void {
    const prevMax = this.maxHp;
    const prevMaxEnergy = this.maxEnergy;
    let bonusHp = 0;
    let energyPct = 0;
    for (const it of this.getEquippedItems()) {
      if (it.stats.bonusHp) bonusHp += it.stats.bonusHp;
      if (it.stats.specialEnergyPct) energyPct += it.stats.specialEnergyPct;
    }
    const nextMax = Math.max(100, this.baseMaxHp + bonusHp);
    const nextMaxEnergy = Math.max(100, Math.round(this.baseMaxEnergy * (1 + energyPct / 100)));
    this.maxHp = nextMax;
    this.maxEnergy = nextMaxEnergy;
    if (scaleHpDelta) {
      if (nextMax > prevMax) {
        this.hp = Math.min(nextMax, this.hp + (nextMax - prevMax));
      } else {
        this.hp = Math.min(nextMax, this.hp);
      }
      if (nextMaxEnergy > prevMaxEnergy) {
        this.energy = Math.min(nextMaxEnergy, this.energy + (nextMaxEnergy - prevMaxEnergy));
      } else {
        this.energy = Math.min(nextMaxEnergy, this.energy);
      }
    }
  }

  private consumeEnergy(amount: number): void {
    if (amount <= 0) return;
    this.energy = Math.max(0, this.energy - amount);
  }

  private isBlockingRescueCinematic(): boolean {
    if (this.shadows.isFoundingSummonCinematicActive()) return true;
    if (this.bossDefeatCinematicTimer > 0) return true;
    if (
      this.inBossArena &&
      (this.firstGuardian.isTransformCinematicActive() || this.giantInvasion.isCinematicLocked())
    ) {
      return true;
    }
    if (this.character.getGuardianComboState().active) return true;
    if (this.character.getGuardianThunderState().active) return true;
    if (this.character.getActiveSpecialState().id === 'guardian-execution') return true;
    if (this.character.getActiveSpecialState().id === 'brooks-fire-combo') return true;
    return false;
  }

  private canTriggerAutomaticRescueNow(): boolean {
    return (
      this.mode === 'playing' &&
      this.inBossArena &&
      this.firstGuardian.status === 'fighting' &&
      !this.rescueUsedForCurrentBoss &&
      this.rescuePhase === 'idle'
    );
  }

  private maybeTriggerAutomaticRescue(): void {
    if (!this.canTriggerAutomaticRescueNow()) return;
    if (this.hp <= 0 || this.hp > this.maxHp * 0.28) return;
    if (this.isBlockingRescueCinematic()) {
      this.pendingRescueTrigger = true;
      return;
    }
    this.beginAutomaticRescue();
  }

  private resetRescueSequenceState(): void {
    this.rescuePhase = 'idle';
    this.rescueTimer = 0;
    this.pendingRescueTrigger = false;
    this.rescueFlightWaypoints = [];
    this.rescueReturnWaypoints = [];
    this.character.setSpecialBodyPose(null);
    this.shadows.setRescueControlOverride(null);
  }

  private beginAutomaticRescue(): void {
    if (this.rescueUsedForCurrentBoss || this.rescuePhase !== 'idle') return;
    this.rescueUsedForCurrentBoss = true;
    this.pendingRescueTrigger = false;
    this.rescuePhase = 'approaching';
    this.rescueTimer = 0;
    this.rescueOriginPos.copy(this.playerPos);
    this.rescueOriginPos.y = Math.max(ARENA_CENTER.y, this.playerPos.y);
    clampPointInsideBossArena(this.rescueOriginPos, 1.85);

    this.rescueReturnArenaPos.set(
      THREE.MathUtils.clamp(this.rescueOriginPos.x, -10.5, 10.5),
      ARENA_CENTER.y,
      THREE.MathUtils.clamp(this.rescueOriginPos.z, ARENA_CENTER.z - 4, ARENA_CENTER.z + 13),
    );
    this.bossArena.resolveArenaConstraints(this.rescueReturnArenaPos, 0.85, false);

    // Build collision-safe flight waypoints strictly inside the same boss castle (clear of pillars & walls)
    const cruiseY = ARENA_CENTER.y + 8.4;
    this.rescueFlightWaypoints = buildArenaSafeFlightPath(
      this.rescueOriginPos,
      ARENA_RESCUE_PLATFORM_POS,
      cruiseY,
    );
    this.rescueReturnWaypoints = buildArenaSafeFlightPath(
      ARENA_RESCUE_PLATFORM_POS,
      this.rescueReturnArenaPos,
      cruiseY,
    );

    this.shadows.ensureSRankCombatReady(this.playerPos, true);
    this.shadows.ensureRescueSupportReady(this.playerPos, true);
    if (!this.shadows.getSupportShadowWorldPos(this.rescueSupportStartPos)) {
      this.rescueSupportStartPos.set(
        this.playerPos.x + 2.8,
        this.playerPos.y,
        this.playerPos.z + 2.2,
      );
    }

    this.character.resetCombatPose();
    this.dodgeTimer = 0;
    this.comboTargetPos = null;
    this.comboJumpTriggered = false;
    this.comboCamBlend = 0;
    this.animeComboTarget = null;
    this.animeCamBlend = 0;
    this.executionTarget = null;
    this.thunderTarget = null;
    this.playerVel.set(0, 0, 0);
    this.keys.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;

    this.rescueWingPos.copy(this.rescueSupportStartPos);
    this.rescuePrevWingPos.copy(this.rescueWingPos);
    this.rescueFlapAudioTick = 0;
    this.rescueTrailTick = 0;
    this.rescueHealVfxTick = 0;
    this.rescuePreHealHp = this.hp;

    this.audio.playRescueTransformCry();
    this.triggerImpactFrame('shadow-summon', 'تفعيل الإنقاذ الآلي · جناح السديم!', 0.22);
    this.callbacks.onToast('انخفضت صحتك بشكل حرج! ظل الدعم ينقذك نحو منصة القلعة الحجرية!');
    this.emitHud();
  }

  private getRescueBannerAr(): string | null {
    switch (this.rescuePhase) {
      case 'approaching':
        return 'إنقاذ تلقائي · جناح السديم يتدخل عند انخفاض الصحة!';
      case 'lifting':
      case 'flying_to_gate':
        return 'إخلاء جوي داخل القلعة · نحو المنصة الحجرية المرتفعة';
      case 'healing':
        return 'المنصة الحجرية المقدسة · استعادة الصحة الكاملة 100% أثناء استمرار القتال!';
      case 'pickup_return':
      case 'flying_to_battle':
      case 'landing':
        return 'العودة إلى ساحة القتال بصحة كاملة · الظلال تواصل المواجهة!';
      default:
        return null;
    }
  }

  private getRescueProgress(): number {
    switch (this.rescuePhase) {
      case 'approaching':
        return Math.min(1, this.rescueTimer / 0.72) * 0.1;
      case 'lifting':
        return 0.1 + Math.min(1, this.rescueTimer / 0.58) * 0.1;
      case 'flying_to_gate':
        return 0.2 + Math.min(1, this.rescueTimer / 2.2) * 0.25;
      case 'healing':
        return 0.45 + Math.min(1, this.rescueTimer / 3.0) * 0.25;
      case 'pickup_return':
        return 0.7 + Math.min(1, this.rescueTimer / 0.55) * 0.08;
      case 'flying_to_battle':
        return 0.78 + Math.min(1, this.rescueTimer / 2.1) * 0.17;
      case 'landing':
        return 0.95 + Math.min(1, this.rescueTimer / 0.45) * 0.05;
      default:
        return 0;
    }
  }

  private buildRescueHudSnapshot(): RescueStateSnapshot | null {
    if (this.rescuePhase === 'idle') return null;
    return {
      active: true,
      phase: this.rescuePhase,
      progress: this.getRescueProgress(),
      bannerAr: this.getRescueBannerAr(),
    };
  }

  private updateAutomaticRescueSequence(delta: number, elapsed: number): void {
    if (this.rescuePhase === 'idle') return;
    this.rescueTimer += delta;
    this.rescuePrevWingPos.copy(this.rescueWingPos);

    if (this.rescuePhase === 'approaching') {
      const dur = 0.72;
      const p = Math.min(1, this.rescueTimer / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const targetHoverY = this.rescueOriginPos.y + 1.55;
      this.rescueWingPos.set(
        THREE.MathUtils.lerp(this.rescueSupportStartPos.x, this.rescueOriginPos.x, ease),
        THREE.MathUtils.lerp(this.rescueSupportStartPos.y, targetHoverY, ease),
        THREE.MathUtils.lerp(this.rescueSupportStartPos.z, this.rescueOriginPos.z - 0.3, ease),
      );
      clampPointInsideBossArena(this.rescueWingPos, 1.5);
      const transformed = p >= 0.4;
      if (transformed && this.rescueTimer - delta < dur * 0.4) {
        this.combatVfx.spawnRescueTransformBurst(this.rescueWingPos);
        this.cameraShake = Math.max(this.cameraShake, 0.22);
      }
      const dx = this.rescueOriginPos.x - this.rescueSupportStartPos.x;
      const dz = this.rescueOriginPos.z - this.rescueSupportStartPos.z;
      const yaw = Math.hypot(dx, dz) > 0.1 ? Math.atan2(dx, dz) : this.playerRotY + Math.PI;
      this.shadows.setRescueControlOverride({
        active: true,
        phase: this.rescuePhase,
        transformed,
        carrying: false,
        wingWorldPos: this.rescueWingPos,
        wingYaw: yaw,
        wingPitch: 0.08,
        wingBank: 0,
        flapSpeed: 1.5,
      });
      if (this.rescueTimer >= dur) {
        this.rescuePhase = 'lifting';
        this.rescueTimer = 0;
        this.character.setSpecialBodyPose('carried');
        this.audio.playRescueWingFlap();
        this.combatVfx.spawnRescueTransformBurst(this.rescueWingPos);
      }
    } else if (this.rescuePhase === 'lifting') {
      const dur = 0.58;
      const p = Math.min(1, this.rescueTimer / dur);
      const ease = p * p * (3 - 2 * p);
      const liftStart = this.rescueFlightWaypoints[0] ?? ARENA_RESCUE_PLATFORM_POS;
      this.rescueWingPos.set(
        THREE.MathUtils.lerp(this.rescueOriginPos.x, liftStart.x, ease),
        THREE.MathUtils.lerp(this.rescueOriginPos.y + 1.85, liftStart.y, ease),
        THREE.MathUtils.lerp(this.rescueOriginPos.z, liftStart.z, ease),
      );
      clampPointInsideBossArena(this.rescueWingPos, 1.75);
      const flightYaw = Math.atan2(
        ARENA_RESCUE_PLATFORM_POS.x - this.rescueOriginPos.x,
        ARENA_RESCUE_PLATFORM_POS.z - this.rescueOriginPos.z,
      );
      this.playerRotY = flightYaw;
      this.shadows.setRescueControlOverride({
        active: true,
        phase: this.rescuePhase,
        transformed: true,
        carrying: true,
        wingWorldPos: this.rescueWingPos,
        wingYaw: flightYaw,
        wingPitch: -0.2,
        wingBank: 0,
        flapSpeed: 1.6,
      });
      if (this.shadows.getCarryPlayerWorldPos(_carryPos)) {
        this.playerPos.copy(_carryPos);
      }
      this.rescueFlapAudioTick += delta;
      if (this.rescueFlapAudioTick >= 0.24) {
        this.rescueFlapAudioTick = 0;
        this.audio.playRescueWingFlap();
      }
      if (this.rescueTimer >= dur) {
        this.rescuePhase = 'flying_to_gate';
        this.rescueTimer = 0;
        this.emitHud();
      }
    } else if (this.rescuePhase === 'flying_to_gate') {
      const dur = 2.2;
      const t = Math.min(1, this.rescueTimer / dur);
      sampleArenaFlightPath(this.rescueFlightWaypoints, t, this.rescueWingPos);
      // Descend smoothly on final approach onto the raised stone sanctuary platform inside boss castle
      if (t > 0.72) {
        const descP = (t - 0.72) / 0.28;
        const descEase = descP * descP * (3 - 2 * descP);
        this.rescueWingPos.x = THREE.MathUtils.lerp(
          this.rescueWingPos.x,
          ARENA_RESCUE_PLATFORM_POS.x,
          descEase,
        );
        this.rescueWingPos.z = THREE.MathUtils.lerp(
          this.rescueWingPos.z,
          ARENA_RESCUE_PLATFORM_POS.z,
          descEase,
        );
        this.rescueWingPos.y = THREE.MathUtils.lerp(
          this.rescueWingPos.y,
          ARENA_RESCUE_PLATFORM_POS.y + 1.85,
          descEase,
        );
      }
      clampPointInsideBossArena(this.rescueWingPos, 1.7);

      const vx = this.rescueWingPos.x - this.rescuePrevWingPos.x;
      const vy = this.rescueWingPos.y - this.rescuePrevWingPos.y;
      const vz = this.rescueWingPos.z - this.rescuePrevWingPos.z;
      const horizV = Math.max(0.001, Math.hypot(vx, vz));
      const yaw = horizV > 0.01 ? Math.atan2(vx, vz) : ARENA_RESCUE_FACING_YAW;
      const pitch = THREE.MathUtils.clamp(-vy / horizV * 0.45, -0.32, 0.32);
      const bank = Math.sin(elapsed * 2.5) * 0.12;
      this.playerRotY = yaw;

      this.shadows.setRescueControlOverride({
        active: true,
        phase: this.rescuePhase,
        transformed: true,
        carrying: true,
        wingWorldPos: this.rescueWingPos,
        wingYaw: yaw,
        wingPitch: pitch,
        wingBank: bank,
        flapSpeed: 1.45,
      });
      if (this.shadows.getCarryPlayerWorldPos(_carryPos)) {
        this.playerPos.copy(_carryPos);
      }

      this.rescueFlapAudioTick += delta;
      if (this.rescueFlapAudioTick >= 0.25) {
        this.rescueFlapAudioTick = 0;
        this.audio.playRescueWingFlap();
      }
      this.rescueTrailTick += delta;
      if (this.rescueTrailTick >= 0.06) {
        this.rescueTrailTick = 0;
        this.combatVfx.spawnRescueFlightTrail(this.rescueWingPos);
      }

      if (this.rescueTimer >= dur) {
        this.rescuePhase = 'healing';
        this.rescueTimer = 0;
        this.playerPos.copy(ARENA_RESCUE_PLATFORM_POS);
        this.playerRotY = ARENA_RESCUE_FACING_YAW;
        this.isGrounded = true;
        this.character.setSpecialBodyPose('healing');
        this.rescuePreHealHp = this.hp;
        this.audio.playShadowHealAura();
        this.combatVfx.spawnShadowHealingAura(this.playerPos);
        this.emitHud();
      }
    } else if (this.rescuePhase === 'healing') {
      const dur = 3.0;
      const p = Math.min(1, this.rescueTimer / dur);
      const healCurve = 1 - Math.pow(1 - p, 2);
      this.playerPos.copy(ARENA_RESCUE_PLATFORM_POS);
      this.playerRotY = ARENA_RESCUE_FACING_YAW;
      this.rescueWingPos.set(
        ARENA_RESCUE_PLATFORM_POS.x + Math.cos(elapsed * 1.25) * 2.45,
        ARENA_RESCUE_PLATFORM_POS.y + 1.95 + Math.sin(elapsed * 2.4) * 0.24,
        ARENA_RESCUE_PLATFORM_POS.z + Math.sin(elapsed * 1.25) * 1.95,
      );
      clampPointInsideBossArena(this.rescueWingPos, 1.5);
      const lookYaw = Math.atan2(
        this.playerPos.x - this.rescueWingPos.x,
        this.playerPos.z - this.rescueWingPos.z,
      );
      this.shadows.setRescueControlOverride({
        active: true,
        phase: this.rescuePhase,
        transformed: true,
        carrying: false,
        wingWorldPos: this.rescueWingPos,
        wingYaw: lookYaw,
        wingPitch: 0.04,
        wingBank: 0,
        flapSpeed: 0.92,
      });

      // Restore HEALTH (HP) to 100% maxHp (do NOT modify stamina/energy!)
      this.hp = Math.min(this.maxHp, THREE.MathUtils.lerp(this.rescuePreHealHp, this.maxHp, healCurve));

      this.rescueHealVfxTick += delta;
      if (this.rescueHealVfxTick >= 0.16) {
        this.rescueHealVfxTick = 0;
        this.combatVfx.spawnShadowHealingAura(this.playerPos);
      }

      if (this.rescueTimer >= dur) {
        this.hp = this.maxHp;
        this.rescuePhase = 'pickup_return';
        this.rescueTimer = 0;
        this.character.setSpecialBodyPose('carried');
        this.audio.playRescueTransformCry();
        this.callbacks.onToast('تمت استعادة صحتك بالكامل 100%! العودة إلى القتال!');
        this.emitHud();
      }
    } else if (this.rescuePhase === 'pickup_return') {
      const dur = 0.55;
      const p = Math.min(1, this.rescueTimer / dur);
      const ease = p * p * (3 - 2 * p);
      const firstReturn = this.rescueReturnWaypoints[0] ?? ARENA_RESCUE_PLATFORM_POS;
      _wingTargetPos.set(
        THREE.MathUtils.lerp(ARENA_RESCUE_PLATFORM_POS.x, firstReturn.x, ease),
        THREE.MathUtils.lerp(ARENA_RESCUE_PLATFORM_POS.y + 1.85, firstReturn.y, ease),
        THREE.MathUtils.lerp(ARENA_RESCUE_PLATFORM_POS.z, firstReturn.z, ease),
      );
      this.rescueWingPos.copy(_wingTargetPos);
      clampPointInsideBossArena(this.rescueWingPos, 1.75);
      const flightYaw = Math.atan2(
        this.rescueReturnArenaPos.x - ARENA_RESCUE_PLATFORM_POS.x,
        this.rescueReturnArenaPos.z - ARENA_RESCUE_PLATFORM_POS.z,
      );
      this.playerRotY = flightYaw;
      this.shadows.setRescueControlOverride({
        active: true,
        phase: this.rescuePhase,
        transformed: true,
        carrying: true,
        wingWorldPos: this.rescueWingPos,
        wingYaw: flightYaw,
        wingPitch: -0.18,
        wingBank: 0,
        flapSpeed: 1.55,
      });
      if (this.shadows.getCarryPlayerWorldPos(_carryPos)) {
        this.playerPos.copy(_carryPos);
      }
      if (this.rescueTimer >= dur) {
        this.rescuePhase = 'flying_to_battle';
        this.rescueTimer = 0;
        this.emitHud();
      }
    } else if (this.rescuePhase === 'flying_to_battle') {
      const dur = 2.1;
      const t = Math.min(1, this.rescueTimer / dur);
      sampleArenaFlightPath(this.rescueReturnWaypoints, t, this.rescueWingPos);
      if (t > 0.72) {
        const descP = (t - 0.72) / 0.28;
        const descEase = descP * descP * (3 - 2 * descP);
        this.rescueWingPos.x = THREE.MathUtils.lerp(
          this.rescueWingPos.x,
          this.rescueReturnArenaPos.x,
          descEase,
        );
        this.rescueWingPos.z = THREE.MathUtils.lerp(
          this.rescueWingPos.z,
          this.rescueReturnArenaPos.z,
          descEase,
        );
        this.rescueWingPos.y = THREE.MathUtils.lerp(
          this.rescueWingPos.y,
          this.rescueReturnArenaPos.y + 2.2,
          descEase,
        );
      }
      clampPointInsideBossArena(this.rescueWingPos, 1.7);

      const vx = this.rescueWingPos.x - this.rescuePrevWingPos.x;
      const vy = this.rescueWingPos.y - this.rescuePrevWingPos.y;
      const vz = this.rescueWingPos.z - this.rescuePrevWingPos.z;
      const horizV = Math.max(0.001, Math.hypot(vx, vz));
      const yaw = horizV > 0.01 ? Math.atan2(vx, vz) : ARENA_RESCUE_FACING_YAW;
      const pitch = THREE.MathUtils.clamp(-vy / horizV * 0.45, -0.32, 0.32);
      const bank = -Math.sin(elapsed * 2.5) * 0.12;
      this.playerRotY = yaw;

      this.shadows.setRescueControlOverride({
        active: true,
        phase: this.rescuePhase,
        transformed: true,
        carrying: true,
        wingWorldPos: this.rescueWingPos,
        wingYaw: yaw,
        wingPitch: pitch,
        wingBank: bank,
        flapSpeed: 1.4,
      });
      if (this.shadows.getCarryPlayerWorldPos(_carryPos)) {
        this.playerPos.copy(_carryPos);
      }

      this.rescueFlapAudioTick += delta;
      if (this.rescueFlapAudioTick >= 0.26) {
        this.rescueFlapAudioTick = 0;
        this.audio.playRescueWingFlap();
      }
      this.rescueTrailTick += delta;
      if (this.rescueTrailTick >= 0.06) {
        this.rescueTrailTick = 0;
        this.combatVfx.spawnRescueFlightTrail(this.rescueWingPos);
      }

      if (this.rescueTimer >= dur) {
        this.rescuePhase = 'landing';
        this.rescueTimer = 0;
        this.combatVfx.spawnRescueTransformBurst(this.rescueReturnArenaPos);
        this.audio.playLand('stone');
        this.character.setSpecialBodyPose(null);
      }
    } else if (this.rescuePhase === 'landing') {
      const dur = 0.45;
      const p = Math.min(1, this.rescueTimer / dur);
      this.playerPos.copy(this.rescueReturnArenaPos);
      this.rescueWingPos.set(
        this.rescueReturnArenaPos.x + 2.2,
        ARENA_CENTER.y + THREE.MathUtils.lerp(2.2, 0.85, p),
        this.rescueReturnArenaPos.z + 1.6,
      );
      clampPointInsideBossArena(this.rescueWingPos, 1.5);
      this.shadows.setRescueControlOverride({
        active: true,
        phase: this.rescuePhase,
        transformed: p < 0.72,
        carrying: false,
        wingWorldPos: this.rescueWingPos,
        wingYaw: this.playerRotY,
        wingPitch: 0,
        wingBank: 0,
        flapSpeed: 1.1,
      });
      if (this.rescueTimer >= dur) {
        this.resetRescueSequenceState();
        this.playerVel.set(0, 0, 0);
        this.isGrounded = true;
        this.callbacks.onToast('عدت إلى المعركة بكامل صحتك! استكمل قتال العملاق المؤسس!');
        this.emitHud();
      }
    }
  }

  private getXpForNextLevel(lvl = this.level): number {
    return lvl * 250;
  }

  private grantXp(amount: number): boolean {
    if (amount <= 0) return false;
    this.xp += amount;
    let leveledUp = false;
    while (this.xp >= this.getXpForNextLevel(this.level)) {
      this.xp -= this.getXpForNextLevel(this.level);
      this.level += 1;
      leveledUp = true;
    }
    return leveledUp;
  }

  private syncCharacterEquipment(): void {
    this.character.setEquippedGear(this.equipped);
  }

  private addItemToInventory(template: GameItem, amount = template.quantity || 1): GameItem {
    this.hudInventoryDirty = true;
    const existing = this.inventory.find((i) => i.id === template.id);
    if (existing) {
      existing.quantity = (existing.quantity || 1) + amount;
      return existing;
    }
    const added: GameItem = {
      ...template,
      stats: { ...template.stats },
      specialAbility: template.specialAbility ? { ...template.specialAbility } : null,
      quantity: amount,
    };
    this.inventory.push(added);
    return added;
  }

  private getActivePrompt(): ActivePromptInfo | null {
    if (this.inBossArena) {
      return this.bossArena.getArenaPrompt(
        this.playerPos,
        this.encounterCompletedForRun,
      );
    }

    const portalPrompt = this.bossArena.getSurfacePrompt(this.playerPos);
    if (portalPrompt) return portalPrompt;

    const warPrompt = this.war.getNearestPrompt(this.playerPos);
    if (warPrompt) return warPrompt;

    const customPrompt = this.customMap.getNearestPrompt(this.playerPos);
    if (customPrompt) return customPrompt;

    const bPrompt = this.buildings.getNearestPrompt(this.playerPos);
    if (bPrompt) return bPrompt;

    const npc = this.npcs.findTalkTarget(this.playerPos);
    if (npc) {
      return {
        id: `npc-${npc.id}`,
        kind: 'npc',
        labelAr: `اضغط F · التحدث مع ${npc.nameAr}`,
        sublabelAr: npc.roleAr,
        npcId: npc.id,
      };
    }
    return null;
  }

  public enterBossArena(seamlessFromGate = false): void {
    this.audio.resume();
    this.inBossArena = true;
    this.bossGateEntryPhase = 'idle';
    this.bossGateEntryTimer = 0;
    this.bossArena.setSurfaceGateOpen(false, true);
    this.resetRescueSequenceState();
    this.rescueUsedForCurrentBoss = false;
    this.character.resetCombatPose();
    this.dodgeTimer = 0;
    this.comboTargetPos = null;
    this.comboJumpTriggered = false;
    this.comboCamBlend = 0;
    this.animeComboTarget = null;
    this.animeCamBlend = 0;
    this.animeStrikeCount = 0;
    this.executionTarget = null;
    this.thunderTarget = null;
    this.brooksComboTarget = null;
    this.brooksJumpTriggered = false;
    this.brooksCamBlend = 0;
    this.impactFrame = null;
    this.impactFrameTimer = 0;
    this.bossDefeatCinematicTimer = 0;
    this.giantInvasionTriggeredForRun = false;
    this.foundingShadowExtractedForRun = false;
    this.encounterCompletedForRun = false;
    this.bossRewardGrantedForRun = false;
    this.rewardedGiantIdsForRun.clear();
    this.giantInvasionSinkProgress = 0;
    this.bossArena.setGateLocked(false);
    this.bossArena.setEnragedAtmosphere(false);
    this.firstGuardian.resetToDormant();
    this.giantInvasion.reset(this.bossArena);
    this.audio.resetBossRoarSequence();
    this.audio.resetBossTransformationSequence();
    this.audio.stopFoundingBattleMusic();

    this.physics.setBounds(
      { minX: -27, maxX: 27, minZ: -206, maxZ: -145 },
      -39.5,
      -40,
    );
    this.atmosphere.setUndergroundArenaMode(
      true,
      this.settings.timeOfDay,
      this.scene,
      this.renderer,
      this.materials,
      this.settings.shadowsEnabled,
      this.isSoftwareGl,
    );

    this.playerPos.copy(ARENA_ENTRY_SPAWN);
    this.playerVel.set(0, 0, 0);
    this.playerRotY = Math.PI;
    this.cameraYaw = 0;
    this.cameraPitch = seamlessFromGate ? 0.16 : 0.24;
    this.isGrounded = true;
    this.character.root.position.copy(this.playerPos);
    this.character.root.rotation.y = this.playerRotY;

    if (seamlessFromGate) {
      // Snap camera smoothly close over shoulder behind Arena entrance for zero-cut transition
      this.effectiveCamDistance = 2.65;
      this.currentCamPos.set(
        this.playerPos.x,
        this.playerPos.y + 1.55 + Math.sin(0.16) * 2.65,
        this.playerPos.z + Math.cos(0.16) * 2.65,
      );
      this.currentLookAt.set(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z - 2.4);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);
    }

    this.shadows.clearArenaRemnants();
    this.varkonShadowRemnantSpawnedForRun = false;
    this.currentBossRunIsFirstClear = false;
    this.shadows.syncPlayerZoneTransition(this.playerPos, true);
    this.shadows.ensureSRankCombatReady(this.playerPos, true);

    if (!seamlessFromGate) {
      this.audio.playDoorOpen();
    }
    this.callbacks.onToast('دخلت عرين العملاق المهاجم · تقدم نحو الساحة');
    this.emitHud();
  }

  public startBossGateCinematicEntry(): void {
    if (
      this.inBossArena ||
      this.bossGateEntryPhase !== 'idle' ||
      this.shadows.isFoundingSummonCinematicActive() ||
      this.rescuePhase !== 'idle'
    ) {
      return;
    }
    this.audio.resume();
    this.keys.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    this.character.resetCombatPose();
    this.dodgeTimer = 0;
    this.bossGateEntryPhase = 'opening';
    this.bossGateEntryTimer = 0;
    this.bossGateStepTick = 0;
    this.bossGateStartPos.copy(this.playerPos);
    this.bossArena.setSurfaceGateOpen(true);
    this.bossArena.triggerBluePulse(1.8);
    this.audio.playDoorOpen();
    this.emitHud();
  }

  public exitBossArena(): void {
    this.audio.resume();
    this.inBossArena = false;
    this.bossGateEntryPhase = 'idle';
    this.bossGateEntryTimer = 0;
    this.bossArena.setSurfaceGateOpen(false, true);
    this.resetRescueSequenceState();
    this.rescueUsedForCurrentBoss = false;
    this.audio.stopBossRoar();
    this.audio.stopBossTransformationAudio();
    this.audio.stopBossBattleMusic();
    this.bossArena.setEnragedAtmosphere(false);
    this.character.resetCombatPose();
    this.dodgeTimer = 0;
    this.comboTargetPos = null;
    this.comboJumpTriggered = false;
    this.comboCamBlend = 0;
    this.animeComboTarget = null;
    this.animeCamBlend = 0;
    this.animeStrikeCount = 0;
    this.executionTarget = null;
    this.thunderTarget = null;
    this.brooksComboTarget = null;
    this.brooksJumpTriggered = false;
    this.brooksCamBlend = 0;
    this.impactFrame = null;
    this.impactFrameTimer = 0;
    this.bossDefeatCinematicTimer = 0;
    this.giantInvasionTriggeredForRun = false;
    this.foundingShadowExtractedForRun = false;
    this.encounterCompletedForRun = false;
    this.bossRewardGrantedForRun = false;
    this.rewardedGiantIdsForRun.clear();
    this.giantInvasionSinkProgress = 0;
    this.bossArena.setGateLocked(false);
    this.firstGuardian.resetToDormant();
    this.giantInvasion.reset(this.bossArena);
    this.shadows.clearArenaRemnants();
    this.varkonShadowRemnantSpawnedForRun = false;

    this.physics.resetCityBounds();
    this.atmosphere.setUndergroundArenaMode(
      false,
      this.settings.timeOfDay,
      this.scene,
      this.renderer,
      this.materials,
      this.settings.shadowsEnabled,
      this.isSoftwareGl,
    );

    this.playerPos.copy(SURFACE_RETURN_SPAWN);
    this.playerVel.set(0, 0, 0);
    this.playerRotY = 0;
    this.cameraYaw = Math.PI;
    this.isGrounded = true;
    this.character.root.position.copy(this.playerPos);
    this.character.root.rotation.y = this.playerRotY;
    this.shadows.syncPlayerZoneTransition(this.playerPos, false);

    this.audio.playDoorOpen();
    this.callbacks.onToast('عدت إلى رحاب المدينة الخام');
    this.emitHud();
  }

  public extractNearestShadow(): boolean {
    this.audio.resume();
    const outcome = this.shadows.attemptExtractNearest(
      this.playerPos,
      this.inBossArena,
      this.combatVfx,
      this.playerRotY,
    );
    if (!outcome.attempted) return false;

    if (outcome.startedFoundingExtraction) {
      this.character.resetCombatPose();
      this.dodgeTimer = 0;
      this.keys.clear();
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
      this.virtualSprint = false;
      const snap = this.shadows.getFoundingSummonSnapshot();
      if (snap) {
        this.playerRotY = snap.playerAimYaw;
      }
      this.audio.startFoundingSummonMusic();
      this.cameraShake = Math.max(this.cameraShake, 0.25);
      this.callbacks.onProgressChanged();
      this.emitHud();
      return true;
    }

    if (outcome.failedFoundingGateExtraction) {
      this.foundingShadowExtractedForRun = true;
      this.giantInvasionSinkProgress = 1;
      this.firstGuardian.setPostDefeatSink(1);
      if (this.inBossArena && !this.giantInvasionTriggeredForRun) {
        this.giantInvasionTriggeredForRun = true;
        this.giantInvasion.startSequence(this.bossArena, this.giantCallbacks);
      }
    }

    if (outcome.success) {
      this.audio.playShadowExtractSuccess(outcome.feedback?.isBossShadow ?? false);
      this.cameraShake = Math.max(this.cameraShake, outcome.feedback?.isBossShadow ? 0.36 : 0.18);
    } else {
      this.audio.playShadowExtractFail();
    }
    if (outcome.feedback) {
      this.callbacks.onToast(outcome.feedback.messageAr);
    }
    this.callbacks.onProgressChanged();
    this.emitHud();
    return outcome.success;
  }

  public toggleSummonShadow(shadowId: string): boolean {
    this.audio.resume();
    const res = this.shadows.toggleSummon(
      shadowId,
      this.playerPos,
      this.inBossArena,
      this.playerRotY,
      this.physics,
      this.bossArena,
    );
    if (res.ok) {
      if (res.startedFoundingSummon) {
        this.character.resetCombatPose();
        this.dodgeTimer = 0;
        this.keys.clear();
        this.virtualMoveX = 0;
        this.virtualMoveY = 0;
        this.virtualSprint = false;
        const snap = this.shadows.getFoundingSummonSnapshot();
        if (snap) {
          this.playerRotY = snap.playerAimYaw;
        }
        this.audio.startFoundingSummonMusic();
      } else if (res.dismissedFoundingTitan) {
        this.audio.stopFoundingSummonAudio();
        this.audio.stopFoundingSummonMusic();
        this.audio.playShadowRemnantAppear();
      } else if (res.summoned) {
        this.audio.playShadowExtractSuccess(false);
      } else {
        this.audio.playShadowRemnantAppear();
      }
      this.callbacks.onProgressChanged();
    } else {
      this.audio.playPenaltyWarning();
    }
    this.callbacks.onToast(res.messageAr);
    this.emitHud();
    return Boolean(res.startedFoundingSummon);
  }

  public equipShadow(shadowId: string): void {
    this.audio.resume();
    const res = this.shadows.equipShadow(shadowId);
    if (res.ok) {
      this.audio.playCoin();
      this.callbacks.onProgressChanged();
    } else {
      this.audio.playPenaltyWarning();
    }
    this.callbacks.onToast(res.messageAr);
    this.emitHud();
  }

  public upgradeShadow(shadowId: string): void {
    this.audio.resume();
    const res = this.shadows.upgradeShadow(shadowId, this.coins);
    if (res.ok) {
      this.coins -= res.cost;
      this.audio.playUpgradeSuccess();
      this.callbacks.onProgressChanged();
    } else {
      this.audio.playPenaltyWarning();
    }
    this.callbacks.onToast(res.messageAr);
    this.emitHud();
  }

  public upgradeShadowToSWithShards(shadowId: string): { ok: boolean; messageAr: string } {
    this.audio.resume();
    const res = this.shadows.upgradeShadowToS(shadowId, this.shadowShards);
    if (res.ok) {
      this.shadowShards = Math.max(0, this.shadowShards - res.shardsSpent);
      this.audio.playUpgradeSuccess();
      this.callbacks.onProgressChanged();
    } else {
      this.audio.playPenaltyWarning();
    }
    this.callbacks.onToast(res.messageAr);
    this.emitHud();
    return { ok: res.ok, messageAr: res.messageAr };
  }

  public mergeShadowsWithShards(
    primaryId: string,
    secondaryId: string,
  ): { ok: boolean; messageAr: string } {
    this.audio.resume();
    const res = this.shadows.mergeShadows(
      primaryId,
      secondaryId,
      this.shadowShards,
      this.playerPos,
      this.inBossArena,
    );
    if (res.ok) {
      this.shadowShards = Math.max(0, this.shadowShards - res.shardsSpent);
      this.audio.playShadowExtractSuccess(true);
      this.callbacks.onProgressChanged();
    } else {
      this.audio.playPenaltyWarning();
    }
    this.callbacks.onToast(res.messageAr);
    this.emitHud();
    return { ok: res.ok, messageAr: res.messageAr };
  }

  public toggleSummonEquippedShadow(): boolean {
    this.audio.resume();
    const res = this.shadows.toggleSummonEquippedShadow(
      this.playerPos,
      this.inBossArena,
      this.playerRotY,
      this.physics,
      this.bossArena,
    );
    if (res.ok) {
      if (res.startedFoundingSummon) {
        this.character.resetCombatPose();
        this.dodgeTimer = 0;
        this.keys.clear();
        this.virtualMoveX = 0;
        this.virtualMoveY = 0;
        this.virtualSprint = false;
        const snap = this.shadows.getFoundingSummonSnapshot();
        if (snap) {
          this.playerRotY = snap.playerAimYaw;
        }
        this.audio.startFoundingSummonMusic();
      } else if (res.dismissedFoundingTitan) {
        this.audio.stopFoundingSummonAudio();
        this.audio.stopFoundingSummonMusic();
        this.audio.playShadowRemnantAppear();
      } else if (res.summoned) {
        this.audio.playShadowExtractSuccess(false);
      } else {
        this.audio.playShadowRemnantAppear();
      }
      this.callbacks.onProgressChanged();
    } else {
      this.audio.playPenaltyWarning();
    }
    this.callbacks.onToast(res.messageAr);
    this.emitHud();
    return Boolean(res.startedFoundingSummon);
  }

  public toggleSummonAllShadows(): boolean {
    this.audio.resume();
    const res = this.shadows.toggleSummonAllShadows(
      this.playerPos,
      this.inBossArena,
      this.playerRotY,
      this.physics,
      this.bossArena,
    );
    if (res.ok) {
      if (res.dismissedFoundingTitan) {
        this.audio.stopFoundingSummonAudio();
        this.audio.stopFoundingSummonMusic();
        this.audio.playShadowRemnantAppear();
      } else if (res.summoned) {
        this.audio.playShadowExtractSuccess(false);
      } else {
        this.audio.playShadowRemnantAppear();
      }
      this.callbacks.onProgressChanged();
    } else {
      this.audio.playPenaltyWarning();
    }
    this.callbacks.onToast(res.messageAr);
    this.emitHud();
    return Boolean(res.summoned);
  }

  public interactWorld(): void {
    if (this.shadows.isFoundingSummonCinematicActive() || this.bossGateEntryPhase !== 'idle') return;
    if (!this.inBossArena) {
      if (this.starterChest.isNear(this.playerPos) && !this.starterChest.isClaimed()) {
        this.interactStarterChest();
        return;
      }
      if (this.arsenalChest.isNear(this.playerPos) && !this.arsenalChest.isClaimed()) {
        this.claimArsenalChest();
        return;
      }
      if (this.preBossChest.isNear(this.playerPos) && !this.preBossChest.isClaimed()) {
        this.interactPreBossChest();
        return;
      }
    }

    if (this.shadows.getNearestRemnant(this.playerPos, this.inBossArena)) {
      this.extractNearestShadow();
      return;
    }

    if (!this.inBossArena) {
      const warCb = this.getWarCallbacks();
      if (this.war.attemptExtractNearestBossRemnant(this.playerPos, warCb)) {
        this.emitHud();
        return;
      }
      if (this.war.contributeRebuild(this.playerPos, warCb)) {
        this.emitHud();
        return;
      }
    }

    const prompt = this.getActivePrompt();
    if (!prompt) return;

    this.audio.resume();
    if (prompt.kind === 'arena_enter') {
      this.startBossGateCinematicEntry();
      return;
    }
    if (prompt.kind === 'arena_exit') {
      this.exitBossArena();
      return;
    }

    if (prompt.kind === 'shadow_evolution') {
      this.audio.playNpcGreet();
      this.callbacks.onOpenShadowEvolution();
      return;
    }

    if (prompt.kind === 'war_commander') {
      this.audio.playNpcGreet();
      this.callbacks.onOpenWarCommander();
      return;
    }

    if (prompt.kind === 'war_rebuild') {
      if (this.war.contributeRebuild(this.playerPos, this.getWarCallbacks())) {
        this.emitHud();
      }
      return;
    }

    if (prompt.kind === 'shop' && prompt.shopType && prompt.buildingId) {
      const shopBlock = this.war.isBlockedShop(prompt.shopType);
      if (shopBlock.blocked) {
        this.audio.playPenaltyWarning();
        this.callbacks.onToast(
          `هذا المتجر مغلق بسبب احتلال حي ${shopBlock.districtAr}! حرّر الحي أولاً`,
        );
        return;
      }
      const customShop = this.customMap.getShopSpec(prompt.buildingId);
      if (customShop) {
        this.audio.playNpcGreet();
        this.callbacks.onOpenShop(
          prompt.shopType,
          customShop.npcNameAr || 'بائع المشروع',
          customShop.nameAr,
        );
        return;
      }
      const b = this.buildings.getBuildingById(prompt.buildingId);
      if (prompt.npcId) {
        this.npcs.facePlayer(prompt.npcId, this.playerPos);
      }
      this.audio.playNpcGreet();
      this.callbacks.onOpenShop(
        prompt.shopType,
        b?.npcNameAr ?? 'البائع',
        b?.nameAr ?? 'المتجر',
      );
      return;
    }

    if (prompt.kind === 'home_bed' || prompt.kind === 'home_storage') {
      this.audio.playNpcGreet();
      this.callbacks.onOpenHomeMenu();
      return;
    }

    if (prompt.kind === 'door' && prompt.buildingId) {
      const b = this.buildings.getBuildingById(prompt.buildingId);
      if (!b) return;
      const inside = this.buildings.getInsideBuilding(this.playerPos);
      const targetSpot = inside?.id === b.id ? b.outsideSpot : b.insideSpot;
      this.playerPos.set(targetSpot.x, inside?.id === b.id ? 0.12 : b.floorY, targetSpot.z);
      this.playerVel.set(0, 0, 0);
      this.physics.resolveHorizontal(this.playerPos, 0.38, 2.08);
      this.audio.playDoorOpen();
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.npcId) {
      this.talkToNpc(prompt.npcId);
    }
  }

  public talkToNpc(npcId: string): void {
    const customDlg = this.customMap.getNpcDialogue(npcId);
    if (customDlg) {
      this.audio.resume();
      this.audio.playNpcGreet();
      this.callbacks.onOpenNpcDialogue(customDlg);
      return;
    }
    this.npcs.facePlayer(npcId, this.playerPos);
    const dialogue = this.npcs.getDialogueForNpc(npcId);
    if (!dialogue) return;
    this.audio.resume();
    this.audio.playNpcGreet();
    this.callbacks.onOpenNpcDialogue(dialogue);
  }

  public exitCurrentBuilding(): void {
    const inside = this.buildings.getInsideBuilding(this.playerPos);
    if (!inside) return;
    this.audio.resume();
    this.playerPos.set(inside.outsideSpot.x, 0.12, inside.outsideSpot.z);
    this.playerVel.set(0, 0, 0);
    this.physics.resolveHorizontal(this.playerPos, 0.38, 2.08);
    this.audio.playDoorOpen();
    this.emitHud();
  }

  public buyShopItem(itemId: string, consumeImmediately = false): boolean {
    const template = ITEM_CATALOG[itemId];
    if (!template) return false;
    const price = template.buyPrice ?? template.sellPrice * 2;
    this.audio.resume();

    if (this.coins < price) {
      this.audio.playPenaltyWarning();
      this.callbacks.onToast(`رصيدك غير كافٍ · تحتاج ${price} د.س`);
      return false;
    }

    const isWearableOrWeapon =
      template.category === 'hoodie' ||
      template.category === 'shirt' ||
      template.category === 'pants' ||
      template.category === 'shoes' ||
      template.category === 'sword';

    if (isWearableOrWeapon && this.inventory.some((i) => i.id === template.id)) {
      this.callbacks.onToast(`أنت تملك ${template.nameAr} بالفعل في حقيبتك`);
      return false;
    }

    this.coins -= price;

    if (consumeImmediately && template.category === 'food') {
      const heal = template.stats.healHp ?? 20;
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.audio.playEatFood();
      this.callbacks.onToast(`تناولت ${template.nameAr} (+${heal} صحة)`);
      this.emitHud();
      this.callbacks.onProgressChanged();
      return true;
    }

    const added = this.addItemToInventory(template, 1);
    this.audio.playCoin();
    this.callbacks.onItemCollected(added, 1);
    this.emitHud();
    this.callbacks.onProgressChanged();
    return true;
  }

  public upgradeEquipmentItem(itemId: string): boolean {
    const item = this.inventory.find((i) => i.id === itemId);
    if (!item || (item.category !== 'sword' && item.category !== 'hoodie')) return false;
    const preview = getUpgradePreview(item);
    this.audio.resume();

    if (!preview.canUpgrade) {
      this.callbacks.onToast('وصلت هذه القطعة إلى الحد الأقصى للتطوير');
      return false;
    }
    if (this.coins < preview.cost) {
      this.audio.playPenaltyWarning();
      this.callbacks.onToast(`تحتاج ${preview.cost} د.س لإتمام التطوير`);
      return false;
    }

    this.coins -= preview.cost;
    item.upgradeLevel = preview.level + 1;
    item.maxUpgradeLevel = preview.maxLevel;
    if (item.category === 'sword') {
      item.stats.damage = preview.nextStat;
    } else {
      item.stats.defense = preview.nextStat;
    }
    this.hudInventoryDirty = true;
    this.syncPlayerDerivedStats();

    this.audio.playUpgradeSuccess();
    this.callbacks.onToast(
      preview.bonusPerLevel > 0
        ? `تم تطوير ${item.nameAr} إلى المستوى +${item.upgradeLevel} (${preview.statLabelAr}: ${preview.nextStat})`
        : `تم تطوير ${item.nameAr} إلى المستوى +${item.upgradeLevel}`,
    );
    this.emitHud();
    this.callbacks.onProgressChanged();
    return true;
  }

  public restAtHome(): void {
    this.audio.resume();
    this.hp = this.maxHp;
    this.energy = this.maxEnergy;
    this.stamina = 1.0;
    this.audio.playHeal();
    this.callbacks.onToast('أخذت قسطاً من الراحة · تمت استعادة الصحة والطاقة بالكامل');
    this.emitHud();
    this.callbacks.onProgressChanged();
  }

  public getCityMissions(): CityMission[] {
    const wearableCount = this.inventory.filter(
      (i) =>
        i.category === 'hoodie' ||
        i.category === 'shirt' ||
        i.category === 'pants' ||
        i.category === 'shoes',
    ).length;
    const hasUpgraded = this.inventory.some((i) => (i.upgradeLevel ?? 0) > 0);
    const exploredCount = this.discoveredIds.size;
    const hasCitadel = this.discoveredIds.has('aleppo-citadel');

    return [
      {
        id: 'mission-explore-4',
        titleAr: 'مستكشف المعالم الشامية',
        descriptionAr: 'اكتشف 4 معالم في أرجاء المدينة الخام.',
        rewardCoins: 120,
        completed: this.completedMissionIds.has('mission-explore-4'),
        progressTextAr: `${Math.min(4, exploredCount)} / 4 معالم`,
      },
      {
        id: 'mission-wardrobe',
        titleAr: 'أناقة السوق الدمشقي',
        descriptionAr: 'امتلك قطعتين على الأقل من الملابس أو السترات في حقيبتك.',
        rewardCoins: 90,
        completed: this.completedMissionIds.has('mission-wardrobe'),
        progressTextAr: `${Math.min(2, wearableCount)} / 2 قطع`,
      },
      {
        id: 'mission-upgrade-1',
        titleAr: 'نصل المصقلة الحلبية',
        descriptionAr: 'طوّر أي سيف أو سترة في ورشة الصقل أو باستخدام المواد.',
        rewardCoins: 110,
        completed: this.completedMissionIds.has('mission-upgrade-1'),
        progressTextAr: hasUpgraded ? 'مكتمل (جاهز للاستلام)' : '0 / 1 تطوير',
      },
      {
        id: 'mission-citadel',
        titleAr: 'بلوغ قلعة حلب',
        descriptionAr: 'اصعد المنحدر الحجري لتصل إلى برج قلعة حلب.',
        rewardCoins: 150,
        completed: this.completedMissionIds.has('mission-citadel'),
        progressTextAr: hasCitadel ? 'تم الوصول' : 'لم تكتشف بعد',
      },
      ...this.customMap.getCustomMissions(this.completedMissionIds, this.coins, this.level),
    ];
  }

  public claimMissionReward(missionId: string): boolean {
    if (this.completedMissionIds.has(missionId)) return false;

    const customQuest = this.customMap.isQuestEligible(missionId, this.coins, this.level);
    if (customQuest) {
      this.completedMissionIds.add(missionId);
      this.hudMissionsDirty = true;
      this.coins += customQuest.rewardCoins;
      if (customQuest.rewardXp > 0) this.grantXp(customQuest.rewardXp);
      this.audio.resume();
      this.audio.playCoin();
      this.callbacks.onToast(`مكافأة مهمة الخريطة: +${customQuest.rewardCoins} د.س`);
      this.emitHud();
      this.callbacks.onProgressChanged();
      return true;
    }

    const wearableCount = this.inventory.filter(
      (i) =>
        i.category === 'hoodie' ||
        i.category === 'shirt' ||
        i.category === 'pants' ||
        i.category === 'shoes',
    ).length;
    const hasUpgraded = this.inventory.some((i) => (i.upgradeLevel ?? 0) > 0);

    const eligible =
      (missionId === 'mission-explore-4' && this.discoveredIds.size >= 4) ||
      (missionId === 'mission-wardrobe' && wearableCount >= 2) ||
      (missionId === 'mission-upgrade-1' && hasUpgraded) ||
      (missionId === 'mission-citadel' && this.discoveredIds.has('aleppo-citadel'));

    if (!eligible) {
      this.callbacks.onToast('لم يكتمل شرط هذه المهمة بعد');
      return false;
    }

    const mission = this.getCityMissions().find((m) => m.id === missionId);
    if (!mission) return false;

    this.completedMissionIds.add(missionId);
    this.hudMissionsDirty = true;
    this.coins += mission.rewardCoins;
    this.audio.resume();
    this.audio.playCoin();
    this.callbacks.onToast(`مكافأة المهمة: +${mission.rewardCoins} د.س`);
    this.emitHud();
    this.callbacks.onProgressChanged();
    return true;
  }

  public interactStarterChest(): void {
    if (!this.starterChest.isNear(this.playerPos)) return;
    if (this.starterChest.isClaimed()) return;

    this.audio.resume();
    if (!this.starterChest.isOpened()) {
      this.starterChest.open();
      this.audio.playChestOpen();
      this.callbacks.onChestOpened();
      this.emitHud();
    } else if (this.starterChest.isAwaitingClaim()) {
      this.claimStarterChest(true);
    }
  }

  public claimStarterChest(equipImmediately: boolean): void {
    if (this.starterChest.isClaimed()) return;
    this.starterChest.claim();

    const granted: GameItem[] = [];
    if (!this.inventory.some((i) => i.id === BASIC_HOODIE_ID)) {
      const h = this.addItemToInventory(BASIC_HOODIE_ITEM, 1);
      granted.push(h);
      this.callbacks.onItemCollected(h, 1);
    }
    if (!this.inventory.some((i) => i.id === BASIC_SWORD_ID)) {
      const s = this.addItemToInventory(BASIC_SWORD_ITEM, 1);
      granted.push(s);
      this.callbacks.onItemCollected(s, 1);
    }

    if (equipImmediately) {
      this.character.resetCombatPose();
      this.animeComboTarget = null;
      this.thunderTarget = null;
      this.executionTarget = null;
      this.comboTargetPos = null;
      this.equipped.hoodieId = BASIC_HOODIE_ID;
      this.equipped.swordId = BASIC_SWORD_ID;
      this.abilityCooldownRemaining = 0;
      this.abilityCooldownTotal = 0;
      this.syncCharacterEquipment();
      this.syncPlayerDerivedStats();
    }

    this.audio.resume();
    this.audio.playItemClaim();
    this.callbacks.onChestClaimed(granted);
    this.emitHud();
  }

  private claimArsenalChest(): void {
    if (this.arsenalChest.isClaimed()) return;
    this.arsenalChest.setClaimed(true);
    this.audio.resume();
    this.audio.playChestOpen();

    const bundle: GameItem[] = [
      ALEPPO_HOODIE_ITEM,
      DAMASCUS_SWORD_ITEM,
      CITADEL_SABRE_ITEM,
      ALEPPO_WHETSTONE_ITEM,
      DAMASCUS_SILK_ITEM,
      JASMINE_TONIC_ITEM,
    ];

    const granted: GameItem[] = [];
    for (const template of bundle) {
      const item = this.addItemToInventory(template, template.quantity);
      granted.push(item);
      this.callbacks.onItemCollected(item, template.quantity);
    }

    this.audio.playItemClaim();
    this.callbacks.onChestClaimed(granted);
    this.emitHud();
  }

  public interactPreBossChest(): void {
    if (this.inBossArena) return;
    if (!this.preBossChest.isNear(this.playerPos)) return;
    if (this.preBossChest.isClaimed()) return;

    this.audio.resume();
    if (!this.preBossChest.isOpened()) {
      this.preBossChest.open();
      this.audio.playChestOpen();
      this.callbacks.onChestOpened();
      this.emitHud();
      window.clearTimeout(this.preBossModalTimer);
      this.preBossModalTimer = window.setTimeout(() => {
        if (!this.disposed && !this.preBossChest.isClaimed()) {
          this.callbacks.onOpenPreBossGift();
        }
      }, 440);
    } else if (this.preBossChest.isAwaitingClaim()) {
      this.callbacks.onOpenPreBossGift();
    }
  }

  public claimPreBossChest(equipImmediately: boolean): boolean {
    if (this.preBossChest.isClaimed()) return false;
    this.preBossChest.claim();

    const granted: GameItem[] = [];
    if (!this.inventory.some((i) => i.id === GUARDIAN_SLAYER_SWORD_ID)) {
      const sword = this.addItemToInventory(GUARDIAN_SLAYER_SWORD_ITEM, 1);
      granted.push(sword);
      this.callbacks.onItemCollected(sword, 1);
    }
    if (!this.inventory.some((i) => i.id === GUARDIAN_HUNTER_HOODIE_ID)) {
      const hoodie = this.addItemToInventory(GUARDIAN_HUNTER_HOODIE_ITEM, 1);
      granted.push(hoodie);
      this.callbacks.onItemCollected(hoodie, 1);
    }

    if (equipImmediately) {
      if (this.equipped.hoodieId === GUARDIAN_HOODIE_ID) {
        this.character.cancelGuardianAnimeCombo();
        this.animeComboTarget = null;
      }
      this.equipped.swordId = GUARDIAN_SLAYER_SWORD_ID;
      this.equipped.hoodieId = GUARDIAN_HUNTER_HOODIE_ID;
      this.abilityCooldownRemaining = 0;
      this.abilityCooldownTotal = 0;
      this.syncCharacterEquipment();
      this.syncPlayerDerivedStats();
    }

    this.audio.resume();
    this.audio.playItemClaim();
    this.callbacks.onChestClaimed(granted);
    this.callbacks.onToast(
      equipImmediately
        ? 'تم استلام وتجهيز هدية الاستعداد للزعيم!'
        : 'تم حفظ سيف قاهر الحارس وسترة صائد الحارس في الحقيبة',
    );
    this.emitHud();
    return true;
  }

  public toggleEquipItem(itemId: string): void {
    const item = this.inventory.find((i) => i.id === itemId);
    if (!item) return;

    this.audio.resume();
    if (item.category === 'hoodie') {
      const next = this.equipped.hoodieId === item.id ? null : item.id;
      if (this.equipped.hoodieId === GUARDIAN_HOODIE_ID && next !== GUARDIAN_HOODIE_ID) {
        this.character.cancelGuardianAnimeCombo();
        this.animeComboTarget = null;
      }
      if (this.equipped.hoodieId === GUARDIAN_HUNTER_HOODIE_ID && next !== GUARDIAN_HUNTER_HOODIE_ID) {
        this.character.cancelGuardianThunder();
        this.thunderTarget = null;
      }
      this.equipped.hoodieId = next;
    } else if (item.category === 'shirt') {
      this.equipped.shirtId = this.equipped.shirtId === item.id ? null : item.id;
    } else if (item.category === 'pants') {
      this.equipped.pantsId = this.equipped.pantsId === item.id ? null : item.id;
    } else if (item.category === 'shoes') {
      this.equipped.shoesId = this.equipped.shoesId === item.id ? null : item.id;
    } else if (item.category === 'sword') {
      this.equipped.swordId = this.equipped.swordId === item.id ? null : item.id;
      this.abilityCooldownRemaining = 0;
      this.abilityCooldownTotal = 0;
    } else if (item.category === 'crown') {
      this.equipped.crownId = this.equipped.crownId === item.id ? null : item.id;
    }
    this.syncCharacterEquipment();
    this.syncPlayerDerivedStats();
    this.audio.playItemClaim();
    this.emitHud();
    this.callbacks.onProgressChanged();
  }

  public useInventoryItem(itemId: string): void {
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = this.inventory[idx];
    this.audio.resume();

    if (item.category === 'food' || item.id === JASMINE_TONIC_ID || item.stats.healHp) {
      if (this.hp >= this.maxHp) {
        this.callbacks.onToast('مستوى الصحة ممتلئ بالفعل');
        return;
      }
      const healAmount = item.stats.healHp ?? 35;
      this.hp = Math.min(this.maxHp, this.hp + healAmount);
      this.audio.playEatFood();
      this.consumeOne(idx);
      this.callbacks.onToast(`تناولت ${item.nameAr} (+${healAmount} صحة)`);
      this.emitHud();
      this.callbacks.onProgressChanged();
      return;
    }

    if (item.id === ALEPPO_WHETSTONE_ID) {
      const sword = this.getEquippedSword();
      if (!sword) {
        this.callbacks.onToast('جهّز سيفاً أولاً لاستخدام حجر الشحذ');
        return;
      }
      const curLvl = sword.upgradeLevel ?? 0;
      const maxLvl = sword.id === BROOKS_SWORD_ID ? 2 : (sword.maxUpgradeLevel ?? 5);
      if (curLvl >= maxLvl) {
        this.callbacks.onToast('وصل السيف المجهز إلى الحد الأقصى للتطوير');
        return;
      }
      if (sword.id === BROOKS_SWORD_ID) {
        const nextLvl = Math.min(2, curLvl + 1);
        sword.upgradeLevel = nextLvl;
        sword.maxUpgradeLevel = 2;
        sword.stats.damage = BROOKS_SWORD_DAMAGE_BY_LEVEL[nextLvl] ?? BROOKS_SWORD_DAMAGE_BY_LEVEL[0];
        this.audio.playUpgradeSuccess();
        this.consumeOne(idx);
        this.callbacks.onToast(`تم شحذ ${sword.nameAr} إلى المستوى ${nextLvl + 1} (الضرر: ${sword.stats.damage})`);
      } else {
        sword.stats.damage = (sword.stats.damage ?? 8) + (item.stats.upgradeBonus ?? 2);
        sword.upgradeLevel = Math.min(maxLvl, curLvl + 1);
        this.audio.playUpgradeSuccess();
        this.consumeOne(idx);
        this.callbacks.onToast(`تم شحذ ${sword.nameAr} (+${item.stats.upgradeBonus ?? 2} ضرر)`);
      }
      this.emitHud();
      this.callbacks.onProgressChanged();
      return;
    }

    if (item.id === DAMASCUS_SILK_ID) {
      const hoodie = this.getEquippedHoodie();
      if (!hoodie) {
        this.callbacks.onToast('جهّز سترة أولاً لاستخدام خيط الحرير');
        return;
      }
      const curLvl = hoodie.upgradeLevel ?? 0;
      const maxLvl = hoodie.id === PRO_HOODIE_ID ? 2 : (hoodie.maxUpgradeLevel ?? 5);
      if (curLvl >= maxLvl) {
        this.callbacks.onToast('وصلت السترة المجهزة إلى الحد الأقصى للتطوير');
        return;
      }
      if (hoodie.id === PRO_HOODIE_ID && curLvl >= 1) {
        this.callbacks.onToast(
          `التطوير الثاني لهودي برو متاح عبر ورشة الصقل مقابل ${PRO_HOODIE_SECOND_UPGRADE_CONFIG.cost} د.س`,
        );
        return;
      }
      const defBonus = hoodie.id === PRO_HOODIE_ID ? 5 : (item.stats.upgradeBonus ?? 2);
      hoodie.stats.defense = (hoodie.stats.defense ?? 2) + defBonus;
      hoodie.upgradeLevel = Math.min(maxLvl, curLvl + 1);
      this.audio.playUpgradeSuccess();
      this.consumeOne(idx);
      this.callbacks.onToast(`تم تدعيم ${hoodie.nameAr} (+${defBonus} دفاع)`);
      this.emitHud();
      this.callbacks.onProgressChanged();
    }
  }

  public sellInventoryItem(itemId: string): void {
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = this.inventory[idx];

    this.audio.resume();
    this.coins += item.sellPrice;
    this.audio.playCoin();
    const soldName = item.nameAr;
    const price = item.sellPrice;

    if (item.quantity > 1) {
      item.quantity -= 1;
    } else {
      this.inventory.splice(idx, 1);
      if (this.equipped.hoodieId === itemId) this.equipped.hoodieId = null;
      if (this.equipped.shirtId === itemId) this.equipped.shirtId = null;
      if (this.equipped.pantsId === itemId) this.equipped.pantsId = null;
      if (this.equipped.shoesId === itemId) this.equipped.shoesId = null;
      if (this.equipped.swordId === itemId) this.equipped.swordId = null;
      if (this.equipped.crownId === itemId) this.equipped.crownId = null;
      this.syncCharacterEquipment();
      this.syncPlayerDerivedStats();
    }
    this.hudInventoryDirty = true;

    this.callbacks.onToast(`تم بيع ${soldName} مقابل ${price} د.س`);
    this.emitHud();
    this.callbacks.onProgressChanged();
  }

  private consumeOne(index: number): void {
    const item = this.inventory[index];
    if (!item) return;
    if (item.quantity > 1) {
      item.quantity -= 1;
    } else {
      this.inventory.splice(index, 1);
    }
    this.hudInventoryDirty = true;
  }

  public triggerSwordAttack(): void {
    if (
      this.mode !== 'playing' ||
      this.bossDefeatCinematicTimer > 0 ||
      this.rescuePhase !== 'idle' ||
      this.bossGateEntryPhase !== 'idle'
    ) {
      return;
    }
    if (this.shadows.isFoundingSummonCinematicActive()) return;
    if (
      this.inBossArena &&
      (this.firstGuardian.isTransformCinematicActive() || this.giantInvasion.isCinematicLocked())
    ) {
      return;
    }
    const sword = this.getEquippedSword();
    if (!sword) return;

    const res = this.character.triggerAttack();
    if (res.started) {
      const assistTarget = this.findCombatTarget(3.9);
      if (assistTarget) {
        const dx = assistTarget.pos.x - this.playerPos.x;
        const dz = assistTarget.pos.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.15) {
          const fwdX = Math.sin(this.playerRotY);
          const fwdZ = Math.cos(this.playerRotY);
          if ((dx / dist) * fwdX + (dz / dist) * fwdZ > -0.35) {
            this.playerRotY = Math.atan2(dx, dz);
            this.character.root.rotation.y = this.playerRotY;
          }
        }
      }
      this.consumeEnergy(2);
      this.audio.resume();
      if (res.comboStep === 3) {
        this.audio.playComboFinisher();
      } else {
        this.audio.playSwordSwing(res.comboStep);
      }
      this.combatVfx.spawnSlashTrail(this.playerPos, this.playerRotY, res.comboStep, null);
      this.npcs.notifyPlayerCombatNearby(this.playerPos);
      this.emitHud();
    }
  }

  private findCombatTarget(
    maxRange: number,
  ): {
    kind: 'boss' | 'giant' | 'enemy' | 'war_enemy' | 'dummy' | 'evolution_guardian';
    id?: string;
    pos: THREE.Vector3;
    dist: number;
  } | null {
    let bestTarget: {
      kind: 'boss' | 'giant' | 'enemy' | 'war_enemy' | 'dummy' | 'evolution_guardian';
      id?: string;
      pos: THREE.Vector3;
      dist: number;
    } | null = null;

    if (this.inBossArena) {
      if (this.firstGuardian.status === 'fighting') {
        const dBoss = Math.hypot(
          this.firstGuardian.position.x - this.playerPos.x,
          this.firstGuardian.position.z - this.playerPos.z,
        );
        if (dBoss <= maxRange) {
          bestTarget = {
            kind: 'boss',
            pos: this.firstGuardian.position,
            dist: dBoss,
          };
        }
      } else if (this.giantInvasion.isCombatActive()) {
        for (let i = 0; i < this.giantInvasion.allGiants.length; i++) {
          const g = this.giantInvasion.allGiants[i];
          if (g.status === 'defeated' || g.status === 'hidden' || g.status === 'emerging') continue;
          const dGiant = Math.hypot(g.position.x - this.playerPos.x, g.position.z - this.playerPos.z);
          if (dGiant <= maxRange + g.radius && (!bestTarget || dGiant < bestTarget.dist)) {
            bestTarget = {
              kind: 'giant',
              id: g.id,
              pos: g.position,
              dist: dGiant,
            };
          }
        }
      }
    } else {
      const warTargetPos = this.war.getNearestCombatTarget(this.playerPos, maxRange);
      if (warTargetPos) {
        const dWar = Math.hypot(
          warTargetPos.x - this.playerPos.x,
          warTargetPos.z - this.playerPos.z,
        );
        bestTarget = {
          kind: 'war_enemy',
          pos: warTargetPos,
          dist: dWar,
        };
      }
      const enemyTarget = this.npcs.getNearestCombatTarget(this.playerPos, maxRange);
      if (enemyTarget) {
        const dEnemy = Math.hypot(
          enemyTarget.position.x - this.playerPos.x,
          enemyTarget.position.z - this.playerPos.z,
        );
        if (!bestTarget || dEnemy < bestTarget.dist) {
          bestTarget = {
            kind: 'enemy',
            id: enemyTarget.id,
            pos: enemyTarget.position,
            dist: dEnemy,
          };
        }
      }
      const dDummy = Math.hypot(
        this.trainingDummy.position.x - this.playerPos.x,
        this.trainingDummy.position.z - this.playerPos.z,
      );
      if (dDummy <= maxRange && (!bestTarget || dDummy < bestTarget.dist)) {
        bestTarget = {
          kind: 'dummy',
          pos: this.trainingDummy.position,
          dist: dDummy,
        };
      }
      const evoGuardian = this.buildings.getEvolutionGuardianTarget();
      if (evoGuardian) {
        const dEvo = Math.hypot(
          evoGuardian.pos.x - this.playerPos.x,
          evoGuardian.pos.z - this.playerPos.z,
        );
        if (dEvo <= maxRange && (!bestTarget || dEvo < bestTarget.dist)) {
          bestTarget = {
            kind: 'evolution_guardian',
            id: evoGuardian.id,
            pos: evoGuardian.pos,
            dist: dEvo,
          };
        }
      }
    }

    return bestTarget;
  }

  private resolveCombatTargetPos(
    target: { kind: 'boss' | 'giant' | 'enemy' | 'war_enemy' | 'dummy' | 'evolution_guardian'; id?: string } | null,
  ): THREE.Vector3 | null {
    if (!target) return null;
    if (target.kind === 'boss') {
      if (!this.inBossArena || this.firstGuardian.status !== 'fighting') return null;
      return this.firstGuardian.position;
    }
    if (target.kind === 'giant') {
      if (!this.inBossArena || !this.giantInvasion.isCombatActive()) return null;
      const g = this.giantInvasion.allGiants.find(
        (u) => u.id === target.id && u.status !== 'defeated' && u.status !== 'hidden',
      );
      return g ? g.position : null;
    }
    if (target.kind === 'dummy') {
      if (this.inBossArena) return null;
      return this.trainingDummy.position;
    }
    if (target.kind === 'evolution_guardian') {
      if (this.inBossArena) return null;
      return this.buildings.getEvolutionGuardianTarget()?.pos ?? null;
    }
    if (target.kind === 'war_enemy') {
      if (this.inBossArena) return null;
      return this.war.getNearestCombatTarget(this.playerPos, 30);
    }
    if (this.inBossArena) return null;
    const enemy = this.npcs.enemies.find((e) => e.id === target.id && e.state !== 'defeated');
    return enemy ? enemy.position : null;
  }

  private triggerImpactFrame(
    tone: ImpactFrameSnapshot['tone'],
    labelAr: string,
    duration = 0.17,
  ): void {
    this.impactFrame = {
      key: this.impactFrameSeq++,
      tone,
      labelAr,
    };
    this.impactFrameTimer = duration;
    this.emitHud();
  }

  private getActiveHoodieAbility(): { id: HoodieAbilityId; nameAr: string; cooldownSec: number } | null {
    if (this.equipped.hoodieId === GUARDIAN_HOODIE_ID) {
      return {
        id: 'guardian-anime-combo',
        nameAr: 'GUARDIAN ANIME COMBO',
        cooldownSec: 30,
      };
    }
    if (this.equipped.hoodieId === GUARDIAN_HUNTER_HOODIE_ID) {
      return {
        id: 'guardian-thunder',
        nameAr: 'صاعقة الحارس',
        cooldownSec: 20,
      };
    }
    return null;
  }

  public triggerSpecialAbility(): void {
    if (
      this.mode !== 'playing' ||
      this.bossDefeatCinematicTimer > 0 ||
      this.rescuePhase !== 'idle' ||
      this.bossGateEntryPhase !== 'idle'
    ) {
      return;
    }
    if (this.shadows.isFoundingSummonCinematicActive()) return;
    if (
      this.inBossArena &&
      (this.firstGuardian.isTransformCinematicActive() || this.giantInvasion.isCinematicLocked())
    ) {
      return;
    }
    if (this.character.getGuardianComboState().active || this.character.getGuardianThunderState().active) {
      return;
    }
    const sword = this.getEquippedSword();
    if (!sword || !sword.specialAbility) return;
    if (this.abilityCooldownRemaining > 0.05) return;

    const ability = sword.specialAbility;
    const started = this.character.triggerSpecialAttack(ability.id);
    if (started) {
      this.consumeEnergy(22);
      this.abilityCooldownTotal = ability.cooldownSec;
      this.abilityCooldownRemaining = ability.cooldownSec;
      this.audio.resume();

      if (ability.id === 'brooks-fire-combo') {
        const bestTarget = this.findCombatTarget(18.0);
        this.brooksComboTarget = bestTarget ? { kind: bestTarget.kind, id: bestTarget.id } : null;
        this.brooksJumpTriggered = false;
        this.playerVel.x = 0;
        this.playerVel.z = 0;
        if (bestTarget) {
          this.playerRotY = Math.atan2(
            bestTarget.pos.x - this.playerPos.x,
            bestTarget.pos.z - this.playerPos.z,
          );
        }
        this.audio.playSpecialAbility('brooks-fire-combo');
      } else if (ability.id === 'guardian-execution') {
        const bestTarget = this.findCombatTarget(20.0);
        this.executionTarget = bestTarget ? { kind: bestTarget.kind, id: bestTarget.id } : null;
        this.executionDashSfxPlayed = false;
        this.executionDashTrailTimer = 0;
        if (bestTarget) {
          this.playerRotY = Math.atan2(
            bestTarget.pos.x - this.playerPos.x,
            bestTarget.pos.z - this.playerPos.z,
          );
        }
        this.audio.playGuardianExecutionPrep();
        this.combatVfx.spawnGuardianExecutionCharge(this.playerPos);
      } else {
        this.audio.playSpecialAbility(ability.id);
        this.combatVfx.spawnSlashTrail(this.playerPos, this.playerRotY, 0, ability.id);

        if (ability.id === 'jump-combo') {
          this.comboJumpTriggered = false;
          const bestTarget = this.findCombatTarget(12.0);
          this.comboTargetPos = bestTarget ? bestTarget.pos.clone() : null;
          if (this.comboTargetPos) {
            this.playerRotY = Math.atan2(
              this.comboTargetPos.x - this.playerPos.x,
              this.comboTargetPos.z - this.playerPos.z,
            );
          }
        } else if (ability.id === 'lunge') {
          const fwdX = Math.sin(this.playerRotY);
          const fwdZ = Math.cos(this.playerRotY);
          this.playerVel.x += fwdX * 8.5;
          this.playerVel.z += fwdZ * 8.5;
        }
      }
      this.emitHud();
    }
  }

  public triggerHoodieAbility(): void {
    if (
      this.mode !== 'playing' ||
      this.bossDefeatCinematicTimer > 0 ||
      this.rescuePhase !== 'idle' ||
      this.bossGateEntryPhase !== 'idle'
    ) {
      return;
    }
    if (this.shadows.isFoundingSummonCinematicActive()) return;
    if (
      this.inBossArena &&
      (this.firstGuardian.isTransformCinematicActive() || this.giantInvasion.isCinematicLocked())
    ) {
      return;
    }
    const hoodieAbility = this.getActiveHoodieAbility();
    if (!hoodieAbility) return;
    if (this.character.getGuardianComboState().active || this.character.getGuardianThunderState().active) {
      return;
    }
    if (this.hoodieAbilityCooldownRemaining > 0.05) return;

    if (hoodieAbility.id === 'guardian-thunder') {
      this.triggerGuardianThunder();
      return;
    }

    const bestTarget = this.findCombatTarget(17.0);
    if (!bestTarget) {
      this.callbacks.onToast('لا يوجد عدو في مدى القدرة للتركيز عليه');
      return;
    }

    if (!this.character.triggerGuardianAnimeCombo()) return;

    this.consumeEnergy(28);
    this.hoodieAbilityCooldownTotal = hoodieAbility.cooldownSec;
    this.hoodieAbilityCooldownRemaining = hoodieAbility.cooldownSec;
    this.animeComboTarget = { kind: bestTarget.kind, id: bestTarget.id };
    this.animeDashTrailTimer = 0;
    this.animeDashSfxPlayed = false;
    this.animeAerialJumpTriggered = false;
    this.animeStrikeCount = 0;
    this.playerRotY = Math.atan2(
      bestTarget.pos.x - this.playerPos.x,
      bestTarget.pos.z - this.playerPos.z,
    );

    this.audio.resume();
    this.audio.playGuardianComboActivate();
    this.combatVfx.spawnGuardianDashTrail(this.playerPos, this.playerRotY);
    this.emitHud();
  }

  public triggerGuardianAnimeCombo(): void {
    this.triggerHoodieAbility();
  }

  private triggerGuardianThunder(): void {
    const bestTarget = this.findCombatTarget(20.0);
    if (!bestTarget) {
      this.callbacks.onToast('لا يوجد عدو في مدى صاعقة الحارس');
      return;
    }

    if (!this.character.triggerGuardianThunder()) return;

    this.consumeEnergy(28);
    this.hoodieAbilityCooldownTotal = 20;
    this.hoodieAbilityCooldownRemaining = 20;
    this.thunderTarget = { kind: bestTarget.kind, id: bestTarget.id };
    this.playerRotY = Math.atan2(
      bestTarget.pos.x - this.playerPos.x,
      bestTarget.pos.z - this.playerPos.z,
    );

    this.audio.resume();
    this.audio.playGuardianThunderCharge();
    this.combatVfx.spawnGuardianThunderCharge(this.playerPos);
    this.emitHud();
  }

  private resolveGuardianThunderStrike(): void {
    const livePos = this.resolveCombatTargetPos(this.thunderTarget);
    const strikePos = livePos
      ? livePos
      : _npcImpactTmp.set(
          this.playerPos.x + Math.sin(this.playerRotY) * 5.0,
          this.playerPos.y,
          this.playerPos.z + Math.cos(this.playerRotY) * 5.0,
        );

    this.combatVfx.spawnGuardianThunderStrike(strikePos);
    this.audio.playGuardianThunderStrike();
    this.triggerImpactFrame('thunder', 'صاعقة الحارس!', 0.18);
    this.cameraShake = Math.max(this.cameraShake, 0.52);

    const swordDmg = this.getEquippedSword()?.stats.damage ?? 18;
    const hoodieSwordBonus = (this.getEquippedHoodie()?.stats.swordDamagePct ?? 0) / 100;
    const baseThunder = Math.max(125, swordDmg * 3.8 + this.level * 12);
    const finalDamage = Math.round(
      baseThunder * this.getSpecialEnergyMultiplier() * (1 + hoodieSwordBonus * 0.5),
    );
    const labelAr = 'صاعقة الحارس!';

    if (this.thunderTarget?.kind === 'boss' && this.inBossArena && this.firstGuardian.status === 'fighting') {
      const res = this.firstGuardian.applyHit(
        finalDamage,
        this.playerPos,
        true,
        this.bossArena,
        this.bossCallbacks,
        () => this.startBossDefeatCinematic(),
      );
      if (res.hitApplied) {
        this.emitProjectedDamage(
          this.firstGuardian.position,
          res.finalDamage,
          res.blocked ? 'صدّ الحارس!' : labelAr,
          'special',
        );
      }
    } else if (this.thunderTarget?.kind === 'giant' && this.inBossArena && this.giantInvasion.isCombatActive()) {
      for (let i = 0; i < this.giantInvasion.allGiants.length; i++) {
        const g = this.giantInvasion.allGiants[i];
        if (g.status === 'defeated' || g.status === 'hidden') continue;
        const isPrimary = g.id === this.thunderTarget.id;
        const distFromStrike = Math.hypot(g.position.x - strikePos.x, g.position.z - strikePos.z);
        if (!isPrimary && distFromStrike > 4.6 + g.radius) continue;

        const dmg = isPrimary ? finalDamage : Math.round(finalDamage * 0.68);
        const res = this.giantInvasion.applyHit(
          g.id,
          dmg,
          this.playerPos,
          true,
          this.bossArena,
          this.giantCallbacks,
        );
        if (res.appliedDamage > 0) {
          this.emitProjectedDamage(g.position, res.appliedDamage, labelAr, 'special');
        }
      }
    } else if (this.thunderTarget?.kind === 'dummy' && !this.inBossArena) {
      this.trainingDummy.triggerHit(true);
      this.emitProjectedDamage(this.trainingDummy.position, finalDamage, labelAr, 'special');
    } else if (this.thunderTarget?.kind === 'evolution_guardian' && !this.inBossArena) {
      const evoGuardian = this.buildings.getEvolutionGuardianTarget();
      if (evoGuardian) {
        this.buildings.triggerEvolutionGuardianBarrierFlash();
        this.audio.playBossParry();
        this.combatVfx.spawnHitSparks(evoGuardian.pos, 'special', 0xa855f7);
        this.emitProjectedDamage(evoGuardian.pos, 0, 'منيع لا يُقهر!', 'special');
        this.callbacks.onToast('أومبرا الخالد منيع تماماً ولا يتأثر بأي هجوم (0 ضرر)!');
      }
    } else if (this.thunderTarget?.kind === 'enemy' && !this.inBossArena) {
      for (let i = 0; i < this.npcs.enemies.length; i++) {
        const enemy = this.npcs.enemies[i];
        if (enemy.state === 'defeated') continue;
        const isPrimary = enemy.id === this.thunderTarget.id;
        const distFromStrike = Math.hypot(enemy.position.x - strikePos.x, enemy.position.z - strikePos.z);
        if (!isPrimary && distFromStrike > 3.2) continue;

        const dmg = isPrimary ? finalDamage : Math.round(finalDamage * 0.65);
        const res = this.npcs.applyEnemyHit(
          enemy,
          dmg,
          this.playerPos,
          true,
          (defeatedEnemy) => {
            this.coins += defeatedEnemy.rewardCoins;
            this.grantXp(45);
            this.audio.playCoin();
            this.callbacks.onToast(
              `انتصرت على ${defeatedEnemy.nameAr} (+${defeatedEnemy.rewardCoins} د.س)`,
            );
            this.callbacks.onProgressChanged();
          },
          (pos) => this.combatVfx.spawnDefeatPuff(pos),
        );
        if (res.hitApplied) {
          this.emitProjectedDamage(
            enemy.position,
            res.finalDamage,
            res.blocked ? 'صدّ!' : labelAr,
            'special',
          );
        }
      }
    } else if (this.thunderTarget?.kind === 'war_enemy' && !this.inBossArena) {
      this.war.applyPlayerOrShadowAoE(
        strikePos,
        4.8,
        finalDamage,
        this.playerPos,
        true,
        labelAr,
        this.getWarCallbacks(),
        8,
      );
    }
    this.emitHud();
  }

  private resolveAnimeTargetPos(): THREE.Vector3 | null {
    return this.resolveCombatTargetPos(this.animeComboTarget);
  }

  private resolveGuardianAnimeStrike(strikeIndex: 1 | 2 | 3 | 4): void {
    this.animeStrikeCount = strikeIndex;
    const isFinisher = strikeIndex === 4;
    const swordDmg = this.getEquippedSword()?.stats.damage ?? 16;
    const baseAtk = Math.max(16, swordDmg) * this.getAttackMultiplier() * this.getSpecialEnergyMultiplier();
    const mults = [0, 0.95, 1.08, 1.25, 2.35];
    const finalDamage = Math.max(8, Math.round(baseAtk * mults[strikeIndex]));
    const labelAr = isFinisher ? 'خاتمة الحارس الأسطورية!' : `كومبو الحارس (${strikeIndex}/4)`;

    if (isFinisher) {
      const fwdX = Math.sin(this.playerRotY);
      const fwdZ = Math.cos(this.playerRotY);
      _npcImpactTmp.set(this.playerPos.x + fwdX * 1.9, this.playerPos.y, this.playerPos.z + fwdZ * 1.9);
      this.combatVfx.spawnGuardianFinisherBurst(_npcImpactTmp);
      this.audio.playGuardianFinisherBurst();
      this.cameraShake = Math.max(this.cameraShake, 0.56);
    } else {
      this.combatVfx.spawnGuardianSlashTrail(this.playerPos, this.playerRotY, strikeIndex);
      this.audio.playGuardianSlash(strikeIndex);
      this.cameraShake = Math.max(this.cameraShake, 0.16);
    }

    const targetPos = this.resolveAnimeTargetPos();
    if (!targetPos) return;

    const dist = Math.hypot(targetPos.x - this.playerPos.x, targetPos.z - this.playerPos.z);
    const maxHitDist =
      this.animeComboTarget?.kind === 'boss'
        ? 4.5
        : this.animeComboTarget?.kind === 'giant'
          ? 4.2
          : 3.4;
    if (dist > maxHitDist) return;

    if (this.animeComboTarget?.kind === 'boss') {
      const res = this.firstGuardian.applyHit(
        finalDamage,
        this.playerPos,
        strikeIndex >= 3,
        this.bossArena,
        this.bossCallbacks,
        () => this.startBossDefeatCinematic(),
      );
      if (res.hitApplied) {
        this.combatVfx.spawnHitSparks(this.firstGuardian.position, 'special', 0x3be3ff);
        this.audio.playSwordHit('special');
        this.emitProjectedDamage(
          this.firstGuardian.position,
          res.finalDamage,
          res.blocked ? 'صدّ الحارس!' : labelAr,
          'special',
        );
      }
    } else if (this.animeComboTarget?.kind === 'giant' && this.animeComboTarget.id) {
      const g = this.giantInvasion.allGiants.find((u) => u.id === this.animeComboTarget?.id);
      if (g) {
        const res = this.giantInvasion.applyHit(
          g.id,
          finalDamage,
          this.playerPos,
          strikeIndex >= 3,
          this.bossArena,
          this.giantCallbacks,
        );
        if (res.appliedDamage > 0) {
          this.combatVfx.spawnHitSparks(g.position, 'special', 0x3be3ff);
          this.audio.playSwordHit('special');
          this.emitProjectedDamage(g.position, res.appliedDamage, labelAr, 'special');
        }
      }
    } else if (this.animeComboTarget?.kind === 'dummy') {
      this.trainingDummy.triggerHit(strikeIndex >= 3);
      this.combatVfx.spawnHitSparks(this.trainingDummy.position, 'special', 0x3be3ff);
      this.audio.playSwordHit('special');
      this.emitProjectedDamage(this.trainingDummy.position, finalDamage, labelAr, 'special');
    } else if (this.animeComboTarget?.kind === 'evolution_guardian') {
      const evoGuardian = this.buildings.getEvolutionGuardianTarget();
      if (evoGuardian) {
        this.buildings.triggerEvolutionGuardianBarrierFlash();
        this.audio.playBossParry();
        this.combatVfx.spawnHitSparks(evoGuardian.pos, 'special', 0xa855f7);
        this.emitProjectedDamage(evoGuardian.pos, 0, 'منيع لا يُقهر!', 'special');
        if (isFinisher) {
          this.callbacks.onToast('أومبرا الخالد منيع تماماً ولا يتأثر بأي هجوم (0 ضرر)!');
        }
      }
    } else if (this.animeComboTarget?.kind === 'enemy') {
      const enemy = this.npcs.enemies.find((e) => e.id === this.animeComboTarget?.id && e.state !== 'defeated');
      if (enemy) {
        const res = this.npcs.applyEnemyHit(
          enemy,
          finalDamage,
          this.playerPos,
          strikeIndex >= 3,
          (defeatedEnemy) => {
            this.coins += defeatedEnemy.rewardCoins;
            this.grantXp(45);
            this.audio.playCoin();
            this.callbacks.onToast(
              `انتصرت على ${defeatedEnemy.nameAr} (+${defeatedEnemy.rewardCoins} د.س)`,
            );
            this.callbacks.onProgressChanged();
          },
          (pos) => this.combatVfx.spawnDefeatPuff(pos),
        );
        if (res.hitApplied) {
          this.combatVfx.spawnHitSparks(enemy.position, 'special', 0x3be3ff);
          this.audio.playSwordHit('special');
          this.emitProjectedDamage(enemy.position, res.finalDamage, res.blocked ? 'صدّ!' : labelAr, 'special');
        }
      }
    } else if (this.animeComboTarget?.kind === 'war_enemy' && !this.inBossArena) {
      const warRes = this.war.applyPlayerOrShadowAoE(
        targetPos,
        isFinisher ? 4.4 : 2.8,
        finalDamage,
        this.playerPos,
        true,
        labelAr,
        this.getWarCallbacks(),
        isFinisher ? 8 : 3,
      );
      if (warRes.hitsApplied > 0) {
        this.audio.playSwordHit('special');
      }
    }
    this.emitHud();
  }

  private getWarCallbacks(): WarSimulationCallbacks {
    this.warCallbacks.playerRotY = this.playerRotY;
    this.warCallbacks.inBossArena = this.inBossArena;
    return this.warCallbacks;
  }

  public isShopBlocked(shopType: ShopType): { blocked: boolean; districtAr?: string } {
    return this.war.isBlockedShop(shopType);
  }

  public triggerKingdomAttackNow(): boolean {
    this.audio.resume();
    const started = this.war.triggerAttackNow(this.getWarCallbacks());
    if (started) {
      this.cameraShake = Math.max(this.cameraShake, 0.36);
      this.callbacks.onProgressChanged();
      this.emitHud();
    }
    return started;
  }

  public setWarGuardOrder(order: GuardOrder): void {
    this.audio.resume();
    this.war.setGuardOrder(order);
    this.audio.playCommanderWarCry();
    this.callbacks.onProgressChanged();
    this.emitHud();
  }

  public summonWarCommander(): { ok: boolean; messageAr: string } {
    this.audio.resume();
    const res = this.war.summonCommander(this.coins);
    if (res.ok) {
      this.coins = Math.max(0, this.coins - res.coinsSpent);
      this.audio.playCommanderWarCry();
      this.callbacks.onToast(res.messageAr);
      this.callbacks.onProgressChanged();
      this.emitHud();
    } else {
      this.audio.playPenaltyWarning();
    }
    return { ok: res.ok, messageAr: res.messageAr };
  }

  public upgradeWarCommander(mode: 'level' | 'rank'): { ok: boolean; messageAr: string } {
    this.audio.resume();
    if (mode === 'level') {
      const res = this.war.upgradeCommanderLevel(this.coins);
      if (res.ok) {
        this.coins = Math.max(0, this.coins - res.coinsSpent);
        this.audio.playUpgradeSuccess();
        this.callbacks.onToast(res.messageAr);
        this.callbacks.onProgressChanged();
        this.emitHud();
      } else {
        this.audio.playPenaltyWarning();
      }
      return { ok: res.ok, messageAr: res.messageAr };
    }
    const res = this.war.evolveCommanderRank(this.shadowShards);
    if (res.ok) {
      this.shadowShards = Math.max(0, this.shadowShards - res.shardsSpent);
      this.audio.playCommanderWarCry();
      this.callbacks.onToast(res.messageAr);
      this.callbacks.onProgressChanged();
      this.emitHud();
    } else {
      this.audio.playPenaltyWarning();
    }
    return { ok: res.ok, messageAr: res.messageAr };
  }

  public getWarCommanderUpgradeInfo(): {
    summonCost: number;
    levelCoinCost: number;
    nextRank: ShadowRank | null;
    nextRankShardCost: number;
    stats: { attackPower: number; maxHp: number };
  } {
    const rankInfo = this.war.getCommanderNextRankShardCost();
    return {
      summonCost: COMMANDER_SUMMON_COST,
      levelCoinCost: this.war.getCommanderUpgradeCoinCost(),
      nextRank: rankInfo.nextRank,
      nextRankShardCost: rankInfo.shardCost,
      stats: this.war.getCommanderStats(),
    };
  }

  private handleEnemyDefeatedReward(defeatedEnemy: EnemyActor): void {
    this.coins += defeatedEnemy.rewardCoins;
    this.grantXp(45);
    this.audio.playCoin();
    this.callbacks.onToast(
      `انتصرت على ${defeatedEnemy.nameAr} (+${defeatedEnemy.rewardCoins} د.س)`,
    );
    this.callbacks.onProgressChanged();
  }

  private startBossDefeatCinematic(): void {
    if (this.bossDefeatCinematicTimer > 0) return;
    this.currentBossRunIsFirstClear = !this.firstGuardianDefeated;
    this.varkonShadowRemnantSpawnedForRun = false;
    this.bossDefeatCinematicTimer = 2.95;
    // Keep boss battle music playing continuously after Founding Titan dies until ALL wall giants fall!
    this.audio.stopBossTransformationAudio();
    this.bossArena.setEnragedAtmosphere(false);
    this.audio.playBossDefeatOverload();
    this.triggerImpactFrame('boss-defeat', 'سقوط العملاق المؤسس!', 0.22);
    this.emitHud();
  }

  private completeFullArenaEncounter(): void {
    if (this.encounterCompletedForRun) return;
    this.encounterCompletedForRun = true;

    // Stop battle music & restore normal ambient audio ONLY once all wall giants are also defeated!
    this.audio.stopFoundingBattleMusic();

    this.handleFirstGuardianDefeated();
  }

  private handleFirstGuardianDefeated(): void {
    if (this.bossRewardGrantedForRun) return;
    this.bossRewardGrantedForRun = true;

    const isFirstClear = !this.firstGuardianDefeated;
    const dropEntries: BossRewardDropEntry[] = [];
    const guaranteedCoins = 3000;
    const bonusCoins10kWon = Math.random() < 0.4;
    const bonusCoins50kWon = Math.random() < 0.01;
    const bonusCoinsAmount = (bonusCoins10kWon ? 10000 : 0) + (bonusCoins50kWon ? 50000 : 0);
    const bonusCoinsWon = bonusCoinsAmount > 0;
    const totalCoinsEarned = guaranteedCoins + bonusCoinsAmount;
    let xpEarned = 0;
    const shadowShardsEarned = isFirstClear ? 25 : 15;

    if (isFirstClear) {
      this.firstGuardianDefeated = true;

      if (!this.inventory.some((i) => i.id === GUARDIAN_HOODIE_ID)) {
        this.addItemToInventory(GUARDIAN_HOODIE_ITEM, 1);
      }
      dropEntries.push({
        item: { ...GUARDIAN_HOODIE_ITEM },
        obtained: true,
        chanceLabelAr: 'مضمونة عند أول فوز',
      });

      // Boss Gate Sword has a strict 100% drop chance alongside Shadow Shards
      if (!this.inventory.some((i) => i.id === GUARDIAN_SWORD_ID)) {
        this.addItemToInventory(GUARDIAN_SWORD_ITEM, 1);
      }
      dropEntries.push({
        item: { ...GUARDIAN_SWORD_ITEM },
        obtained: true,
        chanceLabelAr: 'فرصة 100% (مضمون)',
      });

      const crownHit = Math.random() < 0.05;
      if (crownHit && !this.inventory.some((i) => i.id === GUARDIAN_CROWN_ID)) {
        this.addItemToInventory(GUARDIAN_CROWN_ITEM, 1);
      }
      dropEntries.push({
        item: { ...GUARDIAN_CROWN_ITEM },
        obtained: crownHit,
        chanceLabelAr: 'فرصة 5%',
      });

      xpEarned = 500;
    } else {
      xpEarned = 120;

      // Guarantee Boss Gate Sword on 100% chance even for saves from before this update
      const alreadyOwnedSword = this.inventory.some((i) => i.id === GUARDIAN_SWORD_ID);
      if (!alreadyOwnedSword) {
        this.addItemToInventory(GUARDIAN_SWORD_ITEM, 1);
      }
      dropEntries.push({
        item: { ...GUARDIAN_SWORD_ITEM },
        obtained: true,
        chanceLabelAr: alreadyOwnedSword ? 'فرصة 100% (في حقيبتك بالفعل)' : 'فرصة 100% (مضمون)',
      });
    }

    this.guardianClearCount += 1;
    this.coins += totalCoinsEarned;
    this.shadowShards += shadowShardsEarned;
    const leveledUp = this.grantXp(xpEarned);
    this.audio.playVictoryFanfare();
    this.callbacks.onToast(
      `انتصار عظيم! +${totalCoinsEarned.toLocaleString()} د.س و+${shadowShardsEarned} شظايا الظلال!`,
    );
    this.callbacks.onProgressChanged();
    this.emitHud();

    const rewards: BossVictoryRewards = {
      isFirstClear,
      guaranteedCoins,
      bonusCoinsWon,
      bonusCoinsAmount,
      bonusCoins10kWon,
      bonusCoins50kWon,
      totalCoinsEarned,
      shadowShardsEarned,
      xpEarned,
      newLevel: this.level,
      leveledUp,
      dropEntries,
    };
    this.callbacks.onBossVictory(rewards);
  }

  public triggerDodge(): void {
    if (
      this.mode !== 'playing' ||
      this.bossDefeatCinematicTimer > 0 ||
      this.rescuePhase !== 'idle' ||
      this.bossGateEntryPhase !== 'idle'
    ) {
      return;
    }
    if (this.shadows.isFoundingSummonCinematicActive()) return;
    if (
      this.dodgeCooldown > 0.05 ||
      this.character.getGuardianComboState().active ||
      this.character.getGuardianThunderState().active
    ) {
      return;
    }

    if (this.character.triggerDodge()) {
      this.consumeEnergy(7);
      this.dodgeTimer = 0.34;
      this.dodgeCooldown = 0.72;
      const kbForward =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const kbStrafe =
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
      const forwardInput = THREE.MathUtils.clamp(kbForward + this.virtualMoveY, -1, 1);
      const strafeInput = THREE.MathUtils.clamp(kbStrafe + this.virtualMoveX, -1, 1);
      if (Math.hypot(forwardInput, strafeInput) > 0.12) {
        _camForward.set(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)).normalize();
        _camRight.set(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw)).normalize();
        this.dodgeDir
          .set(0, 0, 0)
          .addScaledVector(_camForward, forwardInput)
          .addScaledVector(_camRight, strafeInput)
          .normalize();
        this.playerRotY = Math.atan2(this.dodgeDir.x, this.dodgeDir.z);
        this.character.root.rotation.y = this.playerRotY;
      } else {
        const fwdX = Math.sin(this.playerRotY);
        const fwdZ = Math.cos(this.playerRotY);
        this.dodgeDir.set(fwdX, 0, fwdZ).normalize();
      }
      this.audio.resume();
      this.audio.playDodge();
      this.combatVfx.spawnFootstepDust(
        this.playerPos,
        true,
        this.currentSurface === 'grass' ? 0xcac0a2 : 0xe4dccb,
      );
      this.emitHud();
    }
  }

  public triggerJump(): void {
    if (
      this.mode !== 'playing' ||
      this.rescuePhase !== 'idle' ||
      this.bossGateEntryPhase !== 'idle' ||
      !this.isGrounded ||
      this.shadows.isFoundingSummonCinematicActive() ||
      this.character.getGuardianComboState().active ||
      this.character.getGuardianThunderState().active
    ) {
      return;
    }
    this.consumeEnergy(4);
    this.playerVel.y = 6.6;
    this.isGrounded = false;
    this.audio.resume();
    this.audio.playJump();
  }

  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setVirtualSprint(sprinting: boolean): void {
    this.virtualSprint = sprinting;
  }

  public addVirtualLookDelta(dx: number, dy: number): void {
    if (
      this.mode !== 'playing' ||
      this.rescuePhase !== 'idle' ||
      this.shadows.isFoundingSummonCinematicActive()
    ) {
      return;
    }
    const sens = 0.0042 * this.settings.mouseSensitivity;
    this.cameraYaw -= dx * sens;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * sens, -0.18, 1.05);
  }

  private applyPlayerDamage(rawAmount: number, reasonAr: string): void {
    if (
      this.rescuePhase !== 'idle' ||
      this.dodgeTimer > 0 ||
      this.bossDefeatCinematicTimer > 0 ||
      this.giantInvasion.isCinematicLocked() ||
      this.shadows.isFoundingSummonCinematicActive()
    ) {
      return;
    } // Invulnerability frames while rescued, dodging, or during boss/summon cinematics
    const defFlat = this.getTotalDefense();
    const defPct = this.getDefensePercent();
    const afterPct = rawAmount * (1 - defPct / 100);
    let mitigated = Math.max(3, Math.round(afterPct - defFlat * 0.6));
    if (this.shadows.hasActiveGuardianNearPlayer(this.playerPos, 11)) {
      mitigated = Math.max(2, Math.round(mitigated * 0.78));
      this.combatVfx.spawnHitSparks(this.playerPos, 'normal', 0x8b5cf6);
    }
    this.hp = Math.max(0, this.hp - mitigated);
    this.cameraShake = Math.max(this.cameraShake, 0.25);
    this.audio.playHurt();

    if (this.hp <= 0) {
      this.hp = this.maxHp;
      this.energy = this.maxEnergy;
      this.resetRescueSequenceState();
      this.character.resetCombatPose();
      this.dodgeTimer = 0;
      this.comboTargetPos = null;
      this.comboJumpTriggered = false;
      this.comboCamBlend = 0;
      this.animeComboTarget = null;
      this.animeCamBlend = 0;
      this.animeStrikeCount = 0;
      this.executionTarget = null;
      this.thunderTarget = null;
      this.impactFrame = null;
      this.impactFrameTimer = 0;
      if (this.inBossArena) {
        this.exitBossArena();
        this.callbacks.onToast('سقطت أمام العمالقة · تمت إعادتك إلى المدينة واستعادة صحتك');
      } else {
        this.playerPos.set(0, 0.12, 16);
        this.playerVel.set(0, 0, 0);
        this.character.root.position.copy(this.playerPos);
        this.callbacks.onToast('تمت استعادة وعيك في ساحة الياسمين');
      }
    } else {
      if (this.inBossArena && this.firstGuardian.status === 'fighting' && this.firstGuardian.phase === 2) {
        const isElectricHit = /صاعقة|تفريغ|كهرب/.test(reasonAr);
        this.consumeEnergy(isElectricHit ? 8 : 5);
      }
      this.callbacks.onToast(`${reasonAr} (-${mitigated} صحة)`);
      if (this.hp > 0 && this.hp <= this.maxHp * 0.28) {
        this.maybeTriggerAutomaticRescue();
      }
    }
    this.emitHud();
  }

  private emitProjectedDamage(
    worldPos: THREE.Vector3,
    damage: number,
    labelAr: string,
    kind: 'normal' | 'combo' | 'special',
  ): void {
    let yOffset = 1.85;
    if (this.inBossArena) {
      if (worldPos === this.firstGuardian.position) {
        yOffset = this.firstGuardian.getLabelHeight() * 0.65;
      } else {
        for (let i = 0; i < this.giantInvasion.allGiants.length; i++) {
          if (worldPos === this.giantInvasion.allGiants[i].position) {
            yOffset = this.giantInvasion.allGiants[i].rig.heightMeters * 0.68;
            break;
          }
        }
      }
    }
    _projVec.set(worldPos.x, worldPos.y + yOffset, worldPos.z);
    _projVec.project(this.camera);
    if (_projVec.z >= 1) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const screenX = ((_projVec.x + 1) * 0.5) * w + (Math.random() - 0.5) * 30;
    const screenY = ((-_projVec.y + 1) * 0.5) * h - 10;
    this.callbacks.onFloatingDamage({
      id: this.floatingDmgId++,
      damage,
      labelAr,
      kind,
      screenX,
      screenY,
      createdAt: Date.now(),
    });
  }

  private resolveMeleeHit(
    attackKind: 'normal' | 'combo' | 'special',
    comboStep: number,
    specialId:
      | 'jump-combo'
      | 'lunge'
      | 'crescent-wave'
      | 'whirlwind'
      | 'guardian-execution'
      | 'brooks-fire-combo'
      | 'seismic-lava-smash'
      | 'crimson-blood-slash'
      | 'abyssal-void-cleave'
      | null,
  ): void {
    const sword = this.getEquippedSword();
    if (!sword) return;

    const maxRange =
      specialId === 'seismic-lava-smash'
        ? 4.6
        : specialId === 'abyssal-void-cleave'
          ? 4.2
          : specialId === 'jump-combo'
            ? 3.9
            : specialId === 'crimson-blood-slash'
              ? 3.8
              : specialId === 'brooks-fire-combo'
                ? 3.7
                : specialId === 'whirlwind'
                  ? 3.55
                  : specialId === 'crescent-wave'
                    ? 3.4
                    : specialId === 'guardian-execution'
                      ? 3.1
                      : 2.9;
    const fwdX = Math.sin(this.playerRotY);
    const fwdZ = Math.cos(this.playerRotY);

    const baseDamage = sword.stats.damage ?? 8;
    let multiplier = 1.0;
    let labelAr = '';
    if (attackKind === 'special' && sword.specialAbility) {
      multiplier = sword.specialAbility.damageMultiplier * this.getSpecialEnergyMultiplier();
      labelAr = sword.specialAbility.nameAr;
    } else if (comboStep === 3) {
      multiplier = 1.55;
      labelAr = 'ضربة قاضية!';
    } else if (comboStep === 2) {
      multiplier = 1.15;
    }

    const finalDamage = Math.max(1, Math.round(baseDamage * multiplier * this.getAttackMultiplier()));
    const isHeavy = attackKind === 'special' || comboStep === 3;
    const isAoe =
      specialId === 'whirlwind' ||
      specialId === 'jump-combo' ||
      specialId === 'seismic-lava-smash' ||
      specialId === 'abyssal-void-cleave';
    const isExecution = specialId === 'guardian-execution';
    const isBrooksCombo = specialId === 'brooks-fire-combo';
    const minDotRequired = isExecution || isBrooksCombo ? 0.12 : 0.08;
    const sparkHex =
      specialId === 'seismic-lava-smash'
        ? 0xff5a1f
        : specialId === 'crimson-blood-slash'
          ? 0xf43f5e
          : specialId === 'abyssal-void-cleave'
            ? 0xa855f7
            : isBrooksCombo
              ? 0xff6218
              : isExecution || specialId === 'crescent-wave'
                ? 0x45e8ff
                : specialId === 'whirlwind' || specialId === 'jump-combo'
                  ? 0xffcb57
                  : 0xffcf70;

    if (specialId === 'jump-combo' || specialId === 'seismic-lava-smash') {
      const slamPos = _npcImpactTmp.set(
        this.playerPos.x + fwdX * 1.65,
        this.playerPos.y,
        this.playerPos.z + fwdZ * 1.65,
      );
      this.combatVfx.spawnJumpComboSlam(slamPos);
      this.cameraShake = Math.max(this.cameraShake, specialId === 'seismic-lava-smash' ? 0.48 : 0.42);
    }

    let hitSomething = false;
    let executionHitPos: THREE.Vector3 | null = null;

    // 0. Titan Boss & Giant Invasion checks when inside Boss Arena
    if (this.inBossArena && this.firstGuardian.status === 'fighting') {
      const dx = this.firstGuardian.position.x - this.playerPos.x;
      const dz = this.firstGuardian.position.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      const bossReach = maxRange + this.firstGuardian.getCombatRadius() * 0.85;
      const dot = (dx / Math.max(0.01, dist)) * fwdX + (dz / Math.max(0.01, dist)) * fwdZ;
      if (dist <= bossReach && (isAoe || dist <= 2.4 || dot >= (isExecution ? 0.22 : -0.05))) {
        const res = this.firstGuardian.applyHit(
          finalDamage,
          this.playerPos,
          isHeavy,
          this.bossArena,
          this.bossCallbacks,
          () => this.startBossDefeatCinematic(),
        );
        if (res.hitApplied) {
          hitSomething = true;
          executionHitPos = this.firstGuardian.position;
          if (!isExecution) {
            this.combatVfx.spawnHitSparks(this.firstGuardian.position, attackKind, sparkHex);
          }
          this.emitProjectedDamage(
            this.firstGuardian.position,
            res.finalDamage,
            res.blocked ? 'صدّ الحارس!' : labelAr,
            attackKind,
          );
        }
      }
    } else if (this.inBossArena && this.giantInvasion.isCombatActive()) {
      for (let i = 0; i < this.giantInvasion.allGiants.length; i++) {
        const g = this.giantInvasion.allGiants[i];
        if (g.status === 'defeated' || g.status === 'hidden' || g.status === 'emerging') continue;
        const dx = g.position.x - this.playerPos.x;
        const dz = g.position.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        const reach = maxRange + g.radius * 0.9;
        const dot = (dx / Math.max(0.01, dist)) * fwdX + (dz / Math.max(0.01, dist)) * fwdZ;
        if (dist <= reach && (isAoe || dist <= g.radius + 1.4 || dot >= (isExecution ? 0.2 : -0.05))) {
          const res = this.giantInvasion.applyHit(
            g.id,
            finalDamage,
            this.playerPos,
            isHeavy,
            this.bossArena,
            this.giantCallbacks,
          );
          if (res.appliedDamage > 0) {
            hitSomething = true;
            executionHitPos = executionHitPos ?? g.position;
            if (!isExecution) {
              this.combatVfx.spawnHitSparks(g.position, attackKind, sparkHex);
            }
            this.emitProjectedDamage(g.position, res.appliedDamage, labelAr, attackKind);
            if (!isAoe) break;
          }
        }
      }
    }

    // 1. Immortal Training Dummy & Invincible Evolution Guardian checks
    if (!this.inBossArena) {
      const dx = this.trainingDummy.position.x - this.playerPos.x;
      const dz = this.trainingDummy.position.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      const dot = (dx / Math.max(0.01, dist)) * fwdX + (dz / Math.max(0.01, dist)) * fwdZ;
      if (dist <= maxRange && (isAoe || dist <= 1.25 || dot >= Math.max(0.12, minDotRequired))) {
        hitSomething = true;
        executionHitPos = executionHitPos ?? this.trainingDummy.position;
        this.trainingDummy.triggerHit(isHeavy);
        if (!isExecution) {
          this.combatVfx.spawnHitSparks(this.trainingDummy.position, attackKind, sparkHex);
        }
        this.emitProjectedDamage(this.trainingDummy.position, finalDamage, labelAr, attackKind);
      }

      const evoGuardian = this.buildings.getEvolutionGuardianTarget();
      if (evoGuardian) {
        const gdx = evoGuardian.pos.x - this.playerPos.x;
        const gdz = evoGuardian.pos.z - this.playerPos.z;
        const gDist = Math.hypot(gdx, gdz);
        const gReach = maxRange + evoGuardian.radius * 0.7;
        const gDot = (gdx / Math.max(0.01, gDist)) * fwdX + (gdz / Math.max(0.01, gDist)) * fwdZ;
        if (gDist <= gReach && (isAoe || gDist <= 1.25 || gDot >= Math.max(0.05, minDotRequired))) {
          hitSomething = true;
          executionHitPos = executionHitPos ?? evoGuardian.pos;
          this.buildings.triggerEvolutionGuardianBarrierFlash();
          this.audio.playBossParry();
          this.combatVfx.spawnHitSparks(evoGuardian.pos, 'special', 0xa855f7);
          this.emitProjectedDamage(evoGuardian.pos, 0, 'منيع لا يُقهر!', attackKind);
          this.callbacks.onToast('أومبرا الخالد منيع تماماً ولا يتأثر بأي هجوم (0 ضرر)!');
        }
      }
    }

    // 2. Enemy Bots check (grants coin reward on defeat, never triggers civilian penalty)
    if (!this.inBossArena) {
      for (let i = 0; i < this.npcs.enemies.length; i++) {
        const enemy = this.npcs.enemies[i];
        if (enemy.state === 'defeated') continue;
        const dx = enemy.position.x - this.playerPos.x;
        const dz = enemy.position.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > maxRange) continue;
        const dot = (dx / Math.max(0.01, dist)) * fwdX + (dz / Math.max(0.01, dist)) * fwdZ;
        if (!isAoe && dist > 1.25 && dot < minDotRequired) continue;

        const res = this.npcs.applyEnemyHit(
          enemy,
          finalDamage,
          this.playerPos,
          isHeavy,
          (defeatedEnemy) => {
            this.coins += defeatedEnemy.rewardCoins;
            this.grantXp(45);
            this.audio.playCoin();
            this.callbacks.onToast(
              `انتصرت على ${defeatedEnemy.nameAr} (+${defeatedEnemy.rewardCoins} د.س)`,
            );
            this.callbacks.onProgressChanged();
          },
          (pos) => {
            this.combatVfx.spawnDefeatPuff(pos);
          },
        );

        if (res.hitApplied) {
          hitSomething = true;
          executionHitPos = executionHitPos ?? enemy.position;
          if (!isExecution) {
            this.combatVfx.spawnHitSparks(enemy.position, attackKind, sparkHex);
          }
          const dmgLabel = res.blocked ? 'صدّ!' : labelAr;
          this.emitProjectedDamage(enemy.position, res.finalDamage, dmgLabel, attackKind);
        }
      }

      for (let i = 0; i < this.customMap.enemies.length; i++) {
        const ce = this.customMap.enemies[i];
        if (ce.state === 'defeated') continue;
        const dx = ce.pos.x - this.playerPos.x;
        const dz = ce.pos.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > maxRange) continue;
        const dot = (dx / Math.max(0.01, dist)) * fwdX + (dz / Math.max(0.01, dist)) * fwdZ;
        if (!isAoe && dist > 1.25 && dot < minDotRequired) continue;
        const res = this.customMap.applyEnemyHit(ce, finalDamage, (defeated) => {
          this.coins += defeated.spec.rewardCoins;
          this.grantXp(45);
          this.audio.playCoin();
          this.callbacks.onToast(
            `انتصرت على ${defeated.spec.nameAr} (+${defeated.spec.rewardCoins} د.س)`,
          );
          this.callbacks.onProgressChanged();
        });
        if (res.hitApplied) {
          hitSomething = true;
          executionHitPos = executionHitPos ?? ce.pos;
          if (!isExecution) {
            this.combatVfx.spawnHitSparks(ce.pos, attackKind, sparkHex);
          }
          this.emitProjectedDamage(ce.pos, res.finalDamage, labelAr, attackKind);
        }
      }

      // 2b. Kingdom War Army & Bosses check
      const strikeOrigin = isAoe
        ? this.playerPos
        : _npcImpactTmp.set(
            this.playerPos.x + fwdX * (maxRange * 0.5),
            this.playerPos.y,
            this.playerPos.z + fwdZ * (maxRange * 0.5),
          );
      const warRes = this.war.applyPlayerOrShadowAoE(
        strikeOrigin,
        isAoe ? maxRange : maxRange * 0.72,
        finalDamage,
        this.playerPos,
        attackKind === 'special' || comboStep === 3,
        labelAr,
        this.getWarCallbacks(),
        isAoe ? 10 : 3,
      );
      if (warRes.hitsApplied > 0) {
        hitSomething = true;
      }
    }

    // 3. Smart City Civilian NPCs check (defeat deducts 200 coins, allowing negative balance)
    if (!this.inBossArena && !isExecution && !isBrooksCombo) {
      for (let i = 0; i < this.npcs.actors.length; i++) {
        const actor = this.npcs.actors[i];
        if (actor.state === 'defeated') continue;
        const dx = actor.position.x - this.playerPos.x;
        const dz = actor.position.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > maxRange) continue;
        const dot = (dx / Math.max(0.01, dist)) * fwdX + (dz / Math.max(0.01, dist)) * fwdZ;
        if (!isAoe && dot < 0.12) continue;

        const res = this.npcs.applyHit(
          actor,
          finalDamage,
          this.playerPos,
          'player',
          (defeatedCiv) => {
            this.coins -= 200;
            this.audio.playPenaltyWarning();
            this.callbacks.onToast(
              `غرامة أمنية: تم خصم 200 د.س لإيذاء المدني (${defeatedCiv.nameAr}) · رصيدك: ${this.coins} د.س`,
            );
            this.callbacks.onProgressChanged();
          },
          (pos) => {
            this.combatVfx.spawnDefeatPuff(pos);
          },
        );

        if (res.hitApplied) {
          hitSomething = true;
          this.combatVfx.spawnHitSparks(actor.position, attackKind, sparkHex);
          if (!actor.protected) {
            this.emitProjectedDamage(actor.position, finalDamage, labelAr, attackKind);
          }
        }
      }
    }

    if (isExecution && !hitSomething) {
      // Visual-only forward blade thrust trail on miss (no fake damage or impact frame)
      this.combatVfx.spawnSlashTrail(this.playerPos, this.playerRotY, 0, 'guardian-execution');
      this.audio.playSwordSwing(2);
    }

    if (isBrooksCombo && !hitSomething) {
      // Visual-only fiery thrust trail on miss (damage is strictly dealt on real hitbox contact)
      this.combatVfx.spawnSlashTrail(this.playerPos, this.playerRotY, 0, 'brooks-fire-combo');
      this.audio.playSwordSwing(2);
    }

    if (hitSomething) {
      if (isBrooksCombo && executionHitPos) {
        this.combatVfx.spawnSlashTrail(this.playerPos, this.playerRotY, 0, 'brooks-fire-combo');
        this.combatVfx.spawnBrooksFireImpact(executionHitPos);
        this.audio.playBrooksFireImpact();
        this.triggerImpactFrame('execution', 'ضربة بروكس النارية!', 0.16);
        this.cameraShake = Math.max(this.cameraShake, 0.54);
      } else if (isExecution && executionHitPos) {
        this.combatVfx.spawnGuardianExecutionThrust(this.playerPos, this.playerRotY, executionHitPos);
        this.audio.playGuardianExecutionThrust();
        this.triggerImpactFrame('execution', 'إعدام الحارس!', 0.16);
        this.cameraShake = Math.max(this.cameraShake, 0.48);
      } else {
        this.audio.playSwordHit(attackKind);
        if (attackKind === 'special') {
          this.cameraShake = Math.max(this.cameraShake, 0.34);
        } else if (comboStep === 3) {
          this.cameraShake = Math.max(this.cameraShake, 0.19);
        } else if (comboStep === 2) {
          this.cameraShake = Math.max(this.cameraShake, 0.08);
        }
      }
      this.emitHud();
    }
  }

  public teleportToLandmark(landmark: LandmarkInfo): void {
    if (this.inBossArena) this.exitBossArena();
    const offsetZ =
      landmark.id === 'sahat-al-yasmin'
        ? 6.5
        : landmark.id === 'boss-arena-gate'
          ? 4.2
          : 0;
    this.playerPos.set(landmark.position.x, landmark.position.y + 0.15, landmark.position.z + offsetZ);
    if (landmark.id === 'boss-arena-gate') {
      this.playerRotY = Math.PI;
    }
    this.playerVel.set(0, 0, 0);
    this.isGrounded = true;
    this.character.root.position.copy(this.playerPos);
    this.character.root.rotation.y = this.playerRotY;
    this.physics.resolveHorizontal(this.playerPos, 0.38, 2.08);
    if (!this.discoveredIds.has(landmark.id)) {
      this.discoveredIds.add(landmark.id);
      this.hudLandmarksDirty = true;
    }
    this.shadows.syncPlayerZoneTransition(this.playerPos, this.inBossArena);
    this.emitHud();
  }

  public teleportToBuilding(buildingId: string): void {
    if (this.inBossArena) this.exitBossArena();
    const b = this.buildings.getBuildingById(buildingId);
    if (!b) return;
    this.playerPos.set(b.outsideSpot.x, b.floorY, b.outsideSpot.z);
    this.playerVel.set(0, 0, 0);
    this.isGrounded = true;
    this.character.root.position.copy(this.playerPos);
    this.physics.resolveHorizontal(this.playerPos, 0.38, 2.08);
    this.shadows.syncPlayerZoneTransition(this.playerPos, this.inBossArena);
    this.emitHud();
  }

  public getLocalActorSnapshot(): ActorStateSnapshot {
    return {
      actorId: 'local-player',
      position: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      rotationY: this.playerRotY,
      velocity: { x: this.playerVel.x, y: this.playerVel.y, z: this.playerVel.z },
      movementState: this.movementState,
      equipped: { ...this.equipped },
      isAttacking: this.character.getIsAttacking(),
      timestamp: performance.now(),
    };
  }

  public requestPointerLock(): void {
    if (this.mode === 'playing' && document.pointerLockElement !== this.renderer.domElement) {
      try {
        const maybePromise = this.renderer.domElement.requestPointerLock?.() as
          | Promise<void>
          | undefined;
        if (maybePromise && typeof maybePromise.catch === 'function') {
          maybePromise.catch(() => {});
        }
      } catch {
        // Ignore if pointer lock is blocked or unavailable
      }
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape') {
      if (e.repeat) return;
      if (this.mode === 'playing') {
        this.callbacks.onPauseRequested();
      }
      return;
    }
    if (this.mode !== 'playing') return;

    this.keys.add(e.code);
    if (e.repeat) return;

    if (e.code === 'Space') {
      this.triggerJump();
      e.preventDefault();
    } else if (e.code === 'KeyF') {
      this.interactWorld();
    } else if (e.code === 'KeyJ' || e.code === 'KeyV') {
      this.triggerSwordAttack();
    } else if (e.code === 'KeyR') {
      this.triggerSpecialAbility();
    } else if (e.code === 'KeyX') {
      this.triggerHoodieAbility();
    } else if (e.code === 'KeyG') {
      this.toggleSummonAllShadows();
    } else if (e.code === 'KeyC' || e.code === 'ControlLeft') {
      this.triggerDodge();
    } else if (e.code === 'Digit1') {
      const sword = this.inventory.find((i) => i.category === 'sword');
      if (sword) this.toggleEquipItem(this.equipped.swordId ?? sword.id);
    } else if (e.code === 'Digit2') {
      const hoodie = this.inventory.find((i) => i.category === 'hoodie');
      if (hoodie) this.toggleEquipItem(this.equipped.hoodieId ?? hoodie.id);
    } else if (e.code === 'Digit5') {
      this.setWarGuardOrder('attack');
    } else if (e.code === 'Digit6') {
      this.setWarGuardOrder('defend');
    } else if (e.code === 'Digit7') {
      this.setWarGuardOrder('protect_gate');
    } else if (e.code === 'Digit8') {
      this.setWarGuardOrder('protect_player');
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.mode !== 'playing') return;
    if (e.pointerType === 'touch') return; // Mobile look is handled by MobileControls zone
    this.audio.resume();
    if (this.shadows.isFoundingSummonCinematicActive()) return;
    if (e.button === 0 || e.button === 2) {
      this.requestPointerLock();
    }
    if (e.button === 0) {
      this.triggerSwordAttack();
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (
      this.mode !== 'playing' ||
      e.pointerType === 'touch' ||
      this.shadows.isFoundingSummonCinematicActive()
    ) {
      return;
    }
    const sens = 0.0024 * this.settings.mouseSensitivity;

    if (document.pointerLockElement === this.renderer.domElement) {
      this.cameraYaw -= e.movementX * sens;
      this.cameraPitch = THREE.MathUtils.clamp(
        this.cameraPitch + e.movementY * sens,
        -0.18,
        1.05,
      );
      return;
    }

    // Avoid moving camera while cursor is over interactive HUD buttons/panels
    if (e.target !== this.renderer.domElement) {
      this.hasLastPointer = false;
      return;
    }

    if (!this.hasLastPointer) {
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.hasLastPointer = true;
      return;
    }

    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    // Guard against abrupt cursor jumps when re-entering the canvas or unlocking
    if (Math.abs(dx) > 180 || Math.abs(dy) > 180) return;

    this.cameraYaw -= dx * sens * 1.25;
    this.cameraPitch = THREE.MathUtils.clamp(
      this.cameraPitch + dy * sens * 1.25,
      -0.18,
      1.05,
    );
  };

  private onPointerLeave = () => {
    this.hasLastPointer = false;
  };

  private onWindowBlur = () => {
    this.hasLastPointer = false;
    this.keys.clear();
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.mode === 'playing') {
      e.preventDefault();
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.mode !== 'playing') return;
    this.cameraDistance = THREE.MathUtils.clamp(
      this.cameraDistance + e.deltaY * 0.004,
      3.0,
      8.8,
    );
  };

  private onPointerLockChange = () => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.hasLastPointer = false;
    this.emitHud();
  };

  private onResize = () => {
    if (!this.disposed) this.applyQualityAndSize();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.keys.clear();
    this.hasLastPointer = false;
    this.callbacks.onContextLost();
  };

  private onContextRestored = () => {
    if (!this.disposed) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.fpsHead = 0;
      this.fpsSampleCount = 0;
      this.fpsLastSampleMs = 0;
      this.fpsLastUiRefreshMs = 0;
      this.clock = new THREE.Clock();
      this.startLoop();
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('pointermove', this.onPointerMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private startLoop(): void {
    this.clock.start();
    const tick = () => {
      if (this.disposed) return;
      const rawDelta = this.clock.getDelta();
      const delta = Math.min(rawDelta, 0.05);
      const elapsed = this.clock.elapsedTime;

      this.stepSimulation(delta, elapsed);
      this.renderer.render(this.scene, this.camera);
      this.recordRenderedFrame(performance.now());

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = typeof gl.fenceSync === 'function'
      ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      : null;
    gl.flush();
    let polls = 0;
    const poll = () => {
      if (this.disposed) return;
      polls += 1;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED && polls < 24) {
        gl.flush();
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private recordRenderedFrame(nowMs: number): void {
    if (this.fpsLastSampleMs > 0 && nowMs - this.fpsLastSampleMs > 1500) {
      this.fpsHead = 0;
      this.fpsSampleCount = 0;
      this.fpsLastUiRefreshMs = 0;
    }
    this.fpsLastSampleMs = nowMs;
    const cap = this.fpsFrameTimes.length;
    this.fpsFrameTimes[this.fpsHead] = nowMs;
    this.fpsHead = (this.fpsHead + 1) % cap;
    if (this.fpsSampleCount < cap) {
      this.fpsSampleCount += 1;
    }

    if (this.fpsSampleCount < 2) return;

    let samplesInWindow = 0;
    let oldestInWindow = nowMs;
    for (let i = 0; i < this.fpsSampleCount; i++) {
      const idx = (this.fpsHead - 1 - i + cap) % cap;
      const ts = this.fpsFrameTimes[idx];
      if (nowMs - ts <= 1000) {
        samplesInWindow += 1;
        oldestInWindow = ts;
      } else {
        break;
      }
    }

    const spanMs = nowMs - oldestInWindow;
    if (samplesInWindow >= 2 && spanMs >= 120) {
      if (this.currentFps === 0 || nowMs - this.fpsLastUiRefreshMs >= 250) {
        const avgFrameMs = spanMs / (samplesInWindow - 1);
        this.currentFps = Math.max(1, Math.round(1000 / avgFrameMs));
        this.currentFrameTimeMs = Number(avgFrameMs.toFixed(1));
        this.fpsLastUiRefreshMs = nowMs;
      }
    } else if (samplesInWindow === 1) {
      const prevIdx = (this.fpsHead - 2 + cap) % cap;
      const gapMs = Math.max(1, nowMs - this.fpsFrameTimes[prevIdx]);
      this.currentFps = Math.max(1, Math.round(1000 / gapMs));
      this.currentFrameTimeMs = Number(gapMs.toFixed(1));
      this.fpsLastUiRefreshMs = nowMs;
    }
  }

  private stepSimulation(delta: number, elapsed: number): void {
    for (let i = 0; i < this.city.animated.length; i++) {
      this.city.animated[i].update(elapsed, delta);
    }
    this.starterChest.update(delta, elapsed);
    this.arsenalChest.update(delta, elapsed);
    this.preBossChest.update(delta, elapsed);
    this.trainingDummy.update(delta);
    this.combatVfx.update(delta);
    const doorOpenedNow = this.buildings.update(delta, this.playerPos, this.npcs.getActorPositions());
    if (doorOpenedNow && this.mode === 'playing') {
      this.audio.playDoorOpen();
    }

    this.textures.waterBump.offset.y = (elapsed * 0.045) % 1;
    this.textures.waterBump.offset.x = (elapsed * 0.018) % 1;

    if (this.mode === 'menu') {
      this.menuOrbitAngle += delta * 0.065;
      const r = 46;
      const cx = 14 + Math.cos(this.menuOrbitAngle) * r;
      const cz = 8 + Math.sin(this.menuOrbitAngle) * r;
      this.camera.position.set(cx, 17 + Math.sin(elapsed * 0.25) * 2.5, cz);
      this.camera.lookAt(8, 3.5, 4);
      this.atmosphere.update(this.playerPos, elapsed);
      this.combatVfx.updateAmbientDust(this.playerPos, elapsed, delta);
      this.character.updateAnimation(delta, 'idle', 0, 0, 0);
      return;
    }

    if (this.mode === 'paused') {
      this.atmosphere.update(this.playerPos, elapsed);
      return;
    }

    this.playTimeSeconds += delta;

    // Gentle passive energy regeneration (much slower inside boss combat; healing phase uses exact lerp)
    if (this.rescuePhase === 'idle') {
      const inBossCombat = this.inBossArena && this.firstGuardian.status === 'fighting';
      const regenRate = inBossCombat ? 0.65 : 7.5;
      if (this.energy < this.maxEnergy) {
        this.energy = Math.min(this.maxEnergy, this.energy + regenRate * delta);
      }
    }

    if (this.abilityCooldownRemaining > 0) {
      this.abilityCooldownRemaining = Math.max(0, this.abilityCooldownRemaining - delta);
    }
    if (this.hoodieAbilityCooldownRemaining > 0) {
      this.hoodieAbilityCooldownRemaining = Math.max(0, this.hoodieAbilityCooldownRemaining - delta);
    }
    if (this.dodgeCooldown > 0) {
      this.dodgeCooldown = Math.max(0, this.dodgeCooldown - delta);
    }
    if (this.brazierTickCooldown > 0) {
      this.brazierTickCooldown = Math.max(0, this.brazierTickCooldown - delta);
    }
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - delta * 1.6);
    }
    if (this.impactFrameTimer > 0) {
      this.impactFrameTimer = Math.max(0, this.impactFrameTimer - delta);
      if (this.impactFrameTimer <= 0 && this.impactFrame) {
        this.impactFrame = null;
        this.emitHud();
      }
    }
    if (this.bossDefeatCinematicTimer > 0) {
      this.bossDefeatCinematicTimer = Math.max(0, this.bossDefeatCinematicTimer - delta);
      if (
        this.bossDefeatCinematicTimer <= 0 &&
        this.inBossArena &&
        !this.foundingShadowExtractedForRun &&
        !this.varkonShadowRemnantSpawnedForRun &&
        this.firstGuardian.status === 'defeated'
      ) {
        // Wall & ceiling giants MUST wait until the player extracts the Founding Titan's shadow
        this.varkonShadowRemnantSpawnedForRun = true;
        const spawned = this.shadows.spawnFoundingBossInvasionRemnant(
          this.firstGuardian.position,
          this.currentBossRunIsFirstClear,
        );
        if (spawned) {
          this.audio.playShadowRemnantAppear();
        }
        this.callbacks.onToast(
          'سقط العملاق المؤسس! اقترب من جثته واستخرج ظله (F) لتنهار جدران السقف!',
        );
        this.emitHud();
      }
    }

    // Automatic rescue trigger & deferral resolution (activates without button when HP drops critically low <= 28%)
    if (this.rescuePhase !== 'idle') {
      this.updateAutomaticRescueSequence(delta, elapsed);
    } else if (this.pendingRescueTrigger || (this.hp > 0 && this.hp <= this.maxHp * 0.28)) {
      this.maybeTriggerAutomaticRescue();
    }

    const rescueActive = this.rescuePhase !== 'idle';
    const bossGateCineActive = this.bossGateEntryPhase !== 'idle';
    const summonSnapshot = this.shadows.getFoundingSummonSnapshot();
    const summonCineActive = Boolean(summonSnapshot);
    const transformCinematicActive =
      rescueActive ||
      bossGateCineActive ||
      summonCineActive ||
      (this.inBossArena &&
        (this.firstGuardian.isTransformCinematicActive() || this.giantInvasion.isCinematicLocked()));

    const kbForward = transformCinematicActive
      ? 0
      : (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const kbStrafe = transformCinematicActive
      ? 0
      : (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

    const forwardInput = THREE.MathUtils.clamp(kbForward + (transformCinematicActive ? 0 : this.virtualMoveY), -1, 1);
    const strafeInput = THREE.MathUtils.clamp(kbStrafe + (transformCinematicActive ? 0 : this.virtualMoveX), -1, 1);

    const keyTurn = transformCinematicActive
      ? 0
      : (this.keys.has('KeyQ') ? 1 : 0) - (this.keys.has('KeyE') ? 1 : 0);
    if (keyTurn !== 0) {
      this.cameraYaw += keyTurn * delta * 1.8;
    }

    const inputMag = Math.hypot(forwardInput, strafeInput);
    const wantsMove = inputMag > 0.08;
    this.stamina = 1.0;
    const wantsRun =
      wantsMove &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint || inputMag > 0.92);

    _camForward.set(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)).normalize();
    _camRight.set(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw)).normalize();

    const activeSpec = this.character.getActiveSpecialState();
    const guardianCombo = this.character.getGuardianComboState();
    const guardianThunder = this.character.getGuardianThunderState();

    if (guardianCombo.active) {
      this.animeCamBlend = THREE.MathUtils.damp(
        this.animeCamBlend,
        guardianCombo.stage === 'recover' ? 0 : 1.0,
        12,
        delta,
      );
      const liveTargetPos = this.resolveAnimeTargetPos();
      if (liveTargetPos) {
        const dx = liveTargetPos.x - this.playerPos.x;
        const dz = liveTargetPos.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        const stopDist =
          this.animeComboTarget?.kind === 'boss' || this.animeComboTarget?.kind === 'giant'
            ? 2.45
            : 1.75;
        if (dist > 0.15) {
          const tYaw = Math.atan2(dx, dz);
          let diff = tYaw - this.playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerRotY += diff * (1 - Math.exp(-22 * delta));
        }

        const dirX = dist > 0.01 ? dx / dist : Math.sin(this.playerRotY);
        const dirZ = dist > 0.01 ? dz / dist : Math.cos(this.playerRotY);

        if (guardianCombo.stage === 'dash') {
          if (!this.animeDashSfxPlayed) {
            this.animeDashSfxPlayed = true;
            this.audio.playGuardianDash();
          }
          this.animeDashTrailTimer += delta;
          if (this.animeDashTrailTimer >= 0.065) {
            this.animeDashTrailTimer = 0;
            this.combatVfx.spawnGuardianDashTrail(this.playerPos, this.playerRotY);
          }
          const remaining = Math.max(0, dist - stopDist);
          const dashSpd = Math.min(24.0, remaining / Math.max(0.04, delta));
          this.playerVel.x = dirX * dashSpd;
          this.playerVel.z = dirZ * dashSpd;
        } else if (
          guardianCombo.stage === 'strike1' ||
          guardianCombo.stage === 'strike2' ||
          guardianCombo.stage === 'strike3'
        ) {
          if (dist > stopDist + 0.35) {
            const trackSpd = Math.min(12, (dist - stopDist) / Math.max(0.04, delta));
            this.playerVel.x = dirX * trackSpd;
            this.playerVel.z = dirZ * trackSpd;
          } else {
            this.playerVel.x = 0;
            this.playerVel.z = 0;
          }
        } else if (guardianCombo.stage === 'aerial') {
          if (!this.animeAerialJumpTriggered) {
            this.animeAerialJumpTriggered = true;
            this.playerVel.y = 5.4;
            this.isGrounded = false;
          }
          if (dist > stopDist + 0.25) {
            const trackSpd = Math.min(10, (dist - stopDist) / Math.max(0.05, delta));
            this.playerVel.x = dirX * trackSpd;
            this.playerVel.z = dirZ * trackSpd;
          } else {
            this.playerVel.x = 0;
            this.playerVel.z = 0;
          }
        } else if (guardianCombo.stage === 'finisher') {
          this.playerVel.x = 0;
          this.playerVel.z = 0;
          if (this.playerVel.y > -10) this.playerVel.y = -11;
        } else {
          this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 14, delta);
          this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 14, delta);
        }
      } else {
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 16, delta);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 16, delta);
      }
    } else if (guardianThunder.active) {
      this.animeCamBlend = THREE.MathUtils.damp(
        this.animeCamBlend,
        guardianThunder.stage === 'recover' ? 0 : 0.78,
        10,
        delta,
      );
      this.comboCamBlend = THREE.MathUtils.damp(this.comboCamBlend, 0, 10, delta);
      const liveThunderPos = this.resolveCombatTargetPos(this.thunderTarget);
      if (liveThunderPos) {
        const tYaw = Math.atan2(
          liveThunderPos.x - this.playerPos.x,
          liveThunderPos.z - this.playerPos.z,
        );
        let diff = tYaw - this.playerRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerRotY += diff * (1 - Math.exp(-16 * delta));
      }
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 14, delta);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 14, delta);
    } else if (this.dodgeTimer > 0) {
      this.animeCamBlend = THREE.MathUtils.damp(this.animeCamBlend, 0, 10, delta);
      this.dodgeTimer = Math.max(0, this.dodgeTimer - delta);
      this.playerVel.x = this.dodgeDir.x * 11.0;
      this.playerVel.z = this.dodgeDir.z * 11.0;
    } else if (activeSpec.id === 'guardian-execution') {
      this.animeCamBlend = THREE.MathUtils.damp(this.animeCamBlend, 0, 10, delta);
      const liveExecTarget = this.resolveCombatTargetPos(this.executionTarget);
      if (liveExecTarget && activeSpec.progress < 0.72) {
        const dx = liveExecTarget.x - this.playerPos.x;
        const dz = liveExecTarget.z - this.playerPos.z;
        if (Math.hypot(dx, dz) > 0.15) {
          const tYaw = Math.atan2(dx, dz);
          let diff = tYaw - this.playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerRotY += diff * (1 - Math.exp(-20 * delta));
        }
      }

      const fwdX = Math.sin(this.playerRotY);
      const fwdZ = Math.cos(this.playerRotY);

      if (activeSpec.progress < 0.22) {
        // Short preparation coil
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 16, delta);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 16, delta);
        this.comboCamBlend = THREE.MathUtils.damp(this.comboCamBlend, 0.75, 12, delta);
      } else if (activeSpec.progress < 0.56) {
        // Rapid visible forward dash toward locked target
        if (!this.executionDashSfxPlayed) {
          this.executionDashSfxPlayed = true;
          this.audio.playGuardianExecutionDash();
        }
        this.executionDashTrailTimer += delta;
        if (this.executionDashTrailTimer >= 0.055) {
          this.executionDashTrailTimer = 0;
          this.combatVfx.spawnGuardianExecutionDash(this.playerPos, this.playerRotY);
        }
        if (liveExecTarget) {
          const dx = liveExecTarget.x - this.playerPos.x;
          const dz = liveExecTarget.z - this.playerPos.z;
          const dist = Math.hypot(dx, dz);
          const stopDist =
            this.executionTarget?.kind === 'boss' || this.executionTarget?.kind === 'giant'
              ? 2.45
              : 1.55;
          const dirX = dist > 0.01 ? dx / dist : fwdX;
          const dirZ = dist > 0.01 ? dz / dist : fwdZ;
          const remaining = Math.max(0, dist - stopDist);
          const dashSpd = Math.min(54.0, remaining / Math.max(0.035, delta));
          this.playerVel.x = dirX * dashSpd;
          this.playerVel.z = dirZ * dashSpd;
        } else {
          this.playerVel.x = fwdX * 17.5;
          this.playerVel.z = fwdZ * 17.5;
        }
        this.comboCamBlend = THREE.MathUtils.damp(this.comboCamBlend, 1.0, 12, delta);
      } else if (activeSpec.progress < 0.84) {
        // Dedicated thrust follow-through
        const thrustStep = liveExecTarget
          ? (() => {
              const d = Math.hypot(liveExecTarget.x - this.playerPos.x, liveExecTarget.z - this.playerPos.z);
              const stopD =
                this.executionTarget?.kind === 'boss' || this.executionTarget?.kind === 'giant'
                  ? 2.45
                  : 1.55;
              return d > stopD + 0.15 ? 5.5 : 0;
            })()
          : 2.5;
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, fwdX * thrustStep, 18, delta);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, fwdZ * thrustStep, 18, delta);
        this.comboCamBlend = THREE.MathUtils.damp(this.comboCamBlend, 1.0, 12, delta);
      } else {
        // Smooth return to gameplay
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 14, delta);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 14, delta);
        this.comboCamBlend = THREE.MathUtils.damp(this.comboCamBlend, 0, 10, delta);
      }
    } else if (activeSpec.id === 'brooks-fire-combo') {
      this.animeCamBlend = THREE.MathUtils.damp(this.animeCamBlend, 0, 10, delta);
      this.comboCamBlend = THREE.MathUtils.damp(this.comboCamBlend, 0, 10, delta);
      const brooksState = this.character.getBrooksComboState();
      const liveTargetPos = this.resolveCombatTargetPos(this.brooksComboTarget);
      if (liveTargetPos && brooksState.progress < 0.72) {
        const dx = liveTargetPos.x - this.playerPos.x;
        const dz = liveTargetPos.z - this.playerPos.z;
        if (Math.hypot(dx, dz) > 0.15) {
          const tYaw = Math.atan2(dx, dz);
          let diff = tYaw - this.playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerRotY += diff * (1 - Math.exp(-18 * delta));
        }
      }

      if (this.character.consumeBrooksIgniteEvent()) {
        if (!this.character.getBrooksSwordWorldPos(_brooksBladeWorldTmp)) {
          _brooksBladeWorldTmp.set(
            this.playerPos.x + Math.sin(this.playerRotY) * 0.55,
            this.playerPos.y + 1.35,
            this.playerPos.z + Math.cos(this.playerRotY) * 0.55,
          );
        }
        this.combatVfx.spawnBrooksSwordIgnite(_brooksBladeWorldTmp);
        this.audio.playBrooksFireIgnite();
      }

      const fwdX = Math.sin(this.playerRotY);
      const fwdZ = Math.cos(this.playerRotY);

      if (brooksState.stage === 'prep' || brooksState.stage === 'ignite') {
        // Player stops running cleanly while camera smoothly zooms in toward the flaming sword
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 20, delta);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 20, delta);
        this.brooksCamBlend = THREE.MathUtils.damp(this.brooksCamBlend, 1.0, 9, delta);
      } else if (brooksState.stage === 'leap') {
        // Powerful jump toward enemy's head (collision-clamped horizontally)
        if (!this.brooksJumpTriggered) {
          this.brooksJumpTriggered = true;
          const isTallTitan =
            this.brooksComboTarget?.kind === 'boss' || this.brooksComboTarget?.kind === 'giant';
          this.playerVel.y = isTallTitan ? 9.4 : 8.2;
          this.isGrounded = false;
          this.audio.playJump();
        }
        if (liveTargetPos) {
          const dx = liveTargetPos.x - this.playerPos.x;
          const dz = liveTargetPos.z - this.playerPos.z;
          const dist = Math.hypot(dx, dz);
          const stopDist =
            this.brooksComboTarget?.kind === 'boss' || this.brooksComboTarget?.kind === 'giant'
              ? 2.65
              : 1.45;
          const dirX = dist > 0.01 ? dx / dist : fwdX;
          const dirZ = dist > 0.01 ? dz / dist : fwdZ;
          const remaining = Math.max(0, dist - stopDist);
          const leapSpd = Math.min(18.0, remaining / Math.max(0.08, delta));
          this.playerVel.x = dirX * leapSpd;
          this.playerVel.z = dirZ * leapSpd;
        } else {
          this.playerVel.x = fwdX * 7.8;
          this.playerVel.z = fwdZ * 7.8;
        }
        this.brooksCamBlend = THREE.MathUtils.damp(this.brooksCamBlend, 0.72, 10, delta);
      } else if (brooksState.stage === 'thrust') {
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, fwdX * 1.8, 16, delta);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, fwdZ * 1.8, 16, delta);
        if (this.playerVel.y > -8.5) {
          this.playerVel.y = -8.5;
        }
        this.brooksCamBlend = THREE.MathUtils.damp(this.brooksCamBlend, 0.55, 10, delta);
      } else {
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 14, delta);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 14, delta);
        this.brooksCamBlend = THREE.MathUtils.damp(this.brooksCamBlend, 0, 10, delta);
      }
    } else if (activeSpec.id === 'jump-combo') {
      this.animeCamBlend = THREE.MathUtils.damp(this.animeCamBlend, 0, 10, delta);
      if (this.comboTargetPos) {
        const dx = this.comboTargetPos.x - this.playerPos.x;
        const dz = this.comboTargetPos.z - this.playerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.4) {
          const tYaw = Math.atan2(dx, dz);
          let diff = tYaw - this.playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerRotY += diff * (1 - Math.exp(-16 * delta));
        }
        const fwdX = Math.sin(this.playerRotY);
        const fwdZ = Math.cos(this.playerRotY);
        if (activeSpec.progress < 0.3) {
          const dashSpd = dist > 1.8 ? 12.6 : 4.2;
          this.playerVel.x = fwdX * dashSpd;
          this.playerVel.z = fwdZ * dashSpd;
        } else {
          if (!this.comboJumpTriggered) {
            this.comboJumpTriggered = true;
            this.playerVel.y = 7.4;
            this.isGrounded = false;
            this.audio.playJump();
          }
          const airSpd = activeSpec.progress < 0.68 && dist > 1.55 ? 8.2 : 1.2;
          this.playerVel.x = fwdX * airSpd;
          this.playerVel.z = fwdZ * airSpd;
        }
      } else {
        const fwdX = Math.sin(this.playerRotY);
        const fwdZ = Math.cos(this.playerRotY);
        if (activeSpec.progress < 0.3) {
          this.playerVel.x = fwdX * 11.2;
          this.playerVel.z = fwdZ * 11.2;
        } else {
          if (!this.comboJumpTriggered) {
            this.comboJumpTriggered = true;
            this.playerVel.y = 7.4;
            this.isGrounded = false;
            this.audio.playJump();
          }
          const airSpd = activeSpec.progress < 0.68 ? 6.8 : 0.8;
          this.playerVel.x = fwdX * airSpd;
          this.playerVel.z = fwdZ * airSpd;
        }
      }
      this.comboCamBlend = THREE.MathUtils.damp(
        this.comboCamBlend,
        activeSpec.progress < 0.8 ? 1.0 : 0,
        10,
        delta,
      );
    } else {
      this.animeCamBlend = THREE.MathUtils.damp(this.animeCamBlend, 0, 10, delta);
      if (this.animeCamBlend < 0.02) {
        this.animeComboTarget = null;
        this.animeStrikeCount = 0;
        this.thunderTarget = null;
      }
      this.brooksCamBlend = THREE.MathUtils.damp(this.brooksCamBlend, 0, 10, delta);
      if (this.brooksCamBlend < 0.02) {
        this.brooksComboTarget = null;
        this.brooksJumpTriggered = false;
      }
      this.comboCamBlend = THREE.MathUtils.damp(this.comboCamBlend, 0, 8, delta);
      if (this.comboCamBlend < 0.02) {
        this.comboTargetPos = null;
        this.comboJumpTriggered = false;
        this.executionTarget = null;
      }
      const spdMult = this.getSpeedMultiplier();
      const targetSpeed = wantsMove ? (wantsRun ? 7.6 : 3.55) * spdMult : 0;
      _moveDir.set(0, 0, 0);
      if (wantsMove) {
        _moveDir
          .addScaledVector(_camForward, forwardInput)
          .addScaledVector(_camRight, strafeInput)
          .normalize();
      }
      const targetVx = _moveDir.x * targetSpeed;
      const targetVz = _moveDir.z * targetSpeed;
      const curHoriz = Math.hypot(this.playerVel.x, this.playerVel.z);
      let accelRate: number;
      if (!this.isGrounded) {
        accelRate = wantsMove ? 3.4 : 2.1;
      } else if (!wantsMove) {
        accelRate = 13.8; // Crisp grounded stop without icy slide
      } else if (curHoriz > 0.6) {
        const alignDot =
          (this.playerVel.x * _moveDir.x + this.playerVel.z * _moveDir.z) / curHoriz;
        // Pivoting cleanly when cutting back vs progressive sprint ramp-up
        accelRate = alignDot < 0.25 ? 14.5 : wantsRun ? 8.2 : 10.2;
      } else {
        accelRate = wantsRun ? 8.8 : 10.6;
      }

      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, accelRate, delta);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, accelRate, delta);
      if (!wantsMove && this.isGrounded && Math.hypot(this.playerVel.x, this.playerVel.z) < 0.08) {
        this.playerVel.x = 0;
        this.playerVel.z = 0;
      }
    }

    if (bossGateCineActive) {
      this.bossGateEntryTimer += delta;
      this.animeCamBlend = THREE.MathUtils.damp(this.animeCamBlend, 0, 10, delta);
      this.comboCamBlend = THREE.MathUtils.damp(this.comboCamBlend, 0, 10, delta);
      this.playerVel.x = 0;
      this.playerVel.z = 0;
      this.playerVel.y = 0;

      // Turn player north toward the Boss Gate archway (Math.PI faces -Z)
      let yawDiff = Math.PI - this.playerRotY;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      this.playerRotY += yawDiff * (1 - Math.exp(-10 * delta));

      if (this.bossGateEntryPhase === 'opening') {
        const tOpen = Math.min(1, this.bossGateEntryTimer / 0.95);
        // Align smoothly right in front of the twin Boss Gate doors
        this.playerPos.x = THREE.MathUtils.lerp(this.bossGateStartPos.x, 0, tOpen);
        this.playerPos.z = THREE.MathUtils.lerp(
          this.bossGateStartPos.z,
          SURFACE_PORTAL_POS.z + 2.35,
          tOpen,
        );
        this.playerPos.y = 0.12;
        if (this.bossGateEntryTimer >= 0.95) {
          this.bossGateEntryPhase = 'walking';
        }
      } else if (this.bossGateEntryPhase === 'walking') {
        const walkDur = 1.4;
        const walkProgress = Math.min(1, (this.bossGateEntryTimer - 0.95) / walkDur);
        const targetPortalZ = SURFACE_PORTAL_POS.z - 1.55;
        this.playerPos.x = 0;
        this.playerPos.y = 0.12;
        this.playerPos.z = THREE.MathUtils.lerp(
          SURFACE_PORTAL_POS.z + 2.35,
          targetPortalZ,
          walkProgress,
        );
        this.playerVel.z = -((SURFACE_PORTAL_POS.z + 2.35 - targetPortalZ) / walkDur);
        this.bossGateStepTick += delta;
        if (this.bossGateStepTick >= 0.34) {
          this.bossGateStepTick = 0;
          this.audio.playFootstep('stone', false);
        }
        if (walkProgress >= 1) {
          // Seamless direct transition with ZERO loading screen!
          this.enterBossArena(true);
          return;
        }
      }
    } else if (!rescueActive) {
      this.playerPos.x += this.playerVel.x * delta;
      this.playerPos.z += this.playerVel.z * delta;
      this.physics.resolveHorizontal(this.playerPos, 0.38, 2.08);
      if (this.inBossArena) {
        this.bossArena.resolveArenaConstraints(this.playerPos, 0.38, true);
      }

      this.playerVel.y -= 18.5 * delta;
      this.playerPos.y += this.playerVel.y * delta;

      const ground = this.physics.getGroundAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      this.currentSurface = ground.surface;

      if (this.playerPos.y <= ground.height) {
        if (!this.isGrounded && this.playerVel.y < -3.0) {
          this.character.triggerLand();
          this.audio.playLand(this.currentSurface);
          this.combatVfx.spawnFootstepDust(
            this.playerPos,
            true,
            this.currentSurface === 'grass' ? 0xcac0a2 : 0xe4dccb,
          );
          if (
            this.playerVel.y < -10.5 &&
            !guardianCombo.active &&
            activeSpec.id !== 'brooks-fire-combo'
          ) {
            const dmg = Math.round((Math.abs(this.playerVel.y) - 9.5) * 4.5);
            this.applyPlayerDamage(dmg, 'سقوط قوي');
          }
        }
        this.playerPos.y = ground.height;
        this.playerVel.y = 0;
        this.isGrounded = true;
      } else if (this.playerPos.y > ground.height + 0.14) {
        this.isGrounded = false;
      }

      // Flat-ground Training Ember Brazier contact check (surface only)
      if (!this.inBossArena) {
        const distBrazier = Math.hypot(
          this.playerPos.x - this.brazierPos.x,
          this.playerPos.z - this.brazierPos.z,
        );
        if (distBrazier < 0.72 && this.playerPos.y < 0.65 && this.brazierTickCooldown <= 0) {
          this.brazierTickCooldown = 0.95;
          this.applyPlayerDamage(12, 'حرارة موقد التدريب');
        }
      }
    } else {
      this.playerVel.set(0, 0, 0);
    }

    if (summonSnapshot) {
      this.playerVel.x = 0;
      this.playerVel.z = 0;
      let diff = summonSnapshot.playerAimYaw - this.playerRotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerRotY += diff * (1 - Math.exp(-16 * delta));
    }

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (
      !summonCineActive &&
      !guardianCombo.active &&
      !guardianThunder.active &&
      activeSpec.id !== 'guardian-execution' &&
      activeSpec.id !== 'brooks-fire-combo' &&
      wantsMove &&
      horizSpeed > 0.22 &&
      this.dodgeTimer <= 0
    ) {
      const targetRot = Math.atan2(this.playerVel.x, this.playerVel.z);
      let diff = targetRot - this.playerRotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turnResponsive = horizSpeed > 5.0 ? 9.6 : 12.4;
      this.playerRotY += diff * (1 - Math.exp(-turnResponsive * delta));
    }

    this.character.root.position.copy(this.playerPos);
    this.character.root.rotation.y = this.playerRotY;

    if (bossGateCineActive) {
      this.movementState = this.bossGateEntryPhase === 'walking' ? 'walk' : 'idle';
    } else if (summonCineActive) {
      this.movementState = 'idle';
    } else if (this.character.getIsDodging()) {
      this.movementState = 'dodge';
    } else if (!this.isGrounded) {
      this.movementState = 'jump';
    } else if (horizSpeed > 4.65) {
      this.movementState = 'run';
    } else if (horizSpeed > 0.24) {
      this.movementState = 'walk';
    } else {
      this.movementState = 'idle';
    }

    let rotDelta = this.playerRotY - this.prevPlayerRotY;
    while (rotDelta > Math.PI) rotDelta -= Math.PI * 2;
    while (rotDelta < -Math.PI) rotDelta += Math.PI * 2;
    this.prevPlayerRotY = this.playerRotY;
    const turnVelocity = rotDelta / Math.max(delta, 0.008);

    let charSummonElapsed: number | null = null;
    if (summonSnapshot) {
      if (summonSnapshot.mode === 'extract') {
        const et = summonSnapshot.elapsed;
        if (et < 1.25) {
          charSummonElapsed = (et / 1.25) * 1.1;
        } else if (et < 3.25) {
          charSummonElapsed = 2.35 + ((et - 1.25) / 2.0) * 1.45;
        } else if (et < 6.05) {
          charSummonElapsed = 3.85 + ((et - 3.25) / 2.8) * 2.3;
        } else {
          charSummonElapsed = 6.2 + Math.min(1, (et - 6.05) / 0.6) * 0.65;
        }
      } else {
        charSummonElapsed = summonSnapshot.elapsed;
      }
    }

    const animGround = rescueActive
      ? this.rescuePhase === 'healing'
        ? this.playerPos.y
        : this.playerPos.y - 2.0
      : this.physics.getGroundAt(this.playerPos.x, this.playerPos.z, this.playerPos.y).height;

    const animRes = this.character.updateAnimation(
      delta,
      rescueActive ? 'idle' : this.movementState,
      rescueActive ? 0 : horizSpeed,
      rescueActive ? 0 : this.playerVel.y,
      Math.max(0, this.playerPos.y - animGround),
      rescueActive ? 0 : turnVelocity,
      charSummonElapsed,
    );
    if (!rescueActive && animRes.footstep && this.isGrounded) {
      this.audio.playFootstep(this.currentSurface, this.movementState === 'run');
      if (this.movementState === 'run' || this.currentSurface === 'grass') {
        this.combatVfx.spawnFootstepDust(
          this.playerPos,
          false,
          this.currentSurface === 'grass' ? 0xcac0a2 : 0xe4dccb,
        );
      }
    }
    if (!rescueActive && this.movementState === 'run' && this.isGrounded) {
      this.sprintStreakTimer -= delta;
      if (this.sprintStreakTimer <= 0) {
        this.sprintStreakTimer = 0.085;
        this.combatVfx.spawnSprintAirStreak(this.playerPos, this.playerRotY);
      }
    } else {
      this.sprintStreakTimer = 0;
    }
    if (animRes.hitWindowTriggered) {
      this.resolveMeleeHit(animRes.attackKind, animRes.comboStep, animRes.specialId);
    }
    if (animRes.thunderStrikeTriggered) {
      this.resolveGuardianThunderStrike();
    }
    const gStrike = animRes.guardianStrikeIndex;
    if (gStrike === 1 || gStrike === 2 || gStrike === 3 || gStrike === 4) {
      this.resolveGuardianAnimeStrike(gStrike);
    }

    if (this.bossBumpCooldown > 0) {
      this.bossBumpCooldown = Math.max(0, this.bossBumpCooldown - delta);
    }

    let insideBldg = null;
    const skipPlayerPush =
      rescueActive ||
      summonCineActive ||
      this.dodgeTimer > 0 ||
      guardianCombo.active ||
      activeSpec.id === 'guardian-execution' ||
      activeSpec.id === 'brooks-fire-combo';

    if (this.inBossArena) {
      if (this.firstGuardian.status === 'dormant' && this.bossArena.hasEnteredCombatZone(this.playerPos)) {
        this.rescueUsedForCurrentBoss = false;
        this.pendingRescueTrigger = false;
        this.bossArena.setGateLocked(true);
        this.bossSeqCounter += 1;
        this.firstGuardian.startAwakening(this.bossSeqCounter, this.bossArena);
        this.audio.playBossSlam();
      }
      this.bossArena.update(delta, elapsed, this.encounterCompletedForRun);
      this.firstGuardian.update(delta, elapsed, this.playerPos, this.bossArena, this.bossCallbacks, {
        sRankTarget: this.shadows.getSRankCombatTarget(),
        playerProtectedByRescue: rescueActive,
      });

      if (this.giantInvasion.isActive()) {
        this.giantInvasionSinkProgress = Math.max(
          this.giantInvasionSinkProgress,
          Math.min(1, this.giantInvasionSinkProgress + delta * 0.85),
        );
        this.firstGuardian.setPostDefeatSink(this.giantInvasionSinkProgress);
      }
      this.giantInvasion.update(delta, elapsed, this.playerPos, this.bossArena, this.giantCallbacks);

      if (
        !skipPlayerPush &&
        this.firstGuardian.status !== 'dormant' &&
        this.firstGuardian.status !== 'defeated' &&
        Math.abs(this.playerPos.y - this.firstGuardian.position.y) < 3.5
      ) {
        const dxB = this.playerPos.x - this.firstGuardian.position.x;
        const dzB = this.playerPos.z - this.firstGuardian.position.z;
        const distB = Math.hypot(dxB, dzB);
        const minBossDist = this.firstGuardian.getCombatRadius();
        if (distB < minBossDist && distB > 0.001) {
          const overlap = minBossDist - distB;
          this.playerPos.x += (dxB / distB) * overlap;
          this.playerPos.z += (dzB / distB) * overlap;
          this.physics.resolveHorizontal(this.playerPos, 0.38, 2.08);
          this.bossArena.resolveArenaConstraints(this.playerPos, 0.38, true);
          this.character.root.position.copy(this.playerPos);
          if (this.bossBumpCooldown <= 0 && horizSpeed > 0.5) {
            this.bossBumpCooldown = 0.85;
            this.audio.playSoftBump(0.85);
          }
        }
      }

      if (!skipPlayerPush && this.giantInvasion.isActive()) {
        for (let gi = 0; gi < this.giantInvasion.allGiants.length; gi++) {
          const g = this.giantInvasion.allGiants[gi];
          if (g.status === 'hidden' || g.status === 'defeated') continue;
          const dxG = this.playerPos.x - g.position.x;
          const dzG = this.playerPos.z - g.position.z;
          const distG = Math.hypot(dxG, dzG);
          const minGiantDist = g.radius + 0.36;
          if (distG < minGiantDist && distG > 0.001) {
            const overlap = minGiantDist - distG;
            this.playerPos.x += (dxG / distG) * overlap;
            this.playerPos.z += (dzG / distG) * overlap;
            this.physics.resolveHorizontal(this.playerPos, 0.38, 2.08);
            this.bossArena.resolveArenaConstraints(this.playerPos, 0.38, true);
            this.character.root.position.copy(this.playerPos);
          }
        }
      }
    } else {
      this.bossArena.update(delta, elapsed, false);
      insideBldg = this.buildings.getInsideBuilding(this.playerPos);
      _npcPlayerCtx.pos.copy(this.playerPos);
      _npcPlayerCtx.vel.copy(this.playerVel);
      _npcPlayerCtx.speed = horizSpeed;
      _npcPlayerCtx.isSprinting = this.movementState === 'run';
      _npcPlayerCtx.hasSword = Boolean(this.equipped.swordId);
      _npcPlayerCtx.isAttacking = this.character.getIsAttacking();
      _npcPlayerCtx.insideBuildingId = insideBldg ? insideBldg.id : null;
      _npcPlayerCtx.timeOfDay = this.settings.timeOfDay;

      this.npcs.update(delta, elapsed, _npcPlayerCtx, this.physics, this.brazierAvoidCircles);
      this.npcs.updateEnemies(
        delta,
        elapsed,
        this.playerPos,
        Boolean(insideBldg),
        this.physics,
        (dmg, label) => this.applyPlayerDamage(dmg, label),
        this.brazierAvoidCircles,
        (defeatedEnemy) => {
          const spawned = this.shadows.spawnMonsterRemnant(
            defeatedEnemy.id,
            defeatedEnemy.position,
            false,
          );
          if (spawned) {
            this.audio.playShadowRemnantAppear();
          }
        },
      );

      this.npcs.resolvePlayerTouchCollisions(
        this.playerPos,
        this.playerVel,
        delta,
        this.movementState === 'run',
        skipPlayerPush,
        this.physics,
        (intensity) => this.audio.playSoftBump(intensity),
      );
      this.customMap.update(
        delta,
        this.playerPos,
        this.mode === 'playing',
        (dmg, label) => this.applyPlayerDamage(dmg, label),
      );
      this.physics.resolveHorizontal(this.playerPos, 0.38, 2.08);
      this.character.root.position.copy(this.playerPos);
    }

    if (!this.inBossArena || this.firstGuardian.status !== 'fighting') {
      this.shadows.healSRankShadowOutOfBattle(delta);
    }

    this.war.step(delta, this.getWarCallbacks());

    this.shadows.update(delta, elapsed, {
      physics: this.physics,
      npcs: this.npcs,
      bossArena: this.bossArena,
      firstGuardian: this.firstGuardian,
      bossCallbacks: this.bossCallbacks,
      giantInvasion: this.giantInvasion,
      giantCallbacks: this.giantCallbacks,
      combatVfx: this.combatVfx,
      inBossArena: this.inBossArena,
      playerPos: this.playerPos,
      playerRotY: this.playerRotY,
      rescueActive,
      onSRankSlashSound: (comboIdx) => this.audio.playSRankShadowSlash(comboIdx),
      onSRankDodgeSound: () => this.audio.playSRankShadowDodge(),
      onEnemyDefeated: (defeatedEnemy) => this.handleEnemyDefeatedReward(defeatedEnemy),
      onBossDefeatStart: () => this.startBossDefeatCinematic(),
      onFloatingDamage: (pos, dmg, label, kind) => this.emitProjectedDamage(pos, dmg, label, kind),
      onShadowAttackSound: () => this.audio.playShadowAttack(),
      findWarTarget: (origin, maxRange, playerPos) =>
        this.inBossArena
          ? null
          : this.war.getPriorityCombatTarget(playerPos ?? this.playerPos, origin, maxRange),
      onHitWarTarget: (origin, range, damage, attackerPos, labelAr) => {
        if (this.inBossArena) return false;
        const res = this.war.applyPlayerOrShadowAoE(
          origin,
          range,
          damage,
          attackerPos,
          true,
          labelAr,
          this.getWarCallbacks(),
          4,
        );
        return res.hitsApplied > 0;
      },
      onShadowProtectHeal: (healedAmount) => {
        if (this.hp > 0 && this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + healedAmount);
          this.combatVfx.spawnShadowHealingAura(this.playerPos);
          this.emitHud();
        }
      },
      onFoundingSummonCommand: () => {
        this.audio.playFoundingSummonCommand();
        this.cameraShake = Math.max(this.cameraShake, 0.1);
      },
      onFoundingSummonVortex: () => {
        this.audio.playFoundingSummonVortex();
        this.cameraShake = Math.max(this.cameraShake, 0.24);
      },
      onFoundingSummonRise: () => {
        this.audio.playFoundingSummonGroundRise();
        this.cameraShake = Math.max(this.cameraShake, 0.36);
      },
      onFoundingSummonScream: (sequenceId) => {
        this.audio.playFoundingSummonScreamOnce(sequenceId);
        this.cameraShake = Math.max(this.cameraShake, 0.65);
      },
      onFoundingSummonImpact: () => {
        this.triggerImpactFrame('shadow-summon', 'استدعاء العملاق المؤسس · فاركون — ظل راو', 0.24);
        this.cameraShake = Math.max(this.cameraShake, 0.38);
      },
      onFoundingSummonComplete: () => {
        this.callbacks.onToast('اكتمل استدعاء فاركون — ظل راو! يقاتل بجانبك الآن');
        this.emitHud();
      },
      onFoundingExtractionSinkProgress: (progress) => {
        this.giantInvasionSinkProgress = Math.max(this.giantInvasionSinkProgress, progress);
        this.firstGuardian.setPostDefeatSink(this.giantInvasionSinkProgress);
      },
      onFoundingExtractionImpact: () => {
        this.triggerImpactFrame('shadow-summon', 'أَنهَض · استخراج ظل العملاق المؤسس!', 0.28);
        this.cameraShake = Math.max(this.cameraShake, 0.58);
      },
      onFoundingExtractionSuccessSfx: () => {
        this.audio.playShadowExtractSuccess(true);
        this.emitHud();
      },
      onFoundingExtractionComplete: () => {
        this.foundingShadowExtractedForRun = true;
        this.giantInvasionSinkProgress = 1;
        this.firstGuardian.setPostDefeatSink(1);
        if (this.inBossArena && !this.giantInvasionTriggeredForRun) {
          this.giantInvasionTriggeredForRun = true;
          this.giantInvasion.startSequence(this.bossArena, this.giantCallbacks);
        }
        this.callbacks.onProgressChanged();
        this.emitHud();
      },
    });

    const targetCamDist = insideBldg
      ? Math.min(this.cameraDistance, 3.05)
      : bossGateCineActive
        ? 2.25
        : this.cameraDistance;
    this.effectiveCamDistance = THREE.MathUtils.damp(this.effectiveCamDistance, targetCamDist, 9, delta);

    const activeSummonSnap = this.shadows.getFoundingSummonSnapshot();
    const isExtractMode = activeSummonSnap?.mode === 'extract';
    const targetFov =
      this.settings.fov +
      (bossGateCineActive
        ? -4.5
        : activeSummonSnap
          ? isExtractMode
            ? activeSummonSnap.elapsed >= 4.05 && activeSummonSnap.elapsed < 5.35
              ? 8.0
              : activeSummonSnap.elapsed < 1.25
                ? -8.5
                : 2.5
            : activeSummonSnap.elapsed >= 4.75 && activeSummonSnap.elapsed < 6.2
              ? 7.5
              : activeSummonSnap.elapsed < 1.15
                ? -8.0
                : 2.0
          : this.brooksCamBlend > 0.08
            ? this.character.getBrooksComboState().stage === 'prep' ||
              this.character.getBrooksComboState().stage === 'ignite'
              ? -7.5 * this.brooksCamBlend
              : 4.0 * this.brooksCamBlend
            : this.animeCamBlend > 0.2
              ? 9.5 * this.animeCamBlend
              : this.movementState === 'run'
                ? 5.5
                : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 8, delta);
      this.camera.updateProjectionMatrix();
    }

    if (bossGateCineActive) {
      // Camera closes in tightly behind the hero as the Boss Gate doors open and player walks inside
      const pWalk =
        this.bossGateEntryPhase === 'walking'
          ? Math.min(1, (this.bossGateEntryTimer - 0.95) / 1.4)
          : 0;
      const closeDist = THREE.MathUtils.lerp(2.75, 1.95, this.bossGateEntryPhase === 'opening' ? Math.min(1, this.bossGateEntryTimer / 0.95) * 0.45 : 0.45 + pWalk * 0.55);
      _camOrigin.set(this.playerPos.x, this.playerPos.y + 1.62, this.playerPos.z);
      _camDesired.set(
        this.playerPos.x + THREE.MathUtils.lerp(0.45, 0.15, pWalk),
        this.playerPos.y + 1.74,
        this.playerPos.z + closeDist,
      );
      _camLookTarget.set(
        0,
        this.playerPos.y + 1.64,
        SURFACE_PORTAL_POS.z - 2.6,
      );
      this.physics.clampCameraRay(_camOrigin, _camDesired, _camClamped, 0.32);
      this.currentCamPos.x = THREE.MathUtils.damp(this.currentCamPos.x, _camClamped.x, 12, delta);
      this.currentCamPos.y = THREE.MathUtils.damp(this.currentCamPos.y, _camClamped.y, 12, delta);
      this.currentCamPos.z = THREE.MathUtils.damp(this.currentCamPos.z, _camClamped.z, 12, delta);
      this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, _camLookTarget.x, 14, delta);
      this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, _camLookTarget.y, 14, delta);
      this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, _camLookTarget.z, 14, delta);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);
    } else if (activeSummonSnap) {
      const st = activeSummonSnap.elapsed;
      const pPos = activeSummonSnap.playerPos;
      const sPos = activeSummonSnap.spawnPos;
      const aimYaw = activeSummonSnap.playerAimYaw;
      const fwdX = Math.sin(aimYaw);
      const fwdZ = Math.cos(aimYaw);
      const rightX = Math.cos(aimYaw);
      const rightZ = -Math.sin(aimYaw);

      const tCommandEnd = isExtractMode ? 1.25 : 1.15;
      const tLowEnd = isExtractMode ? 1.85 : 1.85;
      const tOverEnd = isExtractMode ? 2.25 : 2.35;
      const tVortexEnd = isExtractMode ? 3.25 : 3.85;
      const tRiseEnd = isExtractMode ? 4.05 : 4.75;
      const tRoarEnd = isExtractMode ? 6.05 : 6.2;

      if (st < tCommandEnd) {
        // Beat 1: Tight three-quarter close-up on player issuing the "Arise / أَنهَض" command
        const p = Math.min(1, st / tCommandEnd);
        const distClose = THREE.MathUtils.lerp(1.95, 1.5, p);
        _camOrigin.set(pPos.x, pPos.y + 1.66, pPos.z);
        _camDesired.set(
          pPos.x + fwdX * distClose + rightX * 0.56,
          pPos.y + 1.64,
          pPos.z + fwdZ * distClose + rightZ * 0.56,
        );
        _camLookTarget.set(pPos.x, pPos.y + 1.66, pPos.z);
      } else if (st < tLowEnd) {
        // Beat 2a: Low ground-angle shot looking past player toward rising shadow tendrils
        const p = (st - tCommandEnd) / (tLowEnd - tCommandEnd);
        _camOrigin.set(pPos.x, pPos.y + 0.55, pPos.z);
        _camDesired.set(
          pPos.x - fwdX * 1.45 - rightX * THREE.MathUtils.lerp(0.85, 0.45, p),
          pPos.y + 0.46,
          pPos.z - fwdZ * 1.45 - rightZ * THREE.MathUtils.lerp(0.85, 0.45, p),
        );
        _camLookTarget.set(
          THREE.MathUtils.lerp(pPos.x, sPos.x, 0.65),
          sPos.y + THREE.MathUtils.lerp(0.55, 1.15, p),
          THREE.MathUtils.lerp(pPos.z, sPos.z, 0.65),
        );
      } else if (st < tOverEnd) {
        // Beat 2b: Brief high overhead camera framing player + spinning shadow seal
        const p = (st - tLowEnd) / (tOverEnd - tLowEnd);
        _camOrigin.set(sPos.x, sPos.y + 1.0, sPos.z);
        _camDesired.set(
          sPos.x - fwdX * 1.5 + rightX * THREE.MathUtils.lerp(-1.2, 1.0, p),
          sPos.y + 6.2,
          sPos.z - fwdZ * 1.5 + rightZ * THREE.MathUtils.lerp(-1.2, 1.0, p),
        );
        _camLookTarget.set(
          THREE.MathUtils.lerp(pPos.x, sPos.x, 0.68),
          sPos.y + 0.35,
          THREE.MathUtils.lerp(pPos.z, sPos.z, 0.68),
        );
      } else if (st < tVortexEnd) {
        // Beat 3: Over-the-shoulder arm thrust looking directly into the erupting cyan/black shadow vortex
        const p = (st - tOverEnd) / (tVortexEnd - tOverEnd);
        _camOrigin.set(pPos.x, pPos.y + 1.63, pPos.z);
        _camDesired.set(
          pPos.x - fwdX * THREE.MathUtils.lerp(1.55, 1.25, p) + rightX * 0.72,
          pPos.y + 1.74,
          pPos.z - fwdZ * THREE.MathUtils.lerp(1.55, 1.25, p) + rightZ * 0.72,
        );
        _camLookTarget.set(
          sPos.x,
          sPos.y + THREE.MathUtils.lerp(0.95, 1.45, p),
          sPos.z,
        );
      } else if (st < tRiseEnd) {
        // Beat 4a: Dramatic low-angle upward tilt as Shadow Founding Titan rises from vortex
        const p = (st - tVortexEnd) / (tRiseEnd - tVortexEnd);
        _camOrigin.set(sPos.x, sPos.y + 1.1, sPos.z);
        _camDesired.set(
          sPos.x - fwdX * THREE.MathUtils.lerp(3.45, 4.05, p) + rightX * THREE.MathUtils.lerp(1.05, 0.65, p),
          sPos.y + THREE.MathUtils.lerp(0.65, 1.1, p),
          sPos.z - fwdZ * THREE.MathUtils.lerp(3.45, 4.05, p) + rightZ * THREE.MathUtils.lerp(1.05, 0.65, p),
        );
        _camLookTarget.set(
          sPos.x,
          sPos.y + THREE.MathUtils.lerp(0.95, 2.05, p),
          sPos.z,
        );
      } else if (st < tRoarEnd) {
        // Beat 4b: Hero wide framing of towering Shadow Founding Titan roaring / system notification
        const p = (st - tRiseEnd) / (tRoarEnd - tRiseEnd);
        const heroDist = THREE.MathUtils.lerp(4.1, 5.1, p);
        _camOrigin.set(sPos.x, sPos.y + 1.85, sPos.z);
        _camDesired.set(
          sPos.x - fwdX * heroDist + rightX * THREE.MathUtils.lerp(0.65, -0.55, p),
          sPos.y + THREE.MathUtils.lerp(1.1, 1.65, p),
          sPos.z - fwdZ * heroDist + rightZ * THREE.MathUtils.lerp(0.65, -0.55, p),
        );
        _camLookTarget.set(sPos.x, sPos.y + 2.02, sPos.z);
      } else {
        // Beat 5: Smooth blend back to third-person gameplay rig around player
        const p = Math.min(1, (st - tRoarEnd) / (activeSummonSnap.duration - tRoarEnd));
        const cosPitch = Math.cos(this.cameraPitch);
        const stdX = pPos.x + Math.sin(this.cameraYaw) * cosPitch * this.effectiveCamDistance;
        const stdY = Math.max(pPos.y + 1.65, pPos.y + 1.74 + Math.sin(this.cameraPitch) * this.effectiveCamDistance);
        const stdZ = pPos.z + Math.cos(this.cameraYaw) * cosPitch * this.effectiveCamDistance;
        _camOrigin.set(pPos.x, pPos.y + 1.74, pPos.z);
        _camDesired.set(
          THREE.MathUtils.lerp(sPos.x - fwdX * 5.0, stdX, p),
          THREE.MathUtils.lerp(sPos.y + 1.65, stdY, p),
          THREE.MathUtils.lerp(sPos.z - fwdZ * 5.0, stdZ, p),
        );
        _camLookTarget.set(
          THREE.MathUtils.lerp(sPos.x, pPos.x, p),
          THREE.MathUtils.lerp(sPos.y + 1.9, pPos.y + 1.6, p),
          THREE.MathUtils.lerp(sPos.z, pPos.z, p),
        );
      }

      this.physics.clampCameraRay(_camOrigin, _camDesired, _camClamped, 0.35);
      const cutDamp =
        st < 0.25 ||
        (st >= tCommandEnd && st < tCommandEnd + 0.1) ||
        (st >= tLowEnd && st < tLowEnd + 0.1) ||
        (st >= tOverEnd && st < tOverEnd + 0.1)
          ? 24
          : 14;
      this.currentCamPos.x = THREE.MathUtils.damp(this.currentCamPos.x, _camClamped.x, cutDamp, delta);
      this.currentCamPos.y = THREE.MathUtils.damp(this.currentCamPos.y, _camClamped.y, cutDamp, delta);
      this.currentCamPos.z = THREE.MathUtils.damp(this.currentCamPos.z, _camClamped.z, cutDamp, delta);

      this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, _camLookTarget.x, cutDamp, delta);
      this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, _camLookTarget.y, cutDamp, delta);
      this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, _camLookTarget.z, cutDamp, delta);

      this.camera.position.copy(this.currentCamPos);
      if (this.cameraShake > 0.005) {
        this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.28;
        this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.22;
      }
      this.camera.lookAt(this.currentLookAt);
    } else if (rescueActive) {
      // Intra-castle cinematic camera tracking rescue flight & healing on raised stone sanctuary with live battle visible below
      _camOrigin.set(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z);

      if (this.rescuePhase === 'approaching') {
        _camDesired.set(
          this.rescueOriginPos.x + 5.2,
          this.rescueOriginPos.y + 2.5,
          this.rescueOriginPos.z + 4.8,
        );
        _camLookTarget.set(
          THREE.MathUtils.lerp(this.playerPos.x, this.rescueWingPos.x, 0.45),
          this.playerPos.y + 1.3,
          THREE.MathUtils.lerp(this.playerPos.z, this.rescueWingPos.z, 0.45),
        );
      } else if (this.rescuePhase === 'lifting' || this.rescuePhase === 'flying_to_gate') {
        const toCenterX = ARENA_CENTER.x - this.rescueWingPos.x;
        const toCenterZ = ARENA_CENTER.z - this.rescueWingPos.z;
        const cLen = Math.max(0.1, Math.hypot(toCenterX, toCenterZ));
        // Keep camera toward arena interior so it never clips behind castle walls
        _camDesired.set(
          this.rescueWingPos.x + (toCenterX / cLen) * 5.8 - (toCenterZ / cLen) * 3.4,
          Math.min(ARENA_CENTER.y + 12.0, this.rescueWingPos.y + 2.1),
          this.rescueWingPos.z + (toCenterZ / cLen) * 5.8 + (toCenterX / cLen) * 3.4,
        );
        _camLookTarget.set(
          THREE.MathUtils.lerp(this.rescueWingPos.x, this.firstGuardian.position.x, 0.28),
          THREE.MathUtils.lerp(this.rescueWingPos.y - 0.6, ARENA_CENTER.y + 1.5, 0.25),
          THREE.MathUtils.lerp(this.rescueWingPos.z, this.firstGuardian.position.z, 0.28),
        );
      } else if (this.rescuePhase === 'healing') {
        // Frame the player & Support Shadow healing on the raised stone platform while looking down at live boss combat below
        const camBackX = -Math.sin(ARENA_RESCUE_FACING_YAW);
        const camBackZ = -Math.cos(ARENA_RESCUE_FACING_YAW);
        const camSideX = Math.cos(ARENA_RESCUE_FACING_YAW);
        const camSideZ = -Math.sin(ARENA_RESCUE_FACING_YAW);
        const swayOrbit = Math.sin(elapsed * 0.55) * 1.45;
        _camDesired.set(
          ARENA_RESCUE_PLATFORM_POS.x + camBackX * 2.25 + camSideX * (2.65 + swayOrbit),
          ARENA_RESCUE_PLATFORM_POS.y + 2.55,
          ARENA_RESCUE_PLATFORM_POS.z + camBackZ * 2.25 + camSideZ * (2.65 + swayOrbit),
        );
        _camLookTarget.set(
          THREE.MathUtils.lerp(ARENA_RESCUE_PLATFORM_POS.x, this.firstGuardian.position.x, 0.42),
          THREE.MathUtils.lerp(ARENA_RESCUE_PLATFORM_POS.y + 0.9, ARENA_CENTER.y + 1.6, 0.44),
          THREE.MathUtils.lerp(ARENA_RESCUE_PLATFORM_POS.z, this.firstGuardian.position.z, 0.42),
        );
      } else if (this.rescuePhase === 'pickup_return' || this.rescuePhase === 'flying_to_battle') {
        const toCenterX = ARENA_CENTER.x - this.rescueWingPos.x;
        const toCenterZ = ARENA_CENTER.z - this.rescueWingPos.z;
        const cLen = Math.max(0.1, Math.hypot(toCenterX, toCenterZ));
        _camDesired.set(
          this.rescueWingPos.x + (toCenterX / cLen) * 5.4 + (toCenterZ / cLen) * 3.6,
          Math.min(ARENA_CENTER.y + 11.8, this.rescueWingPos.y + 2.3),
          this.rescueWingPos.z + (toCenterZ / cLen) * 5.4 - (toCenterX / cLen) * 3.6,
        );
        _camLookTarget.set(
          THREE.MathUtils.lerp(this.rescueWingPos.x, this.firstGuardian.position.x, 0.35),
          THREE.MathUtils.lerp(this.rescueWingPos.y - 0.8, ARENA_CENTER.y + 1.5, 0.35),
          THREE.MathUtils.lerp(this.rescueWingPos.z, this.firstGuardian.position.z, 0.35),
        );
      } else {
        _camDesired.set(
          this.playerPos.x + 4.8,
          this.playerPos.y + 2.6,
          this.playerPos.z + 5.0,
        );
        _camLookTarget.set(this.playerPos.x, this.playerPos.y + 1.2, this.playerPos.z);
      }

      // Clamp rescue camera strictly inside circular arena walls & obstacle geometry
      const camDx = _camDesired.x - ARENA_CENTER.x;
      const camDz = _camDesired.z - ARENA_CENTER.z;
      const camR = Math.hypot(camDx, camDz);
      const maxCamR = ARENA_RADIUS - 1.5;
      if (camR > maxCamR && camR > 1e-4) {
        _camDesired.x = ARENA_CENTER.x + (camDx / camR) * maxCamR;
        _camDesired.z = ARENA_CENTER.z + (camDz / camR) * maxCamR;
      }
      this.physics.clampCameraRay(_camOrigin, _camDesired, _camClamped, 0.42);

      const dampSpeed =
        this.rescuePhase === 'flying_to_gate' || this.rescuePhase === 'flying_to_battle' ? 8.2 : 10.5;
      this.currentCamPos.x = THREE.MathUtils.damp(this.currentCamPos.x, _camClamped.x, dampSpeed, delta);
      this.currentCamPos.y = THREE.MathUtils.damp(this.currentCamPos.y, _camClamped.y, dampSpeed, delta);
      this.currentCamPos.z = THREE.MathUtils.damp(this.currentCamPos.z, _camClamped.z, dampSpeed, delta);

      this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, _camLookTarget.x, dampSpeed + 2, delta);
      this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, _camLookTarget.y, dampSpeed + 2, delta);
      this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, _camLookTarget.z, dampSpeed + 2, delta);

      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);
    } else if (
      this.brooksCamBlend > 0.03 &&
      !(
        this.inBossArena &&
        (this.bossDefeatCinematicTimer > 0 ||
          this.firstGuardian.isTransformCinematicActive() ||
          this.giantInvasion.isCinematicLocked())
      )
    ) {
      // Smooth zoom-in camera focusing on the blazing Brooks Sword before pulling back for the leaping thrust
      const bState = this.character.getBrooksComboState();
      const hasBladePos = this.character.getBrooksSwordWorldPos(_brooksBladeWorldTmp);
      if (!hasBladePos) {
        _brooksBladeWorldTmp.set(
          this.playerPos.x + Math.sin(this.playerRotY) * 0.45,
          this.playerPos.y + 1.32,
          this.playerPos.z + Math.cos(this.playerRotY) * 0.45,
        );
      }
      const fwdX = Math.sin(this.playerRotY);
      const fwdZ = Math.cos(this.playerRotY);
      const rightX = Math.cos(this.playerRotY);
      const rightZ = -Math.sin(this.playerRotY);
      const isSwordCloseUp = bState.active && (bState.stage === 'prep' || bState.stage === 'ignite');
      const zoomDist = isSwordCloseUp ? 1.85 : 3.35;
      const sideOffset = isSwordCloseUp ? 0.92 : 1.15;
      const camHeight = isSwordCloseUp ? 1.64 : 2.1;

      _camOrigin.set(this.playerPos.x, this.playerPos.y + 1.62, this.playerPos.z);
      _camDesired.set(
        this.playerPos.x + fwdX * (isSwordCloseUp ? 0.95 : -1.55) + rightX * sideOffset,
        this.playerPos.y + camHeight,
        this.playerPos.z + fwdZ * (isSwordCloseUp ? 0.95 : -1.55) + rightZ * sideOffset,
      );
      if (!isSwordCloseUp) {
        _camDesired.x = this.playerPos.x - fwdX * zoomDist + rightX * sideOffset;
        _camDesired.z = this.playerPos.z - fwdZ * zoomDist + rightZ * sideOffset;
      }
      _camLookTarget.set(
        THREE.MathUtils.lerp(this.playerPos.x, _brooksBladeWorldTmp.x, isSwordCloseUp ? 0.85 : 0.35),
        THREE.MathUtils.lerp(this.playerPos.y + 1.52, _brooksBladeWorldTmp.y, isSwordCloseUp ? 0.85 : 0.35),
        THREE.MathUtils.lerp(this.playerPos.z, _brooksBladeWorldTmp.z, isSwordCloseUp ? 0.85 : 0.35),
      );

      this.physics.clampCameraRay(_camOrigin, _camDesired, _camClamped, 0.35);
      this.currentCamPos.x = THREE.MathUtils.damp(this.currentCamPos.x, _camClamped.x, 11, delta);
      this.currentCamPos.y = THREE.MathUtils.damp(this.currentCamPos.y, _camClamped.y, 11, delta);
      this.currentCamPos.z = THREE.MathUtils.damp(this.currentCamPos.z, _camClamped.z, 11, delta);
      this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, _camLookTarget.x, 13, delta);
      this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, _camLookTarget.y, 13, delta);
      this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, _camLookTarget.z, 13, delta);

      this.camera.position.copy(this.currentCamPos);
      if (this.cameraShake > 0.005) {
        this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.28;
        this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.22;
      }
      this.camera.lookAt(this.currentLookAt);
    } else {
      const activeCamBlend = Math.max(this.comboCamBlend, this.animeCamBlend);
      const bossDefeatCamActive = this.inBossArena && this.bossDefeatCinematicTimer > 0;
      const bossTransformCamActive = this.inBossArena && this.firstGuardian.isTransformCinematicActive();
      const invasionCineActive = this.inBossArena && this.giantInvasion.isCinematicLocked();
      const transformP = this.firstGuardian.getTransformProgress();
      const cineYaw = bossTransformCamActive
        ? this.firstGuardian.rotationY + Math.sin(transformP * Math.PI) * 0.42
        : invasionCineActive
          ? -0.38
          : bossDefeatCamActive
            ? this.cameraYaw + 0.35
            : this.cameraYaw + (0.56 * this.comboCamBlend + 0.48 * this.animeCamBlend);
      const cinePitch = bossTransformCamActive
        ? THREE.MathUtils.lerp(0.18, 0.04, Math.min(1, transformP * 1.4))
        : invasionCineActive
          ? -0.04
          : bossDefeatCamActive
            ? 0.22
            : THREE.MathUtils.clamp(this.cameraPitch - 0.07 * activeCamBlend, -0.18, 1.05);
      const cineDist = bossTransformCamActive
        ? THREE.MathUtils.lerp(7.2, 11.4, Math.min(1, Math.max(0, (transformP - 0.35) * 1.6)))
        : invasionCineActive
          ? 15.8
          : bossDefeatCamActive
            ? 8.4
            : Math.max(2.5, this.effectiveCamDistance - 1.45 * activeCamBlend);

      _camOrigin.set(this.playerPos.x, this.playerPos.y + 1.74, this.playerPos.z);
      if (bossTransformCamActive) {
        _camOrigin.copy(this.firstGuardian.position);
        _camOrigin.y =
          this.firstGuardian.position.y +
          THREE.MathUtils.lerp(2.4, 4.4, Math.min(1, Math.max(0, (transformP - 0.35) * 1.6)));
      } else if (invasionCineActive) {
        this.giantInvasion.getCameraFocusPoint(_camOrigin);
        _camOrigin.lerp(ARENA_CENTER, 0.48);
        _camOrigin.y = ARENA_CENTER.y + 2.8;
      } else if (bossDefeatCamActive) {
        _camOrigin.lerp(this.firstGuardian.position, 0.55);
        _camOrigin.y = this.firstGuardian.position.y + 2.6;
      }
      const cosPitch = Math.cos(cinePitch);
      _camDesired.set(
        _camOrigin.x + Math.sin(cineYaw) * cosPitch * cineDist,
        Math.max(ARENA_CENTER.y + 1.6, _camOrigin.y + Math.sin(cinePitch) * cineDist),
        _camOrigin.z + Math.cos(cineYaw) * cosPitch * cineDist,
      );

      this.physics.clampCameraRay(_camOrigin, _camDesired, _camClamped, 0.35);

      this.currentCamPos.x = THREE.MathUtils.damp(this.currentCamPos.x, _camClamped.x, 14, delta);
      this.currentCamPos.y = THREE.MathUtils.damp(this.currentCamPos.y, _camClamped.y, 14, delta);
      this.currentCamPos.z = THREE.MathUtils.damp(this.currentCamPos.z, _camClamped.z, 14, delta);

      if (bossTransformCamActive) {
        _camLookTarget.set(
          this.firstGuardian.position.x,
          this.firstGuardian.position.y +
            THREE.MathUtils.lerp(2.1, 4.8, Math.min(1, Math.max(0, (transformP - 0.35) * 1.6))),
          this.firstGuardian.position.z,
        );
      } else if (invasionCineActive) {
        this.giantInvasion.getCameraFocusPoint(_camLookTarget);
      } else if (bossDefeatCamActive) {
        _camLookTarget.set(
          this.firstGuardian.position.x,
          this.firstGuardian.position.y + 2.2,
          this.firstGuardian.position.z,
        );
      } else {
        _camLookTarget.set(this.playerPos.x, this.playerPos.y + 1.6, this.playerPos.z);
      }
      this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, _camLookTarget.x, 16, delta);
      this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, _camLookTarget.y, 16, delta);
      this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, _camLookTarget.z, 16, delta);

      this.camera.position.copy(this.currentCamPos);
      if (this.cameraShake > 0.005) {
        this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.28;
        this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.22;
      }
      this.camera.lookAt(this.currentLookAt);
    }

    this.atmosphere.update(this.playerPos, elapsed);
    this.combatVfx.updateAmbientDust(this.playerPos, elapsed, delta);
    if (!this.inBossArena) {
      let nearestWaterDist = 999;
      for (let i = 0; i < this.city.waterSpots.length; i++) {
        const ws = this.city.waterSpots[i];
        const d = Math.hypot(this.playerPos.x - ws.x, this.playerPos.z - ws.z);
        if (d < nearestWaterDist) nearestWaterDist = d;
      }
      const waterProx = THREE.MathUtils.clamp(1 - nearestWaterDist / 38, 0, 1);
      const inSouq =
        this.playerPos.x >= -54 &&
        this.playerPos.x <= -22 &&
        this.playerPos.z >= 8 &&
        this.playerPos.z <= 20;
      this.audio.updateAmbience(delta, waterProx, !inSouq);
    }

    this.hudTimer += delta;
    const hudInterval =
      this.rescuePhase !== 'idle' || this.shadows.isFoundingExtractionActive() ? 0.032 : 0.1;
    if (this.hudTimer >= hudInterval) {
      this.hudTimer = 0;
      this.checkLandmarks();
      this.emitHud();
    }
  }

  private checkLandmarks(): void {
    let foundNear: LandmarkInfo | null = null;
    for (const lm of LANDMARKS) {
      const d = Math.hypot(
        this.playerPos.x - lm.position.x,
        this.playerPos.z - lm.position.z,
      );
      if (d <= lm.radius) {
        foundNear = lm;
        if (!this.discoveredIds.has(lm.id)) {
          this.discoveredIds.add(lm.id);
          this.hudLandmarksDirty = true;
          this.callbacks.onLandmarkDiscovered(lm);
        }
        break;
      }
    }
    this.nearbyLandmark = foundNear;
  }

  private emitHud(): void {
    const district = this.inBossArena
      ? {
          arabicName:
            this.firstGuardian.phase === 2 ? 'عرين العملاق المؤسس' : 'عرين العملاق المهاجم',
          subtitle: 'الساحة السرية تحت الأرض',
        }
      : findDistrictAt(this.playerPos.x, this.playerPos.z);
    const headingRad = ((-this.cameraYaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const headingDeg = Math.round(THREE.MathUtils.radToDeg(headingRad));
    const equippedSword = this.getEquippedSword();
    const activeAbility: SwordAbilitySpec | null = equippedSword?.specialAbility ?? null;
    const insideBuilding = this.inBossArena ? null : this.buildings.getInsideBuilding(this.playerPos);
    const activePrompt = this.getActivePrompt();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const speechBubbles: SpeechBubbleSnapshot[] = [];
    const npcHealthBars: NpcHealthBarSnapshot[] = [];

    if (this.inBossArena && this.giantInvasion.isCombatActive()) {
      for (let i = 0; i < this.giantInvasion.smallGiants.length; i++) {
        const sg = this.giantInvasion.smallGiants[i];
        if (sg.status === 'defeated' || sg.status === 'hidden') continue;
        _projVec
          .set(sg.position.x, sg.position.y + sg.rig.heightMeters + 0.35, sg.position.z)
          .project(this.camera);
        if (_projVec.z > 0 && _projVec.z < 1) {
          npcHealthBars.push({
            id: sg.id,
            nameAr: sg.nameAr,
            hp: sg.hp,
            maxHp: sg.maxHp,
            screenX: ((_projVec.x + 1) * 0.5) * w,
            screenY: ((-_projVec.y + 1) * 0.5) * h,
            isEnemy: true,
          });
        }
      }
    }

    if (!this.inBossArena) {
      for (let i = 0; i < this.npcs.actors.length; i++) {
        const a = this.npcs.actors[i];
        if (a.state === 'defeated') continue;
        const dist = Math.hypot(a.position.x - this.playerPos.x, a.position.z - this.playerPos.z);

        if (a.speechText && a.speechTimer > 0 && dist <= 9.5 && speechBubbles.length < 2) {
          _projVec.set(a.position.x, a.position.y + 1.92, a.position.z).project(this.camera);
          if (_projVec.z > 0 && _projVec.z < 1) {
            speechBubbles.push({
              id: a.id,
              speakerNameAr: a.nameAr,
              textAr: a.speechText,
              screenX: ((_projVec.x + 1) * 0.5) * w,
              screenY: ((-_projVec.y + 1) * 0.5) * h,
              isShopkeeper: a.isShopkeeper,
            });
          }
        }

        if (!a.protected && a.hp < a.maxHp && dist <= 14 && npcHealthBars.length < 3) {
          _projVec.set(a.position.x, a.position.y + 1.72, a.position.z).project(this.camera);
          if (_projVec.z > 0 && _projVec.z < 1) {
            npcHealthBars.push({
              id: a.id,
              nameAr: a.nameAr,
              hp: a.hp,
              maxHp: a.maxHp,
              screenX: ((_projVec.x + 1) * 0.5) * w,
              screenY: ((-_projVec.y + 1) * 0.5) * h,
              isEnemy: false,
            });
          }
        }
      }

      for (let i = 0; i < this.npcs.enemies.length; i++) {
        const e = this.npcs.enemies[i];
        if (e.state === 'defeated') continue;
        const dist = Math.hypot(e.position.x - this.playerPos.x, e.position.z - this.playerPos.z);

        if (e.speechText && e.speechTimer > 0 && dist <= 10.5 && speechBubbles.length < 2) {
          _projVec.set(e.position.x, e.position.y + 1.94, e.position.z).project(this.camera);
          if (_projVec.z > 0 && _projVec.z < 1) {
            speechBubbles.push({
              id: e.id,
              speakerNameAr: e.nameAr,
              textAr: e.speechText,
              screenX: ((_projVec.x + 1) * 0.5) * w,
              screenY: ((-_projVec.y + 1) * 0.5) * h,
              isShopkeeper: false,
            });
          }
        }

        if ((e.hp < e.maxHp || dist <= 11.5) && npcHealthBars.length < 4) {
          _projVec.set(e.position.x, e.position.y + 1.76, e.position.z).project(this.camera);
          if (_projVec.z > 0 && _projVec.z < 1) {
            npcHealthBars.push({
              id: e.id,
              nameAr: e.nameAr,
              hp: e.hp,
              maxHp: e.maxHp,
              screenX: ((_projVec.x + 1) * 0.5) * w,
              screenY: ((-_projVec.y + 1) * 0.5) * h,
              isEnemy: true,
            });
          }
        }
      }

      const customBubbles = this.customMap.projectSpeechBubbles(
        this.camera,
        w,
        h,
        this.playerPos,
      );
      for (let i = 0; i < customBubbles.length && speechBubbles.length < 3; i++) {
        speechBubbles.push(customBubbles[i]);
      }
      const customBars = this.customMap.projectHealthBars(
        this.camera,
        w,
        h,
        this.playerPos,
      );
      for (let i = 0; i < customBars.length && npcHealthBars.length < 5; i++) {
        npcHealthBars.push(customBars[i]);
      }
    }

    let preBossChestLabelScreen: { x: number; y: number } | null = null;
    if (!this.inBossArena && !this.preBossChest.isClaimed()) {
      const dChest = Math.hypot(
        PRE_BOSS_CHEST_POS.x - this.playerPos.x,
        PRE_BOSS_CHEST_POS.z - this.playerPos.z,
      );
      if (dChest <= 28) {
        _projVec
          .set(PRE_BOSS_CHEST_POS.x, PRE_BOSS_CHEST_POS.y + 1.82, PRE_BOSS_CHEST_POS.z)
          .project(this.camera);
        if (_projVec.z > 0 && _projVec.z < 1) {
          preBossChestLabelScreen = {
            x: ((_projVec.x + 1) * 0.5) * w,
            y: ((-_projVec.y + 1) * 0.5) * h,
          };
        }
      }
    }

    const gCombo = this.character.getGuardianComboState();
    const gThunder = this.character.getGuardianThunderState();
    const activeHoodieAbility = this.getActiveHoodieAbility();
    const shadowHud = this.shadows.getHudRemnantData(
      this.playerPos,
      this.inBossArena,
      this.camera,
      w,
      h,
    );

    const invasionPhase = this.giantInvasion.phase;
    const invasionBannerAr =
      invasionPhase === 'wall_shaking'
        ? 'سقف وجدران الساحة تهتز بعنف!'
        : invasionPhase === 'wall_cracking'
          ? 'السقف والجدران تتشقق وتنهار!'
          : invasionPhase === 'main_emerging'
            ? 'اقتحام من السقف! عملاق السور المدرع يسقط نحو الساحة!'
            : invasionPhase === 'small_emerging'
              ? 'عمالقة الحجر الصغار يتساقطون من السقف!'
              : invasionPhase === 'fighting'
                ? 'اهزم عملاق السور والعمالقة الصغار جميعاً!'
                : null;

    const awaitingFoundingExtraction =
      this.inBossArena &&
      this.firstGuardian.status === 'defeated' &&
      !this.foundingShadowExtractedForRun &&
      !this.shadows.isFoundingExtractionActive();

    const bossSnapshot = this.inBossArena
      ? {
          ...this.firstGuardian.getHudSnapshot(this.bossArena.isGateLocked()),
          exitUnlocked: this.encounterCompletedForRun,
          awaitingFoundingExtraction,
          invasionPhase,
          invasionBannerAr,
          mainGiant:
            invasionPhase !== 'idle'
              ? {
                  nameAr: this.giantInvasion.mainGiant.nameAr,
                  nameEn: this.giantInvasion.mainGiant.nameEn,
                  hp: Math.round(this.giantInvasion.mainGiant.hp),
                  maxHp: this.giantInvasion.mainGiant.maxHp,
                  defeated: this.giantInvasion.mainGiant.status === 'defeated',
                }
              : null,
          smallGiantsAlive: this.giantInvasion.getSmallAliveCount(),
          smallGiantsTotal: this.giantInvasion.smallGiants.length,
        }
      : null;

    // Far-away visible beacon marker anchored to the Boss Gate Tower skyward beam
    let towerBeaconScreen: { x: number; y: number; distance: number; onScreen: boolean } | null = null;
    if (!this.inBossArena && !insideBuilding && this.bossGateEntryPhase === 'idle') {
      const towerDist = Math.round(
        Math.hypot(this.playerPos.x - TOWER_CENTER_POS.x, this.playerPos.z - TOWER_CENTER_POS.z),
      );
      _projVec.copy(TOWER_BEACON_WORLD).project(this.camera);
      this.camera.getWorldDirection(_camLookTarget);
      const toBeaconX = TOWER_BEACON_WORLD.x - this.camera.position.x;
      const toBeaconY = TOWER_BEACON_WORLD.y - this.camera.position.y;
      const toBeaconZ = TOWER_BEACON_WORLD.z - this.camera.position.z;
      const inFront =
        toBeaconX * _camLookTarget.x + toBeaconY * _camLookTarget.y + toBeaconZ * _camLookTarget.z > 0;

      let sx = ((_projVec.x + 1) * 0.5) * w;
      let sy = ((-_projVec.y + 1) * 0.5) * h;
      if (!inFront) {
        sx = w - sx;
        sy = h - 76;
      }
      const onScreen = inFront && sx >= 44 && sx <= w - 44 && sy >= 48 && sy <= h - 72;
      towerBeaconScreen = {
        x: Math.round(THREE.MathUtils.clamp(sx, 54, Math.max(54, w - 54))),
        y: Math.round(THREE.MathUtils.clamp(sy, 64, Math.max(64, h - 84))),
        distance: towerDist,
        onScreen,
      };
    }

    if (this.hudInventoryDirty) {
      this.cachedInventoryHud = this.inventory.map((i) => ({ ...i }));
      this.hudInventoryDirty = false;
    }
    if (this.hudLandmarksDirty) {
      this.cachedDiscoveredIds = Array.from(this.discoveredIds);
      this.hudLandmarksDirty = false;
    }
    if (this.hudMissionsDirty) {
      this.cachedCompletedMissionIds = Array.from(this.completedMissionIds);
      this.hudMissionsDirty = false;
    }

    this.callbacks.onHudUpdate({
      districtName: district.arabicName,
      districtArabic: district.subtitle,
      nearbyLandmark: this.inBossArena ? null : this.nearbyLandmark,
      discoveredCount: this.discoveredIds.size,
      totalLandmarks: LANDMARKS.length,
      discoveredIds: this.cachedDiscoveredIds,
      movementState: this.movementState,
      stamina: this.stamina,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      energy: Math.round(this.energy),
      maxEnergy: this.maxEnergy,
      coins: this.coins,
      shadowShards: this.shadowShards,
      xp: this.xp,
      level: this.level,
      xpToNextLevel: this.getXpForNextLevel(this.level),
      playerX: Math.round(this.playerPos.x),
      playerY: Number(this.playerPos.y.toFixed(1)),
      playerZ: Math.round(this.playerPos.z),
      headingDeg,
      fps: this.currentFps,
      frameTimeMs: this.currentFrameTimeMs,
      isPointerLocked: this.isPointerLocked,
      nearStarterChest: !this.inBossArena && this.starterChest.isNear(this.playerPos),
      starterChestOpened: this.starterChest.isOpened(),
      starterChestClaimed: this.starterChest.isClaimed(),
      nearArsenalChest: !this.inBossArena && this.arsenalChest.isNear(this.playerPos),
      arsenalChestClaimed: this.arsenalChest.isClaimed(),
      nearPreBossChest: !this.inBossArena && this.preBossChest.isNear(this.playerPos),
      preBossChestOpened: this.preBossChest.isOpened(),
      preBossChestClaimed: this.preBossChest.isClaimed(),
      preBossChestLabelScreen,
      nearTrainingDummy: !this.inBossArena && this.trainingDummy.isNear(this.playerPos),
      insideBuildingName: insideBuilding ? insideBuilding.nameAr : null,
      inBossArena: this.inBossArena,
      bossGateEntering: this.bossGateEntryPhase !== 'idle',
      inBossGateCinematic: this.bossGateEntryPhase !== 'idle',
      towerBeaconScreen,
      boss: bossSnapshot,
      activePrompt,
      speechBubbles,
      npcHealthBars,
      inventory: this.cachedInventoryHud,
      equipped: { ...this.equipped },
      isAttacking: this.character.getIsAttacking(),
      isDodging: this.character.getIsDodging(),
      comboStep: this.character.getComboStep(),
      abilityCooldownRemaining: Number(this.abilityCooldownRemaining.toFixed(1)),
      abilityCooldownTotal: this.abilityCooldownTotal,
      activeAbility,
      isGuardianHoodieEquipped: activeHoodieAbility !== null,
      hoodieAbilityId: activeHoodieAbility?.id ?? null,
      hoodieAbilityNameAr: activeHoodieAbility?.nameAr ?? null,
      hoodieAbilityCooldownRemaining: Number(this.hoodieAbilityCooldownRemaining.toFixed(1)),
      hoodieAbilityCooldownTotal: activeHoodieAbility?.cooldownSec ?? this.hoodieAbilityCooldownTotal,
      isGuardianAnimeComboActive: gCombo.active,
      isGuardianThunderActive: gThunder.active,
      animeComboStage: gCombo.stage as AnimeComboStage,
      animeComboStrikeCount: this.animeStrikeCount,
      impactFrame: this.impactFrame,
      firstGuardianDefeated: this.firstGuardianDefeated,
      completedMissionIds: this.cachedCompletedMissionIds,
      shadows: this.shadows.getOwnedShadows(),
      summonedShadowIds: this.shadows.getSummonedShadowIds(),
      equippedShadowId: this.shadows.getEquippedShadowId(),
      nearShadowRemnant: shadowHud.nearShadowRemnant,
      shadowRemnantMarkers: shadowHud.shadowRemnantMarkers,
      shadowFeedback: this.shadows.getFeedback(),
      foundingExtraction: this.shadows.getFoundingExtractionHudSnapshot(),
      activeCombatShadow: this.shadows.getSRankCombatShadowHud(
        this.inBossArena,
        this.firstGuardian.status,
      ),
      rescueState: this.buildRescueHudSnapshot(),
      kingdomWar: this.war.getHudSnapshot(
        !this.inBossArena && activePrompt?.kind === 'war_commander',
      ),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    dom.style.cursor = '';
    if (document.pointerLockElement === dom) {
      document.exitPointerLock();
    }

    this.audio.stopBossRoar();
    this.audio.stopBossTransformationAudio();
    this.audio.stopFoundingBattleMusic();
    this.city.dispose();
    this.buildings.dispose();
    this.bossArena.dispose();
    this.firstGuardian.dispose();
    this.giantInvasion.dispose();
    this.shadows.dispose();
    this.customMap.dispose();
    this.war.dispose();
    this.npcs.dispose();
    this.starterChest.dispose();
    this.arsenalChest.dispose();
    window.clearTimeout(this.preBossModalTimer);
    this.preBossChest.dispose();
    this.trainingDummy.dispose();
    this.combatVfx.dispose();
    this.brazierGeos.forEach((g) => g.dispose());
    this.brazierMats.forEach((m) => m.dispose());
    this.character.dispose();
    this.atmosphere.dispose();
    this.materials.dispose();
    this.equipMaterials.dispose();
    this.textures.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
