import styles from './BellaPortrait.module.css';

export default function BellaPortrait({ pose = 'sitting', className = '' }: {
  pose?: 'sitting' | 'clothing-reaction' | 'footwear-reaction'; className?: string;
}) {
  return <span className={styles.portrait + ' ' + className} data-pose={pose} aria-hidden="true">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/assets/bella/character/concept-sitting.webp" alt="" decoding="async" />
  </span>;
}
