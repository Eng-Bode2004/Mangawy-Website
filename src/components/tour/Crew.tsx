// The Mangawy crew: our own characters, drawn here as SVG (no pictures to
// load, no one else's characters). They present the website in the welcome tour.
import type { ReactNode } from 'react';

export const CREW = ['mawy', 'ren', 'kai', 'yumi', 'hana', 'ryu', 'sora', 'toki'] as const;
export type CrewId = (typeof CREW)[number];
export type Mood = 'smile' | 'happy' | 'wink';

/** Each one's colour: the light behind them, their name tag. */
export const CREW_COLOR: Record<CrewId, string> = {
  mawy: '#ff7a1a',
  ren: '#4f8dff',
  kai: '#3dff9a',
  yumi: '#b07bff',
  hana: '#ff6fae',
  ryu: '#ff4b3e',
  sora: '#ffb347',
  toki: '#00e5ff',
};

const INK = '#1b1226';
const line = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const thin = { ...line, strokeWidth: 3.5 };
const FACE = 'M122 172 C119 226 134 256 172 280 Q200 296 228 280 C266 256 281 226 278 172 C278 112 245 86 200 86 C155 86 122 112 122 172 Z';

const SKIN = {
  light: ['#ffe3cf', '#f6bfa4'],
  warm: ['#f8cda6', '#e3a279'],
  tan: ['#dda074', '#bd7a50'],
} as const;
type Skin = keyof typeof SKIN;

function Eye({ x, id, closed, lashes }: { x: number; id: string; closed: boolean; lashes: boolean }) {
  const y = 206;
  const out = x < 200 ? -1 : 1;
  if (closed) return <path d={`M${x - 20} ${y + 6} Q${x} ${y - 18} ${x + 20} ${y + 6}`} fill="none" {...line} strokeWidth={6} />;
  return (
    <g className="crew-eye">
      <ellipse cx={x} cy={y} rx={20} ry={24} fill="#fff" />
      <ellipse cx={x} cy={y + 2} rx={15.5} ry={21} fill={`url(#${id}-iris)`} />
      <ellipse cx={x} cy={y + 3} rx={7} ry={10} fill={INK} />
      <ellipse cx={x - 5} cy={y - 8} rx={5.5} ry={7} fill="#fff" />
      <circle cx={x + 6} cy={y + 11} r={3} fill="#fff" opacity={0.9} />
      <path d={`M${x - 22} ${y - 8} Q${x} ${y - 36} ${x + 22} ${y - 8}`} fill="none" {...line} strokeWidth={6.5} />
      {lashes && <path d={`M${x + out * 21} ${y - 9} l${out * 9} -7 M${x + out * 17} ${y - 16} l${out * 7} -9`} fill="none" {...line} strokeWidth={4} />}
      <path d={`M${x - 10} ${y + 25} Q${x} ${y + 28} ${x + 10} ${y + 25}`} fill="none" {...thin} strokeWidth={2.5} opacity={0.5} />
    </g>
  );
}

