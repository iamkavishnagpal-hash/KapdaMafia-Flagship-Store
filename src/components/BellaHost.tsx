'use client';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
const Assistant = dynamic(() => import('./BellaAssistant'), { ssr: false });
export default function BellaHost() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener('km-ask-bella', show);
    return () => window.removeEventListener('km-ask-bella', show);
  }, []);
  return open ? <Assistant onClose={() => setOpen(false)} /> : null;
}
