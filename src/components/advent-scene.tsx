// Décor du chalet de Noël, dessiné en SVG (aucune image générée) : fenêtre sur
// une nuit enneigée et une lune en forme de cœur, cheminée, chaussettes à
// couronne, sapin et guirlande lumineuse.
const stars = [
  [150, 210],
  [210, 250],
  [300, 205],
  [370, 240],
  [180, 300],
  [395, 300],
  [260, 280],
];
const snow = Array.from({ length: 14 }, (_, i) => ({
  x: 135 + ((i * 53) % 270),
  delay: (i * 0.73) % 6,
  r: 2 + (i % 3),
}));
const bulbs = Array.from({ length: 19 }, (_, i) => {
  const x = 40 + i * 85;
  const y = 70 + Math.sin(i * 0.9) * 10 + (i % 2) * 22;
  return {
    x,
    y,
    c: ['#ff6b6b', '#ffd166', '#6be3a5', '#7cc6ff', '#d69bff'][i % 5],
  };
});
const ornaments = [
  [1290, 330, '#e5484d'],
  [1345, 385, '#ffd166'],
  [1260, 430, '#7cc6ff'],
  [1395, 470, '#e5484d'],
  [1320, 500, '#d69bff'],
  [1230, 540, '#ffd166'],
  [1430, 560, '#6be3a5'],
  [1300, 590, '#7cc6ff'],
] as const;

