import crypto from 'crypto';
import { dbAll, dbOne } from './client';
import { DEFAULT_STOREFRONT_CMS } from './seed';
import type { StorefrontCmsSettings } from './types';

const KEY = 'site_studio';
const FIELDS = Object.keys(DEFAULT_STOREFRONT_CMS) as (keyof StorefrontCmsSettings)[];

export interface SiteRevision {
  id: string;
  publishedAt: string;
  content: StorefrontCmsSettings;
}

export interface SiteStudioState {
  version: number;
  draftVersion: number;
  draft: StorefrontCmsSettings;
  published: StorefrontCmsSettings;
  history: SiteRevision[];
  lastPublishedAt: string | null;
}

function contentFrom(value: unknown, base: StorefrontCmsSettings): StorefrontCmsSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid site content.');
  const input = value as Record<string, unknown>;
  const content = { ...base };
  for (const key of FIELDS) {
    if (Object.hasOwn(input, key)) {
      const field = input[key];
      if (typeof field !== 'string' || field.length > 300) throw new Error(`Invalid ${key}.`);
      content[key] = field.trim();
    }
  }
  return content;
}

async function readRaw(): Promise<{ raw: string | null; state: SiteStudioState }> {
  const row = await dbOne<{ value_json: string }>('SELECT value_json FROM os_settings WHERE key = ?', [KEY]);
  if (row) return { raw: row.value_json, state: JSON.parse(row.value_json) as SiteStudioState };
  const old = await dbOne<{ value_json: string }>('SELECT value_json FROM os_settings WHERE key = ?', ['storefront_cms']);
  let published = DEFAULT_STOREFRONT_CMS;
  if (old) {
    try { published = contentFrom(JSON.parse(old.value_json), published); } catch { /* Retain defaults for corrupt legacy settings. */ }
  }
  return {
    raw: null,
    state: { version: 0, draftVersion: 0, draft: published, published, history: [], lastPublishedAt: null },
  };
}

async function compareAndSwap(previous: string | null, next: SiteStudioState): Promise<void> {
  const now = new Date().toISOString();
  const rows = await dbAll<{ value_json: string }>(
    `INSERT INTO os_settings (key, value_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
     WHERE os_settings.value_json = ? RETURNING value_json`,
    [KEY, JSON.stringify(next), now, previous ?? '']
  );
  if (rows.length !== 1) throw new Error('Site content changed in another session. Reload and try again.');
}

export async function getSiteStudio(): Promise<SiteStudioState> {
  return (await readRaw()).state;
}

export async function getPublishedSiteCms(): Promise<StorefrontCmsSettings> {
  return (await readRaw()).state.published;
}

export async function saveSiteDraft(input: unknown, expectedVersion: number): Promise<SiteStudioState> {
  const { raw, state } = await readRaw();
  if (state.version !== expectedVersion) throw new Error('Site content changed in another session. Reload and try again.');
  const next = {
    ...state,
    version: state.version + 1,
    draftVersion: state.draftVersion + 1,
    draft: contentFrom(input, state.draft),
  };
  await compareAndSwap(raw, next);
  return next;
}

export async function publishSiteDraft(expectedVersion: number): Promise<SiteStudioState> {
  const { raw, state } = await readRaw();
  if (state.version !== expectedVersion) throw new Error('Site content changed in another session. Reload and try again.');
  const now = new Date().toISOString();
  const next = {
    ...state,
    version: state.version + 1,
    published: state.draft,
    history: [...state.history, { id: crypto.randomUUID(), publishedAt: now, content: state.draft }].slice(-20),
    lastPublishedAt: now,
  };
  await compareAndSwap(raw, next);
  return next;
}

export async function rollbackSiteRevision(revisionId: string, expectedVersion: number): Promise<SiteStudioState> {
  const { raw, state } = await readRaw();
  if (state.version !== expectedVersion) throw new Error('Site content changed in another session. Reload and try again.');
  const revision = state.history.find((entry) => entry.id === revisionId);
  if (!revision) throw new Error('Revision not found.');
  const now = new Date().toISOString();
  const next = {
    ...state,
    version: state.version + 1,
    draftVersion: state.draftVersion + 1,
    draft: revision.content,
    published: revision.content,
    history: [...state.history, { id: crypto.randomUUID(), publishedAt: now, content: revision.content }].slice(-20),
    lastPublishedAt: now,
  };
  await compareAndSwap(raw, next);
  return next;
}
