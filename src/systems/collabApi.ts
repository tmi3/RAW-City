import type {
  AccessCodeRecord,
  ChangeProposal,
  CollabSessionInfo,
  CollabWorkspaceResponse,
  ConflictItem,
  CustomMapData,
  DeveloperAccount,
  DeveloperInvite,
  DeveloperPermissions,
  GitHubCommitSummary,
  GitHubSyncConfig,
  MapBackupVersion,
  MapDraftPatch,
  PrivateMapEntrySession,
  PrivateMapPreview,
  ProjectOverviewResponse,
} from '../types/collab';
import type { SaveData } from '../types/game';

export class ApiError extends Error {
  public readonly status: number;
  public readonly conflicts?: ConflictItem[];
  public readonly currentRevision?: number;
  public readonly remoteMap?: CustomMapData;
  public readonly remoteSha?: string | null;

  constructor(
    message: string,
    status: number,
    extra?: {
      conflicts?: ConflictItem[];
      currentRevision?: number;
      remoteMap?: CustomMapData;
      remoteSha?: string | null;
    },
  ) {
    super(message);
    this.status = status;
    this.conflicts = extra?.conflicts;
    this.currentRevision = extra?.currentRevision;
    this.remoteMap = extra?.remoteMap;
    this.remoteSha = extra?.remoteSha;
  }
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
  extraHeaders?: Record<string, string>,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });
  let body: Record<string, unknown> = {};
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  if (!res.ok) {
    throw new ApiError(
      typeof body.error === 'string' ? body.error : `خطأ في الاتصال (${res.status})`,
      res.status,
      {
        conflicts: Array.isArray(body.conflicts) ? (body.conflicts as ConflictItem[]) : undefined,
        currentRevision:
          typeof body.currentRevision === 'number' ? body.currentRevision : undefined,
        remoteMap: body.remoteMap as CustomMapData | undefined,
        remoteSha: typeof body.remoteSha === 'string' ? body.remoteSha : undefined,
      },
    );
  }
  return body as T;
}

export function fetchProjectOverview(): Promise<ProjectOverviewResponse> {
  return apiRequest<ProjectOverviewResponse>('/api/collab/overview', { method: 'GET' });
}

