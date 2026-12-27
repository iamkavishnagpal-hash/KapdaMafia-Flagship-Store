'use client';
import { useEffect, useState } from 'react';
import styles from './DevicePreview.module.css';
export default function DevicePreview(){
  const [width,setWidth]=useState(390);
  const [scale,setScale]=useState(1);
  useEffect(()=>{
    const fit=()=>setScale(Math.max(.3,Math.min(1,(window.innerHeight-112)/844,(window.innerWidth-32)/width)));
    fit();window.addEventListener('resize',fit);return ()=>window.removeEventListener('resize',fit);
  },[width]);
  const [screen,setScreen]=useState('gateway');
  const source=screen==='gateway'?'/?study=1':'/store/'+screen+'?study=1';
  return <main className={styles.preview}>
    <header><strong>Storefront preview</strong>
      <label>Viewport <select value={width} onChange={e=>setWidth(Number(e.target.value))}>
        <option value={360}>360 px</option><option value={390}>390 px</option><option value={430}>430 px</option><option value={768}>768 px</option>
      </select></label>
      <label>Screen <select value={screen} onChange={e=>setScreen(e.target.value)}>
        <option value="gateway">Entrance</option><option value="clothing">Kapda Mafia</option><option value="shoes">Shoes Mafia</option>
      </select></label>
      <a href={source} target="_blank" rel="noreferrer">Open full page ↗</a>
    </header>
    <div className={styles.stage}><div className={styles.frameShell} style={{width:width*scale,height:844*scale}}>
      <iframe key={source} title="Responsive storefront preview" src={source} width={width} height="844" style={{transform:'scale('+scale+')'}}/>
    </div></div>
  </main>;
}
