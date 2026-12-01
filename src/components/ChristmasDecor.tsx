import { useEffect, useState } from 'react';

const strandY = (x: number) => {
  const t = x / 1200;
  return 17 + 73 * 2 * t * (1 - t);
};

const bulbs = Array.from({ length: 17 }, (_, index) => ({
  x: 35 + index * 70,
  color: ['#f7cf76', '#e9786e', '#93d9b5', '#f7e7ad'][index % 4],
}));
const greenery = Array.from({ length: 43 }, (_, index) => 14 + index * 28);
const ornaments = [
  { x: 165, color: '#c64e4b', length: 20 },
  { x: 385, color: '#e2ba65', length: 25 },
  { x: 600, color: '#d96258', length: 28 },
  { x: 815, color: '#e2ba65', length: 25 },
  { x: 1035, color: '#c64e4b', length: 20 },
];
const treeLights = [
  [137, 73], [117, 104], [155, 109], [99, 137], [139, 142], [177, 154],
  [83, 178], [119, 181], [160, 189], [197, 198], [64, 220], [98, 225],
  [139, 228], [181, 232], [214, 242], [48, 262], [83, 266], [117, 271],
  [160, 274], [201, 273], [231, 288],
] as const;
const treeLightColors = ['#ffe9a1', '#ef8f77', '#a3e2c6', '#f4d27a'];