export function validatePrivateMapCode(
  code: string,
): Promise<{ valid: boolean; codeLabel: string; preview: PrivateMapPreview }> {
  return apiRequest('/api/private-map/validate', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function enterPrivateMap(
  code: string,
  playerName: string,
  playerKey: string,
): Promise<PrivateMapEntrySession> {
  return apiRequest('/api/private-map/enter', {
    method: 'POST',
    body: JSON.stringify({ code, playerName, playerKey }),
  });
}

export function loadRemotePrivateProgress(
  token: string,
): Promise<{ playerKey: string; save: SaveData | null }> {
  return apiRequest('/api/private-map/progress', { method: 'GET' }, token);
}

export function saveRemotePrivateProgress(
  token: string,
  save: SaveData,
): Promise<{ saved: boolean }> {
  return apiRequest(
    '/api/private-map/progress',
    { method: 'PUT', body: JSON.stringify({ save }) },
    token,
  );
}

export function bootstrapOwnerAccount(payload: {
  name: string;
  email: string;
  password: string;
  envPasscode?: string;
}): Promise<CollabSessionInfo> {
  return apiRequest('/api/collab/bootstrap-owner', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginCollabAccount(payload: {
  email?: string;
  password?: string;
  envPasscode?: string;
}): Promise<CollabSessionInfo> {
  return apiRequest('/api/collab/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function acceptDeveloperInvite(payload: {
  inviteCode: string;
  name?: string;
  password: string;
}): Promise<CollabSessionInfo> {
  return apiRequest('/api/collab/accept-invite', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchCollabWorkspace(token: string): Promise<CollabWorkspaceResponse> {
  return apiRequest('/api/collab/workspace', { method: 'GET' }, token);
}

export function claimDeveloperCoins(
  token: string,
): Promise<{ grantedCoins: number; user: DeveloperAccount }> {
  return apiRequest('/api/collab/developer-coins', { method: 'POST' }, token);
}

export function inviteDeveloper(
  token: string,
  payload: { name: string; email: string; permissions: DeveloperPermissions },
): Promise<{ invite: DeveloperInvite }> {
  return apiRequest(
    '/api/collab/developers/invite',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export function updateDeveloperPermissions(
  token: string,
  devId: string,
  permissions: DeveloperPermissions,
  status?: 'active' | 'disabled',
): Promise<{ developer: DeveloperAccount }> {
  return apiRequest(
    `/api/collab/developers/${encodeURIComponent(devId)}/permissions`,
    { method: 'PATCH', body: JSON.stringify({ permissions, status }) },
    token,
  );
}

export function removeDeveloper(token: string, devId: string): Promise<{ removed: boolean }> {
  return apiRequest(
    `/api/collab/developers/${encodeURIComponent(devId)}`,
    { method: 'DELETE' },
    token,
  );
}

export function generateAccessCode(
  token: string,
  payload: { label: string; expiresInHours?: number | null; maxUses?: number | null },
): Promise<{ accessCode: AccessCodeRecord }> {
  return apiRequest(
    '/api/collab/access-codes',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export function updateAccessCode(
  token: string,
  codeId: string,
  action: { regenerate?: boolean; enabled?: boolean; revoke?: boolean },
): Promise<{ accessCode: AccessCodeRecord }> {
  return apiRequest(
    `/api/collab/access-codes/${encodeURIComponent(codeId)}`,
    { method: 'PATCH', body: JSON.stringify(action) },
    token,
  );
}

export function deleteAccessCode(token: string, codeId: string): Promise<{ deleted: boolean }> {
  return apiRequest(
    `/api/collab/access-codes/${encodeURIComponent(codeId)}`,
    { method: 'DELETE' },
    token,
  );
}

export function updateProjectSettings(
  token: string,
  payload: { projectNameAr?: string; descriptionAr?: string; privateMapEnabled?: boolean },
): Promise<{ projectSettings: CollabWorkspaceResponse['projectSettings'] }> {
  return apiRequest(
    '/api/collab/project',
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

export function saveDraftPatch(
  token: string,
  payload: {
    patch: MapDraftPatch;
    baseRevision: number;
    resolutions?: Record<string, 'keep_theirs' | 'keep_mine'>;
  },
): Promise<{ workingDraft: CustomMapData; summary: string }> {
  return apiRequest(
    '/api/collab/draft',
    { method: 'PUT', body: JSON.stringify(payload) },
    token,
  );
}

export function submitProposal(
  token: string,
  payload: { title: string; summary: string; patch: MapDraftPatch; baseRevision: number },
): Promise<{ proposal: ChangeProposal }> {
  return apiRequest(
    '/api/collab/proposals',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export function reviewProposal(
  token: string,
  proposalId: string,
  payload: {
    decision: 'approve' | 'reject';
    reviewNote?: string;
    resolutions?: Record<string, 'keep_theirs' | 'keep_mine'>;
  },
): Promise<{ proposal: ChangeProposal; publishedMap: CustomMapData; workingDraft?: CustomMapData }> {
  return apiRequest(
    `/api/collab/proposals/${encodeURIComponent(proposalId)}/review`,
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export function publishMapVersion(
  token: string,
  payload: { version?: string; summary?: string },
): Promise<{
  publishedMap: CustomMapData;
  workingDraft: CustomMapData;
  backups: MapBackupVersion[];
}> {
  return apiRequest(
    '/api/collab/publish',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export function createManualBackup(
  token: string,
  payload: { summary: string; target?: 'published' | 'draft' },
): Promise<{ backup: MapBackupVersion; backups: MapBackupVersion[] }> {
  return apiRequest(
    '/api/collab/backups',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export function restoreBackupVersion(
  token: string,
  backupId: string,
): Promise<{
  publishedMap: CustomMapData;
  workingDraft: CustomMapData;
  backups: MapBackupVersion[];
}> {
  return apiRequest(
    `/api/collab/backups/${encodeURIComponent(backupId)}/restore`,
    { method: 'POST' },
    token,
  );
}

export function saveGithubConfig(
  token: string,
  payload: { repoOwner: string; repoName: string; branch: string; mapFilePath: string },
): Promise<{ github: GitHubSyncConfig }> {
  return apiRequest(
    '/api/collab/github/config',
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

export function pullFromGithub(
  token: string,
  payload: {
    repoOwner?: string;
    repoName?: string;
    branch?: string;
    mapFilePath?: string;
    applyMode?: 'inspect' | 'overwrite_draft';
    confirmOverwrite?: boolean;
  },
  githubPat?: string,
): Promise<{
  exists: boolean;
  remoteSha: string | null;
  remoteMap: CustomMapData | null;
  commits: GitHubCommitSummary[];
  workingDraft: CustomMapData;
  github: GitHubSyncConfig;
}> {
  return apiRequest(
    '/api/collab/github/pull',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
    githubPat ? { 'X-GitHub-Token': githubPat } : undefined,
  );
}

export function pushToGithub(
  token: string,
  payload: { commitMessage: string; target?: 'draft' | 'published' },
  githubPat?: string,
): Promise<{ pushed: boolean; newSha: string; commitUrl: string; github: GitHubSyncConfig }> {
  return apiRequest(
    '/api/collab/github/push',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
    githubPat ? { 'X-GitHub-Token': githubPat } : undefined,
  );
}

export function exportRepoBundle(token: string): Promise<Record<string, unknown>> {
  return apiRequest('/api/collab/repo-bundle', { method: 'GET' }, token);
}

export function importRepoBundle(
  token: string,
  payload: { workingDraft: CustomMapData; confirmOverwrite?: boolean },
): Promise<{ workingDraft: CustomMapData; backups: MapBackupVersion[] }> {
  return apiRequest(
    '/api/collab/repo-bundle/import',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}
