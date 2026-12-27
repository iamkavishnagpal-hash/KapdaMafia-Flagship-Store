import { rpc } from '@/lib/commerce/checkout-server';
import { isPublicReviews } from '@/lib/commerce/review-results';
import ProductReviews from './ProductReviews';

export default async function ProductReviewsSection({ productId }: { productId: string }) {
  const result = await rpc('commerce_reviews_public_v1', { p_product: productId });
  if (!result.ok || !isPublicReviews(result.data)) return null;
  return <ProductReviews productId={productId} data={result.data} />;
}
