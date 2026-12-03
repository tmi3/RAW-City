import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimeComboOverlay } from './components/AnimeComboOverlay';
import { BossRewardModal } from './components/BossRewardModal';
import { CityMapModal } from './components/CityMapModal';
import { DeveloperStudioModal } from './components/DeveloperStudioModal';
import { GameHUD, ItemCollectionNotice } from './components/GameHUD';
import { InventoryModal } from './components/InventoryModal';
import { MainMenu } from './components/MainMenu';
import { MobileControls } from './components/MobileControls';
import { NpcDialogueModal } from './components/NpcDialogueModal';
import { PlayerHomeModal } from './components/PlayerHomeModal';
import { PreBossGiftModal } from './components/PreBossGiftModal';
import { PrivateMapModal } from './components/PrivateMapModal';
import { SettingsModal } from './components/SettingsModal';
import { ShadowEvolutionModal } from './components/ShadowEvolutionModal';
import { ShadowExtractionOverlay } from './components/ShadowExtractionOverlay';
import { ShadowsModal } from './components/ShadowsModal';
import { ShopModal } from './components/ShopModal';
import { WarCommanderModal } from './components/WarCommanderModal';
import { AudioEngine } from './systems/audio';
import { loadRemotePrivateProgress, saveRemotePrivateProgress } from './systems/collabApi';
import {
  clearSaveData,
  createFreshSave,
  loadPrivateSaveData,
  loadSaveData,
  loadSettings,
  persistPrivateSaveData,
  persistSaveData,
  saveSettings,
} from './systems/storage';
import type { CollabSessionInfo, CustomMapData, PrivateMapEntrySession } from './types/collab';
import {
  BossVictoryRewards,
  FloatingDamageEvent,
  GameItem,
  GameSettings,
  GuardOrder,
  HudSnapshot,
  LandmarkInfo,
  NpcDialogueData,
  SaveData,
  ShopType,
  TimeOfDay,
} from './types/game';
import { BuildingMapMarker } from './world/buildings';
import { LANDMARKS } from './world/cityData';
import { RawCityEngine } from './world/engine';

const INITIAL_HUD: HudSnapshot = {
  districtName: 'باب السلام وساحة الياسمين',
  districtArabic: 'الحي الدمشقي التاريخي وساحة التدريب',
  nearbyLandmark: LANDMARKS[0],
  discoveredCount: 1,
  totalLandmarks: LANDMARKS.length,
  discoveredIds: ['sahat-al-yasmin'],
  movementState: 'idle',
  stamina: 1,
  hp: 100,
  maxHp: 100,
  energy: 100,
  maxEnergy: 100,
  coins: 120,
  shadowShards: 0,
  xp: 0,
  level: 1,
  xpToNextLevel: 250,
  playerX: 0,
  playerY: 0.1,
  playerZ: 16,
  headingDeg: 180,
  fps: 0,
  frameTimeMs: 0,
  isPointerLocked: false,
  nearStarterChest: false,
  starterChestOpened: false,
  starterChestClaimed: false,
  nearArsenalChest: false,
  arsenalChestClaimed: false,
  nearPreBossChest: false,
  preBossChestOpened: false,
  preBossChestClaimed: false,
  preBossChestLabelScreen: null,
  nearTrainingDummy: false,
  insideBuildingName: null,
  inBossArena: false,
  bossGateEntering: false,
  towerBeaconScreen: null,
  boss: null,
  activePrompt: null,
  speechBubbles: [],
  npcHealthBars: [],
  inventory: [],
  equipped: {
    hoodieId: null,
    shirtId: null,
    pantsId: null,
    shoesId: null,
    swordId: null,
    crownId: null,
  },
  isAttacking: false,
  isDodging: false,
  comboStep: 0,
  abilityCooldownRemaining: 0,
  abilityCooldownTotal: 0,
  activeAbility: null,
  isGuardianHoodieEquipped: false,
  hoodieAbilityId: null,
  hoodieAbilityNameAr: null,
  hoodieAbilityCooldownRemaining: 0,
  hoodieAbilityCooldownTotal: 30,
  isGuardianAnimeComboActive: false,
  isGuardianThunderActive: false,
  animeComboStage: 'idle',
  animeComboStrikeCount: 0,
  impactFrame: null,
  firstGuardianDefeated: false,
  completedMissionIds: [],
  shadows: [],
  summonedShadowIds: [],
  equippedShadowId: null,
  nearShadowRemnant: null,
  shadowRemnantMarkers: [],
  shadowFeedback: null,
  foundingExtraction: null,
  activeCombatShadow: null,
  rescueState: null,
  inBossGateCinematic: false,
};

type ActiveWorldSession =
  | { kind: 'offline' }
  | { kind: 'private_map'; entry: PrivateMapEntrySession }
  | { kind: 'dev_test'; draft: CustomMapData };