export function ChristmasTree({ night }: { night: boolean }) {
  const [glowing, setGlowing] = useState<boolean[]>(() => treeLights.map((_, index) => index % 7 === 0));

  useEffect(() => {
    if (!night || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer: number;
    const twinkle = () => {
      setGlowing(current => {
        const next = [...current];
        const index = Math.floor(Math.random() * next.length);
        next[index] = !next[index];
        return next;
      });
      timer = window.setTimeout(twinkle, 260 + Math.random() * 700);
    };
    twinkle();
    return () => window.clearTimeout(timer);
  }, [night]);

  return <svg className="christmas-tree" viewBox="0 0 280 370" role="presentation" focusable="false">
    <defs>
      <linearGradient id="christmas-tree-green" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#3a8064" /><stop offset=".58" stopColor="#1e5b4c" /><stop offset="1" stopColor="#153f3f" /></linearGradient>
      <linearGradient id="christmas-tree-shade" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#439474" /><stop offset="1" stopColor="#1a4b42" /></linearGradient>
    </defs>
    <path d="M126 288h28v66h-28z" fill="#795544" />
    <path d="M140 30 104 99h10L79 160h12L49 226h15L22 302q30 16 63 4 27 16 55 4 27 12 55-4 34 12 63-4l-42-76h15l-42-66h12l-35-61h10z" fill="url(#christmas-tree-green)" stroke="#d2eee0" strokeOpacity=".28" strokeWidth="2" />
    <path d="M140 35 95 122q44 23 90 0Zm0 55-65 110q64 24 130 0Zm0 65L39 278q99 34 202 0Z" fill="url(#christmas-tree-shade)" opacity=".5" />
    <path d="M96 117q43 29 88 0M73 196q67 35 134 0M34 275q106 45 212 0" fill="none" stroke="#d7b979" strokeWidth="3" strokeLinecap="round" />
    <path d="m140 6 7 13 15 2-11 11 3 15-14-7-14 7 3-15-11-11 15-2z" fill="#ffe6a4" />
    {[[121, 83], [154, 119], [105, 154], [176, 177], [83, 211], [135, 221], [191, 240], [65, 273], [112, 285], [164, 270], [216, 286]].map(([x, y], i) =>
      <g key={i}><circle cx={x} cy={y} r={i > 6 ? 7 : 6} fill={['#d96b61', '#f0d18c', '#a9d9d0'][i % 3]} /><circle cx={x - 2} cy={y - 2} r="2" fill="#fff" fillOpacity=".75" /></g>)}
    {[[105, 103], [139, 149], [112, 190], [156, 200], [75, 254], [193, 269], [145, 291]].map(([x, y], i) =>
      <circle key={i} cx={x} cy={y} r="3.5" fill={i % 2 ? '#fff3c4' : '#edb6a0'} />)}
    {treeLights.map(([x, y], i) => <g key={i} className={`christmas-tree-light${night ? ' night' : ''}${night && glowing[i] ? ' glowing' : ''}`} style={{ color: treeLightColors[i % treeLightColors.length] }}>
      <circle cx={x} cy={y} r="7" fill="currentColor" className="christmas-tree-light-halo" />
      <circle cx={x} cy={y} r="2.8" fill="currentColor" />
    </g>)}
    <g className="christmas-presents">
      <path d="M34 319h62v43H34z" fill="#d26b5d" /><path d="M61 319h9v43h-9z" fill="#f4d695" /><path d="M31 313h68v11H31z" fill="#e18470" /><path d="M61 313h9v11h-9z" fill="#f4d695" />
      <path d="M177 326h63v36h-63z" fill="#e7bf75" /><path d="M202 326h10v36h-10z" fill="#b84f4e" /><path d="M174 320h69v11h-69z" fill="#f0ce89" /><path d="M202 320h10v11h-10z" fill="#b84f4e" />
      <path d="M103 337h58v25h-58z" fill="#8eb9ab" /><path d="M127 337h9v25h-9z" fill="#f1d59c" /><path d="M100 332h64v10h-64z" fill="#a9cfc0" /><path d="M127 332h9v10h-9z" fill="#f1d59c" />
      <path d="M65 313c-13-19-19-4 1 0 17-12 19-18 0 0m140 7c-14-19-19-4 1 0 17-12 19-17 0 0m-76 12c-12-14-16-3 0 0 15-9 16-14 0 0" fill="none" stroke="#f4d695" strokeWidth="3" strokeLinecap="round" />
    </g>
  </svg>;
}

export function ChristmasGarland() {
  return <svg className="christmas-lights" viewBox="0 0 1200 110" preserveAspectRatio="none" role="presentation" focusable="false">
      <path d="M0 17 Q600 90 1200 17" fill="none" stroke="#244e44" strokeWidth="4" />
      {greenery.map((x, i) => <g key={x} transform={`translate(${x} ${strandY(x)})`}>
        <ellipse cx="-8" cy="-4" rx="15" ry="4" transform="rotate(28 -8 -4)" fill={i % 3 ? '#316e54' : '#438363'} />
        <ellipse cx="8" cy="-2" rx="15" ry="4" transform="rotate(-28 8 -2)" fill={i % 4 ? '#2b674f' : '#4b8b68'} />
        <circle cx="0" cy="2" r="2.5" fill={i % 5 === 0 ? '#c85b50' : '#30634c'} />
      </g>)}
      {bulbs.map(({ x, color }) => <g key={x}>
        <path d={`M${x} ${strandY(x)}v10`} stroke="#244e44" strokeWidth="2" />
        <ellipse cx={x} cy={strandY(x) + 14} rx="5" ry="7" fill={color} className="christmas-bulb" />
      </g>)}
      {ornaments.map(({ x, color, length }) => <g key={x}>
        <path d={`M${x} ${strandY(x)}v${length}`} stroke="#d6bd8a" strokeWidth="2" />
        <rect x={x - 5} y={strandY(x) + length - 1} width="10" height="4" rx="1" fill="#e5cf9c" />
        <circle cx={x} cy={strandY(x) + length + 12} r="10" fill={color} />
        <circle cx={x - 3} cy={strandY(x) + length + 9} r="3" fill="#fff" fillOpacity=".65" />
      </g>)}
    </svg>;
}

export function ChristmasDecor({ night = false }: { night?: boolean }) {
  return <div className="christmas-decor" aria-hidden="true">
    <ChristmasGarland />
    <ChristmasTree night={night} />
  </div>;
}
