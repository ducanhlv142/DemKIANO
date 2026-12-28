import type { ReactNode } from 'react';
import type { StageId } from './stages';

const R = (n: number) => Array.from({ length: n }, (_, i) => i);
type Cloth = [dark: string, light: string, deep: string, trim: string];
const CLOTH: Record<'nhung' | 'jazz' | 'nhahat' | 'trang', Cloth> = {
  nhung: ['#5c0a1f', '#b8203f', '#430615', '#f0b978'], jazz: ['#142a5c', '#3557a8', '#0c1b40', '#ff9a8a'],
  nhahat: ['#0a5a43', '#23a17a', '#074331', '#e2b65a'], trang: ['#10304a', '#2c5f7f', '#0a2135', '#ffe08a'],
};
/** Tấm rèm đứng: mỗi nếp là một dải sáng tối, gấu có viền tua. */
function Drape({ id, c, folds }: { id: string; c: Cloth; folds: number }) {
  return <svg className="drape" viewBox={`0 0 ${folds * 20} 200`} preserveAspectRatio="none">
    <defs><linearGradient id={id}><stop offset="0" stopColor={c[0]} /><stop offset=".42" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></linearGradient></defs>
    {R(folds).map((i) => <path key={i} d={`M${i * 20} 0h20.4v194q-10 7 -20.4 0z`} fill={`url(#${id})`} />)}
    {R(folds).map((i) => <path key={i} d={`M${i * 20} 188q10 7 20.4 0v5q-10 7 -20.4 0z`} fill={c[3]} />)}
  </svg>;
}
function Swags({ id, c, n }: { id: string; c: Cloth; n: number }) {
  return <svg className="fill" viewBox={`0 0 ${n * 100} 100`} preserveAspectRatio="none">
    <defs><linearGradient id={id} x2="0" y2="1"><stop offset="0" stopColor={c[2]} /><stop offset="1" stopColor={c[1]} /></linearGradient></defs>
    {R(n).map((i) => <g key={i} transform={`translate(${i * 100})`}><path d="M0 0h100v46Q50 140 0 46z" fill={`url(#${id})`} />
      <path d="M8 0Q14 62 50 80Q86 62 92 0M24 0Q30 40 50 54Q70 40 76 0" fill="none" stroke={c[2]} strokeWidth="1.5" opacity=".7" vectorEffect="non-scaling-stroke" />
      <path d="M0 46Q50 140 100 46" fill="none" stroke={c[3]} strokeWidth="4" vectorEffect="non-scaling-stroke" /></g>)}
  </svg>;
}
const Fabric = ({ k }: { k: keyof typeof CLOTH }) => <><div className="wing l"><Drape id={`w-${k}`} c={CLOTH[k]} folds={5} /></div><div className="wing r"><Drape id={`w-${k}`} c={CLOTH[k]} folds={5} /></div></>;
const Boards = ({ id, a, b, line }: { id: string; a: string; b: string; line: string }) => <svg className="floor" viewBox="0 0 1200 200" preserveAspectRatio="none">
  <defs><linearGradient id={id} x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
  <path d="M0 0h1200v200H0z" fill={`url(#${id})`} />{R(15).map((i) => <path key={i} d={`M${600 + (i - 7) * 95} 0L${600 + (i - 7) * 175} 200`} stroke={line} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />)}<path d="M0 0h1200" stroke={line} strokeWidth="4" /></svg>;
const Beams = () => <><i className="beam b1" /><i className="beam b2" /></>;
/** Các hạt nhỏ trôi trong luồng sáng: bụi, đom đóm. Vị trí cố định theo chỉ số để không nhảy khi vẽ lại. */
const Motes = ({ n, cls }: { n: number; cls: string }) => <>{R(n).map((i) => <i key={i} className={`mote ${cls}`} style={{ left: `${(i * 37 + 11) % 97}%`, top: `${(i * 53 + 17) % 88}%`, animationDelay: `${-(i * 1.7) % 11}s`, animationDuration: `${8 + (i % 5) * 1.6}s` }} />)}</>;