const TIME_ORDER: TimeOfDay[] = ['dawn', 'noon', 'golden', 'dusk'];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RawCityEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);

  const [screen, setScreen] = useState<'menu' | 'playing'>('menu');
  const [isPaused, setIsPaused] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showPrivateMapModal, setShowPrivateMapModal] = useState(false);
  const [showDeveloperStudio, setShowDeveloperStudio] = useState(false);
  const [collabSession, setCollabSession] = useState<CollabSessionInfo | null>(null);
  const [activeWorldSession, setActiveWorldSession] = useState<ActiveWorldSession>({
    kind: 'offline',
  });
  const [showMap, setShowMap] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [showShadows, setShowShadows] = useState(false);
  const [activeShop, setActiveShop] = useState<{
    shopType: ShopType;
    npcNameAr: string;
    buildingNameAr: string;
  } | null>(null);
  const [activeDialogue, setActiveDialogue] = useState<NpcDialogueData | null>(null);
  const [showHomeModal, setShowHomeModal] = useState(false);
  const [showShadowEvolution, setShowShadowEvolution] = useState(false);
  const [showWarCommander, setShowWarCommander] = useState(false);
  const [showPreBossGift, setShowPreBossGift] = useState(false);
  const [bossRewards, setBossRewards] = useState<BossVictoryRewards | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [existingSave, setExistingSave] = useState<SaveData | null>(() => loadSaveData());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [discoveredToast, setDiscoveredToast] = useState<LandmarkInfo | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [collectedNotice, setCollectedNotice] = useState<ItemCollectionNotice | null>(null);
  const [floatingDamages, setFloatingDamages] = useState<FloatingDamageEvent[]>([]);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const toastTimerRef = useRef<number>(0);
  const saveFeedbackTimerRef = useRef<number>(0);
  const collectTimerRef = useRef<number>(0);
  const floatingTimersRef = useRef<Set<number>>(new Set());
  const isShowingCollectRef = useRef<boolean>(false);
  const collectQueueRef = useRef<ItemCollectionNotice[]>([]);
  const collectSeqRef = useRef<number>(1);
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const showMapRef = useRef(showMap);
  showMapRef.current = showMap;
  const showInventoryRef = useRef(showInventory);
  showInventoryRef.current = showInventory;
  const showShadowsRef = useRef(showShadows);
  showShadowsRef.current = showShadows;
  const activeWorldSessionRef = useRef<ActiveWorldSession>(activeWorldSession);
  activeWorldSessionRef.current = activeWorldSession;

  // Detect touch/mobile environment automatically
  useEffect(() => {
    const checkTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const touchCap = navigator.maxTouchPoints > 0 && window.innerWidth < 1024;
      setIsTouchDevice(coarse || touchCap);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const isMobileControls =
    settings.controlMode === 'mobile' ||
    (settings.controlMode === 'auto' && isTouchDevice);

  const showSaveToast = useCallback((message: string) => {
    setSaveFeedback(message);
    window.clearTimeout(saveFeedbackTimerRef.current);
    saveFeedbackTimerRef.current = window.setTimeout(() => {
      setSaveFeedback(null);
    }, 2600);
  }, []);

  const showNextCollection = useCallback(() => {
    const next = collectQueueRef.current.shift() ?? null;
    setCollectedNotice(next);
    if (next) {
      isShowingCollectRef.current = true;
      window.clearTimeout(collectTimerRef.current);
      collectTimerRef.current = window.setTimeout(() => {
        showNextCollection();
      }, 2200);
    } else {
      isShowingCollectRef.current = false;
    }
  }, []);

  const enqueueCollectionNotice = useCallback(
    (item: GameItem, countAdded: number) => {
      collectQueueRef.current.push({
        id: collectSeqRef.current++,
        item: { ...item },
        countAdded,
      });
      if (!isShowingCollectRef.current) {
        showNextCollection();
      }
    },
    [showNextCollection],
  );

  const persistActiveWorldData = useCallback((data: SaveData) => {
    const world = activeWorldSessionRef.current;
    if (world.kind === 'offline') {
      persistSaveData(data);
      setExistingSave(data);
    } else if (world.kind === 'private_map') {
      persistPrivateSaveData(world.entry.mapData.mapId, world.entry.playerKey, data);
      void saveRemotePrivateProgress(world.entry.visitorToken, data).catch(() => {});
    }
    // dev_test mode never overwrites offline single-player save
  }, []);

  const performSave = useCallback(
    (silent = false) => {
      if (!engineRef.current) return;
      const world = activeWorldSessionRef.current;
      const data = engineRef.current.exportSaveData();
      persistActiveWorldData(data);
      if (!silent) {
        if (world.kind === 'dev_test') {
          showSaveToast('وضع الاختبار لا يغيّر الحفظ الفردي');
        } else if (world.kind === 'private_map') {
          showSaveToast('تم حفظ تقدمك المستقل في الخريطة الخاصة');
        } else {
          showSaveToast('تم حفظ التقدم محلياً');
        }
      }
    },
    [persistActiveWorldData, showSaveToast],
  );

  // Initialize Three.js WebGL Engine once in isolated mount container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const audio = new AudioEngine();
    audio.setVolumes(settings.masterVolume, settings.ambientVolume);
    audioRef.current = audio;

    const engine = new RawCityEngine(mount, settings, audio, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onLandmarkDiscovered: (lm) => {
        setDiscoveredToast(lm);
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => {
          setDiscoveredToast(null);
        }, 4200);
      },
      onChestOpened: () => {
        if (engineRef.current) {
          persistActiveWorldData(engineRef.current.exportSaveData());
        }
      },
      onChestClaimed: () => {
        if (engineRef.current) {
          persistActiveWorldData(engineRef.current.exportSaveData());
        }
      },
      onOpenPreBossGift: () => {
        setShowMap(false);
        setShowInventory(false);
        setShowShadows(false);
        setActiveShop(null);
        setActiveDialogue(null);
        setShowHomeModal(false);
        setShowPreBossGift(true);
        engine.setMode('paused');
      },
      onItemCollected: (item, countAdded) => {
        enqueueCollectionNotice(item, countAdded);
      },
      onFloatingDamage: (ev) => {
        setFloatingDamages((prev) => [...prev.slice(-8), ev]);
        const timerId = window.setTimeout(() => {
          floatingTimersRef.current.delete(timerId);
          setFloatingDamages((prev) => prev.filter((item) => item.id !== ev.id));
        }, 950);
        floatingTimersRef.current.add(timerId);
      },
      onToast: (message) => {
        showSaveToast(message);
      },
      onOpenShop: (shopType, npcNameAr, buildingNameAr) => {
        setShowMap(false);
        setShowInventory(false);
        setShowShadows(false);
        setActiveDialogue(null);
        setShowHomeModal(false);
        setActiveShop({ shopType, npcNameAr, buildingNameAr });
        engine.setMode('paused');
      },
      onOpenHomeMenu: () => {
        setShowMap(false);
        setShowInventory(false);
        setShowShadows(false);
        setActiveShop(null);
        setActiveDialogue(null);
        setShowShadowEvolution(false);
        setShowHomeModal(true);
        engine.setMode('paused');
      },
      onOpenShadowEvolution: () => {
        setShowMap(false);
        setShowInventory(false);
        setShowShadows(false);
        setActiveShop(null);
        setActiveDialogue(null);
        setShowHomeModal(false);
        setShowPreBossGift(false);
        setShowWarCommander(false);
        setShowShadowEvolution(true);
        engine.setMode('paused');
      },
      onOpenWarCommander: () => {
        setShowMap(false);
        setShowInventory(false);
        setShowShadows(false);
        setActiveShop(null);
        setActiveDialogue(null);
        setShowHomeModal(false);
        setShowPreBossGift(false);
        setShowShadowEvolution(false);
        setShowWarCommander(true);
        engine.setMode('paused');
      },
      onOpenNpcDialogue: (dialogue) => {
        setShowMap(false);
        setShowInventory(false);
        setShowShadows(false);
        setActiveShop(null);
        setShowHomeModal(false);
        setShowShadowEvolution(false);
        setActiveDialogue(dialogue);
        engine.setMode('paused');
      },
      onBossVictory: (rewards) => {
        setShowMap(false);
        setShowInventory(false);
        setShowShadows(false);
        setActiveShop(null);
        setActiveDialogue(null);
        setShowHomeModal(false);
        setShowShadowEvolution(false);
        setBossRewards(rewards);
        engine.setMode('paused');
      },
      onProgressChanged: () => {
        if (engineRef.current) {
          persistActiveWorldData(engineRef.current.exportSaveData());
        }
      },
      onPauseRequested: () => {
        const next = !isPausedRef.current;
        isPausedRef.current = next;
        setIsPaused(next);
        engine.setMode(next ? 'paused' : 'playing');
        if (next) {
          persistActiveWorldData(engine.exportSaveData());
        }
      },
      onContextLost: () => {
        setContextLost(true);
      },
    });

    engineRef.current = engine;

    const handleBeforeUnload = () => {
      if (screenRef.current === 'playing' && engineRef.current) {
        const data = engineRef.current.exportSaveData();
        const world = activeWorldSessionRef.current;
        if (world.kind === 'offline') {
          persistSaveData(data);
        } else if (world.kind === 'private_map') {
          persistPrivateSaveData(world.entry.mapData.mapId, world.entry.playerKey, data);
        }
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.clearTimeout(toastTimerRef.current);
      window.clearTimeout(saveFeedbackTimerRef.current);
      window.clearTimeout(collectTimerRef.current);
      floatingTimersRef.current.forEach((id) => window.clearTimeout(id));
      floatingTimersRef.current.clear();
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
    // Mount once intentionally; settings updates flow via engine.updateSettings()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Periodic auto-save every 12 seconds during active gameplay
  useEffect(() => {
    if (screen !== 'playing' || isPaused) return;
    const id = window.setInterval(() => {
      performSave(true);
    }, 12000);
    return () => window.clearInterval(id);
  }, [screen, isPaused, performSave]);

  // Automatically change weather / atmosphere time-of-day every 10 minutes during gameplay
  useEffect(() => {
    if (screen !== 'playing' || isPaused) return;
    const id = window.setInterval(() => {
      const prev = settingsRef.current;
      const idx = TIME_ORDER.indexOf(prev.timeOfDay);
      const nextTod = TIME_ORDER[(idx + 1) % TIME_ORDER.length];
      const next: GameSettings = { ...prev, timeOfDay: nextTod };
      settingsRef.current = next;
      setSettings(next);
      saveSettings(next);
      engineRef.current?.updateSettings(next);
    }, 10 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [screen, isPaused]);

  // Keyboard shortcuts for Map (M), Inventory (I), Shadows (U), and closing modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen !== 'playing') return;
      if (e.repeat) return;
      const modalBlocking = Boolean(
        activeShop ||
          activeDialogue ||
          showHomeModal ||
          showShadowEvolution ||
          showWarCommander ||
          showPreBossGift ||
          showSettings ||
          showPrivateMapModal ||
          showDeveloperStudio ||
          bossRewards,
      );
      if (e.code === 'KeyM' && !modalBlocking) {
        const next = !showMapRef.current;
        setShowInventory(false);
        setShowShadows(false);
        setShowMap(next);
        engineRef.current?.setMode(next || isPaused ? 'paused' : 'playing');
      } else if (e.code === 'KeyI' && !modalBlocking) {
        const next = !showInventoryRef.current;
        setShowMap(false);
        setShowShadows(false);
        setShowInventory(next);
        engineRef.current?.setMode(next || isPaused ? 'paused' : 'playing');
      } else if (e.code === 'KeyU' && !modalBlocking) {
        const next = !showShadowsRef.current;
        setShowMap(false);
        setShowInventory(false);
        setShowShadows(next);
        engineRef.current?.setMode(next || isPaused ? 'paused' : 'playing');
      } else if (e.code === 'Escape') {
        if (showDeveloperStudio) {
          setShowDeveloperStudio(false);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        } else if (showPrivateMapModal) {
          setShowPrivateMapModal(false);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        } else if (showSettings) {
          setShowSettings(false);
        } else if (bossRewards) {
          setBossRewards(null);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        } else if (showPreBossGift) {
          setShowPreBossGift(false);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        } else if (activeShop) {
          setActiveShop(null);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        } else if (activeDialogue) {
          setActiveDialogue(null);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        } else if (showShadowEvolution) {
          setShowShadowEvolution(false);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        } else if (showWarCommander) {
          setShowWarCommander(false);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        } else if (showHomeModal) {
          setShowHomeModal(false);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        } else if (showShadows) {
          setShowShadows(false);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        } else if (showInventory) {
          setShowInventory(false);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        } else if (showMap) {
          setShowMap(false);
          engineRef.current?.setMode(isPaused ? 'paused' : 'playing');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    screen,
    isPaused,
    showSettings,
    showPrivateMapModal,
    showDeveloperStudio,
    showMap,
    showInventory,
    showShadows,
    activeShop,
    activeDialogue,
    showHomeModal,
    showShadowEvolution,
    showWarCommander,
    showPreBossGift,
    bossRewards,
  ]);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleContinue = useCallback(() => {
    if (!engineRef.current) return;
    audioRef.current?.resume();
    const offlineSession: ActiveWorldSession = { kind: 'offline' };
    activeWorldSessionRef.current = offlineSession;
    setActiveWorldSession(offlineSession);
    engineRef.current.applyCustomMapData(null);
    const save = existingSave ?? createFreshSave();
    engineRef.current.loadSave(save);
    engineRef.current.setMode('playing');
    setIsPaused(false);
    setShowMap(false);
    setShowInventory(false);
    setShowShadows(false);
    setShowSettings(false);
    setShowPrivateMapModal(false);
    setShowDeveloperStudio(false);
    setActiveShop(null);
    setActiveDialogue(null);
    setShowHomeModal(false);
    setShowShadowEvolution(false);
    setShowPreBossGift(false);
    setBossRewards(null);
    setScreen('playing');
  }, [existingSave]);

  const handleNewGame = useCallback(() => {
    if (!engineRef.current) return;
    audioRef.current?.resume();
    const offlineSession: ActiveWorldSession = { kind: 'offline' };
    activeWorldSessionRef.current = offlineSession;
    setActiveWorldSession(offlineSession);
    engineRef.current.applyCustomMapData(null);
    const fresh = createFreshSave();
    persistSaveData(fresh);
    setExistingSave(fresh);
    engineRef.current.loadSave(fresh);
    engineRef.current.setMode('playing');
    setIsPaused(false);
    setShowMap(false);
    setShowInventory(false);
    setShowShadows(false);
    setShowSettings(false);
    setShowPrivateMapModal(false);
    setShowDeveloperStudio(false);
    setActiveShop(null);
    setActiveDialogue(null);
    setShowHomeModal(false);
    setShowShadowEvolution(false);
    setShowPreBossGift(false);
    setBossRewards(null);
    setScreen('playing');
  }, []);

  const handleEnterPrivateMap = useCallback(
    async (entry: PrivateMapEntrySession) => {
      if (!engineRef.current) return;
      audioRef.current?.resume();

      let isolatedSave = loadPrivateSaveData(entry.mapData.mapId, entry.playerKey);
      try {
        const remote = await loadRemotePrivateProgress(entry.visitorToken);
        if (remote.save) {
          isolatedSave = remote.save;
          persistPrivateSaveData(entry.mapData.mapId, entry.playerKey, remote.save);
        }
      } catch {
        // Fallback to local private save for this playerKey
      }

      if (!isolatedSave) {
        isolatedSave = createFreshSave();
        if (entry.mapData.environment.spawnPoint) {
          isolatedSave.playerPosition = { ...entry.mapData.environment.spawnPoint };
        }
        persistPrivateSaveData(entry.mapData.mapId, entry.playerKey, isolatedSave);
      }

      const nextWorld: ActiveWorldSession = { kind: 'private_map', entry };
      activeWorldSessionRef.current = nextWorld;
      setActiveWorldSession(nextWorld);

      engineRef.current.applyCustomMapData(entry.mapData);
      engineRef.current.loadSave(isolatedSave);
      engineRef.current.setMode('playing');

      setIsPaused(false);
      setShowMap(false);
      setShowInventory(false);
      setShowShadows(false);
      setShowSettings(false);
      setShowPrivateMapModal(false);
      setShowDeveloperStudio(false);
      setActiveShop(null);
      setActiveDialogue(null);
      setShowHomeModal(false);
      setShowShadowEvolution(false);
      setShowPreBossGift(false);
      setBossRewards(null);
      setScreen('playing');
      showSaveToast(
        `خريطة ${entry.preview.ownerName} (${entry.preview.publishedVersion}) · تقدمك محفوظ بشكل مستقل`,
      );
    },
    [showSaveToast],
  );

  const handleTestDraftMap = useCallback(
    (draft: CustomMapData) => {
      if (!engineRef.current) return;
      audioRef.current?.resume();

      const alreadyTesting =
        screenRef.current === 'playing' && activeWorldSessionRef.current.kind === 'dev_test';
      const nextWorld: ActiveWorldSession = { kind: 'dev_test', draft };
      activeWorldSessionRef.current = nextWorld;
      setActiveWorldSession(nextWorld);

      engineRef.current.applyCustomMapData(draft);
      if (!alreadyTesting) {
        const testSave = createFreshSave();
        if (draft.environment.spawnPoint) {
          testSave.playerPosition = { ...draft.environment.spawnPoint };
        }
        engineRef.current.loadSave(testSave);
      }
      engineRef.current.setMode('playing');

      setIsPaused(false);
      setShowMap(false);
      setShowInventory(false);
      setShowShadows(false);
      setShowSettings(false);
      setShowPrivateMapModal(false);
      setShowDeveloperStudio(false);
      setActiveShop(null);
      setActiveDialogue(null);
      setShowHomeModal(false);
      setShowShadowEvolution(false);
      setShowPreBossGift(false);
      setBossRewards(null);
      setScreen('playing');
      showSaveToast(`وضع الاختبار الحي (مراجعة #${draft.revision}) — لا يؤثر على الحفظ الفردي`);
    },
    [showSaveToast],
  );

  const handleResume = useCallback(() => {
    setIsPaused(false);
    setShowMap(false);
    setShowInventory(false);
    setShowShadows(false);
    setShowSettings(false);
    setShowPrivateMapModal(false);
    setShowDeveloperStudio(false);
    setActiveShop(null);
    setActiveDialogue(null);
    setShowHomeModal(false);
    setShowShadowEvolution(false);
    setShowPreBossGift(false);
    setBossRewards(null);
    engineRef.current?.setMode('playing');
  }, []);

  const handlePause = useCallback(() => {
    performSave(true);
    setIsPaused(true);
    engineRef.current?.setMode('paused');
  }, [performSave]);

  const handleReturnToMenu = useCallback(() => {
    performSave(true);
    const offlineSession: ActiveWorldSession = { kind: 'offline' };
    activeWorldSessionRef.current = offlineSession;
    setActiveWorldSession(offlineSession);
    engineRef.current?.applyCustomMapData(null);
    setIsPaused(false);
    setShowMap(false);
    setShowInventory(false);
    setShowShadows(false);
    setShowSettings(false);
    setShowPrivateMapModal(false);
    setShowDeveloperStudio(false);
    setActiveShop(null);
    setActiveDialogue(null);
    setShowHomeModal(false);
    setShowShadowEvolution(false);
    setShowPreBossGift(false);
    setBossRewards(null);
    setScreen('menu');
    engineRef.current?.setMode('menu');
  }, [performSave]);

  const handleTeleport = useCallback(
    (landmark: LandmarkInfo) => {
      engineRef.current?.teleportToLandmark(landmark);
      setShowMap(false);
      setShowShadows(false);
      setIsPaused(false);
      setActiveShop(null);
      setActiveDialogue(null);
      setShowHomeModal(false);
      engineRef.current?.setMode('playing');
      performSave(true);
      showSaveToast(`تم الوصول إلى ${landmark.arabicName}`);
    },
    [performSave, showSaveToast],
  );

  const handleTeleportBuilding = useCallback(
    (bm: BuildingMapMarker) => {
      engineRef.current?.teleportToBuilding(bm.id);
      setShowMap(false);
      setShowShadows(false);
      setIsPaused(false);
      setActiveShop(null);
      setActiveDialogue(null);
      setShowHomeModal(false);
      engineRef.current?.setMode('playing');
      performSave(true);
      showSaveToast(`تم الوصول إلى ${bm.nameAr}`);
    },
    [performSave, showSaveToast],
  );

  const handleToggleEquip = useCallback(
    (itemId: string) => {
      engineRef.current?.toggleEquipItem(itemId);
      performSave(true);
    },
    [performSave],
  );

  const handleUseItem = useCallback(
    (itemId: string) => {
      engineRef.current?.useInventoryItem(itemId);
      performSave(true);
    },
    [performSave],
  );

  const handleSellItem = useCallback(
    (itemId: string) => {
      engineRef.current?.sellInventoryItem(itemId);
      performSave(true);
    },
    [performSave],
  );

  const handleResetSave = useCallback(() => {
    clearSaveData();
    setExistingSave(null);
    showSaveToast('تم مسح التقدم المحفوظ');
  }, [showSaveToast]);

  const handleOpenMap = useCallback(() => {
    setShowInventory(false);
    setShowShadows(false);
    setShowMap(true);
    engineRef.current?.setMode('paused');
  }, []);

  const handleOpenInventory = useCallback(() => {
    setShowMap(false);
    setShowShadows(false);
    setShowInventory(true);
    engineRef.current?.setMode('paused');
  }, []);

  const handleOpenShadows = useCallback(() => {
    setShowMap(false);
    setShowInventory(false);
    setShowShadows(true);
    engineRef.current?.setMode('paused');
  }, []);

  const handleQuickSummonShadow = useCallback(() => {
    engineRef.current?.toggleSummonAllShadows();
    performSave(true);
  }, [performSave]);

  const handleOpenSettings = useCallback(() => setShowSettings(true), []);
  const handleInteractWorld = useCallback(() => engineRef.current?.interactWorld(), []);
  const handleExtractShadow = useCallback(() => engineRef.current?.extractNearestShadow(), []);
  const handleExitBuilding = useCallback(() => engineRef.current?.exitCurrentBuilding(), []);
  const handleClaimStarterChest = useCallback(
    (equipImmediately: boolean) => engineRef.current?.claimStarterChest(equipImmediately),
    [],
  );
  const handleTriggerAttack = useCallback(() => engineRef.current?.triggerSwordAttack(), []);
  const handleTriggerSpecial = useCallback(() => engineRef.current?.triggerSpecialAbility(), []);
  const handleTriggerGuardianCombo = useCallback(
    () => engineRef.current?.triggerHoodieAbility(),
    [],
  );
  const handleTriggerDodge = useCallback(() => engineRef.current?.triggerDodge(), []);
  const handleManualSave = useCallback(() => performSave(false), [performSave]);
  const handleSetWarGuardOrder = useCallback(
    (order: GuardOrder) => {
      engineRef.current?.setWarGuardOrder(order);
      performSave(true);
    },
    [performSave],
  );
  const handleTriggerWarAttack = useCallback(() => {
    engineRef.current?.triggerKingdomAttackNow();
    performSave(true);
  }, [performSave]);
  const handleOpenDeveloperStudioPaused = useCallback(() => {
    setShowDeveloperStudio(true);
    engineRef.current?.setMode('paused');
  }, []);
  const handleVirtualMove = useCallback(
    (x: number, y: number) => engineRef.current?.setVirtualMove(x, y),
    [],
  );
  const handleVirtualSprint = useCallback(
    (s: boolean) => engineRef.current?.setVirtualSprint(s),
    [],
  );
  const handleLookDelta = useCallback(
    (dx: number, dy: number) => engineRef.current?.addVirtualLookDelta(dx, dy),
    [],
  );
  const handleTriggerJump = useCallback(() => engineRef.current?.triggerJump(), []);

  const worldModeLabel = useMemo(() => {
    if (activeWorldSession.kind === 'private_map') {
      return `خريطة خاصة · ${activeWorldSession.entry.preview.ownerName} (${activeWorldSession.entry.preview.publishedVersion})`;
    }
    if (activeWorldSession.kind === 'dev_test') {
      return `وضع اختبار التعديلات · مراجعة #${activeWorldSession.draft.revision}`;
    }
    return null;
  }, [activeWorldSession]);

  return (
    <div dir="rtl" className="relative w-full h-full overflow-hidden bg-[#0e0d0b]">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e0d0b]/95 p-6">
          <div className="max-w-md text-center flex flex-col gap-3">
            <h2 className="font-display text-2xl font-bold text-[#f5f0e8]">
              توقف عرض الرسوميات ثلاثية الأبعاد
            </h2>
            <p className="text-sm text-[#b8ae9e]">
              أوقف المتصفح سياق WebGL مؤقتاً. أعد تحميل الصفحة لاستعادة المدينة الخام.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="self-center px-5 py-2.5 bg-[#d4a359] text-[#14110d] font-bold text-sm rounded-lg cursor-pointer"
            >
              إعادة تحميل العالم
            </button>
          </div>
        </div>
      )}

      {screen === 'menu' && (
        <MainMenu
          existingSave={existingSave}
          collabSession={collabSession}
          onContinue={handleContinue}
          onNewGame={handleNewGame}
          onOpenDeveloperStudio={() => setShowDeveloperStudio(true)}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {screen === 'playing' && (
        <>
          <AnimeComboOverlay
            active={hud.isGuardianAnimeComboActive}
            stage={hud.animeComboStage}
            strikeCount={hud.animeComboStrikeCount}
            thunderActive={hud.isGuardianThunderActive}
            impactFrame={hud.impactFrame}
          />

          {!isPaused && <ShadowExtractionOverlay extraction={hud.foundingExtraction} />}

          <GameHUD
            hud={hud}
            settings={settings}
            isPaused={isPaused}
            isMobileMode={isMobileControls}
            discoveredToast={discoveredToast}
            saveFeedback={saveFeedback}
            collectedNotice={collectedNotice}
            floatingDamages={floatingDamages}
            worldModeLabel={worldModeLabel}
            onOpenDeveloperStudio={
              activeWorldSession.kind === 'dev_test' || collabSession
                ? handleOpenDeveloperStudioPaused
                : undefined
            }
            onResume={handleResume}
            onPause={handlePause}
            onOpenMap={handleOpenMap}
            onOpenInventory={handleOpenInventory}
            onOpenShadows={handleOpenShadows}
            onQuickSummonShadow={handleQuickSummonShadow}
            onOpenSettings={handleOpenSettings}
            onInteractWorld={handleInteractWorld}
            onExtractShadow={handleExtractShadow}
            onExitBuilding={handleExitBuilding}
            onClaimStarterChest={handleClaimStarterChest}
            onTriggerAttack={handleTriggerAttack}
            onTriggerSpecial={handleTriggerSpecial}
            onTriggerGuardianCombo={handleTriggerGuardianCombo}
            onTriggerDodge={handleTriggerDodge}
            onManualSave={handleManualSave}
            onReturnToMenu={handleReturnToMenu}
            onSetWarGuardOrder={handleSetWarGuardOrder}
            onTriggerWarAttack={handleTriggerWarAttack}
          />

          {isMobileControls &&
            !isPaused &&
            !hud.bossGateEntering &&
            !hud.foundingExtraction?.active &&
            !showInventory &&
            !showShadows &&
            !showMap &&
            !showSettings &&
            !showPrivateMapModal &&
            !showDeveloperStudio &&
            !activeShop &&
            !activeDialogue &&
            !showHomeModal &&
            !showShadowEvolution &&
            !showWarCommander &&
            !showPreBossGift &&
            !bossRewards && (
              <MobileControls
                hud={hud}
                onMove={handleVirtualMove}
                onSprint={handleVirtualSprint}
                onLookDelta={handleLookDelta}
                onAttack={handleTriggerAttack}
                onSpecial={handleTriggerSpecial}
                onGuardianCombo={handleTriggerGuardianCombo}
                onDodge={handleTriggerDodge}
                onJump={handleTriggerJump}
                onInteract={handleInteractWorld}
                onOpenShadows={handleOpenShadows}
                onQuickSummonShadow={handleQuickSummonShadow}
              />
            )}
        </>
      )}

      {activeShop && (
        <ShopModal
          shopType={activeShop.shopType}
          npcNameAr={activeShop.npcNameAr}
          buildingNameAr={activeShop.buildingNameAr}
          coins={hud.coins}
          hp={hud.hp}
          maxHp={hud.maxHp}
          inventory={hud.inventory}
          equipped={hud.equipped}
          missions={engineRef.current?.getCityMissions() ?? []}
          onBuyItem={(itemId, consumeImmediately) =>
            engineRef.current?.buyShopItem(itemId, consumeImmediately)
          }
          onToggleEquip={handleToggleEquip}
          onUpgradeItem={(itemId) => engineRef.current?.upgradeEquipmentItem(itemId)}
          onClaimMission={(missionId) => engineRef.current?.claimMissionReward(missionId)}
          onClose={() => {
            setActiveShop(null);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {activeDialogue && (
        <NpcDialogueModal
          dialogue={activeDialogue}
          onOpenShop={(shopType, npcNameAr, buildingNameAr) => {
            const block = engineRef.current?.isShopBlocked(shopType);
            if (block?.blocked) {
              setActiveDialogue(null);
              showSaveToast(`هذا المتجر مغلق بسبب احتلال حي ${block.districtAr}! حرّر الحي أولاً`);
              if (screen === 'playing' && !isPaused) {
                engineRef.current?.setMode('playing');
              }
              return;
            }
            setActiveDialogue(null);
            setActiveShop({ shopType, npcNameAr, buildingNameAr });
          }}
          onClose={() => {
            setActiveDialogue(null);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {showHomeModal && (
        <PlayerHomeModal
          hp={hud.hp}
          maxHp={hud.maxHp}
          stamina={hud.stamina}
          onRest={() => engineRef.current?.restAtHome()}
          onOpenWardrobe={() => {
            setShowHomeModal(false);
            setShowInventory(true);
            engineRef.current?.setMode('paused');
          }}
          onSaveProgress={() => performSave(false)}
          onClose={() => {
            setShowHomeModal(false);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {showInventory && (
        <InventoryModal
          inventory={hud.inventory}
          equipped={hud.equipped}
          coins={hud.coins}
          hp={hud.hp}
          maxHp={hud.maxHp}
          level={hud.level}
          xp={hud.xp}
          xpToNextLevel={hud.xpToNextLevel}
          onToggleEquip={handleToggleEquip}
          onUseItem={handleUseItem}
          onSellItem={handleSellItem}
          onClose={() => {
            setShowInventory(false);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {showShadowEvolution && (
        <ShadowEvolutionModal
          shadows={hud.shadows}
          shadowShards={hud.shadowShards}
          onUpgradeToS={(shadowId) => {
            const res = engineRef.current?.upgradeShadowToSWithShards(shadowId) ?? {
              ok: false,
              messageAr: 'المحرك غير جاهز بعد',
            };
            if (res.ok) performSave(true);
            return res;
          }}
          onMergeShadows={(primaryId, secondaryId) => {
            const res = engineRef.current?.mergeShadowsWithShards(primaryId, secondaryId) ?? {
              ok: false,
              messageAr: 'المحرك غير جاهز بعد',
            };
            if (res.ok) performSave(true);
            return res;
          }}
          onClose={() => {
            setShowShadowEvolution(false);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {showWarCommander && hud.kingdomWar && engineRef.current && (
        <WarCommanderModal
          war={hud.kingdomWar}
          coins={hud.coins}
          shadowShards={hud.shadowShards}
          upgradeInfo={engineRef.current.getWarCommanderUpgradeInfo()}
          onSummonCommander={() => {
            const res = engineRef.current?.summonWarCommander() ?? {
              ok: false,
              messageAr: 'المحرك غير جاهز بعد',
            };
            if (res.ok) performSave(true);
            return res;
          }}
          onUpgradeCommander={(mode) => {
            const res = engineRef.current?.upgradeWarCommander(mode) ?? {
              ok: false,
              messageAr: 'المحرك غير جاهز بعد',
            };
            if (res.ok) performSave(true);
            return res;
          }}
          onSetGuardOrder={(order) => {
            engineRef.current?.setWarGuardOrder(order);
            performSave(true);
          }}
          onTriggerAttackNow={handleTriggerWarAttack}
          onClose={() => {
            setShowWarCommander(false);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {showShadows && (
        <ShadowsModal
          shadows={hud.shadows}
          summonedShadowIds={hud.summonedShadowIds}
          equippedShadowId={hud.equippedShadowId}
          coins={hud.coins}
          shadowShards={hud.shadowShards}
          onToggleSummon={(shadowId) => {
            const startedSummon = engineRef.current?.toggleSummonShadow(shadowId);
            performSave(true);
            if (startedSummon) {
              setShowShadows(false);
              setIsPaused(false);
              engineRef.current?.setMode('playing');
            }
          }}
          onEquipShadow={(shadowId) => {
            engineRef.current?.equipShadow(shadowId);
            performSave(true);
          }}
          onUpgradeShadow={(shadowId) => {
            engineRef.current?.upgradeShadow(shadowId);
            performSave(true);
          }}
          onClose={() => {
            setShowShadows(false);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {showPreBossGift && (
        <PreBossGiftModal
          onClaim={(equipImmediately) => {
            engineRef.current?.claimPreBossChest(equipImmediately);
            setShowPreBossGift(false);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
          onClose={() => {
            setShowPreBossGift(false);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {bossRewards && (
        <BossRewardModal
          rewards={bossRewards}
          onOpenInventory={() => {
            setBossRewards(null);
            setShowInventory(true);
            engineRef.current?.setMode('paused');
          }}
          onClose={() => {
            setBossRewards(null);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {showMap && (
        <CityMapModal
          hud={hud}
          onTeleport={handleTeleport}
          onTeleportBuilding={handleTeleportBuilding}
          onClose={() => {
            setShowMap(false);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          hasSave={Boolean(existingSave)}
          onResetSave={handleResetSave}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showPrivateMapModal && (
        <PrivateMapModal
          onEnterPrivateMap={(session) => {
            void handleEnterPrivateMap(session);
          }}
          onClose={() => {
            setShowPrivateMapModal(false);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}

      {showDeveloperStudio && (
        <DeveloperStudioModal
          session={collabSession}
          onSessionChange={setCollabSession}
          onTestDraftMap={handleTestDraftMap}
          onGetPlayerCoords={() => engineRef.current?.getPlayerCoordinates() ?? null}
          onClose={() => {
            setShowDeveloperStudio(false);
            if (screen === 'playing' && !isPaused) {
              engineRef.current?.setMode('playing');
            }
          }}
        />
      )}
    </div>
  );
}
