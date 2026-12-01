// Décor du chalet de Noël, dessiné en SVG (aucune image générée) : mansarde
// bordeaux et or, fenêtre sur une nuit enneigée et une lune en forme de cœur,
// rosace au-dessus de la cheminée, bougies, lanternes, tableau d'un château,
// sapin décoré d'une couronne, d'une clé et de rubans.
const stars = [
  [150, 175],
  [205, 215],
  [330, 160],
  [395, 205],
  [170, 260],
  [410, 270],
  [270, 190],
];
const snow = Array.from({ length: 22 }, (_, i) => ({
  x: 128 + ((i * 47) % 300),
  delay: ((i * 0.83) % 7).toFixed(2),
  dur: (5 + (i % 4)).toFixed(1),
  r: 1.6 + (i % 3) * 0.9,
}));
const bulbs = Array.from({ length: 16 }, (_, i) => ({
  x: 1180 + ((i * 37) % 290),
  y: 300 + i * 19 + ((i * 13) % 20),
  c: ['#ff6b6b', '#ffd166', '#7ff0d0', '#9fc5ff', '#e7a6ff'][i % 5],
}));

const gold = '#e9c46a';
const goldDark = '#a3731f';

function Crown({
  x,
  y,
  s = 1,
  fill = gold,
}: {
  x: number;
  y: number;
  s?: number;
  fill?: string;
}) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M-18 8 L-22 -10 L-9 -2 L0 -16 L9 -2 L22 -10 L18 8 Z"
      fill={fill}
      stroke={goldDark}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  );
}

function Heart({
  x,
  y,
  s = 1,
  fill,
  stroke,
}: {
  x: number;
  y: number;
  s?: number;
  fill: string;
  stroke?: string;
}) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 14 C-22 -2 -18 -22 -5 -20 C-2 -19 0 -16 0 -14 C0 -16 2 -19 5 -20 C18 -22 22 -2 0 14 Z"
      fill={fill}
      stroke={stroke}
      strokeWidth={stroke ? 2 : 0}
    />
  );
}

function Star({
  x,
  y,
  r = 10,
  fill = gold,
}: {
  x: number;
  y: number;
  r?: number;
  fill?: string;
}) {
  const pts = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rr = i % 2 ? r * 0.35 : r;
    return `${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`;
  });
  return <polygon points={pts.join(' ')} fill={fill} />;
}

function Lantern({ x, y, delay }: { x: number; y: number; delay: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle
        className="adv-flame-glow"
        cx="0"
        cy="18"
        r="46"
        fill="#ffb347"
        opacity="0.35"
        filter="url(#adv-glow)"
        style={{ animationDelay: delay }}
      />
      <path
        d="M-8 -26 Q0 -38 8 -26"
        stroke="#3b2414"
        strokeWidth="4"
        fill="none"
      />
      <path d="M-20 -18 H20 L16 -8 H-16 Z" fill="#3b2414" />
      <rect
        x="-16"
        y="-8"
        width="32"
        height="46"
        rx="4"
        fill="#ffd98a"
        opacity="0.85"
      />
      <rect
        x="-16"
        y="-8"
        width="32"
        height="46"
        rx="4"
        fill="none"
        stroke="#3b2414"
        strokeWidth="4"
      />
      <line x1="0" y1="-8" x2="0" y2="38" stroke="#3b2414" strokeWidth="3" />
      <ellipse
        className="adv-candle-flame"
        cx="0"
        cy="18"
        rx="5"
        ry="9"
        fill="#fff1c1"
        style={{ animationDelay: delay }}
      />
      <path d="M-22 38 H22 L18 48 H-18 Z" fill="#3b2414" />
    </g>
  );
}

