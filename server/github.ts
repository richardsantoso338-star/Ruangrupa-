import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SAFE_SLUG_RE = /^[A-Za-z0-9_.-]+$/;
const SAFE_BRANCH_RE = /^[A-Za-z0-9._/-]{1,80}$/;

const IGNORED_DIRS = new Set([
  '.git',
  '.data',
  '.gradle',
  'node_modules',
  'dist',
  'build',
  'coverage',
  'temp_repo',
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per file safety cap

export interface GithubConfigInfo {
  configured: boolean;
  owner: string;
  repo: string;
  defaultBranch: string;
}

export interface WorkspaceFileEntry {
  relPath: string;
  absPath: string;
  size: number;
}

export interface GithubPushResult {
  ok: true;
  owner: string;
  repo: string;
  branch: string;
  commitSha: string;
  commitUrl: string;
  changedFilesCount: number;
  totalFilesScanned: number;
  changedPaths: string[];
}

export function getGithubConfig(): GithubConfigInfo {
  const rawOwner = (process.env.GITHUB_REPO_OWNER || 'richardsantoso338-star').trim();
  const rawRepo = (process.env.GITHUB_REPO_NAME || 'Ruangrupa-Living-CRM').trim();
  const owner = SAFE_SLUG_RE.test(rawOwner) ? rawOwner : 'richardsantoso338-star';
  const repo = SAFE_SLUG_RE.test(rawRepo) ? rawRepo : 'Ruangrupa-Living-CRM';
  const token = (process.env.GITHUB_TOKEN || '').trim();
  return {
    configured: token.length > 0,
    owner,
    repo,
    defaultBranch: 'main',
  };
}

function shouldIgnoreEntry(name: string, relPath: string, isDirectory: boolean): boolean {
  if (isDirectory) {
    return IGNORED_DIRS.has(name);
  }
  if (name === '.DS_Store' || name === 'bun.lock' || name === 'bun.lockb') return true;
  if (name.endsWith('.log')) return true;
  // Exclude all .env* files except .env.example
  if (name.startsWith('.env') && name !== '.env.example') return true;
  // Never include nested git or temp artifacts
  if (relPath.startsWith('.git/') || relPath.startsWith('.data/')) return true;
  return false;
}

export function collectWorkspaceFiles(rootDir = process.cwd()): WorkspaceFileEntry[] {
  const resolvedRoot = path.resolve(rootDir);
  const rootPrefix = resolvedRoot.endsWith(path.sep) ? resolvedRoot : `${resolvedRoot}${path.sep}`;
  const results: WorkspaceFileEntry[] = [];

  function walk(currentDir: string, relPrefix: string) {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      const absPath = path.resolve(currentDir, entry.name);
      if (!absPath.startsWith(rootPrefix)) continue;

      if (entry.isDirectory()) {
        if (shouldIgnoreEntry(entry.name, relPath, true)) continue;
        walk(absPath, relPath);
      } else if (entry.isFile()) {
        if (shouldIgnoreEntry(entry.name, relPath, false)) continue;
        try {
          const stat = fs.statSync(absPath);
          if (stat.size <= MAX_FILE_BYTES) {
            results.push({ relPath, absPath, size: stat.size });
          }
        } catch {
          // ignore unreadable files
        }
      }
    }
  }

  walk(resolvedRoot, '');
  results.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return results;
}

function computeGitBlobSha(content: Buffer): string {
  const header = Buffer.from(`blob ${content.length}\0`, 'utf8');
  return crypto.createHash('sha1').update(header).update(content).digest('hex');
}

function validateBranchName(branch: string): string {
  const clean = branch.trim();
  if (
    !clean ||
    !SAFE_BRANCH_RE.test(clean) ||
    clean.startsWith('/') ||
    clean.endsWith('/') ||
    clean.includes('..') ||
    clean.includes('//')
  ) {
    throw new Error('Nama branch GitHub tidak valid.');
  }
  return clean;
}

async function githubApiFetch<T>(
  apiPath: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const url = new URL(`https://api.github.com${apiPath}`);
  if (url.origin !== 'https://api.github.com') {
    throw new Error('Origin GitHub API tidak valid.');
  }

  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('Accept', 'application/vnd.github+json');
  headers.set('X-GitHub-Api-Version', '2022-11-28');
  headers.set('User-Agent', 'Ruangrupa-Living-CRM-AIStudio');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url.toString(), { ...init, headers });
  const text = await res.text();
  let parsed: unknown = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { message: text };
    }
  }

  if (!res.ok) {
    const errObj = parsed as { message?: string };
    const err = new Error(errObj?.message || `GitHub API error HTTP ${res.status}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }

  return parsed as T;
}

function encodeRefBranch(branch: string): string {
  return branch
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export async function pushWorkspaceToGithub(params: {
  branch?: string;
  commitMessage?: string;
}): Promise<GithubPushResult> {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  if (!token) {
    const err = new Error(
      'GITHUB_TOKEN belum dikonfigurasi di AI Studio Secrets. Tambahkan token GitHub terlebih dahulu.'
    ) as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  const cfg = getGithubConfig();
  const owner = encodeURIComponent(cfg.owner);
  const repo = encodeURIComponent(cfg.repo);
  const targetBranch = validateBranchName(params.branch || cfg.defaultBranch);
  const cleanMessage =
    typeof params.commitMessage === 'string' && params.commitMessage.trim()
      ? params.commitMessage.trim().slice(0, 200)
      : 'Update kode terbaru dari AI Studio';

  // 1. Check target branch ref, or fall back to default branch to create a new branch
  let branchExists = true;
  let baseCommitSha = '';
  try {
    const refData = await githubApiFetch<{ object: { sha: string } }>(
      `/repos/${owner}/${repo}/git/ref/heads/${encodeRefBranch(targetBranch)}`,
      token
    );
    baseCommitSha = refData.object.sha;
  } catch (err) {
    const status = (err as { status?: number }).status;
    if (status !== 404) throw err;
    branchExists = false;
    const repoMeta = await githubApiFetch<{ default_branch: string }>(
      `/repos/${owner}/${repo}`,
      token
    );
    const defaultRef = await githubApiFetch<{ object: { sha: string } }>(
      `/repos/${owner}/${repo}/git/ref/heads/${encodeRefBranch(repoMeta.default_branch)}`,
      token
    );
    baseCommitSha = defaultRef.object.sha;
  }

  // 2. Get base commit & existing tree to diff file SHA-1 hashes
  const baseCommit = await githubApiFetch<{ tree: { sha: string } }>(
    `/repos/${owner}/${repo}/git/commits/${encodeURIComponent(baseCommitSha)}`,
    token
  );
  const baseTreeSha = baseCommit.tree.sha;

  const existingTree = await githubApiFetch<{
    tree: Array<{ path: string; type: string; sha: string }>;
  }>(`/repos/${owner}/${repo}/git/trees/${encodeURIComponent(baseTreeSha)}?recursive=1`, token);

  const remoteBlobMap = new Map<string, string>();
  for (const item of existingTree.tree || []) {
    if (item.type === 'blob') {
      remoteBlobMap.set(item.path, item.sha);
    }
  }

  // 3. Collect workspace files and find changed/new files
  const files = collectWorkspaceFiles();
  const changedFiles: Array<{ relPath: string; content: Buffer }> = [];
  for (const f of files) {
    const content = fs.readFileSync(f.absPath);
    const localSha = computeGitBlobSha(content);
    if (remoteBlobMap.get(f.relPath) !== localSha) {
      changedFiles.push({ relPath: f.relPath, content });
    }
  }

  if (changedFiles.length === 0) {
    return {
      ok: true,
      owner: cfg.owner,
      repo: cfg.repo,
      branch: targetBranch,
      commitSha: baseCommitSha,
      commitUrl: `https://github.com/${cfg.owner}/${cfg.repo}/commit/${baseCommitSha}`,
      changedFilesCount: 0,
      totalFilesScanned: files.length,
      changedPaths: [],
    };
  }

  // 4. Create blobs in small batches
  const createdTreeEntries: Array<{
    path: string;
    mode: '100644';
    type: 'blob';
    sha: string;
  }> = [];

  const BATCH_SIZE = 6;
  for (let i = 0; i < changedFiles.length; i += BATCH_SIZE) {
    const batch = changedFiles.slice(i, i + BATCH_SIZE);
    const uploaded = await Promise.all(
      batch.map(async (item) => {
        const blobRes = await githubApiFetch<{ sha: string }>(
          `/repos/${owner}/${repo}/git/blobs`,
          token,
          {
            method: 'POST',
            body: JSON.stringify({
              content: item.content.toString('base64'),
              encoding: 'base64',
            }),
          }
        );
        return {
          path: item.relPath,
          mode: '100644' as const,
          type: 'blob' as const,
          sha: blobRes.sha,
        };
      })
    );
    createdTreeEntries.push(...uploaded);
  }

  // 5. Create tree based on baseTreeSha
  const newTree = await githubApiFetch<{ sha: string }>(
    `/repos/${owner}/${repo}/git/trees`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        base_tree: baseTreeSha,
        tree: createdTreeEntries,
      }),
    }
  );

  // 6. Create commit
  const newCommit = await githubApiFetch<{ sha: string; html_url?: string }>(
    `/repos/${owner}/${repo}/git/commits`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        message: cleanMessage,
        tree: newTree.sha,
        parents: [baseCommitSha],
      }),
    }
  );

  // 7. Update or create branch ref
  if (branchExists) {
    await githubApiFetch(
      `/repos/${owner}/${repo}/git/refs/heads/${encodeRefBranch(targetBranch)}`,
      token,
      {
        method: 'PATCH',
        body: JSON.stringify({ sha: newCommit.sha, force: false }),
      }
    );
  } else {
    await githubApiFetch(`/repos/${owner}/${repo}/git/refs`, token, {
      method: 'POST',
      body: JSON.stringify({
        ref: `refs/heads/${targetBranch}`,
        sha: newCommit.sha,
      }),
    });
  }

  return {
    ok: true,
    owner: cfg.owner,
    repo: cfg.repo,
    branch: targetBranch,
    commitSha: newCommit.sha,
    commitUrl:
      newCommit.html_url || `https://github.com/${cfg.owner}/${cfg.repo}/commit/${newCommit.sha}`,
    changedFilesCount: changedFiles.length,
    totalFilesScanned: files.length,
    changedPaths: changedFiles.map((f) => f.relPath),
  };
}

// Lightweight CRC32 table for standard PKZIP archive generation (no external dependency needed)
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildWorkspaceZipBuffer(): Buffer {
  const files = collectWorkspaceFiles();
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const f of files) {
    const data = fs.readFileSync(f.absPath);
    const nameBuf = Buffer.from(f.relPath, 'utf8');
    const crc = crc32(data);

    // Local file header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(0, 8); // compression: STORE
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, nameBuf, data);

    // Central directory header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + data.length;
  }

  const centralDirBuf = Buffer.concat(centralChunks);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(files.length, 8);
  endRecord.writeUInt16LE(files.length, 10);
  endRecord.writeUInt32LE(centralDirBuf.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDirBuf, endRecord]);
}
