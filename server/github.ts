import type { CustomMapData, GitHubCommitSummary } from '../src/types/collab.ts';

const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._-]+$/;

export function validateGitHubTarget(opts: {
  repoOwner: string;
  repoName: string;
  branch: string;
  mapFilePath: string;
}): string | null {
  if (!SAFE_SEGMENT_RE.test(opts.repoOwner) || opts.repoOwner.length > 80) {
    return 'اسم مالك المستودع (Owner) غير صالح';
  }
  if (!SAFE_SEGMENT_RE.test(opts.repoName) || opts.repoName.length > 100) {
    return 'اسم المستودع (Repo) غير صالح';
  }
  if (!/^[a-zA-Z0-9._/-]+$/.test(opts.branch) || opts.branch.includes('..') || opts.branch.length > 100) {
    return 'اسم الفرع (Branch) غير صالح';
  }
  if (
    !/^[a-zA-Z0-9._/-]+\.json$/.test(opts.mapFilePath) ||
    opts.mapFilePath.includes('..') ||
    opts.mapFilePath.startsWith('/') ||
    opts.mapFilePath.length > 160
  ) {
    return 'مسار ملف الخريطة يجب أن يكون ملف JSON نسبياً آمناً';
  }
  return null;
}

function buildGitHubHeaders(token?: string | null): Record<string, string> {
  const resolved = token?.trim() || process.env.GITHUB_TOKEN?.trim() || '';
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'RAW-CITY-Collaboration-Engine/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (resolved) {
    headers.Authorization = `Bearer ${resolved}`;
  }
  return headers;
}

export async function fetchGitHubFileAndCommits(opts: {
  repoOwner: string;
  repoName: string;
  branch: string;
  mapFilePath: string;
  token?: string | null;
}): Promise<{
  exists: boolean;
  sha: string | null;
  remoteMap: CustomMapData | null;
  commits: GitHubCommitSummary[];
}> {
  const headers = buildGitHubHeaders(opts.token);
  const encodedPath = opts.mapFilePath
    .split('/')
    .map((p) => encodeURIComponent(p))
    .join('/');

  const fileUrl = `https://api.github.com/repos/${encodeURIComponent(opts.repoOwner)}/${encodeURIComponent(opts.repoName)}/contents/${encodedPath}?ref=${encodeURIComponent(opts.branch)}`;
  const fileRes = await fetch(fileUrl, { headers });

  let exists = false;
  let sha: string | null = null;
  let remoteMap: CustomMapData | null = null;

  if (fileRes.status === 200) {
    const data = (await fileRes.json()) as {
      sha?: string;
      content?: string;
      encoding?: string;
    };
    exists = true;
    sha = data.sha ?? null;
    if (data.content && data.encoding === 'base64') {
      const decoded = Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8');
      const parsed = JSON.parse(decoded) as CustomMapData;
      if (!parsed || typeof parsed.revision !== 'number' || !Array.isArray(parsed.buildings)) {
        throw new Error('بنية ملف الخريطة في مستودع GitHub غير متوافقة مع RAW CITY');
      }
      remoteMap = parsed;
    }
  } else if (fileRes.status !== 404) {
    const errText = await fileRes.text();
    throw new Error(`تعذّر قراءة المستودع من GitHub (${fileRes.status}): ${errText.slice(0, 140)}`);
  }

  const commitsUrl = `https://api.github.com/repos/${encodeURIComponent(opts.repoOwner)}/${encodeURIComponent(opts.repoName)}/commits?sha=${encodeURIComponent(opts.branch)}&path=${encodeURIComponent(opts.mapFilePath)}&per_page=8`;
  const commitsRes = await fetch(commitsUrl, { headers });
  const commits: GitHubCommitSummary[] = [];
  if (commitsRes.ok) {
    const list = (await commitsRes.json()) as Array<{
      sha: string;
      html_url: string;
      commit: {
        message: string;
        author?: { name?: string; date?: string };
      };
    }>;
    for (const item of list) {
      commits.push({
        sha: item.sha,
        message: item.commit?.message ?? '',
        authorName: item.commit?.author?.name ?? 'مطور',
        date: item.commit?.author?.date ?? '',
        htmlUrl: item.html_url,
      });
    }
  }

  return { exists, sha, remoteMap, commits };
}

export async function pushMapToGitHub(opts: {
  repoOwner: string;
  repoName: string;
  branch: string;
  mapFilePath: string;
  expectedSha: string | null;
  mapData: CustomMapData;
  commitMessage: string;
  token?: string | null;
}): Promise<{ newSha: string; commitUrl: string }> {
  const token = opts.token?.trim() || process.env.GITHUB_TOKEN?.trim() || '';
  if (!token) {
    throw new Error('يلزم توفير رمز GitHub (Personal Access Token) للرفع إلى المستودع');
  }

  const headers = buildGitHubHeaders(token);
  const encodedPath = opts.mapFilePath
    .split('/')
    .map((p) => encodeURIComponent(p))
    .join('/');
  const url = `https://api.github.com/repos/${encodeURIComponent(opts.repoOwner)}/${encodeURIComponent(opts.repoName)}/contents/${encodedPath}`;

  // Check remote SHA first to guarantee we never silently overwrite another developer's GitHub commit
  const checkRes = await fetch(`${url}?ref=${encodeURIComponent(opts.branch)}`, { headers });
  let currentRemoteSha: string | null = null;
  if (checkRes.status === 200) {
    const existing = (await checkRes.json()) as { sha?: string };
    currentRemoteSha = existing.sha ?? null;
  } else if (checkRes.status !== 404) {
    const errText = await checkRes.text();
    throw new Error(`فشل التحقق من حالة الملف على GitHub (${checkRes.status}): ${errText.slice(0, 140)}`);
  }

  if (currentRemoteSha && opts.expectedSha && currentRemoteSha !== opts.expectedSha) {
    const conflictErr = new Error(
      'تعارض مع GitHub: قام مطور آخر بدفع تحديث جديد على المستودع. يرجى السحب والمقارنة قبل الرفع.',
    ) as Error & { statusCode?: number; remoteSha?: string };
    conflictErr.statusCode = 409;
    conflictErr.remoteSha = currentRemoteSha;
    throw conflictErr;
  }

  const contentB64 = Buffer.from(JSON.stringify(opts.mapData, null, 2), 'utf8').toString('base64');
  const body: Record<string, unknown> = {
    message: opts.commitMessage,
    content: contentB64,
    branch: opts.branch,
  };
  if (currentRemoteSha) {
    body.sha = currentRemoteSha;
  }

  const putRes = await fetch(url, {
    method: 'PUT',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!putRes.ok) {
    const errText = await putRes.text();
    if (putRes.status === 409) {
      const conflictErr = new Error(
        'تعارض SHA على GitHub: تم تعديل الملف في المستودع البعيد قبل الرفع.',
      ) as Error & { statusCode?: number };
      conflictErr.statusCode = 409;
      throw conflictErr;
    }
    throw new Error(`فشل رفع التحديث إلى GitHub (${putRes.status}): ${errText.slice(0, 160)}`);
  }

  const result = (await putRes.json()) as {
    content?: { sha?: string };
    commit?: { html_url?: string };
  };
  return {
    newSha: result.content?.sha ?? '',
    commitUrl: result.commit?.html_url ?? '',
  };
}
