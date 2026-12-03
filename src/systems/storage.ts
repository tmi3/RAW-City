import {
  GameItem,
  GameSettings,
  GuardOrder,
  KingdomWarPhase,
  KingdomWarSaveState,
  SaveData,
  ShadowCompanion,
  ShadowRank,
  WarBossId,
} from '../types/game';
import {
  BROOKS_SWORD_DAMAGE_BY_LEVEL,
  BROOKS_SWORD_ID,
  ITEM_CATALOG,
  PRO_HOODIE_ID,
  PRO_HOODIE_SECOND_UPGRADE_CONFIG,
} from '../world/items';
import {
  createCanonicalStarterShadows,
  STARTER_S_SHADOW_ID,
  STARTER_SUPPORT_SHADOW_ID,
  VARKON_BOSS_SOURCE_ID,
  VARKON_SHADOW_ID,
} from '../world/shadows';

const SETTINGS_KEY = 'raw_city_settings_v1';
const SAVE_KEY = 'raw_city_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'high',
  shadowsEnabled: true,
  fov: 58,
  mouseSensitivity: 1.0,
  masterVolume: 0.75,
  ambientVolume: 0.65,
  timeOfDay: 'golden',
  showControlHints: true,
  showFps: true,
  controlMode: 'auto',
};

export const STARTING_POSITION = { x: 0, y: 0.12, z: 16 };

export const WAR_COUNTDOWN_DURATION_MS = 4 * 1000;

export function createDefaultKingdomWarState(nowMs = Date.now()): KingdomWarSaveState {
  return {
    wave: 1,
    phase: 'countdown',
    attackStartAtEpochMs: nowMs + WAR_COUNTDOWN_DURATION_MS,
    warningBroadcastedWave: 0,
    defeatedBossIds: [],
    bossExtractionAttemptedIds: [],
    bossRewardClaimedIds: [],
    guardOrder: 'protect_player',
    commanderSummoned: false,
    commanderLevel: 1,
    commanderRank: 'S',
    kingdomIntegrity: 100,
    rebuildProgress: 0,
    occupiedDistrictsCleared: [],
    warOutcomeProcessedWave: 0,
  };
}