function Head({ id, skin, iris, brow, mood, talking, lashes = false, ears = true, thickBrows = false }: {
  id: string; skin: Skin; iris: [string, string]; brow: string; mood: Mood; talking: boolean; lashes?: boolean; ears?: boolean; thickBrows?: boolean;
}) {
  const [base, shade] = SKIN[skin];
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-iris`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={iris[1]} />
          <stop offset="1" stopColor={iris[0]} />
        </linearGradient>
      </defs>
      <path d="M178 270 L178 326 Q200 342 222 326 L222 270 Z" fill={shade} {...line} />
      {ears && [118, 282].map((x) => <ellipse key={x} cx={x} cy={206} rx={12} ry={18} fill={base} {...line} />)}
      <path d={FACE} fill={base} {...line} />
      {/* The hair's shadow on the forehead */}
      <path d="M126 160 C130 108 160 90 200 90 C240 90 270 108 274 160 C268 184 250 178 200 180 C150 178 132 184 126 160 Z" fill={shade} opacity={0.55} />
      {[146, 254].map((x) => <ellipse key={x} cx={x} cy={241} rx={14} ry={7} fill="#ff6b7d" opacity={skin === 'tan' ? 0.4 : 0.35} />)}
      <Eye x={164} id={id} closed={mood === 'happy'} lashes={lashes} />
      <Eye x={236} id={id} closed={mood !== 'smile'} lashes={lashes} />
      <path d="M147 171 Q163 161 180 169 M253 171 Q237 161 220 169" fill="none" stroke={brow} strokeWidth={thickBrows ? 8 : 5} strokeLinecap="round" />
      <path d="M199 230 l4 3" fill="none" {...thin} opacity={0.6} />
      <g className={talking ? 'crew-mouth-open' : undefined} opacity={talking || mood !== 'smile' ? 1 : 0}>
        <path d="M180 249 Q200 256 220 249 Q218 276 200 277 Q182 276 180 249 Z" fill="#8a2140" {...thin} />
        <path d="M188 268 Q200 260 212 268 Q207 276 200 276 Q193 276 188 268 Z" fill="#ff7f95" />
      </g>
      {(talking || mood === 'smile') && <path className={talking ? 'crew-mouth-shut' : undefined} d="M184 253 Q200 267 216 253" fill="none" {...line} strokeWidth={4.5} />}
    </g>
  );
}

const Body = ({ fill, children }: { fill: string; children?: ReactNode }) => (
  <g transform="translate(0 -14)">
    <path d="M72 510 C74 400 112 346 176 320 Q200 338 224 320 C288 346 326 400 328 510 Z" fill={fill} {...line} />
    {children}
  </g>
);

/** A small closed hand holding something. */
const Hand = ({ x, y, skin }: { x: number; y: number; skin: Skin }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-24 4 C-26 -16 -8 -24 8 -22 C26 -20 28 0 22 14 C14 28 -20 26 -24 4 Z" fill={SKIN[skin][0]} {...line} />
    <path d="M-6 -20 Q-10 -6 -6 6 M8 -20 Q5 -6 8 6" fill="none" {...thin} opacity={0.7} />
  </g>
);

interface Look {
  mood: Mood;
  talking: boolean;
}

const Mawy = (p: Look) => (
  <>
    <path d="M104 200 C88 108 138 58 200 58 C262 58 312 108 296 200 C300 250 288 284 262 298 L138 298 C112 284 100 250 104 200 Z" fill="#d9531a" {...line} />
    <Body fill="#1d2338">
      <path d="M176 320 C140 334 130 360 150 384 Q200 414 250 384 C270 360 260 334 224 320 Q200 350 176 320 Z" fill="#2a3252" {...line} />
      <path d="M178 372 L174 424 M222 372 L226 424" fill="none" stroke="#ff7a1a" strokeWidth={6} strokeLinecap="round" />
      <path d="M176 452 l12 -14 l12 10 l12 -10 l12 14 q-2 20 -24 22 q-22 -2 -24 -22 Z" fill="#ff7a1a" {...thin} />
    </Body>
    <Head id="mawy" skin="light" iris={['#ffd27a', '#e2541b']} brow="#b8410f" ears={false} {...p} />
    <path d="M110 200 C100 112 148 66 200 66 C252 66 300 112 290 200 C282 186 274 170 268 150 C262 174 254 184 242 190 C243 168 238 150 229 136 C221 164 205 182 185 190 C190 170 190 156 185 142 C176 166 162 182 146 188 C148 172 146 160 141 149 C133 168 122 186 110 200 Z" fill="#ff8a2b" {...line} />
    <path d="M136 116 Q166 86 214 92 Q176 98 150 126 Z" fill="#ffc27a" />
    <path d="M200 66 C190 40 214 24 230 34 C214 38 214 52 216 68 Z" fill="#ff8a2b" {...line} />
    {/* Cat-ear headphones */}
    <path d="M104 196 C92 62 308 62 296 196" fill="none" stroke={INK} strokeWidth={21} strokeLinecap="round" />
    <path d="M104 196 C92 62 308 62 296 196" fill="none" stroke="#e9ecff" strokeWidth={11} strokeLinecap="round" />
    <path d="M118 112 L116 50 L166 80 Z M282 112 L284 50 L234 80 Z" fill="#e9ecff" {...line} />
    <path d="M128 96 L127 68 L150 82 Z M272 96 L273 68 L250 82 Z" fill="#00e5ff" className="crew-glow" />
    {[96, 304].map((x) => (
      <g key={x}>
        <rect x={x - 18} y={174} width={36} height={58} rx={17} fill="#e9ecff" {...line} />
        <rect x={x - 8} y={186} width={16} height={34} rx={8} fill="#00e5ff" className="crew-glow" />
      </g>
    ))}
    {/* Waving */}
    <g className="crew-wave">
      <path d="M300 480 C330 450 340 410 338 372 L372 372 C378 420 366 466 340 510 Z" fill="#1d2338" {...line} />
      <path d="M334 374 C324 350 328 330 338 318 C342 300 352 302 352 316 C354 296 366 296 366 314 C370 300 382 304 380 320 C388 314 394 322 390 334 C388 352 384 366 374 376 Z" fill={SKIN.light[0]} {...line} />
    </g>
  </>
);

const Ren = (p: Look) => (
  <>
    <path d="M102 222 L84 196 L102 184 L78 154 L104 144 L90 108 L124 108 L124 72 L156 86 L170 48 L196 74 L224 42 L238 76 L272 62 L272 98 L306 102 L294 136 L320 150 L298 176 L314 200 L296 222 C296 250 280 270 262 280 L138 280 C120 270 104 250 102 222 Z" fill="#1d2f6b" {...line} />
    <Body fill="#2b4fb8">
      <path d="M176 320 L200 380 L224 320 L244 332 L214 510 L186 510 L156 332 Z" fill="#f4f6ff" {...line} />
      <path d="M96 420 Q84 452 84 510 M304 420 Q316 452 316 510" fill="none" {...thin} />
      <path d="M150 330 C130 350 132 372 146 384 C170 372 184 366 200 366 C216 366 230 372 254 384 C268 372 270 350 250 330 Q200 360 150 330 Z" fill="#ff4b5c" {...line} />
    </Body>
    <Head id="ren" skin="light" iris={['#8fd0ff', '#1f55d6']} brow="#16245a" {...p} />
    <path d="M112 196 C104 128 140 84 200 80 C260 84 296 128 288 196 L270 156 L262 194 L240 148 L226 188 L204 142 L184 190 L170 150 L148 194 L138 154 Z" fill="#2f4fae" {...line} />
    <path d="M140 118 L176 96 L166 122 L198 98 L190 126 Z" fill="#7fa6ff" />
    {/* 3D glasses, pushed up */}
    <g transform="rotate(-5 200 122)">
      <path d="M122 108 L278 108 L272 146 L212 146 L204 128 L196 128 L188 146 L128 146 Z" fill="#fff" {...line} />
      <path d="M134 117 L190 117 L183 137 L138 137 Z" fill="#ff4b5c" />
      <path d="M210 117 L266 117 L262 137 L217 137 Z" fill="#00e5ff" />
    </g>
    {/* Popcorn */}
    <g className="crew-prop">
      {[[250, 376, 17], [276, 364, 19], [304, 372, 17], [264, 354, 14], [292, 350, 14]].map(([x, y, r]) => <circle key={`${x}`} cx={x} cy={y} r={r} fill="#fff3c9" {...thin} />)}
      <path d="M232 384 L322 384 L308 486 L246 486 Z" fill="#fff" {...line} />
      <path d="M250 384 L268 384 L270 486 L258 486 Z M286 384 L304 384 L296 486 L284 486 Z" fill="#ff4b5c" />
    </g>
    <Hand x={246} y={436} skin="light" />
  </>
);

const KAI_BACK: [number, number, number][] = [[118, 190, 26], [108, 152, 30], [122, 112, 32], [156, 82, 32], [200, 70, 34], [244, 82, 32], [278, 112, 32], [292, 152, 30], [282, 190, 26], [120, 222, 20], [280, 222, 20]];
const KAI_FRONT: [number, number, number][] = [[134, 146, 22], [160, 128, 24], [196, 134, 24], [232, 126, 25], [264, 144, 22], [178, 104, 28], [220, 100, 28]];
const Curls = ({ of, fill }: { of: [number, number, number][]; fill: string }) => (
  <>
    {of.map(([x, y, r]) => <circle key={`o${x}-${y}`} cx={x} cy={y} r={r + 2.5} fill={INK} />)}
    {of.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r - 2} fill={fill} />)}
  </>
);

const Kai = (p: Look) => (
  <>
    <Curls of={KAI_BACK} fill="#20543c" />
    <Body fill="#c99a56">
      <path d="M176 320 L200 356 L224 320 L238 328 L226 510 L174 510 L162 328 Z" fill="#17352a" {...line} />
      <path d="M100 426 h48 v36 h-48 Z M252 426 h48 v36 h-48 Z" fill="#b28243" {...thin} />
      <path d="M150 334 L112 510" fill="none" stroke="#6b4423" strokeWidth={12} />
    </Body>
    <Head id="kai" skin="tan" iris={['#b6ff8a', '#1d8f55']} brow="#143526" thickBrows {...p} />
    <Curls of={KAI_FRONT} fill="#2f7d58" />
    <path d="M168 92 q12 -14 28 -10 M212 88 q12 -10 24 -4 M144 124 q8 -10 18 -8" fill="none" stroke="#7fe0b0" strokeWidth={6} strokeLinecap="round" />
    {/* Goggles */}
    <path d="M104 142 Q200 88 296 142" fill="none" stroke={INK} strokeWidth={20} />
    <path d="M104 142 Q200 88 296 142" fill="none" stroke="#6b4423" strokeWidth={11} />
    {[168, 232].map((x) => (
      <g key={x}>
        <circle cx={x} cy={114} r={27} fill="#d9a441" {...line} />
        <circle cx={x} cy={114} r={18} fill="#8af4ff" {...thin} />
        <path d={`M${x - 10} 116 q2 -12 12 -13`} fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" />
      </g>
    ))}
    {/* Magnifying glass */}
    <g className="crew-prop">
      <path d="M306 402 L278 458" stroke={INK} strokeWidth={22} strokeLinecap="round" />
      <path d="M306 402 L278 458" stroke="#8a5a2b" strokeWidth={12} strokeLinecap="round" />
      <circle cx={326} cy={364} r={42} fill="#00e5ff" fillOpacity={0.25} stroke={INK} strokeWidth={18} />
      <circle cx={326} cy={364} r={42} fill="none" stroke="#ffd27a" strokeWidth={9} />
      <path d="M304 356 q6 -18 24 -20" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" />
    </g>
    <Hand x={282} y={444} skin="tan" />
  </>
);

const Yumi = (p: Look) => (
  <>
    <path d="M106 190 C92 96 146 60 200 60 C254 60 308 96 294 190 C302 270 330 350 334 456 Q300 474 262 452 L138 452 Q100 474 66 456 C70 350 98 270 106 190 Z" fill="#4c2a86" {...line} />
    <Body fill="#f4f0ff">
      <path d="M176 320 C150 330 130 342 118 360 L188 396 L200 372 L212 396 L282 360 C270 342 250 330 224 320 L200 366 Z" fill="#5b3aa8" {...line} />
      <path d="M200 372 L172 398 L184 432 L200 396 L216 432 L228 398 Z" fill="#ff6fae" {...line} />
    </Body>
    <Head id="yumi" skin="light" iris={['#e4b8ff', '#6a35c9']} brow="#3a1f6b" lashes ears={false} {...p} />
    {[164, 236].map((x) => <circle key={x} cx={x} cy={208} r={30} fill="#fff" fillOpacity={0.1} stroke="#ffd27a" strokeWidth={4.5} />)}
    <path d="M194 204 Q200 199 206 204" fill="none" stroke="#ffd27a" strokeWidth={4.5} />
    <path d="M106 252 C96 112 146 68 200 68 C254 68 304 112 294 252 C290 268 278 272 268 268 C274 232 274 200 266 170 Q250 178 236 172 Q220 180 200 172 Q180 180 164 172 Q150 178 134 170 C126 200 126 232 132 268 C122 272 110 268 106 252 Z" fill="#7547c9" {...line} />
    <path d="M236 172 q2 -18 -2 -34 M164 172 q-2 -18 2 -34 M200 172 v-26" fill="none" {...thin} opacity={0.6} />
    <path d="M128 142 Q160 122 200 122 Q240 122 272 142 Q240 134 200 134 Q160 134 128 142 Z" fill="#c9a6ff" />
    {/* Beret */}
    <path d="M96 104 C96 52 158 26 222 34 C284 42 314 78 298 104 C240 82 160 84 96 104 Z" fill="#ff6fae" {...line} />
    <path d="M208 34 q-2 -14 10 -16" fill="none" {...line} strokeWidth={8} />
    <path d="M124 76 Q150 52 190 50" fill="none" stroke="#ffb5d5" strokeWidth={7} strokeLinecap="round" />
    {/* Open manga */}
    <g className="crew-prop">
      <path d="M200 412 Q160 390 106 404 L98 478 Q156 464 200 486 Q244 464 302 478 L294 404 Q240 390 200 412 Z" fill="#fff" {...line} />
      <path d="M200 412 V486" {...line} />
      <path d="M118 418 L148 414 L146 436 L116 440 Z M158 414 L188 422 L188 444 L156 436 Z M116 450 Q150 440 186 456 L186 468 Q150 454 114 464 Z M212 422 L282 416 L284 440 L212 448 Z M212 458 L244 450 L244 464 L212 472 Z M254 450 L286 450 L288 464 L254 462 Z" fill="#b9a7de" />
    </g>
    <Hand x={100} y={450} skin="light" />
    <Hand x={300} y={450} skin="light" />
  </>
);

const Hana = (p: Look) => (
  <>
    <path d="M200 52 C276 52 316 110 310 196 C308 260 296 300 276 322 L124 322 C104 300 92 260 90 196 C84 110 124 52 200 52 Z" fill="#d8427f" {...line} />
    <Body fill="#6c4fd6">
      <path d="M96 424 Q86 456 86 510 M304 424 Q314 456 314 510" fill="none" {...thin} />
    </Body>
    <Head id="hana" skin="warm" iris={['#ffc38a', '#8a4a1f']} brow="#6b3a1d" lashes ears={false} {...p} />
    {/* Her hijab */}
    <path
      fillRule="evenodd"
      d="M200 52 C276 52 316 110 310 196 C308 250 298 288 280 312 C304 340 306 372 288 398 C250 424 150 424 112 398 C94 372 96 340 120 312 C102 288 92 250 90 196 C84 110 124 52 200 52 Z M200 108 C160 108 132 140 130 190 C130 240 156 278 200 292 C244 278 270 240 270 190 C268 140 240 108 200 108 Z"
      fill="#ff7fb5"
      {...line}
    />
    <path d="M130 190 C132 140 160 108 200 108 C240 108 268 140 270 190 C262 150 238 124 200 124 C162 124 138 150 130 190 Z" fill="#fff0f6" {...thin} />
    <path d="M120 312 C160 346 224 350 280 312 M118 350 C160 384 236 384 286 340 M106 140 Q120 92 168 74" fill="none" {...thin} opacity={0.55} />
    <path d="M118 128 Q136 88 184 74" fill="none" stroke="#ffc3dc" strokeWidth={9} strokeLinecap="round" />
    {/* Flower pin */}
    <g transform="translate(276 118)">
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={0} cy={-13} rx={9} ry={13} transform={`rotate(${a})`} fill="#fff" {...thin} />)}
      <circle r={7} fill="#ffb347" {...thin} />
    </g>
    {/* Phone and messages */}
    <g className="crew-prop">
      <rect x={250} y={364} width={66} height={112} rx={13} fill="#1d2338" {...line} transform="rotate(8 283 420)" />
      <rect x={258} y={374} width={50} height={92} rx={7} fill="#00e5ff" opacity={0.85} transform="rotate(8 283 420)" />
      <path d="M268 390 h26 M266 406 h32 M264 422 h20" stroke="#fff" strokeWidth={7} strokeLinecap="round" />
    </g>
    <Hand x={266} y={450} skin="warm" />
    <g className="crew-pop">
      <path d="M318 300 h50 q14 0 14 14 v18 q0 14 -14 14 h-30 l-16 14 v-14 q-18 0 -18 -14 v-18 q0 -14 14 -14 Z" fill="#fff" {...line} />
      <path d="M344 335 C328 324 330 312 338 312 Q343 312 344 317 Q345 312 350 312 C358 312 360 324 344 335 Z" fill="#ff4b7d" />
    </g>
  </>
);

const Ryu = (p: Look) => (
  <>
    <path d="M104 214 L80 176 L102 166 L80 126 L112 126 L106 80 L142 100 L152 44 L182 84 L208 24 L228 82 L264 44 L264 98 L302 80 L292 126 L326 128 L300 164 L320 180 L296 214 C294 246 280 266 262 278 L138 278 C120 266 106 246 104 214 Z" fill="#a81f1b" {...line} />
    <path d="M296 160 C330 150 346 170 372 158 C360 178 346 186 330 182 C348 194 352 210 370 214 C340 222 314 204 292 176 Z" fill="#f4f6ff" {...line} />
    <Body fill="#f4f6ff">
      <path d="M176 320 L200 392 L224 320 L252 334 L208 440 L208 510 L192 510 L192 440 L148 334 Z" fill="#1d2338" {...line} />
      <path d="M78 452 H322 V484 H76 Z" fill="#ff4b3e" {...line} />
      <path d="M98 420 L112 372 M302 420 L288 372" fill="none" {...thin} />
    </Body>
    <Head id="ryu" skin="tan" iris={['#ffd257', '#c4371a']} brow="#7d1512" thickBrows {...p} />
    <path d="M108 166 C108 112 146 78 200 78 C254 78 292 112 292 166 L272 132 L256 152 L238 120 L216 150 L196 114 L176 150 L158 122 L142 152 L128 134 Z" fill="#ff4b3e" {...line} />
    <path d="M142 112 L166 94 L162 116 L192 92 L186 118 Z" fill="#ff9d7a" />
    {/* Headband */}
    <path d="M110 148 Q200 122 290 148 L290 172 Q200 146 110 172 Z" fill="#f4f6ff" {...line} />
    <path d="M200 127 l6 11 l12 2 l-9 9 l2 12 l-11 -6 l-11 6 l2 -12 l-9 -9 l12 -2 Z" fill="#ffb347" {...thin} />
    <path d="M242 232 l22 -6 M246 224 l4 14 M256 221 l4 14" stroke="#fff" strokeWidth={5} strokeLinecap="round" />
    {/* Trophy */}
    <g className="crew-prop">
      <path d="M62 372 C30 368 34 424 76 422 M146 372 C178 368 174 424 132 422" fill="none" stroke={INK} strokeWidth={18} />
      <path d="M62 372 C30 368 34 424 76 422 M146 372 C178 368 174 424 132 422" fill="none" stroke="#ffb347" strokeWidth={8} />
      <path d="M56 352 H152 C152 416 136 440 104 442 C72 440 56 416 56 352 Z" fill="#ffcf5c" {...line} />
      <path d="M94 440 h20 v20 h-20 Z M74 460 h60 v22 h-60 Z" fill="#d98a1f" {...line} />
      <path d="M72 364 q0 34 14 52" fill="none" stroke="#fff3c9" strokeWidth={8} strokeLinecap="round" />
    </g>
    <Hand x={128} y={444} skin="tan" />
  </>
);

const Sora = (p: Look) => (
  <>
    <path d="M286 214 C344 222 356 300 330 384 C322 366 312 358 300 356 C312 310 306 270 280 250 Z" fill="#8fa3c9" {...line} />
    <path d="M104 200 C90 108 140 60 200 60 C260 60 310 108 296 200 C298 240 288 268 270 282 L130 282 C112 268 102 240 104 200 Z" fill="#8fa3c9" {...line} />
    <Body fill="#12617a">
      <path d="M176 320 L200 366 L224 320 L246 330 L226 510 L174 510 L154 330 Z" fill="#fff" {...line} />
      <path d="M140 392 H260 L270 510 H130 Z" fill="#ff8a2b" {...line} />
      <path d="M150 394 L158 330 M250 394 L242 330" stroke="#ff8a2b" strokeWidth={13} />
      <path d="M176 424 h48 v26 q-24 16 -48 0 Z" fill="#ffb347" {...thin} />
    </Body>
    <Head id="sora" skin="warm" iris={['#8af4ff', '#0f7d99']} brow="#5d6f94" lashes {...p} />
    <path d="M110 208 C98 110 148 68 204 68 C260 68 302 112 290 208 C286 176 272 152 252 136 C230 170 172 190 130 180 C122 188 116 196 110 208 Z" fill="#dbe6ff" {...line} />
    <path d="M150 170 Q200 160 236 126" fill="none" {...thin} opacity={0.5} />
    <path d="M138 126 Q162 92 212 90 Q176 104 156 136 Z" fill="#fff" />
    {/* Shopkeeper's scarf */}
    <path d="M110 126 C130 74 160 56 204 56 C250 56 276 78 292 126 C262 96 232 88 200 88 C168 88 138 98 110 126 Z" fill="#ff8a2b" {...line} />
    <path d="M150 84 l2 0 M178 72 l2 0 M212 70 l2 0 M244 82 l2 0" stroke="#fff3c9" strokeWidth={9} strokeLinecap="round" />
    <circle cx={294} cy={232} r={12} fill="#ff8a2b" {...line} />
    {/* Shopping bag */}
    <g className="crew-prop">
      <path d="M86 392 C86 350 126 350 126 392" fill="none" {...line} strokeWidth={8} />
      <path d="M56 390 H156 L166 484 H46 Z" fill="#ff4b7d" {...line} />
      <path d="M106 416 l7 14 l15 2 l-11 11 l3 15 l-14 -7 l-14 7 l3 -15 l-11 -11 l15 -2 Z" fill="#fff" {...thin} />
    </g>
    <Hand x={106} y={376} skin="warm" />
  </>
);

const Toki = (p: Look) => (
  <>
    <path d="M104 200 C90 104 142 60 200 60 C258 60 310 104 296 200 C304 270 300 330 318 400 Q290 420 262 396 L138 396 Q110 420 82 400 C100 330 96 270 104 200 Z" fill="#3f7f92" {...line} />
    <Body fill="#17415a">
      <path d="M176 320 L148 334 L222 470 L244 440 Z" fill="#8af4ff" {...line} />
      <path d="M224 320 L252 334 L176 470 L154 440 Z" fill="#e9fbff" {...line} />
      <path d="M88 444 H312 V510 H76 Z" fill="#ffb347" {...line} />
      <path d="M92 466 H310" stroke="#d9531a" strokeWidth={8} />
    </Body>
    <Head id="toki" skin="light" iris={['#9ff7ff', '#0b8aa5']} brow="#3f7f92" ears={false} {...p} />
    <path d="M202 72 C146 66 94 112 106 262 C120 256 132 240 132 206 C164 188 192 152 202 108 C212 152 240 188 268 206 C268 240 280 256 294 262 C306 112 258 66 202 72 Z" fill="#8fe3f0" {...line} />
    <path d="M132 206 q-2 -26 8 -46 M268 206 q2 -26 -8 -46" fill="none" {...thin} opacity={0.5} />
    <path d="M130 132 Q150 98 188 92 Q162 112 150 146 Z M270 132 Q256 104 226 94 Q246 116 252 142 Z" fill="#e2fdff" />
    {/* Clock hairpin */}
    <g transform="translate(272 100)">
      <path d="M-30 26 L30 -26" stroke={INK} strokeWidth={13} strokeLinecap="round" />
      <path d="M-30 26 L30 -26" stroke="#ffb347" strokeWidth={6} strokeLinecap="round" />
      <circle r={22} fill="#fff" {...line} />
      <path d="M0 -12 V0 L9 6" fill="none" {...line} strokeWidth={4.5} />
    </g>
    {/* Hourglass */}
    <g className="crew-prop">
      <path d="M262 366 H322 C322 400 298 408 298 420 C298 432 322 440 322 474 H262 C262 440 286 432 286 420 C286 408 262 400 262 366 Z" fill="#dffaff" fillOpacity={0.9} {...line} />
      <path d="M272 388 H312 C306 402 294 408 292 418 C290 408 278 402 272 388 Z M270 470 C274 450 288 446 292 440 C296 446 310 450 314 470 Z" fill="#ffb347" />
      <path d="M254 364 H330 M254 476 H330" stroke={INK} strokeWidth={17} strokeLinecap="round" />
      <path d="M254 364 H330 M254 476 H330" stroke="#ff8a2b" strokeWidth={8} strokeLinecap="round" />
    </g>
    <Hand x={268} y={430} skin="light" />
  </>
);

const DRAW: Record<CrewId, (p: Look) => ReactNode> = { mawy: Mawy, ren: Ren, kai: Kai, yumi: Yumi, hana: Hana, ryu: Ryu, sora: Sora, toki: Toki };

export function Character({ id, mood = 'smile', talking = false, className = '' }: { id: CrewId; mood?: Mood; talking?: boolean; className?: string }) {
  const Draw = DRAW[id];
  return (
    <svg viewBox="30 10 370 478" className={`crew ${className}`} aria-hidden="true" focusable="false">
      <Draw mood={mood} talking={talking} />
    </svg>
  );
}
