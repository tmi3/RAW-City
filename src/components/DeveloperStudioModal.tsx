import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArchiveRestore,
  Building2,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Crosshair,
  Download,
  FileCheck2,
  GitBranch,
  GitCommitHorizontal,
  History,
  KeyRound,
  Lock,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Save,
  Shield,
  ShieldAlert,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  acceptDeveloperInvite,
  ApiError,
  bootstrapOwnerAccount,
  createManualBackup,
  deleteAccessCode,
  exportRepoBundle,
  fetchCollabWorkspace,
  fetchProjectOverview,
  generateAccessCode,
  importRepoBundle,
  inviteDeveloper,
  loginCollabAccount,
  publishMapVersion,
  pullFromGithub,
  pushToGithub,
  removeDeveloper,
  restoreBackupVersion,
  reviewProposal,
  saveDraftPatch,
  saveGithubConfig,
  submitProposal,
  updateAccessCode,
  updateDeveloperPermissions,
  updateProjectSettings,
} from '../systems/collabApi';
import type {
  CollabSessionInfo,
  CollabWorkspaceResponse,
  ConflictItem,
  CustomAssetKind,
  CustomAssetSpec,
  CustomBuildingSpec,
  CustomBuildingStyle,
  CustomEnemySpec,
  CustomMapData,
  CustomNpcSpec,
  CustomQuestObjectiveType,
  CustomQuestSpec,
  DeveloperPermissions,
  GitHubCommitSummary,
  MapDraftPatch,
  ProjectOverviewResponse,
} from '../types/collab';
import type { ShopType, TimeOfDay } from '../types/game';

interface DeveloperStudioModalProps {
  session: CollabSessionInfo | null;
  onSessionChange: (next: CollabSessionInfo | null) => void;
  onTestDraftMap: (draft: CustomMapData) => void;
  onGetPlayerCoords?: () => { x: number; y: number; z: number; yaw: number } | null;
  onClose: () => void;
}

type StudioTab = 'editor' | 'proposals' | 'access' | 'team' | 'sync';
type EditorSection = 'env' | 'buildings' | 'npcs' | 'enemies' | 'quests' | 'assets';

const DEFAULT_PERMS: DeveloperPermissions = {
  canEditCity: true,
  canEditBuildingsAndShops: true,
  canEditNpcsAndEnemies: true,
  canEditQuestsAndAssets: true,
  canTestPlay: true,
  canSubmitProposals: true,
  canSyncGithub: true,
};

const PERM_LABELS_AR: Array<{ key: keyof DeveloperPermissions; label: string }> = [
  { key: 'canEditCity', label: 'تعديل المدينة والبيئة' },
  { key: 'canEditBuildingsAndShops', label: 'إضافة وتعديل المباني والمتاجر' },
  { key: 'canEditNpcsAndEnemies', label: 'إضافة وتعديل الشخصيات والأعداء' },
  { key: 'canEditQuestsAndAssets', label: 'إدارة المهمات وعناصر البيئة' },
  { key: 'canTestPlay', label: 'اختبار التعديلات داخل اللعبة 3D' },
  { key: 'canSubmitProposals', label: 'إرسال مقترحات لموافقة المالك' },
  { key: 'canSyncGithub', label: 'المزامنة مع مستودع GitHub' },
];

