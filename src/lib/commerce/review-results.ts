import { record } from './checkout-server';

export type PublicReviews = {
  count: number; average: number | null;
  reviews: { rating: number; body: string; createdAt: string }[];
};
export function isPublicReviews(value: unknown): value is PublicReviews {
  if (!record(value) || !Number.isSafeInteger(value.count) || Number(value.count) < 0 ||
    !(value.average === null || (typeof value.average === 'number' && value.average >= 1 && value.average <= 5)) ||
    !Array.isArray(value.reviews) || value.reviews.length > 20) return false;
  return value.reviews.every(r => record(r) && Number.isInteger(r.rating) && Number(r.rating) >= 1 &&
    Number(r.rating) <= 5 && typeof r.body === 'string' && r.body.length <= 2000 &&
    typeof r.createdAt === 'string' && Number.isFinite(Date.parse(r.createdAt)));
}
