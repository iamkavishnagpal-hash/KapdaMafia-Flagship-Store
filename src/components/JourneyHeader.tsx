import Link from 'next/link';
import styles from './Journey.module.css';

type Stage = 'bag' | 'checkout' | 'tracking';
const stages: { id: Stage; label: string; href: string }[] = [
  { id: 'bag', label: 'Bag', href: '/cart' },
  { id: 'checkout', label: 'Checkout', href: '/checkout' },
  { id: 'tracking', label: 'Tracking', href: '/track-order' },
];

export default function JourneyHeader({ stage, title }: { stage: Stage; title: string }) {
  return <header className={styles.journeyHeader}>
    <nav aria-label="Shopping journey">
      <ol className={styles.steps}>
        {(stage === 'tracking' ? stages.slice(2) : stages.slice(0,2)).map((step, index) => <li key={step.id}>
          {index > 0 && <span className={styles.stepDivider} aria-hidden="true">/</span>}
          <Link href={step.href} aria-current={stage === step.id ? 'step' : undefined}>{step.label}</Link>
        </li>)}
        {stage === 'tracking' && <li><span className={styles.stepDivider} aria-hidden="true">/</span><Link href="/support">Support</Link></li>}
      </ol>
    </nav>
    <h1>{title}</h1>
  </header>;
}
