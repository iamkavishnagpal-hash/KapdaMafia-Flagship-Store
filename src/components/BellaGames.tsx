'use client';
import { useState } from 'react';
import styles from './BellaExperience.module.css';
import BellaPortrait from './BellaPortrait';

export default function BellaGames({ concept }: { concept: boolean }) {
  const positions = [[18,30],[72,24],[46,72],[82,70],[28,65]];
  const [turn, setTurn] = useState(0);
  const [care, setCare] = useState('Bella is resting.');
  const [water, setWater] = useState(false);
  const [reaction, setReaction] = useState(0);
  const [x,y] = positions[turn % positions.length];
  return <div className={styles.worldGrid}>
    <div className={styles.game}>
      <h3>Catch the yarn</h3><p>Tap the yarn or use Tab and Enter to catch it.</p>
      <div className={styles.gameBoard}>
        {concept && <div className={styles.gameCat} key={turn}><BellaPortrait pose="clothing-reaction" /></div>}
        <button type="button" aria-label="Catch the yarn" style={{ left: x + '%', top: y + '%' }}
          onClick={() => setTurn(n => n + 1)}>◎</button>
      </div>
      <p aria-live="polite">Catches · {turn}</p>
      <button type="button" onClick={() => setTurn(0)}>Reset</button>
    </div>
    <div className={styles.game}>
      <h3>Care for Bella</h3><p>A fictional, pressure-free moment with Bella.</p>
      {concept && <div className={styles.careCat} key={reaction}><BellaPortrait pose={reaction ? 'footwear-reaction' : 'sitting'} /></div>}
      <div className={styles.gameActions} onClick={() => setReaction(n => n + 1)}>
        <button type="button" onClick={() => { setWater(true); setCare('The virtual water bowl is full.'); }}>Fill bowl</button>
        <button type="button" onClick={() => setCare('Bella leans into the petting.')}>Pet</button>
        <button type="button" onClick={() => setCare('Bella watches the yarn with interest.')}>Play</button>
        <button type="button" onClick={() => setCare('Bella curls up to sleep.')}>Rest</button>
      </div>
      <p aria-live="polite">{care} {water && 'Water bowl full.'}</p>
    </div>
  </div>;
}