function Candle({
  x,
  y,
  h,
  delay,
}: {
  x: number;
  y: number;
  h: number;
  delay: string;
}) {
  return (
    <g>
      <rect x={x - 9} y={y - h} width="18" height={h} rx="3" fill="#f3e6c4" />
      <circle
        className="adv-flame-glow"
        cx={x}
        cy={y - h - 12}
        r="20"
        fill="#ffcf6b"
        opacity="0.4"
        filter="url(#adv-glow)"
        style={{ animationDelay: delay }}
      />
      <ellipse
        className="adv-candle-flame"
        cx={x}
        cy={y - h - 10}
        rx="5"
        ry="10"
        fill="#ffd166"
        style={{ animationDelay: delay }}
      />
    </g>
  );
}

function Stocking({ x, color }: { x: number; color: string }) {
  return (
    <g transform={`translate(${x} 486)`} className="adv-stocking">
      <path
        d="M-20 0 H20 V64 Q20 82 4 84 H-26 Q-42 82 -40 68 Q-38 58 -20 58 Z"
        fill={color}
        stroke="#2a0f12"
        strokeWidth="2"
      />
      <rect x="-24" y="-4" width="48" height="18" rx="7" fill="#f4eee0" />
      <Crown x={0} y={40} s={0.55} />
    </g>
  );
}

