// Architectural wayfinding artwork. This is an illustration, not store photography.
export default function StoreBayIllustration({ world }: { world: 'clothing' | 'shoes' }) {
  const clothing = world === 'clothing';
  const wall = 'bay-wall-' + world;
  const floor = 'bay-floor-' + world;
  return <svg viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true" width="100%" height="100%">
    <defs>
      <linearGradient id={wall} x1="0" y1="0" x2=".8" y2="1">
        <stop stopColor={clothing ? '#493524' : '#30464d'} />
        <stop offset=".55" stopColor={clothing ? '#30241b' : '#202d32'} />
        <stop offset="1" stopColor={clothing ? '#1d1712' : '#151d20'} />
      </linearGradient>
      <linearGradient id={floor} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={clothing ? '#39291d' : '#26383e'} />
        <stop offset="1" stopColor="#101112" />
      </linearGradient>
    </defs>
    <path d="M0 0H600V600H0Z" fill={clothing ? '#211b16' : '#151d20'} />
    <path d="M0 0L83 70H517L600 0M0 600L83 470H517L600 600M83 70V470M517 70V470"
      fill="none" stroke={clothing ? '#70553a' : '#405b63'} strokeWidth="2" />
    <path d="M83 70H517V470H83Z" fill={`url(#${wall})`} stroke="#76634d" strokeWidth="2" />
    <path d="M0 600L83 470H517L600 600Z" fill={`url(#${floor})`} />
    <path d="M96 82H504V456H96Z" fill="none" stroke="#b39b78" strokeOpacity=".24" />
    <path d="M105 88H495M105 452H495M0 530L83 470M600 530L517 470"
      fill="none" stroke={clothing ? '#a47e51' : '#64818a'} strokeOpacity=".65" />
    {clothing ? <g fill="none" stroke="#b39770" strokeWidth="2" strokeLinejoin="round">
      <path d="M129 183H471M138 183V410M462 183V410M126 410H150M450 410H474" />
      {[166, 232, 298, 364].map((x, i) => <g key={x} transform={`translate(${x} ${i % 2 ? 202 : 198})`}>
        <path d="M43 -12q9-9 15-1q4 5-3 11l-8 6v9l29 10 20 23-16 13-12-14v77H23V47L12 61-4 48l19-23 29-10V5" fill={i % 2 ? '#34291e' : '#423224'} />
        <path d="M44 15q4 22 23 10M25 115h41M14 29l11 17M77 29 66 46" strokeOpacity=".6" />
      </g>)}
    </g> : <g fill="none" stroke="#8da6ad" strokeWidth="2" strokeLinejoin="round">
      {[180, 277, 374].map(y => <g key={y} transform={`translate(0 ${y})`}>
        <path d="M112 45H488l-10 9H122Z" fill="#29383d" />
        {[146, 266, 386].map(x => <g key={x} transform={`translate(${x} 0)`}>
          <path d="M0 38l4-19q8 9 17 5l12-14 11 4 10 13 28 5q8 2 9 9H0Z" fill="#30434a" />
          <path d="M3 36h86M36 18l10 5m-14 0 10 5M8 24l8 4 12 1M2 43h88" />
        </g>)}
      </g>)}
    </g>}
    <path d="M0 600L83 470H517L600 600" fill="none" stroke="#685744" strokeWidth="2" />
  </svg>;
}