function Lantern({ c, d, shape = 0 }: { c: string; d: string; shape?: number }) {
  const w = shape ? 20 : 27;
  return <svg viewBox="0 0 70 130" className="lantern"><path d="M35 0V24M35 88v14" stroke="#ffd98a" strokeWidth="2.5" /><path d={`M35 28C${35 - w * 1.5} 28 ${35 - w * 1.5} 84 35 84S${35 + w * 1.5} 28 35 28z`} fill={c} />
    <path d="M35 28C16 34 16 78 35 84M35 28C54 34 54 78 35 84M35 28V84" fill="none" stroke={d} strokeWidth="2" /><ellipse cx="35" cy="56" rx="13" ry="20" fill="#fff3c4" opacity=".55" /><path d="M24 23h22v7H24zM24 82h22v7H24z" fill="#5a2410" /><path d="M29 100h12l-2 28h-8z" fill={c} /></svg>;
}
const LAN: [string, string][] = [['#e8412c', '#a81f12'], ['#ffb02e', '#c96f08'], ['#2fa58c', '#14695a'], ['#e85a8a', '#a52a58'], ['#f0642a', '#b03a0c'], ['#4a8fd8', '#235c9c']];
const Tiles = ({ id, a, b, edge }: { id: string; a: string; b: string; edge: string }) => <svg className="fill" viewBox="0 0 1200 60" preserveAspectRatio="none">
  <defs><linearGradient id={id} x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs><path d="M0 0h1200v44H0z" fill={`url(#${id})`} />
  {R(40).map((i) => <path key={i} d={`M${i * 30} 0v42a15 13 0 0 0 30 0V0`} fill="none" stroke={edge} strokeWidth="2" vectorEffect="non-scaling-stroke" />)}{R(40).map((i) => <ellipse key={i} cx={i * 30 + 15} cy="44" rx="14" ry="12" fill={i % 2 ? a : b} stroke={edge} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />)}</svg>;