export default function AdventScene() {
  return (
    <svg
      className="advent-scene-art"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="adv-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a1426" />
          <stop offset="0.6" stopColor="#4a2330" />
          <stop offset="1" stopColor="#5e3324" />
        </linearGradient>
        <linearGradient id="adv-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a2518" />
          <stop offset="1" stopColor="#1f0f0c" />
        </linearGradient>
        <linearGradient id="adv-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d1238" />
          <stop offset="1" stopColor="#33407a" />
        </linearGradient>
        <radialGradient id="adv-fireglow" cx="0.5" cy="0.7" r="0.6">
          <stop offset="0" stopColor="#ffa94d" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffa94d" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="adv-vignette" cx="0.5" cy="0.5" r="0.75">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#12060a" stopOpacity="0.7" />
        </radialGradient>
        <filter id="adv-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <pattern
          id="adv-planks"
          width="120"
          height="900"
          patternUnits="userSpaceOnUse"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="900"
            stroke="#1a0a10"
            strokeOpacity="0.55"
            strokeWidth="3"
          />
          <line
            x1="60"
            y1="0"
            x2="60"
            y2="900"
            stroke="#ffffff"
            strokeOpacity="0.03"
            strokeWidth="2"
          />
        </pattern>
        <clipPath id="adv-chimney">
          <path d="M600 120 H1000 V660 H600 Z" />
        </clipPath>
        <clipPath id="adv-rose">
          <circle cx="800" cy="300" r="92" />
        </clipPath>
        <clipPath id="adv-window">
          <rect x="122" y="150" width="316" height="300" rx="8" />
        </clipPath>
      </defs>

      {/* Mansarde */}
      <rect width="1600" height="660" fill="url(#adv-wall)" />
      <rect width="1600" height="660" fill="url(#adv-planks)" />
      <path d="M0 0 H560 L0 300 Z" fill="#1b0a14" />
      <path d="M1600 0 H1040 L1600 300 Z" fill="#1b0a14" />
      <path d="M0 300 L560 0" stroke="#5a3322" strokeWidth="22" />
      <path d="M1600 300 L1040 0" stroke="#5a3322" strokeWidth="22" />
      <path d="M0 210 L400 0" stroke="#3a1f18" strokeWidth="12" />
      <path d="M1600 210 L1200 0" stroke="#3a1f18" strokeWidth="12" />

      {/* Fenêtre : nuit, neige, sapins, château lointain et lune en cœur */}
      <g>
        <rect x="104" y="132" width="352" height="336" rx="12" fill="#3b2014" />
        <g clipPath="url(#adv-window)">
          <rect
            x="122"
            y="150"
            width="316"
            height="300"
            fill="url(#adv-night)"
          />
          <g className="adv-moon">
            <Heart x={330} y={232} s={2.1} fill="#ffe7a3" />
            <g filter="url(#adv-glow)" opacity="0.7">
              <Heart x={330} y={232} s={2.3} fill="#ffe7a3" />
            </g>
          </g>
          {stars.map(([x, y], i) => (
            <circle
              key={i}
              className="adv-star"
              cx={x}
              cy={y}
              r="2.2"
              fill="#fff"
              style={{ animationDelay: `${i * 0.6}s` }}
            />
          ))}
          <path
            d="M300 372 V350 L312 336 L324 350 V330 L336 316 L348 330 V372 Z"
            fill="#1c2350"
          />
          <circle cx="314" cy="356" r="3" fill="#ffd98a" />
          <circle cx="336" cy="342" r="3" fill="#ffd98a" />
          <path
            d="M122 390 Q210 340 300 382 T438 368 V450 H122 Z"
            fill="#d9e4ff"
          />
          {[150, 190, 400].map((x, i) => (
            <path
              key={x}
              d={`M${x} ${400 - i * 6} l-22 46 h44 z M${x} ${380 - i * 6} l-16 34 h32 z`}
              fill="#20335f"
            />
          ))}
          <path
            d="M122 425 Q240 395 330 428 T438 420 V450 H122 Z"
            fill="#f2f6ff"
          />
          <g className="adv-snow">
            {snow.map((f, i) => (
              <circle
                key={i}
                cx={f.x}
                cy="140"
                r={f.r}
                fill="#fff"
                style={{
                  animationDelay: `${f.delay}s`,
                  animationDuration: `${f.dur}s`,
                }}
              />
            ))}
          </g>
        </g>
        <rect x="272" y="150" width="16" height="300" fill="#3b2014" />
        <rect x="122" y="292" width="316" height="16" fill="#3b2014" />
        <rect x="84" y="466" width="392" height="26" rx="6" fill="#5a3322" />
        <path
          d="M200 492 H360 V530 L280 560 L200 530 Z"
          fill="#8a1f2c"
          stroke={gold}
          strokeWidth="3"
        />
        <Heart x={280} y={516} s={0.7} fill="none" stroke={gold} />
        <path
          d="M92 466 Q180 452 280 462 T468 460 L468 468 H92 Z"
          fill="#f2f6ff"
        />
      </g>

      <Lantern x={80} y={430} delay="0s" />
      <Lantern x={1530} y={440} delay="0.7s" />

      {/* Tableau du château */}
      <g>
        <rect
          x="1450"
          y="160"
          width="120"
          height="140"
          rx="6"
          fill="#1d2450"
          stroke={gold}
          strokeWidth="8"
        />
        <path d="M1470 280 Q1510 250 1550 280 Z" fill="#dfe6ff" />
        <path
          d="M1494 262 V230 L1504 214 L1514 230 V220 L1522 206 L1530 220 V262 Z"
          fill="#c8d2ff"
        />
        <circle cx="1540" cy="190" r="8" fill="#ffe7a3" />
      </g>

      {/* Cheminée en pierre, rosace et manteau */}
      <g>
        <g clipPath="url(#adv-chimney)">
          <rect x="600" y="120" width="400" height="540" fill="#6f625a" />
          {Array.from({ length: 13 }).map((_, row) =>
            Array.from({ length: 6 }).map((__, col) => (
              <rect
                key={`${row}-${col}`}
                x={590 + col * 74 + (row % 2 ? 37 : 0)}
                y={122 + row * 42}
                width="70"
                height="38"
                rx="13"
                fill={['#8a7d72', '#7c7067', '#958a7f'][(row + col) % 3]}
                stroke="#4f4640"
                strokeWidth="2"
              />
            )),
          )}
        </g>
        <path
          d="M590 140 Q800 100 1010 140"
          stroke="#4f4640"
          strokeWidth="10"
          fill="none"
        />
        {/* Rosace : couronne, cœur et étoiles */}
        <circle
          cx="800"
          cy="300"
          r="104"
          fill="#3a2010"
          stroke={gold}
          strokeWidth="10"
        />
        <g clipPath="url(#adv-rose)">
          {Array.from({ length: 8 }).map((_, i) => (
            <path
              key={i}
              d={`M800 300 L${800 + Math.cos((i * Math.PI) / 4) * 130} ${300 + Math.sin((i * Math.PI) / 4) * 130} L${800 + Math.cos(((i + 1) * Math.PI) / 4) * 130} ${300 + Math.sin(((i + 1) * Math.PI) / 4) * 130} Z`}
              fill={i % 2 ? '#2b3f9e' : '#7a1f3a'}
              stroke={gold}
              strokeWidth="3"
            />
          ))}
          <circle
            className="adv-rose-glow"
            cx="800"
            cy="300"
            r="92"
            fill="#ffd98a"
            opacity="0.12"
          />
        </g>
        <Heart x={800} y={312} s={2.1} fill="#b8202f" stroke={gold} />
        <Crown x={800} y={248} s={1.1} />
        {[
          [740, 270],
          [860, 270],
          [760, 350],
          [840, 350],
        ].map(([x, y]) => (
          <Star key={`${x}-${y}`} x={x} y={y} r={11} />
        ))}
        {/* Manteau, houx, bougies et livres */}
        <rect x="548" y="446" width="504" height="38" rx="6" fill="#5a3322" />
        <rect x="560" y="440" width="480" height="10" rx="4" fill="#7a4a2a" />
        <path
          d="M560 446 Q640 470 720 448 Q800 470 880 448 Q960 470 1040 446"
          stroke="#2f6b3e"
          strokeWidth="12"
          fill="none"
        />
        {[600, 660, 940, 1000].map((x) => (
          <circle key={x} cx={x} cy="458" r="6" fill="#d63a3a" />
        ))}
        <Candle x={640} y={440} h={46} delay="0s" />
        <Candle x={672} y={440} h={30} delay="0.4s" />
        <Candle x={960} y={440} h={38} delay="0.8s" />
        {[
          [990, '#7a1f3a', 54],
          [1006, '#2b3f9e', 48],
          [1020, '#7a4a2a', 58],
          [1034, '#2f6b3e', 44],
        ].map(([x, c, h]) => (
          <rect
            key={x as number}
            x={x as number}
            y={440 - (h as number)}
            width="13"
            height={h as number}
            rx="2"
            fill={c as string}
          />
        ))}
        {/* Foyer et feu */}
        <path d="M670 660 V580 Q800 470 930 580 V660 Z" fill="#160b08" />
        <ellipse
          className="adv-fire-glow"
          cx="800"
          cy="630"
          rx="250"
          ry="130"
          fill="url(#adv-fireglow)"
        />
        <g className="adv-fire">
          <path
            className="adv-flame f1"
            d="M720 648 Q735 590 765 602 Q752 540 798 510 Q795 575 835 585 Q842 545 870 538 Q900 600 880 648 Z"
            fill="#e8561f"
          />
          <path
            className="adv-flame f2"
            d="M745 648 Q760 610 785 616 Q780 570 812 548 Q812 600 842 606 Q860 625 852 648 Z"
            fill="#ff9a3d"
          />
          <path
            className="adv-flame f3"
            d="M770 648 Q782 622 800 626 Q802 596 822 584 Q826 618 838 628 Q842 640 834 648 Z"
            fill="#ffe27a"
          />
        </g>
        <rect
          x="716"
          y="642"
          width="168"
          height="16"
          rx="8"
          fill="#4a2518"
          transform="rotate(-5 800 650)"
        />
        <rect
          x="716"
          y="642"
          width="168"
          height="16"
          rx="8"
          fill="#5a3322"
          transform="rotate(6 800 650)"
        />
        <Stocking x={700} color="#8a1f2c" />
        <Stocking x={767} color="#2f6b3e" />
        <Stocking x={834} color="#2b3f9e" />
        <Stocking x={901} color="#8a1f2c" />
      </g>

      {/* Sapin décoré */}
      <g className="adv-tree">
        <rect x="1307" y="600" width="40" height="60" fill="#3b2014" />
        <path d="M1327 190 L1420 350 H1234 Z" fill="#1f5a34" />
        <path d="M1327 260 L1462 460 H1192 Z" fill="#1b5230" />
        <path d="M1327 360 L1500 610 H1154 Z" fill="#17482a" />
        <path
          d="M1228 400 Q1327 450 1436 380 M1190 520 Q1327 580 1470 500"
          stroke={gold}
          strokeWidth="4"
          fill="none"
          strokeDasharray="2 9"
          strokeLinecap="round"
        />
        {bulbs.map((b, i) => (
          <g
            key={i}
            className="adv-bulb"
            style={{ animationDelay: `${(i % 6) * 0.35}s` }}
          >
            <circle
              cx={b.x}
              cy={b.y}
              r="13"
              fill={b.c}
              opacity="0.35"
              filter="url(#adv-glow)"
            />
            <circle cx={b.x} cy={b.y} r="5" fill={b.c} />
          </g>
        ))}
        {[
          [1270, 470],
          [1395, 430],
          [1300, 560],
        ].map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle
              cx={x}
              cy={y}
              r="16"
              fill="#8a1f2c"
              stroke={gold}
              strokeWidth="3"
            />
            <Crown x={x} y={y + 2} s={0.4} />
          </g>
        ))}
        {[
          [1238, 545],
          [1445, 530],
          [1350, 330],
        ].map(([x, y], i) => (
          <g
            key={`${x}-${y}`}
            className="adv-twinkle"
            style={{ animationDelay: `${i * 0.9}s` }}
          >
            <Star x={x} y={y} r={14} />
          </g>
        ))}
        {[
          [1380, 290],
          [1235, 440],
        ].map(([x, y]) => (
          <path
            key={`${x}-${y}`}
            d={`M${x} ${y} q-22 -18 -26 2 q20 8 26 -2 q22 -18 26 2 q-20 8 -26 -2 l-10 26 m10 -26 l10 26`}
            fill="#b8202f"
            stroke="#7a1520"
            strokeWidth="2"
          />
        ))}
        {/* Clé suspendue */}
        <g className="adv-key" transform="translate(1418 450)">
          <line x1="0" y1="-30" x2="0" y2="0" stroke={gold} strokeWidth="2" />
          <circle
            cx="0"
            cy="10"
            r="10"
            fill="none"
            stroke={gold}
            strokeWidth="4"
          />
          <rect x="-2.5" y="20" width="5" height="46" fill={gold} />
          <rect x="2" y="54" width="12" height="5" fill={gold} />
          <rect x="2" y="62" width="9" height="5" fill={gold} />
        </g>
        <g className="adv-topper">
          <circle
            cx="1327"
            cy="180"
            r="38"
            fill={gold}
            opacity="0.45"
            filter="url(#adv-glow)"
          />
          <Crown x={1327} y={184} s={1.6} />
        </g>
      </g>

      {/* Sol et tapis */}
      <rect y="660" width="1600" height="240" fill="url(#adv-floor)" />
      {Array.from({ length: 6 }).map((_, i) => (
        <line
          key={i}
          x1="0"
          y1={690 + i * 40}
          x2="1600"
          y2={690 + i * 40}
          stroke="#140806"
          strokeOpacity="0.5"
          strokeWidth="2"
        />
      ))}
      <ellipse
        cx="800"
        cy="805"
        rx="470"
        ry="92"
        fill="#6e1626"
        stroke={gold}
        strokeWidth="6"
      />
      <ellipse
        cx="800"
        cy="805"
        rx="430"
        ry="76"
        fill="none"
        stroke={gold}
        strokeWidth="2"
        strokeDasharray="14 10"
      />
      <Heart x={800} y={812} s={1.6} fill="none" stroke={gold} />
      <rect width="1600" height="900" fill="url(#adv-vignette)" />
    </svg>
  );
}
