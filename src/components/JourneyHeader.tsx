import Link from 'next/link';
import styles from './Journey.module.css';

type Stage = 'bag' | 'checkout' | 'tracking';
const stages: { id: Stage; label: string }[] = [
  { id: 'bag', label: 'Bag' },
  { id: 'checkout', label: 'Checkout' },
  { id: 'tracking', label: 'Tracking' },
];

export default function JourneyHeader({ stage, title }: { stage: Stage; title: string }) {
  return <header className={styles.journeyHeader}>
    <nav aria-label="Shopping journey">
      <ol className={styles.steps}>
        {stages.map((step, index) => <li key={step.id} data-current={stage === step.id}>
          <span className={styles.stepNumber} aria-hidden="true">0{index + 1}</span>
          {stage === 'checkout' && step.id === 'bag'
            ? <Link href="/cart">Bag</Link>
            : <span aria-current={stage === step.id ? 'step' : undefined}>{step.label}</span>}
        </li>)}
      </ol>
    </nav>
    <h1>{title}</h1>
  </header>;
}
