'use client';
import { useEffect, useRef } from 'react';
import styles from './CollectionRefine.module.css';

export default function CollectionRefine({ active, children }: { active: boolean; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const previousOverflow = useRef<string | null>(null);
  const unlock = () => {
    if (previousOverflow.current !== null) {
      document.body.style.overflow = previousOverflow.current;
      previousOverflow.current = null;
    }
  };
  useEffect(() => () => {
    if (previousOverflow.current !== null) document.body.style.overflow = previousOverflow.current;
  }, []);
  const open = () => {
    if (!dialog.current || dialog.current.open) return;
    previousOverflow.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current.showModal();
  };
  return <div className={styles.control}>
    <button ref={trigger} type="button" className={styles.trigger} onClick={open} aria-haspopup="dialog">
      <span>Refine products{active && <small> · Active</small>}</span><span aria-hidden="true">☷</span>
    </button>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="collection-refine-title"
      onClose={() => { unlock(); trigger.current?.focus(); }}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className={styles.panel} onSubmit={() => dialog.current?.close()}
        onClick={event => { if (event.target instanceof Element && event.target.closest('a')) dialog.current?.close(); }}>
        <header><div><p>Collection</p><h2 id="collection-refine-title">Filter collection</h2></div>
          <button type="button" className={styles.close} onClick={() => dialog.current?.close()} aria-label="Close filters">×</button></header>
        {children}
      </div>
    </dialog>
  </div>;
}