export const DeveloperStudioModal: React.FC<DeveloperStudioModalProps> = ({
  session,
  onSessionChange,
  onTestDraftMap,
  onGetPlayerCoords,
  onClose,
}) => {
  const [overview, setOverview] = useState<ProjectOverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'bootstrap' | 'invite'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authEnvPasscode, setAuthEnvPasscode] = useState('');
  const [authInviteCode, setAuthInviteCode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [workspace, setWorkspace] = useState<CollabWorkspaceResponse | null>(null);
  const [draft, setDraft] = useState<CustomMapData | null>(null);
  const [dirtyIds, setDirtyIds] = useState<{
    env: boolean;
    buildingsUpserted: Set<string>;
    buildingsRemoved: Set<string>;
    npcsUpserted: Set<string>;
    npcsRemoved: Set<string>;
    enemiesUpserted: Set<string>;
    enemiesRemoved: Set<string>;
    questsUpserted: Set<string>;
    questsRemoved: Set<string>;
    assetsUpserted: Set<string>;
    assetsRemoved: Set<string>;
  }>({
    env: false,
    buildingsUpserted: new Set(),
    buildingsRemoved: new Set(),
    npcsUpserted: new Set(),
    npcsRemoved: new Set(),
    enemiesUpserted: new Set(),
    enemiesRemoved: new Set(),
    questsUpserted: new Set(),
    questsRemoved: new Set(),
    assetsUpserted: new Set(),
    assetsRemoved: new Set(),
  });

  const [activeTab, setActiveTab] = useState<StudioTab>('editor');
  const [editorSection, setEditorSection] = useState<EditorSection>('buildings');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Conflict state
  const [pendingConflicts, setPendingConflicts] = useState<{
    mode: 'draft' | 'proposal';
    proposalId?: string;
    conflicts: ConflictItem[];
    resolutions: Record<string, 'keep_theirs' | 'keep_mine'>;
  } | null>(null);

  // Proposal form
  const [proposalTitle, setProposalTitle] = useState('');
  const [proposalSummary, setProposalSummary] = useState('');

  // Access code form
  const [newCodeLabel, setNewCodeLabel] = useState('');
  const [newCodeHours, setNewCodeHours] = useState<string>('72');
  const [newCodeMaxUses, setNewCodeMaxUses] = useState<string>('');
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Invite form
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePerms, setInvitePerms] = useState<DeveloperPermissions>({ ...DEFAULT_PERMS });

  // Project settings form
  const [projNameInput, setProjNameInput] = useState('');
  const [projDescInput, setProjDescInput] = useState('');
  const [projPrivateEnabled, setProjPrivateEnabled] = useState(true);

  // GitHub & Backups form
  const [ghOwner, setGhOwner] = useState('');
  const [ghRepo, setGhRepo] = useState('');
  const [ghBranch, setGhBranch] = useState('main');
  const [ghPath, setGhPath] = useState('raw-city-map.json');
  const [ghPat, setGhPat] = useState(''); // Memory-only, never stored in localStorage
  const [ghCommitMsg, setGhCommitMsg] = useState('');
  const [ghCommits, setGhCommits] = useState<GitHubCommitSummary[]>([]);
  const [ghRemoteSha, setGhRemoteSha] = useState<string | null>(null);
  const [ghRemoteMap, setGhRemoteMap] = useState<CustomMapData | null>(null);
  const [backupSummary, setBackupSummary] = useState('');

  // Quick Entity Builders
  const [bName, setBName] = useState('متجر الحرير الجديد');
  const [bKind, setBKind] = useState<'shop' | 'landmark' | 'house'>('shop');
  const [bShopType, setBShopType] = useState<ShopType>('market');
  const [bStyle, setBStyle] = useState<CustomBuildingStyle>('damascus_ablaq');
  const [bX, setBX] = useState('8');
  const [bY, setBY] = useState('0');
  const [bZ, setBZ] = useState('22');
  const [bColor, setBColor] = useState('#d8cab2');
  const [bNpcName, setBNpcName] = useState('التاجر نبيل');

  const [nName, setNName] = useState('راوي الحكايات');
  const [nRole, setNRole] = useState('حكواتي ساحة الياسمين');
  const [nX, setNX] = useState('-4');
  const [nY, setNY] = useState('0');
  const [nZ, setNZ] = useState('18');
  const [nHeadwear, setNHeadwear] = useState<'hair' | 'keffiyeh' | 'hijab' | 'cap'>('keffiyeh');
  const [nGreeting, setNGreeting] = useState('أهلاً بك في المدينة الخام المحدّثة!');

  const [eName, setEName] = useState('حارس القلعة المتمرد');
  const [eRole, setERole] = useState('مقاتل خصم');
  const [eX, setEX] = useState('-14');
  const [eY, setEY] = useState('0');
  const [eZ, setEZ] = useState('-8');
  const [eHp, setEHp] = useState('140');
  const [eDmg, setEDmg] = useState('15');
  const [eCoins, setECoins] = useState('75');

  const [qTitle, setQTitle] = useState('جولة في السوق الجديد');
  const [qDesc, setQDesc] = useState('توجّه إلى الساحة الشمالية واكسب مكافأة المشروع المشترك.');
  const [qType, setQType] = useState<CustomQuestObjectiveType>('visit_coord');
  const [qTargetVal, setQTargetVal] = useState('6');
  const [qTargetX, setQTargetX] = useState('0');
  const [qTargetZ, setQTargetZ] = useState('-20');
  const [qCoins, setQCoins] = useState('120');
  const [qXp, setQXp] = useState('80');

  const [aName, setAName] = useState('قوس حجري أثري');
  const [aKind, setAKind] = useState<CustomAssetKind>('stone_arch');
  const [aX, setAX] = useState('4');
  const [aY, setAY] = useState('0');
  const [aZ, setAZ] = useState('10');
  const [aScale, setAScale] = useState('1');

  const resetDirtyTracker = useCallback(() => {
    setDirtyIds({
      env: false,
      buildingsUpserted: new Set(),
      buildingsRemoved: new Set(),
      npcsUpserted: new Set(),
      npcsRemoved: new Set(),
      enemiesUpserted: new Set(),
      enemiesRemoved: new Set(),
      questsUpserted: new Set(),
      questsRemoved: new Set(),
      assetsUpserted: new Set(),
      assetsRemoved: new Set(),
    });
  }, []);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const ov = await fetchProjectOverview();
      setOverview(ov);
      if (!ov.hasOwner) {
        setAuthMode('bootstrap');
      }
    } catch (err) {
      setOverviewError(
        err instanceof Error
          ? err.message
          : 'تعذر التحقق من إعدادات الخادم. يرجى إعادة المحاولة.',
      );
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadWorkspace = useCallback(
    async (tok: string) => {
      setBusy(true);
      setErrorMsg(null);
      try {
        const ws = await fetchCollabWorkspace(tok);
        setWorkspace(ws);
        setDraft(structuredClone(ws.workingDraft));
        resetDirtyTracker();
        setProjNameInput(ws.projectSettings.projectNameAr);
        setProjDescInput(ws.projectSettings.descriptionAr);
        setProjPrivateEnabled(ws.projectSettings.privateMapEnabled);
        setGhOwner(ws.github.repoOwner);
        setGhRepo(ws.github.repoName);
        setGhBranch(ws.github.branch || 'main');
        setGhPath(ws.github.mapFilePath || 'raw-city-map.json');
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          onSessionChange(null);
        }
        setErrorMsg(err instanceof Error ? err.message : 'تعذر تحميل مساحة العمل');
      } finally {
        setBusy(false);
      }
    },
    [onSessionChange, resetDirtyTracker],
  );

  useEffect(() => {
    if (!session) {
      loadOverview();
    } else {
      loadWorkspace(session.token);
    }
  }, [session, loadOverview, loadWorkspace]);

  const notify = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
  };

  const fail = (err: unknown) => {
    setStatusMsg(null);
    setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ غير متوقع');
  };

  const handleCopy = (txt: string) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedText(txt);
    window.setTimeout(() => setCopiedText(null), 1800);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (authMode === 'bootstrap') {
      if (!overview) {
        setAuthError(
          overviewError ?? 'جاري التحقق من إعدادات الخادم، يرجى الانتظار أو إعادة المحاولة.',
        );
        return;
      }
      if (overview.envOwnerPasscodeConfigured && !authEnvPasscode.trim()) {
        setAuthError('يرجى إدخال رمز المالك المعيّن في الخادم (OWNER_ACCESS_KEY)');
        return;
      }
    }
    setAuthLoading(true);
    try {
      let res: CollabSessionInfo;
      if (authMode === 'bootstrap') {
        res = await bootstrapOwnerAccount({
          name: authName,
          email: authEmail,
          password: authPassword,
          envPasscode: authEnvPasscode.trim() || undefined,
        });
      } else if (authMode === 'invite') {
        res = await acceptDeveloperInvite({
          inviteCode: authInviteCode,
          name: authName || undefined,
          password: authPassword,
        });
      } else {
        res = await loginCollabAccount({
          email: authEmail,
          password: authPassword,
          envPasscode: authEnvPasscode || undefined,
        });
      }
      onSessionChange(res);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول');
    } finally {
      setAuthLoading(false);
    }
  };

  const buildPatchFromDirty = useMemo((): MapDraftPatch | null => {
    if (!draft) return null;
    return {
      environment: dirtyIds.env ? draft.environment : undefined,
      buildingsUpserted: draft.buildings.filter((b) => dirtyIds.buildingsUpserted.has(b.id)),
      buildingsRemovedIds: Array.from(dirtyIds.buildingsRemoved),
      npcsUpserted: draft.npcs.filter((n) => dirtyIds.npcsUpserted.has(n.id)),
      npcsRemovedIds: Array.from(dirtyIds.npcsRemoved),
      enemiesUpserted: draft.enemies.filter((e) => dirtyIds.enemiesUpserted.has(e.id)),
      enemiesRemovedIds: Array.from(dirtyIds.enemiesRemoved),
      questsUpserted: draft.quests.filter((q) => dirtyIds.questsUpserted.has(q.id)),
      questsRemovedIds: Array.from(dirtyIds.questsRemoved),
      assetsUpserted: draft.assets.filter((a) => dirtyIds.assetsUpserted.has(a.id)),
      assetsRemovedIds: Array.from(dirtyIds.assetsRemoved),
    };
  }, [draft, dirtyIds]);

  const hasUnsavedChanges =
    dirtyIds.env ||
    dirtyIds.buildingsUpserted.size > 0 ||
    dirtyIds.buildingsRemoved.size > 0 ||
    dirtyIds.npcsUpserted.size > 0 ||
    dirtyIds.npcsRemoved.size > 0 ||
    dirtyIds.enemiesUpserted.size > 0 ||
    dirtyIds.enemiesRemoved.size > 0 ||
    dirtyIds.questsUpserted.size > 0 ||
    dirtyIds.questsRemoved.size > 0 ||
    dirtyIds.assetsUpserted.size > 0 ||
    dirtyIds.assetsRemoved.size > 0;

  const pickPlayerCoordsInto = (target: 'building' | 'npc' | 'enemy' | 'quest' | 'asset') => {
    const c = onGetPlayerCoords?.();
    if (!c) {
      notify('أدخِل المدينة أولاً لاستخدام الالتقاط المباشر، أو أدخل الإحداثيات يدوياً.');
      return;
    }
    if (target === 'building') {
      setBX(String(c.x));
      setBY(String(c.y));
      setBZ(String(c.z));
    } else if (target === 'npc') {
      setNX(String(c.x));
      setNY(String(c.y));
      setNZ(String(c.z));
    } else if (target === 'enemy') {
      setEX(String(c.x));
      setEY(String(c.y));
      setEZ(String(c.z));
    } else if (target === 'quest') {
      setQTargetX(String(c.x));
      setQTargetZ(String(c.z));
    } else {
      setAX(String(c.x));
      setAY(String(c.y));
      setAZ(String(c.z));
    }
    notify(`تم التقاط موقعك الحالي (${c.x}, ${c.y}, ${c.z})`);
  };

  const handleSaveDraft = async (resolutions?: Record<string, 'keep_theirs' | 'keep_mine'>) => {
    if (!session || !draft || !buildPatchFromDirty) return;
    setBusy(true);
    try {
      const res = await saveDraftPatch(session.token, {
        patch: buildPatchFromDirty,
        baseRevision: draft.revision,
        resolutions,
      });
      setPendingConflicts(null);
      setDraft(res.workingDraft);
      resetDirtyTracker();
      await loadWorkspace(session.token);
      notify(`تم حفظ المسودة المشتركة بنجاح (${res.summary})`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.conflicts) {
        const defaultRes: Record<string, 'keep_theirs' | 'keep_mine'> = {};
        err.conflicts.forEach((c) => {
          defaultRes[c.entityId] = 'keep_theirs';
        });
        setPendingConflicts({
          mode: 'draft',
          conflicts: err.conflicts,
          resolutions: defaultRes,
        });
      } else {
        fail(err);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitProposal = async () => {
    if (!session || !draft || !workspace) return;
    setBusy(true);
    try {
      const patchToSend: MapDraftPatch = hasUnsavedChanges && buildPatchFromDirty
        ? buildPatchFromDirty
        : {
            environment: draft.environment,
            buildingsUpserted: draft.buildings,
            buildingsRemovedIds: workspace.publishedMap.buildings
              .filter((pb) => !draft.buildings.some((db) => db.id === pb.id))
              .map((pb) => pb.id),
            npcsUpserted: draft.npcs,
            npcsRemovedIds: workspace.publishedMap.npcs
              .filter((pn) => !draft.npcs.some((dn) => dn.id === pn.id))
              .map((pn) => pn.id),
            enemiesUpserted: draft.enemies,
            enemiesRemovedIds: workspace.publishedMap.enemies
              .filter((pe) => !draft.enemies.some((de) => de.id === pe.id))
              .map((pe) => pe.id),
            questsUpserted: draft.quests,
            questsRemovedIds: workspace.publishedMap.quests
              .filter((pq) => !draft.quests.some((dq) => dq.id === pq.id))
              .map((pq) => pq.id),
            assetsUpserted: draft.assets,
            assetsRemovedIds: workspace.publishedMap.assets
              .filter((pa) => !draft.assets.some((da) => da.id === pa.id))
              .map((pa) => pa.id),
          };
      await submitProposal(session.token, {
        title: proposalTitle.trim() || `تعديلات ${session.user.name}`,
        summary: proposalSummary.trim(),
        patch: patchToSend,
        baseRevision: workspace.publishedMap.revision,
      });
      setProposalTitle('');
      setProposalSummary('');
      await loadWorkspace(session.token);
      setActiveTab('proposals');
      notify('تم إرسال المقترح بنجاح لمراجعة واعتماد المالك');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const handlePublishDirect = async () => {
    if (!session) return;
    if (hasUnsavedChanges) {
      await handleSaveDraft();
    }
    setBusy(true);
    try {
      await publishMapVersion(session.token, {
        summary: `نشر التعديلات المعتمدة بواسطة ${session.user.name}`,
      });
      await loadWorkspace(session.token);
      notify('تم نشر الإصدار الجديد من الخريطة الخاصة لجميع المدعوين');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const handleReviewProposal = async (
    proposalId: string,
    decision: 'approve' | 'reject',
    resolutions?: Record<string, 'keep_theirs' | 'keep_mine'>,
  ) => {
    if (!session) return;
    setBusy(true);
    try {
      await reviewProposal(session.token, proposalId, { decision, resolutions });
      setPendingConflicts(null);
      await loadWorkspace(session.token);
      notify(
        decision === 'approve'
          ? 'تم اعتماد المقترح ونشره في الخريطة الخاصة!'
          : 'تم رفض المقترح.',
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.conflicts) {
        const defaultRes: Record<string, 'keep_theirs' | 'keep_mine'> = {};
        err.conflicts.forEach((c) => {
          defaultRes[c.entityId] = 'keep_theirs';
        });
        setPendingConflicts({
          mode: 'proposal',
          proposalId,
          conflicts: err.conflicts,
          resolutions: defaultRes,
        });
      } else {
        fail(err);
      }
    } finally {
      setBusy(false);
    }
  };

  // =========================================================================
  // UNAUTHENTICATED VIEW (OWNER CLAIM / LOGIN / DEVELOPER INVITE)
  // =========================================================================
  if (!session) {
    return (
      <div
        dir="rtl"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b0a08]/90"
      >
        <div className="w-full max-w-lg bg-[#161310] border border-[#f5f0e8]/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 bg-[#12100d] border-b border-[#f5f0e8]/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#241e17] border border-[#d4a359]/40 flex items-center justify-center">
                <Code2 className="w-5 h-5 text-[#d4a359]" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#f5f0e8]">
                  بوابة المالك والمطورين
                </h2>
                <p className="text-xs text-[#9e9484]">
                  إدارة الخرائط الخاصة، الصلاحيات، والعمل المشترك على RAW CITY
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="إغلاق"
              className="p-1.5 text-[#a89e8e] hover:text-[#f5f0e8] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 flex flex-col gap-4 max-h-[82vh] overflow-y-auto">
            {overviewLoading && !overview && (
              <div className="p-3 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-xs text-[#b8ae9e]">
                جاري التحقق من حالة الخادم...
              </div>
            )}

            {overviewError && !overview && (
              <div className="p-3 rounded-xl bg-[#2a1513] border border-[#e05244]/40 flex items-center justify-between gap-2 text-xs text-[#ff9f94]">
                <span>{overviewError}</span>
                <button
                  type="button"
                  onClick={() => {
                    void loadOverview();
                  }}
                  className="px-2.5 py-1 rounded bg-[#1a1110] border border-[#ff9f94]/35 text-[#ffd5d0] hover:bg-[#261715] cursor-pointer shrink-0"
                >
                  إعادة المحاولة
                </button>
              </div>
            )}

            {overview && (
              <div className="p-3.5 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex items-center justify-between text-xs">
                <div className="flex flex-col gap-0.5">
                  <span className="font-bold text-[#f5f0e8]">{overview.projectNameAr}</span>
                  <span className="text-[#9e9484]">
                    {overview.hasOwner
                      ? `المالك الحالي: ${overview.ownerName}`
                      : 'لم يتم تأسيس حساب المالك الأول بعد'}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded bg-[#241e17] border border-[#d4a359]/30 font-mono-tabular text-[#e8be74]">
                  v{overview.publishedVersion}
                </span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#100e0c] rounded-lg border border-[#f5f0e8]/10">
              {(!overview || !overview.hasOwner) && (
                <button
                  type="button"
                  onClick={() => setAuthMode('bootstrap')}
                  className={`py-2 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                    authMode === 'bootstrap'
                      ? 'bg-[#d4a359] text-[#14110d]'
                      : 'text-[#b8ae9e] hover:text-[#f5f0e8]'
                  }`}
                >
                  تأسيس المالك
                </button>
              )}
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`py-2 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-[#d4a359] text-[#14110d]'
                    : 'text-[#b8ae9e] hover:text-[#f5f0e8]'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('invite')}
                className={`py-2 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  authMode === 'invite'
                    ? 'bg-[#d4a359] text-[#14110d]'
                    : 'text-[#b8ae9e] hover:text-[#f5f0e8]'
                }`}
              >
                دعوة مطور
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="flex flex-col gap-3">
              {(authMode === 'bootstrap' || authMode === 'invite') && (
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[#c5bba9]">الاسم المعروض</label>
                  <input
                    type="text"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder={authMode === 'bootstrap' ? 'اسم مالك المشروع' : 'اسم المطور'}
                    required={authMode === 'bootstrap'}
                    className="px-3.5 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 focus:border-[#d4a359] rounded-lg text-sm text-[#f5f0e8] outline-none"
                  />
                </div>
              )}

              {authMode === 'invite' && (
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[#c5bba9]">كود دعوة المطور (من المالك)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={authInviteCode}
                    onChange={(e) => setAuthInviteCode(e.target.value.toUpperCase())}
                    placeholder="DEV-XXXXXXXX"
                    required
                    className="px-3.5 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 focus:border-[#d4a359] rounded-lg text-sm font-mono-tabular text-[#f5f0e8] outline-none"
                  />
                </div>
              )}

              {(authMode === 'bootstrap' || authMode === 'login') && (
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[#c5bba9]">البريد الإلكتروني</label>
                  <input
                    type="email"
                    dir="ltr"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="owner@example.com"
                    required={authMode === 'bootstrap' || !authEnvPasscode}
                    className="px-3.5 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 focus:border-[#d4a359] rounded-lg text-sm text-[#f5f0e8] outline-none"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label className="text-xs text-[#c5bba9]">كلمة المرور (6 أحرف فأكثر)</label>
                <input
                  type="password"
                  dir="ltr"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  required={authMode !== 'login' || !authEnvPasscode}
                  minLength={6}
                  className="px-3.5 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 focus:border-[#d4a359] rounded-lg text-sm text-[#f5f0e8] outline-none"
                />
              </div>

              {overview?.envOwnerPasscodeConfigured && authMode !== 'invite' && (
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-[#d4a359]">
                    رمز المالك في الخادم (OWNER_ACCESS_KEY)
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    value={authEnvPasscode}
                    onChange={(e) => setAuthEnvPasscode(e.target.value)}
                    required={authMode === 'bootstrap'}
                    placeholder="مطلوب عند تفعيله في الخادم"
                    className="px-3.5 py-2 bg-[#0e0d0b] border border-[#d4a359]/35 focus:border-[#d4a359] rounded-lg text-sm text-[#f5f0e8] outline-none"
                  />
                </div>
              )}

              {authError && (
                <div className="p-3 rounded-lg bg-[#2a1513] border border-[#e05244]/40 text-xs text-[#ff9f94]">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={
                  authLoading || (authMode === 'bootstrap' && (overviewLoading || !overview))
                }
                className="mt-1 py-3 bg-[#d4a359] hover:bg-[#dfb26c] disabled:opacity-50 text-[#14110d] font-bold text-sm rounded-xl transition-colors cursor-pointer"
              >
                {authLoading
                  ? 'جاري التحقق...'
                  : authMode === 'bootstrap'
                    ? 'إنشاء حساب المالك الأول وتأمينه'
                    : authMode === 'invite'
                      ? 'تفعيل حساب المطور والدخول'
                      : 'دخول استوديو التطوير'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // AUTHENTICATED OWNER / DEVELOPER STUDIO
  // =========================================================================
  const isOwner = session.user.role === 'OWNER';
  const perms = session.user.permissions;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-[#0b0a08]/92"
    >
      <div className="w-full max-w-6xl bg-[#161310] border border-[#f5f0e8]/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col h-[93vh] max-h-[860px]">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-[#12100d] border-b border-[#f5f0e8]/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#241e17] border border-[#d4a359]/40 flex items-center justify-center">
              <Code2 className="w-5 h-5 text-[#d4a359]" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold text-[#f5f0e8]">
                  استوديو تطوير المدينة الخام
                </h2>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                    isOwner
                      ? 'bg-[#d4a359]/20 text-[#e8be74] border border-[#d4a359]/40'
                      : 'bg-[#69c6e8]/15 text-[#7ed7f5] border border-[#69c6e8]/35'
                  }`}
                >
                  {isOwner ? 'OWNER · المالك' : 'DEVELOPER · مطور'}
                </span>
              </div>
              <span className="text-xs text-[#9e9484]">
                {session.user.name} · المنشور v{workspace?.publishedMap.version ?? '1.0.0'} (rev{' '}
                {workspace?.publishedMap.revision ?? 1}) · المسودة rev{' '}
                {draft?.revision ?? 1}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {draft && (isOwner || perms.canTestPlay) && (
              <button
                type="button"
                onClick={() => onTestDraftMap(draft)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-[#233227] hover:bg-[#2d4233] border border-[#6bd498]/40 text-[#87ebb0] text-xs font-bold rounded-lg cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>اختبار التعديلات 3D</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSessionChange(null)}
              className="flex items-center gap-1.5 px-3 py-2 bg-[#1c1814] hover:bg-[#26201a] border border-[#f5f0e8]/15 text-[#d5ccbe] text-xs rounded-lg cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل خروج</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الاستوديو"
              className="p-1.5 text-[#a89e8e] hover:text-[#f5f0e8] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-6 py-2.5 bg-[#13110e] border-b border-[#f5f0e8]/10">
          {(
            [
              { id: 'editor', label: 'محرر المدينة والبيئة', icon: Building2 },
              {
                id: 'proposals',
                label: `المقترحات (${workspace?.proposals.filter((p) => p.status === 'pending' || p.status === 'conflict').length ?? 0})`,
                icon: FileCheck2,
              },
              { id: 'access', label: 'أكواد الخريطة الخاصة', icon: KeyRound },
              { id: 'team', label: 'المطورون والصلاحيات', icon: Users },
              { id: 'sync', label: 'GitHub والنسخ الاحتياطي', icon: GitBranch },
            ] as Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#d4a359] text-[#14110d]'
                    : 'text-[#b8ae9e] hover:text-[#f5f0e8] hover:bg-[#1d1915]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Feedback / Error / Conflict Banner */}
        {(statusMsg || errorMsg || pendingConflicts) && (
          <div className="px-6 pt-3 flex flex-col gap-2">
            {statusMsg && (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#17261c] border border-[#6bd498]/35 text-xs text-[#8be6b0]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}
            {errorMsg && (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2a1513] border border-[#e05244]/40 text-xs text-[#ff9f94]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {pendingConflicts && (
              <div className="p-4 rounded-xl bg-[#261c11] border border-[#f0b85b]/50 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#ffd27d] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    تعارض تعديلات! اختر النسخة المعتمدة لكل عنصر قبل المتابعة:
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingConflicts(null)}
                    className="text-xs text-[#b8ae9e] hover:text-[#f5f0e8] cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
                <div className="flex flex-col gap-2 max-h-36 overflow-y-auto">
                  {pendingConflicts.conflicts.map((c) => (
                    <div
                      key={c.entityId}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#15120e] border border-[#f5f0e8]/10 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#f5f0e8]">{c.entityName}</div>
                        <div className="text-[11px] text-[#b8ae9e]">{c.fieldSummary}</div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConflicts({
                              ...pendingConflicts,
                              resolutions: {
                                ...pendingConflicts.resolutions,
                                [c.entityId]: 'keep_theirs',
                              },
                            })
                          }
                          className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                            pendingConflicts.resolutions[c.entityId] === 'keep_theirs'
                              ? 'bg-[#69c6e8] text-[#111]'
                              : 'bg-[#221d17] text-[#b8ae9e]'
                          }`}
                        >
                          نسخة {c.theirsUpdatedBy}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingConflicts({
                              ...pendingConflicts,
                              resolutions: {
                                ...pendingConflicts.resolutions,
                                [c.entityId]: 'keep_mine',
                              },
                            })
                          }
                          className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                            pendingConflicts.resolutions[c.entityId] === 'keep_mine'
                              ? 'bg-[#d4a359] text-[#111]'
                              : 'bg-[#221d17] text-[#b8ae9e]'
                          }`}
                        >
                          تعديلي الحالي
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (pendingConflicts.mode === 'draft') {
                      handleSaveDraft(pendingConflicts.resolutions);
                    } else if (pendingConflicts.proposalId) {
                      handleReviewProposal(
                        pendingConflicts.proposalId,
                        'approve',
                        pendingConflicts.resolutions,
                      );
                    }
                  }}
                  className="self-start px-4 py-2 bg-[#d4a359] text-[#14110d] font-bold text-xs rounded-lg cursor-pointer"
                >
                  تطبيق قرار التعارض والمتابعة
                </button>
              </div>
            )}
          </div>
        )}

        {/* Main Tab Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* ==================== TAB 1: CITY EDITOR ==================== */}
          {activeTab === 'editor' && draft && workspace && (
            <div className="flex flex-col gap-5">
              {/* Action bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'buildings', label: `المباني والمتاجر (${draft.buildings.length})` },
                      { id: 'npcs', label: `الشخصيات (${draft.npcs.length})` },
                      { id: 'enemies', label: `الأعداء (${draft.enemies.length})` },
                      { id: 'quests', label: `المهمات (${draft.quests.length})` },
                      { id: 'assets', label: `عناصر البيئة (${draft.assets.length})` },
                      { id: 'env', label: 'الوقت والبيئة' },
                    ] as Array<{ id: EditorSection; label: string }>
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setEditorSection(s.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        editorSection === s.id
                          ? 'bg-[#28221a] text-[#e8be74] border border-[#d4a359]/45'
                          : 'bg-[#191612] text-[#b8ae9e] border border-[#f5f0e8]/10'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || !hasUnsavedChanges || (!isOwner && !perms.canEditCity)}
                    onClick={() => handleSaveDraft()}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-[#23201b] hover:bg-[#2d2822] disabled:opacity-45 border border-[#f5f0e8]/20 text-[#f5f0e8] text-xs font-bold rounded-lg cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5 text-[#d4a359]" />
                    <span>حفظ المسودة</span>
                  </button>

                  {isOwner ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handlePublishDirect}
                      className="flex items-center gap-1.5 px-4 py-2 bg-[#d4a359] hover:bg-[#dfb26c] disabled:opacity-45 text-[#14110d] text-xs font-bold rounded-lg cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>نشر للخريطة الخاصة</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || !perms.canSubmitProposals}
                      onClick={handleSubmitProposal}
                      className="flex items-center gap-1.5 px-4 py-2 bg-[#69c6e8] hover:bg-[#82d3f0] disabled:opacity-45 text-[#111519] text-xs font-bold rounded-lg cursor-pointer"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      <span>إرسال لموافقة المالك</span>
                    </button>
                  )}
                </div>
              </div>

              {!isOwner && perms.canSubmitProposals && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#12161b] border border-[#69c6e8]/25">
                  <input
                    type="text"
                    value={proposalTitle}
                    onChange={(e) => setProposalTitle(e.target.value)}
                    placeholder="عنوان مقترح التعديل (مثال: إضافة سوق الحرفيين الشمالي)"
                    className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8] outline-none"
                  />
                  <input
                    type="text"
                    value={proposalSummary}
                    onChange={(e) => setProposalSummary(e.target.value)}
                    placeholder="وصف مختصر للتغييرات المقترحة للمالك..."
                    className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8] outline-none"
                  />
                </div>
              )}

              {/* ENV SECTION */}
              {editorSection === 'env' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[#c5bba9]">الوقت والإضاءة الافتراضية للخريطة</label>
                    <select
                      value={draft.environment.timeOfDayOverride ?? ''}
                      onChange={(e) => {
                        const val = (e.target.value || null) as TimeOfDay | null;
                        setDraft({
                          ...draft,
                          environment: { ...draft.environment, timeOfDayOverride: val },
                        });
                        setDirtyIds((p) => ({ ...p, env: true }));
                      }}
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    >
                      <option value="">حسب إعداد اللاعب</option>
                      <option value="dawn">الفجر</option>
                      <option value="noon">الظهيرة</option>
                      <option value="golden">الغروب الذهبي</option>
                      <option value="dusk">المساء</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs text-[#c5bba9]">رسالة الترحيب بالخريطة</label>
                    <input
                      type="text"
                      value={draft.environment.welcomeBannerAr}
                      onChange={(e) => {
                        setDraft({
                          ...draft,
                          environment: { ...draft.environment, welcomeBannerAr: e.target.value },
                        });
                        setDirtyIds((p) => ({ ...p, env: true }));
                      }}
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                  </div>
                </div>
              )}

              {/* BUILDINGS & SHOPS SECTION */}
              {editorSection === 'buildings' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#e8be74]">إضافة مبنى أو متجر</span>
                      <button
                        type="button"
                        onClick={() => pickPlayerCoordsInto('building')}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#211c16] border border-[#d4a359]/35 text-[11px] text-[#e8be74] cursor-pointer"
                      >
                        <Crosshair className="w-3 h-3" />
                        <span>التقاط موقعي</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={bName}
                      onChange={(e) => setBName(e.target.value)}
                      placeholder="اسم المبنى أو المتجر"
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={bKind}
                        onChange={(e) => setBKind(e.target.value as 'shop' | 'landmark' | 'house')}
                        className="px-2.5 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                      >
                        <option value="shop">متجر تفاعلي</option>
                        <option value="landmark">معلم / بناء عام</option>
                        <option value="house">منزل دمشقي</option>
                      </select>
                      <select
                        value={bStyle}
                        onChange={(e) => setBStyle(e.target.value as CustomBuildingStyle)}
                        className="px-2.5 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                      >
                        <option value="damascus_ablaq">حجر أبلق دمشقي</option>
                        <option value="aleppo_stone">حجر حلبي</option>
                        <option value="modern_glass">واجهة حديثة</option>
                        <option value="souq_stall">جناح سوق</option>
                      </select>
                    </div>
                    {bKind === 'shop' && (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={bShopType}
                          onChange={(e) => setBShopType(e.target.value as ShopType)}
                          className="px-2.5 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                        >
                          <option value="market">سوق ومهمات</option>
                          <option value="food">مطعم وأطعمة</option>
                          <option value="hoodie">دار سترات</option>
                          <option value="clothing">أزياء وملابس</option>
                          <option value="upgrade">ورشة تطوير</option>
                        </select>
                        <input
                          type="text"
                          value={bNpcName}
                          onChange={(e) => setBNpcName(e.target.value)}
                          placeholder="اسم البائع"
                          className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                        />
                      </div>
                    )}
                    <div className="grid grid-cols-4 gap-2">
                      <input
                        type="number"
                        value={bX}
                        onChange={(e) => setBX(e.target.value)}
                        placeholder="X"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={bY}
                        onChange={(e) => setBY(e.target.value)}
                        placeholder="Y"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={bZ}
                        onChange={(e) => setBZ(e.target.value)}
                        placeholder="Z"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="color"
                        value={bColor}
                        onChange={(e) => setBColor(e.target.value)}
                        className="w-full h-8 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded cursor-pointer"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!isOwner && !perms.canEditBuildingsAndShops}
                      onClick={() => {
                        const id = `cb_${Date.now().toString(36)}`;
                        const spec: CustomBuildingSpec = {
                          id,
                          nameAr: bName.trim() || 'مبنى مخصص',
                          subtitleAr: bKind === 'shop' ? 'متجر مضاف للمدينة' : 'بناء إضافي',
                          kind: bKind,
                          shopType: bKind === 'shop' ? bShopType : undefined,
                          style: bStyle,
                          x: Number(bX) || 0,
                          y: Number(bY) || 0,
                          z: Number(bZ) || 0,
                          width: 7,
                          depth: 6,
                          height: 4.5,
                          facing: 'S',
                          colorHex: bColor,
                          signTextAr: bName.trim() || 'مبنى مخصص',
                          npcNameAr: bKind === 'shop' ? bNpcName : undefined,
                          updatedByName: session.user.name,
                          updatedAt: Date.now(),
                          baseRevision: draft.revision,
                        };
                        setDraft({ ...draft, buildings: [...draft.buildings, spec] });
                        setDirtyIds((prev) => {
                          const nextSet = new Set(prev.buildingsUpserted);
                          nextSet.add(id);
                          return { ...prev, buildingsUpserted: nextSet };
                        });
                      }}
                      className="flex items-center justify-center gap-1.5 py-2.5 bg-[#d4a359] hover:bg-[#dfb26c] disabled:opacity-45 text-[#14110d] font-bold text-xs rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة إلى المسودة</span>
                    </button>
                  </div>

                  <div className="lg:col-span-7 flex flex-col gap-2">
                    {draft.buildings.length === 0 ? (
                      <div className="p-8 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-center text-xs text-[#9e9484]">
                        لا توجد مبانٍ أو متاجر مضافة بعد. أضف متجراً أو مبنى جديداً من اللوحة الجانبية.
                      </div>
                    ) : (
                      draft.buildings.map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-xs"
                        >
                          <div className="flex flex-col gap-0.5">
                            <span className="font-bold text-[#f5f0e8]">{b.nameAr}</span>
                            <span className="text-[11px] text-[#9e9484]">
                              {b.kind === 'shop' ? `متجر (${b.shopType})` : b.kind} · الموقع ({b.x},{' '}
                              {b.y}, {b.z}) · آخر تعديل: {b.updatedByName}
                            </span>
                          </div>
                          {(isOwner || perms.canEditBuildingsAndShops) && (
                            <button
                              type="button"
                              onClick={() => {
                                setDraft({
                                  ...draft,
                                  buildings: draft.buildings.filter((x) => x.id !== b.id),
                                });
                                setDirtyIds((prev) => {
                                  const up = new Set(prev.buildingsUpserted);
                                  up.delete(b.id);
                                  const rm = new Set(prev.buildingsRemoved);
                                  rm.add(b.id);
                                  return { ...prev, buildingsUpserted: up, buildingsRemoved: rm };
                                });
                              }}
                              className="p-1.5 text-[#e07a68] hover:bg-[#e07a68]/10 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* NPCS SECTION */}
              {editorSection === 'npcs' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#e8be74]">إضافة شخصية NPC</span>
                      <button
                        type="button"
                        onClick={() => pickPlayerCoordsInto('npc')}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#211c16] border border-[#d4a359]/35 text-[11px] text-[#e8be74] cursor-pointer"
                      >
                        <Crosshair className="w-3 h-3" />
                        <span>التقاط موقعي</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={nName}
                      onChange={(e) => setNName(e.target.value)}
                      placeholder="اسم الشخصية"
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                    <input
                      type="text"
                      value={nRole}
                      onChange={(e) => setNRole(e.target.value)}
                      placeholder="الدور (مثال: مرشد السوق)"
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                    <input
                      type="text"
                      value={nGreeting}
                      onChange={(e) => setNGreeting(e.target.value)}
                      placeholder="جملة الترحيب والحوار"
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                    <div className="grid grid-cols-4 gap-2">
                      <input
                        type="number"
                        value={nX}
                        onChange={(e) => setNX(e.target.value)}
                        placeholder="X"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={nY}
                        onChange={(e) => setNY(e.target.value)}
                        placeholder="Y"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={nZ}
                        onChange={(e) => setNZ(e.target.value)}
                        placeholder="Z"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <select
                        value={nHeadwear}
                        onChange={(e) =>
                          setNHeadwear(e.target.value as 'hair' | 'keffiyeh' | 'hijab' | 'cap')
                        }
                        className="px-1.5 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      >
                        <option value="keffiyeh">كوفية</option>
                        <option value="hair">شعر</option>
                        <option value="hijab">حجاب</option>
                        <option value="cap">قبعة</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={!isOwner && !perms.canEditNpcsAndEnemies}
                      onClick={() => {
                        const id = `cnpc_${Date.now().toString(36)}`;
                        const spec: CustomNpcSpec = {
                          id,
                          nameAr: nName.trim() || 'شخصية مخصصة',
                          roleAr: nRole.trim() || 'مواطن',
                          districtAr: 'المدينة الخام',
                          x: Number(nX) || 0,
                          y: Number(nY) || 0,
                          z: Number(nZ) || 0,
                          yaw: 0,
                          shirtHex: '#3b6359',
                          pantsHex: '#262930',
                          headwear: nHeadwear,
                          greetingAr: nGreeting.trim() || 'مرحباً بك!',
                          linesAr: [nGreeting.trim() || 'مرحباً بك في نسختنا المخصصة!'],
                          updatedByName: session.user.name,
                          updatedAt: Date.now(),
                          baseRevision: draft.revision,
                        };
                        setDraft({ ...draft, npcs: [...draft.npcs, spec] });
                        setDirtyIds((prev) => {
                          const s = new Set(prev.npcsUpserted);
                          s.add(id);
                          return { ...prev, npcsUpserted: s };
                        });
                      }}
                      className="flex items-center justify-center gap-1.5 py-2.5 bg-[#d4a359] hover:bg-[#dfb26c] disabled:opacity-45 text-[#14110d] font-bold text-xs rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة شخصية</span>
                    </button>
                  </div>

                  <div className="lg:col-span-7 flex flex-col gap-2">
                    {draft.npcs.length === 0 ? (
                      <div className="p-8 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-center text-xs text-[#9e9484]">
                        لا توجد شخصيات NPC مضافة بعد.
                      </div>
                    ) : (
                      draft.npcs.map((n) => (
                        <div
                          key={n.id}
                          className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-xs"
                        >
                          <div>
                            <div className="font-bold text-[#f5f0e8]">
                              {n.nameAr} · <span className="text-[#d4a359]">{n.roleAr}</span>
                            </div>
                            <div className="text-[11px] text-[#9e9484]">
                              ({n.x}, {n.y}, {n.z}) · بواسطة {n.updatedByName}
                            </div>
                          </div>
                          {(isOwner || perms.canEditNpcsAndEnemies) && (
                            <button
                              type="button"
                              onClick={() => {
                                setDraft({
                                  ...draft,
                                  npcs: draft.npcs.filter((x) => x.id !== n.id),
                                });
                                setDirtyIds((prev) => {
                                  const up = new Set(prev.npcsUpserted);
                                  up.delete(n.id);
                                  const rm = new Set(prev.npcsRemoved);
                                  rm.add(n.id);
                                  return { ...prev, npcsUpserted: up, npcsRemoved: rm };
                                });
                              }}
                              className="p-1.5 text-[#e07a68] hover:bg-[#e07a68]/10 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* ENEMIES SECTION */}
              {editorSection === 'enemies' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#e8be74] flex items-center gap-1.5">
                        <Swords className="w-3.5 h-3.5" />
                        إضافة عدو قتالي
                      </span>
                      <button
                        type="button"
                        onClick={() => pickPlayerCoordsInto('enemy')}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#211c16] border border-[#d4a359]/35 text-[11px] text-[#e8be74] cursor-pointer"
                      >
                        <Crosshair className="w-3 h-3" />
                        <span>التقاط موقعي</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={eName}
                      onChange={(e) => setEName(e.target.value)}
                      placeholder="اسم العدو"
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                    <input
                      type="text"
                      value={eRole}
                      onChange={(e) => setERole(e.target.value)}
                      placeholder="دور العدو (مثال: حارس قلعة)"
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        value={eHp}
                        onChange={(e) => setEHp(e.target.value)}
                        placeholder="HP"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={eDmg}
                        onChange={(e) => setEDmg(e.target.value)}
                        placeholder="الضرر"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={eCoins}
                        onChange={(e) => setECoins(e.target.value)}
                        placeholder="مكافأة د.س"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        value={eX}
                        onChange={(e) => setEX(e.target.value)}
                        placeholder="X"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={eY}
                        onChange={(e) => setEY(e.target.value)}
                        placeholder="Y"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={eZ}
                        onChange={(e) => setEZ(e.target.value)}
                        placeholder="Z"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!isOwner && !perms.canEditNpcsAndEnemies}
                      onClick={() => {
                        const id = `cen_${Date.now().toString(36)}`;
                        const spec: CustomEnemySpec = {
                          id,
                          nameAr: eName.trim() || 'مقاتل خصم',
                          roleAr: eRole,
                          x: Number(eX) || 0,
                          y: Number(eY) || 0,
                          z: Number(eZ) || 0,
                          patrolRadius: 5,
                          maxHp: Math.max(40, Number(eHp) || 120),
                          baseDamage: Math.max(4, Number(eDmg) || 14),
                          rewardCoins: Math.max(10, Number(eCoins) || 60),
                          armorHex: '#732924',
                          speed: 3.6,
                          updatedByName: session.user.name,
                          updatedAt: Date.now(),
                          baseRevision: draft.revision,
                        };
                        setDraft({ ...draft, enemies: [...draft.enemies, spec] });
                        setDirtyIds((prev) => {
                          const s = new Set(prev.enemiesUpserted);
                          s.add(id);
                          return { ...prev, enemiesUpserted: s };
                        });
                      }}
                      className="flex items-center justify-center gap-1.5 py-2.5 bg-[#d4a359] hover:bg-[#dfb26c] disabled:opacity-45 text-[#14110d] font-bold text-xs rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة عدو</span>
                    </button>
                  </div>

                  <div className="lg:col-span-7 flex flex-col gap-2">
                    {draft.enemies.length === 0 ? (
                      <div className="p-8 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-center text-xs text-[#9e9484]">
                        لا يوجد أعداء مضافون بعد.
                      </div>
                    ) : (
                      draft.enemies.map((en) => (
                        <div
                          key={en.id}
                          className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-xs"
                        >
                          <div>
                            <div className="font-bold text-[#ff9d92]">
                              {en.nameAr} · <span className="text-[#d4a359]">{en.roleAr}</span>
                            </div>
                            <div className="text-[11px] text-[#9e9484]">
                              صحة {en.maxHp} · ضرر {en.baseDamage} · +{en.rewardCoins} د.س · ({en.x},{' '}
                              {en.y}, {en.z}) · {en.updatedByName}
                            </div>
                          </div>
                          {(isOwner || perms.canEditNpcsAndEnemies) && (
                            <button
                              type="button"
                              onClick={() => {
                                setDraft({
                                  ...draft,
                                  enemies: draft.enemies.filter((x) => x.id !== en.id),
                                });
                                setDirtyIds((prev) => {
                                  const up = new Set(prev.enemiesUpserted);
                                  up.delete(en.id);
                                  const rm = new Set(prev.enemiesRemoved);
                                  rm.add(en.id);
                                  return { ...prev, enemiesUpserted: up, enemiesRemoved: rm };
                                });
                              }}
                              className="p-1.5 text-[#e07a68] hover:bg-[#e07a68]/10 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* QUESTS SECTION */}
              {editorSection === 'quests' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#e8be74]">إضافة مهمة مخصصة</span>
                      <button
                        type="button"
                        onClick={() => pickPlayerCoordsInto('quest')}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#211c16] border border-[#d4a359]/35 text-[11px] text-[#e8be74] cursor-pointer"
                      >
                        <Crosshair className="w-3 h-3" />
                        <span>التقاط هدف</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={qTitle}
                      onChange={(e) => setQTitle(e.target.value)}
                      placeholder="عنوان المهمة"
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                    <input
                      type="text"
                      value={qDesc}
                      onChange={(e) => setQDesc(e.target.value)}
                      placeholder="وصف المهمة"
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                    <select
                      value={qType}
                      onChange={(e) => setQType(e.target.value as CustomQuestObjectiveType)}
                      className="px-2.5 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    >
                      <option value="visit_coord">زيارة إحداثيات محددة</option>
                      <option value="defeat_enemies">هزيمة أعداء مخصصين</option>
                      <option value="collect_coins">الوصول لرصيد عملات</option>
                      <option value="reach_level">بلوغ مستوى لاعب</option>
                    </select>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        value={qTargetVal}
                        onChange={(e) => setQTargetVal(e.target.value)}
                        placeholder="الهدف"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={qCoins}
                        onChange={(e) => setQCoins(e.target.value)}
                        placeholder="عملات"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={qXp}
                        onChange={(e) => setQXp(e.target.value)}
                        placeholder="XP"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                    </div>
                    {qType === 'visit_coord' && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          value={qTargetX}
                          onChange={(e) => setQTargetX(e.target.value)}
                          placeholder="هدف X"
                          className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                        />
                        <input
                          type="number"
                          value={qTargetZ}
                          onChange={(e) => setQTargetZ(e.target.value)}
                          placeholder="هدف Z"
                          className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={!isOwner && !perms.canEditQuestsAndAssets}
                      onClick={() => {
                        const id = `cq_${Date.now().toString(36)}`;
                        const spec: CustomQuestSpec = {
                          id,
                          titleAr: qTitle.trim() || 'مهمة إضافية',
                          descriptionAr: qDesc.trim() || 'أكمل هدف المهمة للحصول على المكافأة.',
                          objectiveType: qType,
                          targetValue: Math.max(1, Number(qTargetVal) || 5),
                          targetX: qType === 'visit_coord' ? Number(qTargetX) || 0 : undefined,
                          targetZ: qType === 'visit_coord' ? Number(qTargetZ) || 0 : undefined,
                          rewardCoins: Math.max(10, Number(qCoins) || 100),
                          rewardXp: Math.max(0, Number(qXp) || 50),
                          updatedByName: session.user.name,
                          updatedAt: Date.now(),
                          baseRevision: draft.revision,
                        };
                        setDraft({ ...draft, quests: [...draft.quests, spec] });
                        setDirtyIds((prev) => {
                          const s = new Set(prev.questsUpserted);
                          s.add(id);
                          return { ...prev, questsUpserted: s };
                        });
                      }}
                      className="flex items-center justify-center gap-1.5 py-2.5 bg-[#d4a359] hover:bg-[#dfb26c] disabled:opacity-45 text-[#14110d] font-bold text-xs rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة مهمة</span>
                    </button>
                  </div>

                  <div className="lg:col-span-7 flex flex-col gap-2">
                    {draft.quests.length === 0 ? (
                      <div className="p-8 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-center text-xs text-[#9e9484]">
                        لا توجد مهمات مخصصة بعد.
                      </div>
                    ) : (
                      draft.quests.map((q) => (
                        <div
                          key={q.id}
                          className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-xs"
                        >
                          <div>
                            <div className="font-bold text-[#f5f0e8]">{q.titleAr}</div>
                            <div className="text-[11px] text-[#9e9484]">
                              {q.descriptionAr} · +{q.rewardCoins} د.س · +{q.rewardXp} XP · {q.updatedByName}
                            </div>
                          </div>
                          {(isOwner || perms.canEditQuestsAndAssets) && (
                            <button
                              type="button"
                              onClick={() => {
                                setDraft({
                                  ...draft,
                                  quests: draft.quests.filter((x) => x.id !== q.id),
                                });
                                setDirtyIds((prev) => {
                                  const up = new Set(prev.questsUpserted);
                                  up.delete(q.id);
                                  const rm = new Set(prev.questsRemoved);
                                  rm.add(q.id);
                                  return { ...prev, questsUpserted: up, questsRemoved: rm };
                                });
                              }}
                              className="p-1.5 text-[#e07a68] hover:bg-[#e07a68]/10 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* ASSETS SECTION */}
              {editorSection === 'assets' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#e8be74]">إضافة عنصر بيئي / مجسم</span>
                      <button
                        type="button"
                        onClick={() => pickPlayerCoordsInto('asset')}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#211c16] border border-[#d4a359]/35 text-[11px] text-[#e8be74] cursor-pointer"
                      >
                        <Crosshair className="w-3 h-3" />
                        <span>التقاط موقعي</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={aName}
                      onChange={(e) => setAName(e.target.value)}
                      placeholder="اسم العنصر"
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                    <select
                      value={aKind}
                      onChange={(e) => setAKind(e.target.value as CustomAssetKind)}
                      className="px-2.5 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    >
                      <option value="stone_arch">قوس حجري أثري</option>
                      <option value="olive_tree">شجرة زيتون</option>
                      <option value="cypress_tree">شجرة سرو</option>
                      <option value="lantern_post">عمود فانوس مضيء</option>
                      <option value="market_stall">بسطة سوق</option>
                      <option value="fountain_basin">نافورة رخامية</option>
                      <option value="banner_pillar">عمود راية</option>
                      <option value="supply_crate">صندوق إمدادات</option>
                    </select>
                    <div className="grid grid-cols-4 gap-2">
                      <input
                        type="number"
                        value={aX}
                        onChange={(e) => setAX(e.target.value)}
                        placeholder="X"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={aY}
                        onChange={(e) => setAY(e.target.value)}
                        placeholder="Y"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={aZ}
                        onChange={(e) => setAZ(e.target.value)}
                        placeholder="Z"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        step="0.1"
                        value={aScale}
                        onChange={(e) => setAScale(e.target.value)}
                        placeholder="الحجم"
                        className="px-2 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded text-xs text-[#f5f0e8]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!isOwner && !perms.canEditQuestsAndAssets}
                      onClick={() => {
                        const id = `ca_${Date.now().toString(36)}`;
                        const spec: CustomAssetSpec = {
                          id,
                          nameAr: aName.trim() || 'عنصر بيئة',
                          assetKind: aKind,
                          x: Number(aX) || 0,
                          y: Number(aY) || 0,
                          z: Number(aZ) || 0,
                          rotY: 0,
                          scale: Number(aScale) || 1,
                          colorHex: '#d4a359',
                          updatedByName: session.user.name,
                          updatedAt: Date.now(),
                          baseRevision: draft.revision,
                        };
                        setDraft({ ...draft, assets: [...draft.assets, spec] });
                        setDirtyIds((prev) => {
                          const s = new Set(prev.assetsUpserted);
                          s.add(id);
                          return { ...prev, assetsUpserted: s };
                        });
                      }}
                      className="flex items-center justify-center gap-1.5 py-2.5 bg-[#d4a359] hover:bg-[#dfb26c] disabled:opacity-45 text-[#14110d] font-bold text-xs rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة عنصر</span>
                    </button>
                  </div>

                  <div className="lg:col-span-7 flex flex-col gap-2">
                    {draft.assets.length === 0 ? (
                      <div className="p-8 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-center text-xs text-[#9e9484]">
                        لا توجد عناصر بيئية مضافة بعد.
                      </div>
                    ) : (
                      draft.assets.map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-xs"
                        >
                          <div>
                            <div className="font-bold text-[#f5f0e8]">{a.nameAr}</div>
                            <div className="text-[11px] text-[#9e9484]">
                              {a.assetKind} · ({a.x}, {a.y}, {a.z}) · بواسطة {a.updatedByName}
                            </div>
                          </div>
                          {(isOwner || perms.canEditQuestsAndAssets) && (
                            <button
                              type="button"
                              onClick={() => {
                                setDraft({
                                  ...draft,
                                  assets: draft.assets.filter((x) => x.id !== a.id),
                                });
                                setDirtyIds((prev) => {
                                  const up = new Set(prev.assetsUpserted);
                                  up.delete(a.id);
                                  const rm = new Set(prev.assetsRemoved);
                                  rm.add(a.id);
                                  return { ...prev, assetsUpserted: up, assetsRemoved: rm };
                                });
                              }}
                              className="p-1.5 text-[#e07a68] hover:bg-[#e07a68]/10 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 2: PROPOSALS ==================== */}
          {activeTab === 'proposals' && workspace && (
            <div className="flex flex-col gap-3">
              {workspace.proposals.length === 0 ? (
                <div className="p-10 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-center text-xs text-[#9e9484]">
                  لا توجد مقترحات تعديل مرسلة حتى الآن.
                </div>
              ) : (
                workspace.proposals.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/12 flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#f5f0e8]">{p.title}</span>
                        <span className="text-xs text-[#d4a359]">· بواسطة {p.authorName}</span>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded text-[11px] font-bold ${
                          p.status === 'approved'
                            ? 'bg-[#1a2e20] text-[#6bd498]'
                            : p.status === 'rejected'
                              ? 'bg-[#2e1816] text-[#ff8e82]'
                              : p.status === 'conflict'
                                ? 'bg-[#332411] text-[#ffd27d]'
                                : 'bg-[#172533] text-[#69c6e8]'
                        }`}
                      >
                        {p.status === 'approved'
                          ? 'معتمد ومنشور'
                          : p.status === 'rejected'
                            ? 'مرفوض'
                            : p.status === 'conflict'
                              ? 'يوجد تعارض'
                              : 'بانتظار موافقة المالك'}
                      </span>
                    </div>
                    <p className="text-xs text-[#b8ae9e]">{p.summary}</p>
                    <div className="text-[11px] text-[#8d8375]">
                      الأساس: rev {p.baseRevision} · المباني: {p.changes.buildingsUpserted.length} ·
                      الشخصيات: {p.changes.npcsUpserted.length} · الأعداء:{' '}
                      {p.changes.enemiesUpserted.length} · المهمات: {p.changes.questsUpserted.length} ·
                      العناصر: {p.changes.assetsUpserted.length}
                    </div>
                    {p.reviewNote && (
                      <div className="text-[11px] text-[#c5bba9] bg-[#191612] p-2 rounded">
                        ملاحظة المراجعة ({p.reviewedByName}): {p.reviewNote}
                      </div>
                    )}
                    {isOwner && (p.status === 'pending' || p.status === 'conflict') && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReviewProposal(p.id, 'approve')}
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] font-bold text-xs rounded-lg cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>اعتماد ونشر</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReviewProposal(p.id, 'reject')}
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#2a1715] hover:bg-[#381e1b] border border-[#e05244]/40 text-[#ff9f94] font-bold text-xs rounded-lg cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>رفض</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* ==================== TAB 3: PRIVATE MAP ACCESS CODES ==================== */}
          {activeTab === 'access' && workspace && (
            <div className="flex flex-col gap-5">
              {!isOwner ? (
                <div className="p-8 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex items-center gap-3 text-xs text-[#b8ae9e]">
                  <Lock className="w-5 h-5 text-[#d4a359] shrink-0" />
                  <span>
                    إدارة أكواد الدخول إلى الخريطة الخاصة وإعدادات المشروع محصورة بمالك المشروع (OWNER) فقط.
                  </span>
                </div>
              ) : (
                <>
                  {/* Project settings */}
                  <div className="p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-[#e8be74]">إعدادات الخريطة الخاصة للمالك</h3>
                      <button
                        type="button"
                        onClick={() => setProjPrivateEnabled(!projPrivateEnabled)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          projPrivateEnabled
                            ? 'bg-[#172b1e] text-[#6bd498] border border-[#6bd498]/35'
                            : 'bg-[#2a1715] text-[#ff8e82] border border-[#e05244]/35'
                        }`}
                      >
                        {projPrivateEnabled ? 'الوصول الخاص مفعّل' : 'الوصول الخاص متوقف'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={projNameInput}
                        onChange={(e) => setProjNameInput(e.target.value)}
                        placeholder="اسم الخريطة الخاصة"
                        className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="text"
                        value={projDescInput}
                        onChange={(e) => setProjDescInput(e.target.value)}
                        placeholder="وصف الخريطة للزوار"
                        className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await updateProjectSettings(session.token, {
                            projectNameAr: projNameInput,
                            descriptionAr: projDescInput,
                            privateMapEnabled: projPrivateEnabled,
                          });
                          await loadWorkspace(session.token);
                          notify('تم حفظ إعدادات الخريطة الخاصة');
                        } catch (err) {
                          fail(err);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="self-start px-4 py-2 bg-[#23201b] hover:bg-[#2d2822] border border-[#f5f0e8]/20 text-xs font-bold text-[#f5f0e8] rounded-lg cursor-pointer"
                    >
                      حفظ الإعدادات
                    </button>
                  </div>

                  {/* Generate new code */}
                  <div className="p-4 rounded-xl bg-[#12100d] border border-[#d4a359]/30 flex flex-col gap-3">
                    <h3 className="text-xs font-bold text-[#e8be74]">توليد كود وصول خاص جديد</h3>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                      <input
                        type="text"
                        value={newCodeLabel}
                        onChange={(e) => setNewCodeLabel(e.target.value)}
                        placeholder="تسمية الكود (مثال: دعوة الأصدقاء)"
                        className="md:col-span-2 px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={newCodeHours}
                        onChange={(e) => setNewCodeHours(e.target.value)}
                        placeholder="الصلاحية بالساعات (اختياري)"
                        className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                      />
                      <input
                        type="number"
                        value={newCodeMaxUses}
                        onChange={(e) => setNewCodeMaxUses(e.target.value)}
                        placeholder="أقصى عدد استخدام (اختياري)"
                        className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await generateAccessCode(session.token, {
                            label: newCodeLabel,
                            expiresInHours: Number(newCodeHours) > 0 ? Number(newCodeHours) : null,
                            maxUses: Number(newCodeMaxUses) > 0 ? Number(newCodeMaxUses) : null,
                          });
                          setNewCodeLabel('');
                          await loadWorkspace(session.token);
                          notify('تم توليد كود وصول جديد للخريطة الخاصة');
                        } catch (err) {
                          fail(err);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="self-start flex items-center gap-1.5 px-4 py-2 bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] font-bold text-xs rounded-lg cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>توليد كود جديد</span>
                    </button>
                  </div>

                  {/* List codes */}
                  <div className="flex flex-col gap-2.5">
                    {workspace.accessCodes.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 text-xs"
                      >
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span
                              dir="ltr"
                              className="px-2.5 py-1 rounded bg-[#1d1914] border border-[#d4a359]/35 font-mono-tabular font-bold text-[#e8be74] tracking-wider"
                            >
                              {c.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(c.code)}
                              className="p-1 text-[#b8ae9e] hover:text-[#f5f0e8] cursor-pointer"
                              title="نسخ الكود"
                            >
                              {copiedText === c.code ? (
                                <Check className="w-3.5 h-3.5 text-[#6bd498]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <span className="font-bold text-[#f5f0e8]">{c.label}</span>
                          </div>
                          <div className="text-[11px] text-[#9e9484]">
                            الاستخدامات: {c.usedCount}
                            {c.maxUses ? ` / ${c.maxUses}` : ' (غير محدود)'} ·{' '}
                            {c.revoked
                              ? 'ملغى نهائياً'
                              : c.enabled
                                ? 'نشط'
                                : 'معطّل مؤقتاً'}
                            {c.expiresAt
                              ? ` · ينتهي ${new Date(c.expiresAt).toLocaleString('ar-SY')}`
                              : ''}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await updateAccessCode(session.token, c.id, { regenerate: true });
                                await loadWorkspace(session.token);
                                notify('تمت إعادة توليد الكود بنجاح');
                              } catch (err) {
                                fail(err);
                              } finally {
                                setBusy(false);
                              }
                            }}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#1d1915] hover:bg-[#27211b] border border-[#f5f0e8]/15 text-[#f5f0e8] cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>إعادة توليد</span>
                          </button>
                          {!c.revoked && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  await updateAccessCode(session.token, c.id, {
                                    enabled: !c.enabled,
                                  });
                                  await loadWorkspace(session.token);
                                } catch (err) {
                                  fail(err);
                                } finally {
                                  setBusy(false);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded bg-[#1d1915] border border-[#f5f0e8]/15 text-[#c5bba9] cursor-pointer"
                            >
                              {c.enabled ? 'تعطيل' : 'تفعيل'}
                            </button>
                          )}
                          {!c.revoked && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  await updateAccessCode(session.token, c.id, { revoke: true });
                                  await loadWorkspace(session.token);
                                  notify('تم إلغاء الكود نهائياً');
                                } catch (err) {
                                  fail(err);
                                } finally {
                                  setBusy(false);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded bg-[#2a1715] border border-[#e05244]/40 text-[#ff9f94] cursor-pointer"
                            >
                              إلغاء نهائي
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                await deleteAccessCode(session.token, c.id);
                                await loadWorkspace(session.token);
                              } catch (err) {
                                fail(err);
                              } finally {
                                setBusy(false);
                              }
                            }}
                            className="p-1.5 text-[#9e9484] hover:text-[#ff8e82] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ==================== TAB 4: DEVELOPERS & PERMISSIONS ==================== */}
          {activeTab === 'team' && workspace && (
            <div className="flex flex-col gap-5">
              {isOwner && (
                <div className="p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex flex-col gap-3">
                  <h3 className="text-xs font-bold text-[#e8be74] flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4" />
                    دعوة مطور جديد وتحديد صلاحياته
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      placeholder="اسم المطور"
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                    <input
                      type="email"
                      dir="ltr"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="developer@example.com"
                      className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {PERM_LABELS_AR.map((pl) => (
                      <label
                        key={pl.key}
                        className="flex items-center gap-2 text-xs text-[#d5ccbe] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={invitePerms[pl.key]}
                          onChange={(e) =>
                            setInvitePerms({ ...invitePerms, [pl.key]: e.target.checked })
                          }
                          className="accent-[#d4a359]"
                        />
                        <span>{pl.label}</span>
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const res = await inviteDeveloper(session.token, {
                          name: inviteName,
                          email: inviteEmail,
                          permissions: invitePerms,
                        });
                        setInviteName('');
                        setInviteEmail('');
                        await loadWorkspace(session.token);
                        notify(`تم إنشاء دعوة المطور: الكود ${res.invite.inviteCode}`);
                      } catch (err) {
                        fail(err);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="self-start px-4 py-2 bg-[#d4a359] hover:bg-[#dfb26c] text-[#14110d] font-bold text-xs rounded-lg cursor-pointer"
                  >
                    إصدار كود دعوة المطور
                  </button>

                  {workspace.invites.length > 0 && (
                    <div className="pt-2 border-t border-[#f5f0e8]/10 flex flex-col gap-1.5">
                      <span className="text-[11px] font-bold text-[#9e9484]">الدعوات الصادرة</span>
                      {workspace.invites.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[#191612] text-xs"
                        >
                          <span>
                            {inv.name} ({inv.email})
                          </span>
                          <div className="flex items-center gap-2">
                            <span
                              dir="ltr"
                              className="px-2 py-0.5 rounded bg-[#0e0d0b] font-mono-tabular text-[#69c6e8]"
                            >
                              {inv.inviteCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(inv.inviteCode)}
                              className="text-[#b8ae9e] hover:text-[#f5f0e8] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-[11px] text-[#9e9484]">
                              {inv.used ? 'مستخدمة' : 'بانتظار التفعيل'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                {workspace.developers.map((dev) => (
                  <div
                    key={dev.id}
                    className="p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Shield
                          className={`w-4 h-4 ${
                            dev.role === 'OWNER' ? 'text-[#d4a359]' : 'text-[#69c6e8]'
                          }`}
                        />
                        <span className="font-bold text-sm text-[#f5f0e8]">{dev.name}</span>
                        <span className="text-xs text-[#9e9484]" dir="ltr">
                          ({dev.email})
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#1d1914] text-[10px] font-bold text-[#e8be74]">
                          {dev.role}
                        </span>
                      </div>

                      {isOwner && dev.role !== 'OWNER' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await removeDeveloper(session.token, dev.id);
                              await loadWorkspace(session.token);
                              notify(`تمت إزالة المطور ${dev.name}`);
                            } catch (err) {
                              fail(err);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#2a1715] text-[#ff9f94] text-xs cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>إزالة</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                      {PERM_LABELS_AR.map((pl) => (
                        <label
                          key={pl.key}
                          className={`flex items-center gap-2 ${
                            isOwner && dev.role !== 'OWNER' ? 'cursor-pointer' : 'opacity-80'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={busy || !isOwner || dev.role === 'OWNER'}
                            checked={dev.permissions[pl.key]}
                            onChange={async (e) => {
                              if (!isOwner || dev.role === 'OWNER') return;
                              setBusy(true);
                              try {
                                const nextPerms = {
                                  ...dev.permissions,
                                  [pl.key]: e.target.checked,
                                };
                                await updateDeveloperPermissions(session.token, dev.id, nextPerms);
                                await loadWorkspace(session.token);
                                notify(`تم تحديث صلاحيات ${dev.name}`);
                              } catch (err) {
                                fail(err);
                              } finally {
                                setBusy(false);
                              }
                            }}
                            className="accent-[#d4a359]"
                          />
                          <span className="text-[#c5bba9]">{pl.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== TAB 5: GITHUB SYNC & BACKUPS ==================== */}
          {activeTab === 'sync' && workspace && (
            <div className="flex flex-col gap-5">
              {/* GitHub Repo Config & Sync */}
              <div className="p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#e8be74] flex items-center gap-1.5">
                    <GitBranch className="w-4 h-4" />
                    المزامنة المشتركة مع GitHub و Google AI Studio
                  </h3>
                  {workspace.github.lastSyncedAt && (
                    <span className="text-[11px] text-[#9e9484]">
                      آخر مزامنة: {workspace.github.lastSyncedBy} ·{' '}
                      {new Date(workspace.github.lastSyncedAt).toLocaleString('ar-SY')}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <input
                    type="text"
                    dir="ltr"
                    disabled={!isOwner}
                    value={ghOwner}
                    onChange={(e) => setGhOwner(e.target.value)}
                    placeholder="GitHub Owner"
                    className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    disabled={!isOwner}
                    value={ghRepo}
                    onChange={(e) => setGhRepo(e.target.value)}
                    placeholder="Repo Name"
                    className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    disabled={!isOwner}
                    value={ghBranch}
                    onChange={(e) => setGhBranch(e.target.value)}
                    placeholder="main"
                    className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    disabled={!isOwner}
                    value={ghPath}
                    onChange={(e) => setGhPath(e.target.value)}
                    placeholder="raw-city-map.json"
                    className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <input
                    type="password"
                    dir="ltr"
                    value={ghPat}
                    onChange={(e) => setGhPat(e.target.value)}
                    placeholder={
                      workspace.github.hasServerTokenConfigured
                        ? 'رمز GitHub مفعّل في الخادم (أو أدخل رمزاً شخصياً للجلسة)'
                        : 'GitHub PAT (للرفع، يُحفظ بالذاكرة مؤقتاً فقط)'
                    }
                    className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                  />
                  <input
                    type="text"
                    value={ghCommitMsg}
                    onChange={(e) => setGhCommitMsg(e.target.value)}
                    placeholder="رسالة الـ Commit (تُنسب تلقائياً لاسمك ودورك)"
                    className="px-3 py-2 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {isOwner && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await saveGithubConfig(session.token, {
                            repoOwner: ghOwner,
                            repoName: ghRepo,
                            branch: ghBranch,
                            mapFilePath: ghPath,
                          });
                          await loadWorkspace(session.token);
                          notify('تم ربط مستودع GitHub المشترك بنجاح');
                        } catch (err) {
                          fail(err);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3.5 py-2 bg-[#23201b] border border-[#f5f0e8]/20 text-xs font-bold text-[#f5f0e8] rounded-lg cursor-pointer"
                    >
                      حفظ إعدادات المستودع
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy || (!isOwner && !perms.canSyncGithub)}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const res = await pullFromGithub(
                          session.token,
                          {
                            repoOwner: ghOwner,
                            repoName: ghRepo,
                            branch: ghBranch,
                            mapFilePath: ghPath,
                            applyMode: 'inspect',
                          },
                          ghPat,
                        );
                        setGhCommits(res.commits);
                        setGhRemoteSha(res.remoteSha);
                        setGhRemoteMap(res.remoteMap);
                        notify(
                          res.exists
                            ? `تم فحص المستودع بنجاح (SHA: ${res.remoteSha?.slice(0, 7)})`
                            : 'الملف غير موجود بعد على GitHub؛ يمكنك رفعه الآن.',
                        );
                      } catch (err) {
                        fail(err);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1c2329] border border-[#69c6e8]/35 text-xs font-bold text-[#7ed7f5] rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>فحص وسحب من GitHub</span>
                  </button>

                  {ghRemoteMap && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await pullFromGithub(
                            session.token,
                            {
                              repoOwner: ghOwner,
                              repoName: ghRepo,
                              branch: ghBranch,
                              mapFilePath: ghPath,
                              applyMode: 'overwrite_draft',
                              confirmOverwrite: true,
                            },
                            ghPat,
                          );
                          await loadWorkspace(session.token);
                          notify('تم استيراد نسخة GitHub إلى المسودة (مع حفظ نسخة أمان احتياطية)');
                        } catch (err) {
                          fail(err);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3.5 py-2 bg-[#2b2216] border border-[#d4a359]/45 text-xs font-bold text-[#e8be74] rounded-lg cursor-pointer"
                    >
                      تطبيق نسخة GitHub (SHA {ghRemoteSha?.slice(0, 7)})
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy || (!isOwner && !perms.canSyncGithub)}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const res = await pushToGithub(
                          session.token,
                          {
                            commitMessage:
                              ghCommitMsg || `تحديث RAW CITY (${draft?.version ?? '1.0.0'})`,
                            target: 'draft',
                          },
                          ghPat,
                        );
                        setGhCommitMsg('');
                        await loadWorkspace(session.token);
                        notify(`تم رفع التعديلات إلى GitHub بنجاح (${res.newSha.slice(0, 7)})`);
                      } catch (err) {
                        fail(err);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[#d4a359] text-[#14110d] text-xs font-bold rounded-lg cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>دفع التعديلات إلى GitHub</span>
                  </button>
                </div>

                {ghCommits.length > 0 && (
                  <div className="pt-2 border-t border-[#f5f0e8]/10 flex flex-col gap-1.5">
                    <span className="text-[11px] font-bold text-[#9e9484]">آخر Commits على GitHub</span>
                    {ghCommits.map((cm) => (
                      <div
                        key={cm.sha}
                        className="flex items-center justify-between text-xs p-2 rounded bg-[#181511]"
                      >
                        <span className="flex items-center gap-1.5 text-[#f5f0e8]">
                          <GitCommitHorizontal className="w-3.5 h-3.5 text-[#d4a359]" />
                          {cm.message}
                        </span>
                        <span className="text-[11px] text-[#9e9484]">
                          {cm.authorName} · {cm.sha.slice(0, 7)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* AI Studio Bundle Export / Import */}
                <div className="pt-3 border-t border-[#f5f0e8]/10 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#b8ae9e]">
                    حزمة المزامنة الموحدة (Google AI Studio / GitHub Repository Bundle)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const bundle = await exportRepoBundle(session.token);
                          const blob = new Blob([JSON.stringify(bundle, null, 2)], {
                            type: 'application/json',
                          });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = 'raw-city-collab-bundle.json';
                          a.click();
                          URL.revokeObjectURL(url);
                        } catch (err) {
                          fail(err);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 rounded bg-[#1d1915] border border-[#f5f0e8]/15 text-xs text-[#f5f0e8] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تصدير حزمة المشروع</span>
                    </button>
                    <label className="flex items-center gap-1 px-3 py-1.5 rounded bg-[#1d1915] border border-[#f5f0e8]/15 text-xs text-[#f5f0e8] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>استيراد حزمة</span>
                      <input
                        type="file"
                        accept="application/json"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setBusy(true);
                          try {
                            const txt = await f.text();
                            const parsed = JSON.parse(txt) as { workingDraft?: CustomMapData };
                            const mapObj = parsed.workingDraft ?? (parsed as unknown as CustomMapData);
                            await importRepoBundle(session.token, {
                              workingDraft: mapObj,
                              confirmOverwrite: false,
                            });
                            await loadWorkspace(session.token);
                            notify('تم استيراد حزمة المشروع بنجاح');
                          } catch (err) {
                            fail(err);
                          } finally {
                            e.target.value = '';
                            setBusy(false);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Backups & Version History */}
              <div className="p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#e8be74] flex items-center gap-1.5">
                    <History className="w-4 h-4" />
                    سجل الإصدارات والنسخ الاحتياطية ({workspace.backups.length})
                  </h3>
                  {isOwner && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={backupSummary}
                        onChange={(e) => setBackupSummary(e.target.value)}
                        placeholder="وصف النسخة الاحتياطية..."
                        className="px-3 py-1.5 bg-[#0e0d0b] border border-[#f5f0e8]/15 rounded-lg text-xs text-[#f5f0e8]"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await createManualBackup(session.token, {
                              summary: backupSummary,
                              target: 'published',
                            });
                            setBackupSummary('');
                            await loadWorkspace(session.token);
                            notify('تم إنشاء نسخة احتياطية جديدة');
                          } catch (err) {
                            fail(err);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="px-3.5 py-1.5 bg-[#d4a359] text-[#14110d] font-bold text-xs rounded-lg cursor-pointer"
                      >
                        نسخة احتياطية الآن
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 max-h-60 overflow-y-auto">
                  {workspace.backups.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#191612] border border-[#f5f0e8]/10 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#f5f0e8]">
                          v{b.version} (rev {b.revision}) · {b.summary}
                        </div>
                        <div className="text-[11px] text-[#9e9484]">
                          بواسطة {b.authorName} ({b.authorRole}) ·{' '}
                          {new Date(b.createdAt).toLocaleString('ar-SY')}
                        </div>
                      </div>
                      {isOwner && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await restoreBackupVersion(session.token, b.id);
                              await loadWorkspace(session.token);
                              notify(`تمت استعادة النسخة v${b.version}`);
                            } catch (err) {
                              fail(err);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="flex items-center gap-1 px-3 py-1.5 rounded bg-[#23201b] hover:bg-[#2d2822] border border-[#d4a359]/35 text-[#e8be74] font-bold cursor-pointer"
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          <span>استعادة</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Audit Attribution Log */}
              <div className="p-4 rounded-xl bg-[#12100d] border border-[#f5f0e8]/10 flex flex-col gap-2">
                <h3 className="text-xs font-bold text-[#c5bba9]">سجل من قام بكل تعديل</h3>
                <div className="flex flex-col gap-1 max-h-44 overflow-y-auto">
                  {workspace.auditLog.length === 0 ? (
                    <span className="text-xs text-[#8f8576]">لا توجد سجلات تعديل بعد.</span>
                  ) : (
                    workspace.auditLog.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between text-[11px] py-1.5 border-b border-[#f5f0e8]/5"
                      >
                        <span className="text-[#f5f0e8]">
                          <strong className="text-[#d4a359]">{log.actorName}</strong> (
                          {log.actorRole}): {log.actionAr}
                        </span>
                        <span className="text-[#8f8576] font-mono-tabular">
                          {new Date(log.createdAt).toLocaleTimeString('ar-SY')}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
