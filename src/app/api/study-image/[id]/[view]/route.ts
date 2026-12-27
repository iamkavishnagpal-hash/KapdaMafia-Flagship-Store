import { studyCatalog } from '@/lib/commerce/study-catalog';

export async function GET(_request: Request, { params }: { params: Promise<{id:string;view:string}> }) {
  const { id, view } = await params;
  const p = studyCatalog.find(x => x.id === id);
  if (!p || !['front','back'].includes(view)) return new Response(null,{status:404});
  const back = view === 'back', color = p.color;
  let shape = '';
  if (p.category === 'shoes') {
    shape = `<path d="M65 285 Q90 250 114 191 L175 185 Q205 226 274 237 L333 264 Q359 273 367 298 L358 317 L73 317 Z" fill="url(#cloth)" stroke="#242424" stroke-width="3"/>
      <path d="M70 298 Q190 315 365 295 L361 319 Q225 339 67 321Z" fill="#dedbd1" stroke="#777" stroke-width="3"/>
      <path d="M115 205 Q145 230 186 218 L230 250 L162 273 L93 274Z" fill="${back?'#57524c':'#77736c'}" opacity=".75"/>
      ${Array.from({length:5},(_,i)=>`<path d="M${180+i*9} ${224+i*5} l-23 17" stroke="#e5dfd2" stroke-width="4"/>`).join('')}`;
  } else if (['pants','denim'].includes(p.category)) {
    shape = `<path d="M131 75 L268 75 L282 155 L263 352 L207 352 L199 188 L184 352 L121 352 L112 154Z" fill="url(#cloth)" stroke="#333" stroke-width="2"/>
      <path d="M130 85 H269 M199 91 V165 M136 103 l25 35 M261 103 l-25 35 M123 340 h60 M207 340 h57" fill="none" stroke="#b7a998" opacity=".65" stroke-width="2"/>
      ${back?'<path d="M137 110 h42 v36 h-39z M219 110 h42 v36 h-39z" fill="none" stroke="#b7a998" stroke-width="2"/>':''}`;
  } else {
    const outer = ['hoodies','jackets'].includes(p.category), vest = p.category==='vests';
    shape = `<path d="M145 89 Q164 81 171 73 Q200 91 229 73 L257 89 ${vest?'L249 147':'L301 112 L340 202 L298 219 L272 165'} L270 326 Q200 337 130 326 L128 165 ${vest?'L116 147':'L102 219 L60 202 L99 112'}Z" fill="url(#cloth)" stroke="#333" stroke-width="2"/>
      <path d="M171 74 Q200 ${back?85:113} 229 74" fill="none" stroke="#171717" stroke-width="6"/>
      <path d="M133 315 Q200 324 267 315 M128 166 L145 105 M272 166 L255 105" fill="none" stroke="#c7b7a5" opacity=".5" stroke-width="2"/>
      ${outer?'<path d="M170 76 Q145 33 173 26 Q200 12 227 26 Q255 34 230 76 Q199 94 170 76Z" fill="url(#cloth)" stroke="#444" stroke-width="3"/><path d="M158 255 l-10 32 h104 l-10 -32z" fill="none" stroke="#aaa" opacity=".5"/>':''}
      ${back?'<path d="M152 134 Q200 145 248 134" stroke="#b9a997" fill="none" stroke-width="2"/>':'<path d="M225 133 h17 v5 h-17z" fill="#c5b49a" opacity=".8"/>'}`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs>
    <linearGradient id="cloth" x1="0" y1="0" x2="1" y2=".8"><stop stop-color="${color}"/><stop offset=".32" stop-color="${color}"/><stop offset=".65" stop-color="${color}" stop-opacity=".88"/><stop offset="1" stop-color="#181818"/></linearGradient>
    <filter id="shadow" x="-30%" y="-50%" width="160%" height="200%"><feGaussianBlur stdDeviation="9"/></filter></defs>
    <ellipse cx="200" cy="342" rx="115" ry="12" fill="#27231f" opacity=".16" filter="url(#shadow)"/>${shape}</svg>`;
  return new Response(svg,{headers:{'Content-Type':'image/svg+xml','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"}});
}
