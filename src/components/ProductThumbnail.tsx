'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './ProductThumbnail.module.css';

// Decorative thumbnails sit beside the product name in bag and checkout.
export default function ProductThumbnail({ src, className, lazy = false }: { src: string; className?: string; lazy?: boolean }) {
  const image = useRef<HTMLImageElement>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  useEffect(() => {
    if (image.current?.complete && image.current.naturalWidth === 0) setFailedSrc(src);
  }, [src]);
  const failed = failedSrc === src || !src;
  return <span className={styles.thumbnail + (className ? ' ' + className : '')} aria-hidden="true" data-image-unavailable={failed || undefined}>
    {failed ? <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="3" y="4" width="18" height="16" rx="1"/><path d="m4 16 5-5 4 4 3-3 5 5"/><circle cx="15.5" cy="8.5" r="1.5"/>
    </svg><small>No image</small></> :
      // eslint-disable-next-line @next/next/no-img-element
      <img ref={image} src={src} alt="" loading={lazy ? 'lazy' : 'eager'} onError={() => setFailedSrc(src)} />}
  </span>;
}
