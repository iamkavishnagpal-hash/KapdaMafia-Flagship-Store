export const RECENT_LIMIT = 8;
export function parseRecent(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 100))].slice(0, RECENT_LIMIT);
  } catch { return []; }
}
export function addRecent(ids: string[], id: string): string[] {
  return parseRecent(JSON.stringify([id, ...ids]));
}
