import styles from './OrderProgress.module.css';

const stages = [
  { id: 'pending', title: 'Order received', detail: 'Your order has been recorded.' },
  { id: 'processing', title: 'Processing', detail: 'The store is preparing your order.' },
  { id: 'dispatched', title: 'Dispatched', detail: 'Your order has been dispatched.' },
  { id: 'delivered', title: 'Delivered', detail: 'Delivery has been recorded.' }
] as const;

export function orderStage(status: string): number {
  if (status === 'paid') return 0;
  return stages.findIndex(stage => stage.id === status);
}

export default function OrderProgress({ status }: { status: string }) {
  const current = orderStage(status);
  const terminal = status === 'cancelled' || status === 'refunded';
  if (current < 0) return <div className={styles.notice} role="status">
    <strong>{terminal ? (status === 'cancelled' ? 'Order cancelled' : 'Order refunded') : 'Status unavailable'}</strong>
    <p>{terminal ? 'Contact the store if you need help with this order.' : 'The store has not provided a recognized status.'}</p>
  </div>;
  return <ol className={styles.timeline} aria-label="Order progress">
    {stages.map((stage,i) => <li key={stage.id} data-state={i < current ? 'complete' : i === current ? 'current' : 'upcoming'} aria-current={i === current ? 'step' : undefined}>
      <span className={styles.dot} aria-hidden="true">{i < current ? '✓' : i + 1}</span>
      <div><strong>{stage.title}</strong>{i === current && <p>{stage.detail}</p>}</div>
    </li>)}
  </ol>;
}