function Crown({
  x,
  y,
  s = 1,
  fill = '#f4c95d',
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
      stroke="#8a5a12"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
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
          <stop offset="0" stopColor="#2a160f" />
          <stop offset="0.7" stopColor="#4a2a19" />
          <stop offset="1" stopColor="#5b331d" />
        </linearGradient>
        <linearGradient id="adv-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a3119" />
          <stop offset="1" stopColor="#2b160c" />
        </linearGradient>
        <linearGradient id="adv-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1430" />
          <stop offset="1" stopColor="#24386b" />
        </linearGradient>
        <radialGradient id="adv-fireglow" cx="0.5" cy="0.75" r="0.6">
          <stop offset="0" stopColor="#ffb347" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="adv-vignette" cx="0.5" cy="0.55" r="0.75">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.6" />
        </radialGradient>
        <filter id="adv-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <pattern
          id="adv-planks"
          width="160"
          height="900"
          patternUnits="userSpaceOnUse"
        >
          <rect width="160" height="900" fill="none" />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="900"
            stroke="#1d0e08"
            strokeOpacity="0.5"
            strokeWidth="3"
          />
        </pattern>
        <clipPath id="adv-chimney">
          <rect x="610" y="0" width="380" height="660" />
        </clipPath>
        <pattern
          id="adv-rug"
          width="60"
          height="30"
          patternUnits="userSpaceOnUse"
        >
          <rect width="60" height="30" fill="#8e2a2a" />
          <path
            d="M0 15 L15 5 L30 15 L45 5 L60 15"
            stroke="#c9a14a"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M0 25 L15 15 L30 25 L45 15 L60 25"
            stroke="#5e1a1a"
            strokeWidth="2"
            fill="none"
          />
        </pattern>
      </defs>

      {/* Murs et plafond mansardé */}
      <rect width="1600" height="660" fill="url(#adv-wall)" />
      <rect width="1600" height="660" fill="url(#adv-planks)" />
      <path d="M0 0 H520 L0 260 Z" fill="#1a0c07" />
      <path d="M1600 0 H1080 L1600 260 Z" fill="#1a0c07" />
      <path d="M0 260 L520 0" stroke="#6b3d22" strokeWidth="18" />
      <path d="M1600 260 L1080 0" stroke="#6b3d22" strokeWidth="18" />

      {/* Fenêtre : nuit, neige et lune en cœur */}
      <g>
        <rect x="110" y="160" width="320" height="320" rx="10" fill="#3b2012" />
        <rect x="128" y="178" width="284" height="284" fill="url(#adv-night)" />
        <g className="adv-moon">
          <path
            d="M330 238 c0 -18 -22 -26 -32 -10 c-10 -16 -32 -8 -32 10 c0 22 32 40 32 40 s32 -18 32 -40 z"
            fill="#ffe9a8"
            filter="url(#adv-glow)"
            opacity="0.8"
          />
          <path
            d="M330 238 c0 -18 -22 -26 -32 -10 c-10 -16 -32 -8 -32 10 c0 22 32 40 32 40 s32 -18 32 -40 z"
            fill="#fff3c9"
          />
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
          d="M128 400 Q200 350 270 395 T412 380 V462 H128 Z"
          fill="#dfe9ff"
        />
        <path
          d="M128 430 Q230 400 320 430 T412 425 V462 H128 Z"
          fill="#f4f8ff"
        />
        <g className="adv-snow">
          {snow.map((f, i) => (
            <circle
              key={i}
              cx={f.x}
              cy="170"
              r={f.r}
              fill="#fff"
              style={{ animationDelay: `${f.delay}s` }}
            />
          ))}
        </g>
        <rect x="262" y="178" width="16" height="284" fill="#3b2012" />
        <rect x="128" y="312" width="284" height="16" fill="#3b2012" />
        <rect x="96" y="474" width="348" height="22" rx="6" fill="#5a331d" />
        <path
          d="M104 474 Q180 460 270 470 T436 468 L436 476 H104 Z"
          fill="#f4f8ff"
        />
      </g>

      {/* Guirlande lumineuse */}
      <path
        d={`M${bulbs.map((b) => `${b.x} ${b.y - 8}`).join(' L')}`}
        stroke="#1f2a17"
        strokeWidth="3"
        fill="none"
      />
      {bulbs.map((b, i) => (
        <g
          key={i}
          className="adv-bulb"
          style={{ animationDelay: `${(i % 5) * 0.45}s` }}
        >
          <circle
            cx={b.x}
            cy={b.y}
            r="12"
            fill={b.c}
            opacity="0.35"
            filter="url(#adv-glow)"
          />
          <ellipse cx={b.x} cy={b.y} rx="6" ry="9" fill={b.c} />
        </g>
      ))}

      {/* Cheminée en pierre */}
      <g>
        <rect x="610" y="0" width="380" height="660" fill="#6d6259" />
        <g clipPath="url(#adv-chimney)">
          {Array.from({ length: 11 }).map((_, row) =>
            Array.from({ length: 5 }).map((__, col) => (
              <rect
                key={`${row}-${col}`}
                x={612 + col * 76 + (row % 2 ? 38 : 0) - 38}
                y={row * 44 + 2}
                width="72"
                height="40"
                rx="14"
                fill={['#857a70', '#7a6f66', '#8f847a'][(row + col) % 3]}
                stroke="#4f4640"
                strokeWidth="2"
              />
            )),
          )}
        </g>
        <rect x="560" y="440" width="480" height="34" rx="6" fill="#5a331d" />
        <rect x="570" y="436" width="460" height="10" rx="4" fill="#7a4a2a" />
        <path d="M680 660 V560 Q800 470 920 560 V660 Z" fill="#1a0f0a" />
        <ellipse
          cx="800"
          cy="610"
          rx="220"
          ry="120"
          fill="url(#adv-fireglow)"
        />
        <g className="adv-fire">
          <path
            d="M740 650 Q760 580 790 600 Q780 540 820 520 Q815 580 850 590 Q870 610 860 650 Z"
            fill="#ff8a3d"
          />
          <path
            d="M765 650 Q780 610 800 618 Q800 580 822 565 Q822 605 842 615 Q848 632 840 650 Z"
            fill="#ffd166"
          />
        </g>
        <rect
          x="730"
          y="640"
          width="140"
          height="14"
          rx="7"
          fill="#5a331d"
          transform="rotate(-6 800 647)"
        />
        <rect
          x="730"
          y="640"
          width="140"
          height="14"
          rx="7"
          fill="#6b3d22"
          transform="rotate(7 800 647)"
        />
        {/* Couronne de Noël et emblème */}
        <circle
          cx="800"
          cy="300"
          r="70"
          fill="none"
          stroke="#1f5a34"
          strokeWidth="30"
        />
        <circle
          cx="800"
          cy="300"
          r="70"
          fill="none"
          stroke="#2f7a46"
          strokeWidth="14"
          strokeDasharray="10 14"
        />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <circle
            key={a}
            cx={800 + Math.cos((a * Math.PI) / 180) * 70}
            cy={300 + Math.sin((a * Math.PI) / 180) * 70}
            r="7"
            fill="#e5484d"
          />
        ))}
        <path
          d="M780 366 L800 352 L820 366 L812 392 L800 378 L788 392 Z"
          fill="#c62f3a"
        />
        <Crown x={800} y={300} s={1.6} />
        {/* Chaussettes */}
        {[650, 750, 850, 950].map((x, i) => (
          <g key={x} transform={`translate(${x} 474)`}>
            <path
              d="M-16 0 H16 V58 Q16 74 2 76 H-22 Q-36 74 -34 62 Q-32 52 -16 52 Z"
              fill={['#c62f3a', '#2f7a46', '#2b5fa8', '#c62f3a'][i]}
            />
            <rect x="-19" y="-2" width="38" height="14" rx="5" fill="#f4f8ff" />
            <Crown x={0} y={34} s={0.5} />
          </g>
        ))}
      </g>

      {/* Sapin */}
      <g>
        <rect x="1305" y="600" width="40" height="60" fill="#4a2a19" />
        <path d="M1325 210 L1415 360 H1235 Z" fill="#1f5a34" />
        <path d="M1325 280 L1455 470 H1195 Z" fill="#1c5230" />
        <path d="M1325 380 L1490 610 H1160 Z" fill="#184a2b" />
        <path
          d="M1230 420 Q1325 470 1430 400"
          stroke="#f4c95d"
          strokeWidth="4"
          fill="none"
        />
        <path
          d="M1195 540 Q1325 600 1465 520"
          stroke="#f4c95d"
          strokeWidth="4"
          fill="none"
        />
        {ornaments.map(([x, y, c], i) => (
          <g
            key={i}
            className="adv-bulb"
            style={{ animationDelay: `${i * 0.35}s` }}
          >
            <circle
              cx={x}
              cy={y}
              r="16"
              fill={c}
              opacity="0.3"
              filter="url(#adv-glow)"
            />
            <circle cx={x} cy={y} r="10" fill={c} />
          </g>
        ))}
        <g className="adv-topper">
          <circle
            cx="1325"
            cy="200"
            r="34"
            fill="#f4c95d"
            opacity="0.45"
            filter="url(#adv-glow)"
          />
          <Crown x={1325} y={204} s={1.5} />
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
          stroke="#1d0e08"
          strokeOpacity="0.45"
          strokeWidth="2"
        />
      ))}
      <ellipse
        cx="800"
        cy="800"
        rx="430"
        ry="85"
        fill="url(#adv-rug)"
        stroke="#c9a14a"
        strokeWidth="6"
      />
      <rect width="1600" height="900" fill="url(#adv-vignette)" />
    </svg>
  );
}
