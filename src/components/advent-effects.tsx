// Effets animés posés sur le décor peint du chalet (chalet.webp, 1600×900).
// Les positions sont en pourcentage de l'image : le calque suit exactement
// le cadrage du fond, sur ordinateur comme sur mobile.
import type { CSSProperties } from 'react';

// Pseudo-aléa déterministe : même rendu côté serveur et côté navigateur.
const rand = (seed: number) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
const pct = (n: number) => `${n.toFixed(2)}%`;

// Neige : vitres de la fenêtre (x 148→440, y 138→420 sur 1600×900).
const flakes = Array.from({ length: 26 }, (_, i) => ({
  left: pct(rand(i + 1) * 100),
  size: `${(1.6 + rand(i + 40) * 2.6).toFixed(1)}px`,
  delay: `${(-rand(i + 80) * 9).toFixed(2)}s`,
  duration: `${(5.5 + rand(i + 120) * 5).toFixed(2)}s`,
  drift: `${((rand(i + 160) - 0.5) * 30).toFixed(0)}px`,
}));

// Guirlande du sapin : points répartis dans le triangle du feuillage
// (sommet vers x 1291 y 150, base vers y 545, demi-largeur 12 % à la base).
const lights = Array.from({ length: 30 }, (_, i) => {
  const t = 0.08 + rand(i + 200) * 0.9;
  const y = 17 + t * 43;
  const half = 1.6 + t * 10.4;
  const x = 80.7 + (rand(i + 240) * 2 - 1) * half * 0.85;
  return {
    left: pct(x),
    top: pct(y),
    color: ['#ffd36b', '#ff7a6b', '#9fe8ff', '#ffe9b0', '#c9a2ff'][i % 5],
    delay: `${(-rand(i + 280) * 3).toFixed(2)}s`,
    duration: `${(1.4 + rand(i + 320) * 2.2).toFixed(2)}s`,
  };
});

// Bougies et lanternes du décor.
const flames = [
  [38.1, 27.8, 1],
  [40.0, 30.6, 0.8],
  [60.3, 30.0, 0.8],
  [62.3, 27.2, 1],
  [8.9, 43.5, 1.4],
  [96.1, 46.2, 1.3],
].map(([x, y, s], i) => ({
  left: pct(x),
  top: pct(y),
  scale: s,
  delay: `${(-rand(i + 400) * 2).toFixed(2)}s`,
}));

const v = (vars: Record<string, string | number>) => vars as CSSProperties;

export default function AdventEffects() {
  return (
    <div className="adv-fx" aria-hidden="true">
      <div className="adv-fx-snow">
        {flakes.map((f, i) => (
          <i
            key={i}
            style={v({
              left: f.left,
              '--size': f.size,
              '--drift': f.drift,
              animationDelay: f.delay,
              animationDuration: f.duration,
            })}
          />
        ))}
      </div>
      <div className="adv-fx-fire">
        <span className="glow" />
        <span className="tongue t1" />
        <span className="tongue t2" />
        <span className="tongue t3" />
        <span className="tongue t4" />
        <span className="ember e1" />
        <span className="ember e2" />
        <span className="ember e3" />
      </div>
      <span className="adv-fx-hearth" />
      <span className="adv-fx-crown" />
      {lights.map((l, i) => (
        <span
          key={i}
          className="adv-fx-light"
          style={v({
            left: l.left,
            top: l.top,
            '--c': l.color,
            animationDelay: l.delay,
            animationDuration: l.duration,
          })}
        />
      ))}
      {flames.map((f, i) => (
        <span
          key={i}
          className="adv-fx-flame"
          style={v({
            left: f.left,
            top: f.top,
            '--s': f.scale,
            animationDelay: f.delay,
          })}
        />
      ))}
    </div>
  );
}