const Bricks = () => <svg className="fill"><defs><pattern id="gach" width="64" height="36" patternUnits="userSpaceOnUse"><path d="M0 0h64v36H0z" fill="#0d1730" /><path d="M1 1h62v16H1zM-31 19h62v16h-62zM33 19h62v16H33z" fill="#18274d" /><path d="M1 1h62v16H1z" fill="#1d2f5b" /></pattern></defs><path d="M0 0h4000v3000H0z" fill="url(#gach)" /></svg>;
const Column = () => <svg className="fill" viewBox="0 0 100 800" preserveAspectRatio="none"><path d="M0 0h100v800H0z" fill="#e9e2d2" /><path d="M14 60h72v690H14z" fill="#fffdf6" />{[22, 36, 50, 64, 78].map((x) => <path key={x} d={`M${x - 3} 84h6v644h-6z`} fill="#d9cfba" />)}<path d="M4 40h92l-8 26H12zM8 728h84l6 32H2z" fill="#d6a548" /><path d="M4 40h92v7H4zM2 752h96v8H2z" fill="#a87722" /></svg>;
const Tree = () => <svg className="fill tree" viewBox="0 0 200 800" preserveAspectRatio="xMidYMin slice"><path d="M70 800C84 560 60 380 74 200h24c-8 180 8 380 14 600z" fill="#0a1a22" /><path d="M84 420q50 -40 84 -46M80 520q-40 -40 -80 -50" stroke="#0a1a22" strokeWidth="9" fill="none" />
  {[[60, 90, 92], [140, 180, 78], [30, 240, 84], [120, 320, 70], [20, 420, 64], [150, 400, 52]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={i % 2 ? '#123c42' : '#0d2c35'} />)}{[[40, 60, 34], [130, 150, 28], [20, 210, 30]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#1c5454" />)}</svg>;
const House = () => <svg className="fill" viewBox="0 0 120 800" preserveAspectRatio="none"><path d="M0 0h120v800H0z" fill="#e0a02c" /><path d="M0 0h120v800H0z" fill="#8a3a10" opacity=".28" /><path d="M0 560h120v240H0z" fill="#7a3212" opacity=".5" />
  {[150, 440].map((y) => <g key={y}><path d={`M22 ${y}h76v170H22z`} fill="#4a1d0c" /><path d={`M28 ${y + 6}h30v158H28zM62 ${y + 6}h30v158H62z`} fill="#2f7466" />{R(11).map((i) => <path key={i} d={`M31 ${y + 16 + i * 13}h24M65 ${y + 16 + i * 13}h24`} stroke="#174b41" strokeWidth="4" />)}<path d={`M16 ${y + 170}h88v10H16z`} fill="#6b2b10" /></g>)}</svg>;
const Pillar = () => <svg className="fill" viewBox="0 0 120 800" preserveAspectRatio="none"><path d="M0 0h120v800H0z" fill="#c79a4b" />{R(50).map((i) => <path key={i} d={`M0 ${i * 16}h120`} stroke="#8d6424" strokeWidth="3" />)}<path d="M20 0v800M96 0v800" stroke="#7a1a10" strokeWidth="3" /><path d="M42 0h40v800H42z" fill="#b3241a" /><path d="M42 0h11v800H42z" fill="#e0503c" /><path d="M72 0h10v800H72z" fill="#741009" />
  {[70, 700].map((y) => <path key={y} d={`M38 ${y}h48v34H38z`} fill="#f0b73c" />)}<path d="M62 150c26 20 -26 50 0 80s-26 50 0 80s-26 50 0 80s-26 50 0 80s-26 50 0 80s-20 40 0 70" fill="none" stroke="#f7c95a" strokeWidth="7" strokeLinecap="round" /></svg>;
const Koi = ({ c }: { c: string }) => <svg viewBox="0 0 120 60" className="koi"><path d="M34 30C24 18 10 10 2 8c6 14 6 30 0 44c10 -2 24 -10 32 -22z" fill="#ffcf5c" /><path d="M26 30C42 6 80 4 112 28C82 56 44 54 26 30z" fill={c} /><path d="M58 13q10 -13 26 -10l-4 12z" fill="#ffcf5c" /><path d="M46 20q10 10 0 20M60 15q12 15 0 31M74 15q10 15 0 30" fill="none" stroke="#ffe6b0" strokeWidth="3" /><circle cx="97" cy="24" r="4" fill="#fff" /><circle cx="98" cy="24" r="2" fill="#111" /></svg>;

const SCENE: Record<StageId, ReactNode> = {
  nhung: <><div className="wall" /><Boards id="f-nhung" a="#9a5238" b="#3f1a14" line="rgba(44,16,12,.55)" /><Beams /><Motes n={14} cls="dust" /><Fabric k="nhung" /><div className="top"><Swags id="s-nhung" c={CLOTH.nhung} n={8} /></div></>,
  jazz: <><div className="wall"><Bricks /></div><Boards id="f-jazz" a="#4a2c3c" b="#170d1c" line="rgba(8,6,14,.6)" /><Motes n={10} cls="dust" />
    <div className="wing l"><svg viewBox="0 0 100 300" className="neon n1"><path d="M58 40v120M58 40l28 14v34L58 74" /><ellipse cx="42" cy="164" rx="18" ry="13" transform="rotate(-18 42 164)" /></svg></div>
    <div className="wing r"><svg viewBox="0 0 100 300" className="neon n2"><path d="M22 60h56v110H22zM40 60v110M59 60v110" /><path d="M36 60v58h9V60M55 60v58h9V60" /></svg></div>
    {[24, 50, 76].map((x, i) => <div key={x} className="pendant" style={{ left: `${x}%`, animationDelay: `${-i * 1.3}s` }}><i /><svg viewBox="0 0 80 50"><path d="M36 0h8v14h-8zM14 42Q18 14 40 14T66 42z" fill="#2b2230" /><path d="M14 42Q18 14 40 14v28z" fill="#473a50" /><ellipse cx="40" cy="42" rx="26" ry="5" fill="#ffe9bd" /></svg></div>)}
    <div className="top"><Swags id="s-jazz" c={CLOTH.jazz} n={10} /></div></>,
  nhahat: <><div className="wall" /><svg className="fill arch" viewBox="0 0 1200 800" preserveAspectRatio="none">{[90, 330, 570, 810, 1050].map((x) => <path key={x} d={`M${x - 70} 640V230a100 110 0 0 1 200 0v410z`} fill="#fdf8ec" stroke="#dcc99c" strokeWidth="3" vectorEffect="non-scaling-stroke" />)}</svg><Boards id="f-nhahat" a="#e7d3aa" b="#c39c5e" line="rgba(140,100,40,.35)" /><Beams /><Motes n={10} cls="dust" />
    <div className="wing l col"><Column /></div><div className="wing r col"><Column /></div><div className="top"><Swags id="s-nhahat" c={CLOTH.nhahat} n={8} /></div></>,
  trang: <><div className="wall" />{R(26).map((i) => <i key={i} className="star" style={{ left: `${(i * 41 + 7) % 99}%`, top: `${(i * 29 + 5) % 52}%`, animationDelay: `${-(i % 7) * 0.8}s`, scale: String(0.6 + (i % 4) * 0.3) }} />)}<i className="moon" />
    <svg className="cloud c1" viewBox="0 0 300 70"><path d="M20 60q-24 -26 20 -30q10 -30 50 -20q30 -20 60 6q50 -12 56 18q60 -4 60 26z" fill="#9cc3d6" /></svg><svg className="cloud c2" viewBox="0 0 300 70"><path d="M20 60q-24 -26 20 -30q10 -30 50 -20q30 -20 60 6q50 -12 56 18q60 -4 60 26z" fill="#9cc3d6" /></svg>
    <svg className="floor hills" viewBox="0 0 1200 300" preserveAspectRatio="none"><path d="M0 110C200 20 340 60 520 100S900 0 1200 80v220H0z" fill="#1d5563" /><path d="M0 170C260 90 420 150 640 160S1000 90 1200 150v150H0z" fill="#14434d" /><path d="M0 220h1200v80H0z" fill="#4b3a2b" /><path d="M0 220h1200v8H0zM0 250h1200v3H0z" fill="#2c2018" /></svg>
    <Motes n={16} cls="fly" /><div className="wing l"><Tree /></div><div className="wing r"><Tree /></div>
    <div className="top bulbs"><svg className="fill" viewBox="0 0 1200 60" preserveAspectRatio="none"><path d="M0 0Q150 80 300 0Q450 80 600 0Q750 80 900 0Q1050 80 1200 0" fill="none" stroke="#08161f" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></svg>{R(20).map((i) => { const x = (i + 0.5) / 20, u = (x * 4) % 1; return <i key={i} style={{ left: `${x * 100}%`, top: `${u * (1 - u) * 4 * 66}%`, animationDelay: `${-(i % 4) * 0.7}s` }} />; })}</div></>,
  denlong: <><div className="wall" /><div className="floor river"><i /><i /><i />{R(6).map((i) => <span key={i} style={{ left: `${8 + i * 16}%`, top: `${22 + ((i * 31) % 52)}%`, animationDelay: `${-i * 2.1}s` }} />)}</div>
    <div className="wing l col"><House /></div><div className="wing r col"><House /></div>
    <div className="hangs">{[2, 6.4, 28, 72, 93.6, 98].map((x, i) => <div key={x} className="hang" style={{ left: `${x}%`, animationDelay: `${-(i * 0.9) % 5}s`, marginTop: `${(i % 3) * 7 - 6}px` }}><Lantern c={LAN[i]![0]} d={LAN[i]![1]} shape={i % 2} /></div>)}</div><div className="top"><Tiles id="n-denlong" a="#a5502c" b="#6e2c17" edge="#3d150a" /></div></>,
  roinuoc: <><div className="wall" /><svg className="fill arch" viewBox="0 0 1200 800" preserveAspectRatio="none">{R(34).map((i) => <path key={i} d={`M0 ${i * 20}h1200`} stroke="#0a332f" strokeWidth="7" opacity=".55" />)}</svg>
    <div className="floor water"><i /><i /><i /><div className="swim s1"><Koi c="#e8412c" /></div><div className="swim s2"><Koi c="#f08a2a" /></div></div><Motes n={8} cls="dust" />
    <div className="wing l col"><Pillar /></div><div className="wing r col"><Pillar /></div><div className="top"><Tiles id="n-roinuoc" a="#c2432c" b="#8a2014" edge="#4b0d08" /></div></>,
};
/** Phông nền trang trí; mọi hình ở đây đều ẩn với trình đọc màn hình. */
export function Stage({ id, live = false }: { id: StageId; live?: boolean }) {
  return <div className="stage" data-stage={id} data-h={live ? 'stage' : undefined} aria-hidden="true">{SCENE[id]}<i className="glow" /></div>;
}
function Shutter() { return <svg className="fill" viewBox="0 0 400 600" preserveAspectRatio="none"><path d="M0 0h400v600H0z" fill="#5a2410" />{R(4).map((i) => <g key={i} transform={`translate(${i * 100})`}><path d="M5 0h90v600H5z" fill="#2c6c5f" /><path d="M5 0h10v600H5z" fill="#3f8b7b" />{[30, 220, 410].map((y) => <g key={y}><path d={`M20 ${y}h62v160H20z`} fill="#1b4c43" />{R(9).map((k) => <path key={k} d={`M24 ${y + 12 + k * 17}h54`} stroke="#3a8172" strokeWidth="7" />)}</g>)}</g>)}</svg>; }
function Blind() { return <svg className="fill" viewBox="0 0 400 600" preserveAspectRatio="none"><path d="M0 0h400v600H0z" fill="#cfa050" />{R(50).map((i) => <path key={i} d={`M0 ${i * 12 + 10}h400`} stroke="#8f6526" strokeWidth="2.6" />)}{[60, 200, 340].map((x) => <path key={x} d={`M${x} 0v600`} stroke="#8a2014" strokeWidth="5" />)}<path d="M0 570h400v30H0z" fill="#a52a1c" /><path d="M0 570h400v6H0z" fill="#f0b73c" /></svg>; }
/** Màn che: khép ở màn hình đầu, mở khi vào tập. */
export function Curtain({ id, open }: { id: StageId; open: boolean }) {
  const half = id === 'denlong' ? <Shutter /> : id === 'roinuoc' ? <Blind /> : <Drape id={`c-${id}`} c={CLOTH[id]} folds={9} />;
  return <div className="curtain" data-stage={id} data-open={open} aria-hidden="true"><div className="half l">{half}</div><div className="half r">{half}</div><div className="top">{id === 'denlong' ? <Tiles id="ct-d" a="#a5502c" b="#6e2c17" edge="#3d150a" /> : id === 'roinuoc' ? <Tiles id="ct-r" a="#c2432c" b="#8a2014" edge="#4b0d08" /> : <Swags id={`cs-${id}`} c={CLOTH[id]} n={8} />}</div></div>;
}