export function createFreshSave(): SaveData {
  const starters = createCanonicalStarterShadows();
  return {
    version: 4,
    playerPosition: { ...STARTING_POSITION },
    playerRotationY: Math.PI,
    cameraYaw: Math.PI,
    cameraPitch: 0.28,
    currentDistrict: 'باب السلام وساحة الياسمين',
    discoveredLandmarks: ['sahat-al-yasmin'],
    playTimeSeconds: 0,
    lastSavedAt: Date.now(),
    hp: 100,
    maxHp: 100,
    energy: 100,
    maxEnergy: 100,
    coins: 120,
    xp: 0,
    level: 1,
    inventory: [],
    equipped: {
      hoodieId: null,
      shirtId: null,
      pantsId: null,
      shoesId: null,
      swordId: null,
      crownId: null,
    },
    starterChestOpened: false,
    starterChestClaimed: false,
    arsenalChestClaimed: false,
    preBossGiftOpened: false,
    preBossGiftClaimed: false,
    completedMissionIds: [],
    firstGuardianDefeated: false,
    guardianClearCount: 0,
    shadows: starters,
    summonedShadowIds: [STARTER_S_SHADOW_ID, STARTER_SUPPORT_SHADOW_ID],
    equippedShadowId: STARTER_S_SHADOW_ID,
    shadowShards: 0,
    retiredStarterShadowIds: [],
    varkonShadowFirstClearAttemptUsed: false,
    bossExtractionAttempts: {},
    kingdomWar: createDefaultKingdomWarState(),
    devCoinsClaimed: false,
  };
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      showFps: parsed.showFps ?? DEFAULT_SETTINGS.showFps,
      controlMode: parsed.controlMode ?? 'auto',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Safely migrates older v1/v2/v3/v4 saves without wiping existing player progress,
 * position, starter chest status, coins, upgrades, or claimed items.
 */
function migrateLegacyItem(raw: Partial<GameItem>): GameItem {
  const catalogMatch = raw.id ? ITEM_CATALOG[raw.id] : undefined;
  const isHoodie = raw.id === 'basic-hoodie' || raw.category === 'hoodie';
  const upgradeLevel = raw.upgradeLevel ?? 0;

  // Upgrade existing Guardian Hunter Hoodie & Guardian Slayer Sword saves to Ultimate specs
  // while preserving player's earned upgradeLevel bonuses.
  if (raw.id === BROOKS_SWORD_ID && catalogMatch) {
    const clampedLevel = Math.max(0, Math.min(2, upgradeLevel));
    const dmg = BROOKS_SWORD_DAMAGE_BY_LEVEL[clampedLevel] ?? BROOKS_SWORD_DAMAGE_BY_LEVEL[0];
    return {
      ...catalogMatch,
      stats: {
        ...catalogMatch.stats,
        damage: dmg,
      },
      specialAbility: catalogMatch.specialAbility ? { ...catalogMatch.specialAbility } : null,
      quantity: raw.quantity ?? 1,
      upgradeLevel: clampedLevel,
      maxUpgradeLevel: 2,
    };
  }
  if (raw.id === PRO_HOODIE_ID && catalogMatch) {
    const clampedLevel = Math.max(0, Math.min(2, upgradeLevel));
    const baseDef = catalogMatch.stats.defense ?? 18;
    const def =
      baseDef +
      (clampedLevel >= 1 ? 5 : 0) +
      (clampedLevel >= 2 ? PRO_HOODIE_SECOND_UPGRADE_CONFIG.defenseDelta : 0);
    return {
      ...catalogMatch,
      stats: {
        ...catalogMatch.stats,
        defense: def,
      },
      specialAbility: null,
      quantity: raw.quantity ?? 1,
      upgradeLevel: clampedLevel,
      maxUpgradeLevel: 2,
    };
  }
  if (raw.id === 'guardian-hunter-hoodie' && catalogMatch) {
    const bonusPerLvl = catalogMatch.rarity === 'Legendary' ? 5 : 4;
    return {
      ...catalogMatch,
      stats: {
        ...catalogMatch.stats,
        defense: (catalogMatch.stats.defense ?? 14) + upgradeLevel * bonusPerLvl,
      },
      specialAbility: null,
      quantity: raw.quantity ?? 1,
      upgradeLevel,
      maxUpgradeLevel: catalogMatch.maxUpgradeLevel ?? 5,
    };
  }
  if (raw.id === 'guardian-slayer-sword' && catalogMatch) {
    const bonusPerLvl = catalogMatch.rarity === 'Legendary' ? 6 : 5;
    return {
      ...catalogMatch,
      stats: {
        ...catalogMatch.stats,
        damage: (catalogMatch.stats.damage ?? 34) + upgradeLevel * bonusPerLvl,
      },
      specialAbility: catalogMatch.specialAbility ? { ...catalogMatch.specialAbility } : null,
      quantity: raw.quantity ?? 1,
      upgradeLevel,
      maxUpgradeLevel: catalogMatch.maxUpgradeLevel ?? 5,
    };
  }

  return {
    id: raw.id ?? (isHoodie ? 'basic-hoodie' : 'basic-sword'),
    name: raw.name ?? catalogMatch?.name ?? (isHoodie ? 'Basic Hoodie' : 'Basic Sword'),
    nameAr:
      raw.nameAr ??
      catalogMatch?.nameAr ??
      (raw.id === 'basic-hoodie'
        ? 'السترة الأساسية'
        : raw.id === 'basic-sword'
          ? 'السيف الأساسي'
          : raw.name ?? 'غرض'),
    rarity: raw.rarity ?? catalogMatch?.rarity ?? 'Common',
    rarityAr:
      raw.rarityAr ??
      catalogMatch?.rarityAr ??
      (raw.rarity === 'Legendary'
        ? 'أسطوري'
        : raw.rarity === 'Epic'
          ? 'ملحمي'
          : raw.rarity === 'Rare'
            ? 'نادر'
            : 'شائع'),
    category: raw.category ?? catalogMatch?.category ?? (isHoodie ? 'hoodie' : 'sword'),
    description: raw.description ?? catalogMatch?.description ?? '',
    descriptionAr:
      raw.descriptionAr ??
      catalogMatch?.descriptionAr ??
      (raw.id === 'basic-hoodie'
        ? 'أبسط سترة قطنية سوداء في المدينة الخام. تمنح حماية ودفئاً أساسياً دون قدرات خاصة.'
        : raw.id === 'basic-sword'
          ? 'سيف فولاذي بسيط بمقبض جلدي. يسبب ضرراً أساسياً منخفضاً ويمتلك طعنة فولاذية خفيفة.'
          : raw.description ?? ''),
    stats: raw.stats ? { ...catalogMatch?.stats, ...raw.stats } : catalogMatch?.stats ?? { weightKg: 1.0 },
    specialAbility:
      raw.id === 'basic-sword' || raw.id === 'guardian-sword'
        ? catalogMatch?.specialAbility ?? null
        : raw.specialAbility !== undefined
          ? raw.specialAbility
          : catalogMatch?.specialAbility ?? null,
    buyPrice: raw.buyPrice ?? catalogMatch?.buyPrice,
    sellPrice: raw.sellPrice ?? catalogMatch?.sellPrice ?? (isHoodie ? 18 : 25),
    quantity: raw.quantity ?? 1,
    upgradeLevel,
    maxUpgradeLevel: raw.maxUpgradeLevel ?? catalogMatch?.maxUpgradeLevel,
  };
}

function mergeStarterShadows(
  rawShadows: unknown,
  rawSummoned: unknown,
  rawEquipped: unknown,
  rawRetired?: unknown,
): {
  shadows: ShadowCompanion[];
  summonedShadowIds: string[];
  equippedShadowId: string | null;
} {
  const starters = createCanonicalStarterShadows();
  const retiredIds = new Set(
    Array.isArray(rawRetired) ? (rawRetired as unknown[]).filter((x): x is string => typeof x === 'string') : [],
  );
  const list: ShadowCompanion[] = Array.isArray(rawShadows)
    ? rawShadows.map((s) => {
        const copy = { ...(s as ShadowCompanion) };
        if (
          copy.isBossShadow ||
          copy.id === VARKON_SHADOW_ID ||
          copy.id.startsWith(`${VARKON_SHADOW_ID}-`) ||
          copy.sourceEnemyId === VARKON_BOSS_SOURCE_ID
        ) {
          copy.isBossShadow = true;
        }
        return copy;
      })
    : [];
  const rawSummonedList: string[] = Array.isArray(rawSummoned)
    ? (rawSummoned as unknown[]).filter((x): x is string => typeof x === 'string')
    : [];
  // Enforce at most 1 active summoned copy per boss sourceEnemyId while keeping all copies in `list`
  const seenBossSources = new Set<string>();
  const summoned: string[] = [];
  for (const id of rawSummonedList) {
    if (summoned.includes(id)) continue;
    const match = list.find((s) => s.id === id);
    if (match?.isBossShadow) {
      if (seenBossSources.has(match.sourceEnemyId)) continue;
      seenBossSources.add(match.sourceEnemyId);
    }
    summoned.push(id);
  }

  for (const starter of starters) {
    if (retiredIds.has(starter.id)) continue;
    const existing = list.find((s) => s.id === starter.id);
    if (!existing) {
      list.unshift(starter);
      if (!summoned.includes(starter.id) && summoned.length < 4) {
        summoned.push(starter.id);
      }
    } else {
      existing.kind = starter.kind;
      existing.permanentStarter = true;
      existing.abilities = [...(starter.abilities ?? [])];
      if (existing.hp === undefined) existing.hp = existing.maxHp;
    }
  }

  const equippedId =
    typeof rawEquipped === 'string' && list.some((s) => s.id === rawEquipped)
      ? rawEquipped
      : list[0]?.id ?? null;

  return {
    shadows: list,
    summonedShadowIds: summoned,
    equippedShadowId: equippedId,
  };
}

function normalizeBossExtractionAttempts(
  rawMap: unknown,
  legacyVarkonUsed?: boolean,
): Record<string, number> {
  const out: Record<string, number> = {};
  if (rawMap && typeof rawMap === 'object') {
    for (const [k, v] of Object.entries(rawMap as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        out[k] = Math.floor(v);
      }
    }
  }
  if (legacyVarkonUsed && out[VARKON_BOSS_SOURCE_ID] === undefined) {
    out[VARKON_BOSS_SOURCE_ID] = 1;
  }
  return out;
}

const VALID_WAR_BOSS_IDS = new Set<WarBossId>([
  'war-boss-destruction',
  'war-boss-hunter',
  'war-boss-darkness',
]);
const VALID_GUARD_ORDERS = new Set<GuardOrder>([
  'attack',
  'defend',
  'protect_gate',
  'protect_player',
]);
const VALID_WAR_PHASES = new Set<KingdomWarPhase>([
  'countdown',
  'attack_active',
  'rebuilding',
  'occupied',
  'victory',
  'liberated',
]);
const VALID_RANKS = new Set<ShadowRank>(['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS']);

function normalizeKingdomWarState(raw: unknown): KingdomWarSaveState {
  const def = createDefaultKingdomWarState();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Partial<KingdomWarSaveState>;
  const filterBossList = (arr: unknown): WarBossId[] => {
    if (!Array.isArray(arr)) return [];
    const seen = new Set<WarBossId>();
    for (const entry of arr) {
      if (typeof entry === 'string' && VALID_WAR_BOSS_IDS.has(entry as WarBossId)) {
        seen.add(entry as WarBossId);
      }
    }
    return Array.from(seen);
  };
  return {
    wave: r.wave === 2 ? 2 : 1,
    phase: typeof r.phase === 'string' && VALID_WAR_PHASES.has(r.phase as KingdomWarPhase)
      ? (r.phase as KingdomWarPhase)
      : def.phase,
    attackStartAtEpochMs:
      typeof r.attackStartAtEpochMs === 'number' && Number.isFinite(r.attackStartAtEpochMs)
        ? r.attackStartAtEpochMs
        : def.attackStartAtEpochMs,
    warningBroadcastedWave:
      typeof r.warningBroadcastedWave === 'number' && Number.isFinite(r.warningBroadcastedWave)
        ? Math.max(0, Math.floor(r.warningBroadcastedWave))
        : 0,
    defeatedBossIds: filterBossList(r.defeatedBossIds),
    bossExtractionAttemptedIds: filterBossList(r.bossExtractionAttemptedIds),
    bossRewardClaimedIds: filterBossList(r.bossRewardClaimedIds),
    guardOrder:
      typeof r.guardOrder === 'string' && VALID_GUARD_ORDERS.has(r.guardOrder as GuardOrder)
        ? (r.guardOrder as GuardOrder)
        : 'protect_player',
    commanderSummoned: Boolean(r.commanderSummoned),
    commanderLevel:
      typeof r.commanderLevel === 'number' && Number.isFinite(r.commanderLevel)
        ? Math.max(1, Math.min(10, Math.floor(r.commanderLevel)))
        : 1,
    commanderRank:
      typeof r.commanderRank === 'string' && VALID_RANKS.has(r.commanderRank as ShadowRank)
        ? (r.commanderRank as ShadowRank)
        : 'S',
    kingdomIntegrity:
      typeof r.kingdomIntegrity === 'number' && Number.isFinite(r.kingdomIntegrity)
        ? Math.max(0, Math.min(100, Math.round(r.kingdomIntegrity)))
        : 100,
    rebuildProgress:
      typeof r.rebuildProgress === 'number' && Number.isFinite(r.rebuildProgress)
        ? Math.max(0, Math.min(100, Math.round(r.rebuildProgress)))
        : 0,
    occupiedDistrictsCleared: Array.isArray(r.occupiedDistrictsCleared)
      ? Array.from(
          new Set(
            r.occupiedDistrictsCleared.filter((x): x is string => typeof x === 'string'),
          ),
        )
      : [],
    warOutcomeProcessedWave:
      typeof r.warOutcomeProcessedWave === 'number' && Number.isFinite(r.warOutcomeProcessedWave)
        ? Math.max(0, Math.floor(r.warOutcomeProcessedWave))
        : 0,
  };
}

export function loadSaveData(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (
      !parsed.playerPosition ||
      typeof parsed.playerPosition.x !== 'number' ||
      typeof parsed.playerPosition.y !== 'number' ||
      typeof parsed.playerPosition.z !== 'number'
    ) {
      return null;
    }
    const fresh = createFreshSave();
    const mergedShadows = mergeStarterShadows(
      parsed.shadows,
      parsed.summonedShadowIds,
      parsed.equippedShadowId,
      parsed.retiredStarterShadowIds,
    );
    return {
      ...fresh,
      ...parsed,
      version: 4,
      hp: typeof parsed.hp === 'number' ? Math.max(1, parsed.hp) : fresh.hp,
      maxHp: typeof parsed.maxHp === 'number' ? parsed.maxHp : fresh.maxHp,
      energy: typeof parsed.energy === 'number' ? Math.max(0, parsed.energy) : fresh.energy,
      maxEnergy: typeof parsed.maxEnergy === 'number' ? Math.max(100, parsed.maxEnergy) : fresh.maxEnergy,
      coins: typeof parsed.coins === 'number' ? parsed.coins : fresh.coins,
      xp: typeof parsed.xp === 'number' ? Math.max(0, parsed.xp) : 0,
      level: typeof parsed.level === 'number' ? Math.max(1, parsed.level) : 1,
      discoveredLandmarks: Array.isArray(parsed.discoveredLandmarks)
        ? parsed.discoveredLandmarks
        : fresh.discoveredLandmarks,
      inventory: Array.isArray(parsed.inventory)
        ? parsed.inventory.map((i) => migrateLegacyItem(i))
        : [],
      equipped: parsed.equipped
        ? {
            hoodieId: parsed.equipped.hoodieId ?? null,
            shirtId: parsed.equipped.shirtId ?? null,
            pantsId: parsed.equipped.pantsId ?? null,
            shoesId: parsed.equipped.shoesId ?? null,
            swordId: parsed.equipped.swordId ?? null,
            crownId: parsed.equipped.crownId ?? null,
          }
        : fresh.equipped,
      starterChestOpened: Boolean(parsed.starterChestOpened),
      starterChestClaimed: Boolean(parsed.starterChestClaimed),
      arsenalChestClaimed: Boolean(parsed.arsenalChestClaimed),
      preBossGiftOpened: Boolean(parsed.preBossGiftOpened),
      preBossGiftClaimed: Boolean(parsed.preBossGiftClaimed),
      completedMissionIds: Array.isArray(parsed.completedMissionIds)
        ? parsed.completedMissionIds
        : [],
      firstGuardianDefeated: Boolean(parsed.firstGuardianDefeated),
      guardianClearCount: typeof parsed.guardianClearCount === 'number' ? parsed.guardianClearCount : 0,
      shadows: mergedShadows.shadows,
      summonedShadowIds: mergedShadows.summonedShadowIds,
      equippedShadowId: mergedShadows.equippedShadowId,
      shadowShards:
        typeof parsed.shadowShards === 'number' && Number.isFinite(parsed.shadowShards)
          ? Math.max(0, Math.floor(parsed.shadowShards))
          : 0,
      retiredStarterShadowIds: Array.isArray(parsed.retiredStarterShadowIds)
        ? parsed.retiredStarterShadowIds.filter((x): x is string => typeof x === 'string')
        : [],
      varkonShadowFirstClearAttemptUsed: Boolean(parsed.varkonShadowFirstClearAttemptUsed),
      bossExtractionAttempts: normalizeBossExtractionAttempts(
        parsed.bossExtractionAttempts,
        Boolean(parsed.varkonShadowFirstClearAttemptUsed),
      ),
      kingdomWar: normalizeKingdomWarState(parsed.kingdomWar),
      devCoinsClaimed: Boolean(parsed.devCoinsClaimed),
    };
  } catch {
    return null;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        ...data,
        lastSavedAt: Date.now(),
      }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSaveData(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}

const VISITOR_ID_KEY = 'raw_city_visitor_id_v1';

export function getOrCreateVisitorClientId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) return existing;
    const created = `plr_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return `plr_${Date.now().toString(36)}`;
  }
}

export function normalizePrivateSave(parsed: Partial<SaveData> | null | undefined): SaveData | null {
  if (
    !parsed ||
    !parsed.playerPosition ||
    typeof parsed.playerPosition.x !== 'number' ||
    typeof parsed.playerPosition.y !== 'number' ||
    typeof parsed.playerPosition.z !== 'number'
  ) {
    return null;
  }
  const fresh = createFreshSave();
  const mergedShadows = mergeStarterShadows(
    parsed.shadows,
    parsed.summonedShadowIds,
    parsed.equippedShadowId,
    parsed.retiredStarterShadowIds,
  );
  return {
    ...fresh,
    ...parsed,
    version: 4,
    hp: typeof parsed.hp === 'number' ? Math.max(1, parsed.hp) : fresh.hp,
    maxHp: typeof parsed.maxHp === 'number' ? parsed.maxHp : fresh.maxHp,
    energy: typeof parsed.energy === 'number' ? Math.max(0, parsed.energy) : fresh.energy,
    maxEnergy: typeof parsed.maxEnergy === 'number' ? Math.max(100, parsed.maxEnergy) : fresh.maxEnergy,
    coins: typeof parsed.coins === 'number' ? parsed.coins : fresh.coins,
    xp: typeof parsed.xp === 'number' ? Math.max(0, parsed.xp) : 0,
    level: typeof parsed.level === 'number' ? Math.max(1, parsed.level) : 1,
    discoveredLandmarks: Array.isArray(parsed.discoveredLandmarks)
      ? parsed.discoveredLandmarks
      : fresh.discoveredLandmarks,
    inventory: Array.isArray(parsed.inventory)
      ? parsed.inventory.map((i) => migrateLegacyItem(i))
      : [],
    equipped: parsed.equipped
      ? {
          hoodieId: parsed.equipped.hoodieId ?? null,
          shirtId: parsed.equipped.shirtId ?? null,
          pantsId: parsed.equipped.pantsId ?? null,
          shoesId: parsed.equipped.shoesId ?? null,
          swordId: parsed.equipped.swordId ?? null,
          crownId: parsed.equipped.crownId ?? null,
        }
      : fresh.equipped,
    starterChestOpened: Boolean(parsed.starterChestOpened),
    starterChestClaimed: Boolean(parsed.starterChestClaimed),
    arsenalChestClaimed: Boolean(parsed.arsenalChestClaimed),
    preBossGiftOpened: Boolean(parsed.preBossGiftOpened),
    preBossGiftClaimed: Boolean(parsed.preBossGiftClaimed),
    completedMissionIds: Array.isArray(parsed.completedMissionIds)
      ? parsed.completedMissionIds
      : [],
    firstGuardianDefeated: Boolean(parsed.firstGuardianDefeated),
    guardianClearCount: typeof parsed.guardianClearCount === 'number' ? parsed.guardianClearCount : 0,
    shadows: mergedShadows.shadows,
    summonedShadowIds: mergedShadows.summonedShadowIds,
    equippedShadowId: mergedShadows.equippedShadowId,
    shadowShards:
      typeof parsed.shadowShards === 'number' && Number.isFinite(parsed.shadowShards)
        ? Math.max(0, Math.floor(parsed.shadowShards))
        : 0,
    retiredStarterShadowIds: Array.isArray(parsed.retiredStarterShadowIds)
      ? parsed.retiredStarterShadowIds.filter((x): x is string => typeof x === 'string')
      : [],
    varkonShadowFirstClearAttemptUsed: Boolean(parsed.varkonShadowFirstClearAttemptUsed),
    bossExtractionAttempts: normalizeBossExtractionAttempts(
      parsed.bossExtractionAttempts,
      Boolean(parsed.varkonShadowFirstClearAttemptUsed),
    ),
    kingdomWar: normalizeKingdomWarState(parsed.kingdomWar),
    devCoinsClaimed: Boolean(parsed.devCoinsClaimed),
  };
}

export function loadPrivateSaveData(mapId: string, playerKey: string): SaveData | null {
  try {
    const key = `raw_city_private_v1_${mapId}_${playerKey}`;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return normalizePrivateSave(JSON.parse(raw) as Partial<SaveData>);
  } catch {
    return null;
  }
}

export function persistPrivateSaveData(mapId: string, playerKey: string, data: SaveData): void {
  try {
    const key = `raw_city_private_v1_${mapId}_${playerKey}`;
    localStorage.setItem(
      key,
      JSON.stringify({
        ...data,
        lastSavedAt: Date.now(),
      }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

