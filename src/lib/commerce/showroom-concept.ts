// Concept artwork is restricted to development and preview deployments.
export function showroomConceptEnabled() {
  return process.env.KM_SHOWROOM_CONCEPT !== 'false' &&
    (process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'preview');
}

// Only an explicitly approved local asset can replace the illustrated directory.
export function approvedFoyerPath(): string | undefined {
  const path = process.env.COMMERCE_APPROVED_FOYER_PATH;
  if (process.env.COMMERCE_FOYER_APPROVED !== 'true' || !path ||
    !/^\/media\/approved\/[a-zA-Z0-9_-]+\.(webp|jpg|jpeg|png)$/.test(path)) return undefined;
  return path;
}

export function approvedBellaPath(): string | undefined {
  const path = process.env.COMMERCE_APPROVED_BELLA_PATH;
  if (process.env.COMMERCE_BELLA_APPROVED !== 'true' || !path ||
    !/^\/media\/approved\/[a-zA-Z0-9_-]+\.(webp|png)$/.test(path)) return undefined;
  return path;
}
