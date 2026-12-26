'use client';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import styles from './BellaExperience.module.css';
const Games = dynamic(() => import('./BellaGames'), { ssr: false, loading: () => <p>Loading games…</p> });
export default function BellaWorldGames({ concept }: { concept: boolean }) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { queueMicrotask(() => setReady(true)); }, []);
  return open ? <Games concept={concept} /> : <button className={styles.primary} disabled={!ready} type="button" onClick={() => setOpen(true)}>Start playing</button>;
}
