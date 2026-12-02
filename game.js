(() => {
  'use strict';

  /* =====================================================
     KONSTANTEN & DATEN
  ===================================================== */
  const CELL = 48;
  const BASE_COLS = 20;           // Kartendaten sind für 20 Spalten entworfen
  const MAX_COLS = 36;
  const ROWS = 12;
  let COLS = BASE_COLS;           // wird an das Seitenverhältnis des Fensters angepasst
  let colOff = 0;                 // Verschiebung der Karte nach rechts (Zusatzspalten links)
  let W = COLS * CELL;
  const BASE_W = BASE_COLS * CELL;
  const H = ROWS * CELL;
  const FINAL_WAVE = 25;
  const MAX_LEVEL = 3;
  const DPR = Math.min(2, window.devicePixelRatio || 1);

  const MAPS = [
    {
      name: 'Grüne Täler', desc: 'Weite Kurven, viel Platz', seed: 11, hp: 1.0,
      wp: [[-1, 2], [4, 2], [4, 8], [9, 8], [9, 3], [14, 3], [14, 9], [20, 9]],
      theme: { g1: '#4d8c3a', g2: '#478536', edge: '#5a4527', path: '#9c8456', path2: '#ad9566', deco: 'tree', tuft: '#3c7a2c' }
    },
    {
      name: 'Die Schlange', desc: 'Langer Weg durch die Wüste', seed: 29, hp: 1.2,
      wp: [[-1, 1], [17, 1], [17, 4], [2, 4], [2, 7], [17, 7], [17, 10], [20, 10]],
      theme: { g1: '#d3b87c', g2: '#cbb072', edge: '#7a5a30', path: '#a98450', path2: '#b99560', deco: 'cactus', tuft: '#b79a5c' }
    },
    {
      name: 'Zickzack-Pass', desc: 'Eisiges Gebirge, enge Gassen', seed: 47, hp: 1.1,
      wp: [[-1, 10], [3, 10], [3, 2], [8, 2], [8, 9], [13, 9], [13, 2], [18, 2], [18, 6], [20, 6]],
      theme: { g1: '#dbe7ee', g2: '#d3e1ea', edge: '#5d6f80', path: '#9aa9b6', path2: '#aebbc6', deco: 'pine', tuft: '#c0d2de' }
    }
  ];

  /* Balancing-Werte (zentral) */
  const BALANCE = {
    hpBase: 1, hpLin: 0.10, hpQuad: 0.003, hpExp: 1.13, hpExpStart: 8,
    rewardWaveGrow: 0.02, rewardMul: 0.55,
    waveBonusBase: 8, waveBonusPer: 1.5
  };

  const DIFFS = {
    easy:   { label: 'Leicht',  lives: 30, gold: 120, hp: 0.7,  note: '30 Leben' },
    normal: { label: 'Normal',  lives: 20, gold: 90,  hp: 1.0,  note: '20 Leben' },
    hard:   { label: 'Schwer',  lives: 12, gold: 100, hp: 1.15, note: '12 Leben' }
  };

  /* Turmwerte pro Stufe (Stufe 1 / 2 / 3). aps = Angriffe pro Sekunde, up = Upgrade-Preise (Stufe 1→2, 2→3) */
  const TOWERS = {
    arrow: {
      name: 'Bogenturm', cost: 50, speed: 560, air: true, up: [50, 100],
      desc: 'Schnell und günstig. Trifft Boden und Luft.',
      lv: [{ dmg: 15, range: 130, aps: 2 }, { dmg: 25, range: 140, aps: 2.5 }, { dmg: 35, range: 150, aps: 3 }]
    },
    cannon: {
      name: 'Kanone', cost: 100, speed: 320, air: false, up: [100, 200],
      desc: 'Flächenschaden, nur Bodenziele.',
      lv: [{ dmg: 40, range: 120, aps: 0.7, splash: 60 }, { dmg: 65, range: 130, aps: 0.8, splash: 70 }, { dmg: 90, range: 140, aps: 0.9, splash: 80 }]
    },
    sniper: {
      name: 'Scharfschütze', cost: 200, speed: 1300, air: true, pierce: true, up: [200, 300],
      desc: 'Riesige Reichweite, ignoriert Rüstung.',
      lv: [{ dmg: 90, range: 250, aps: 0.45 }, { dmg: 150, range: 270, aps: 0.55 }, { dmg: 210, range: 290, aps: 0.65 }]
    },
    frost: {
      name: 'Frostturm', cost: 100, air: true, slowT: 2, nova: true, up: [100, 150],
      desc: 'Verlangsamt alle Gegner in Reichweite.',
      lv: [{ dmg: 5, range: 110, aps: 1, slow: 0.5 }, { dmg: 8, range: 120, aps: 1.2, slow: 0.4 }, { dmg: 10, range: 130, aps: 1.5, slow: 0.3 }]
    },
    tesla: {
      name: 'Blitzturm', cost: 180, air: true, up: [150, 250],
      desc: 'Blitz springt zwischen mehreren Gegnern.',
      lv: [{ dmg: 36, range: 125, aps: 1, chain: 3 }, { dmg: 58, range: 135, aps: 1.2, chain: 4 }, { dmg: 80, range: 145, aps: 1.4, chain: 5 }]
    }
  };
  // Werte von Stufe 1 für Bauvorschau und Info-Panel
  Object.values(TOWERS).forEach(d => {
    const l = d.lv[0];
    d.dmg = l.dmg; d.range = l.range; d.rate = 1 / l.aps;
    if (l.splash) d.splash = l.splash;
    if (l.slow) d.slow = l.slow;
    if (l.chain) d.chain = l.chain;
  });
  const TOWER_ORDER = ['arrow', 'cannon', 'sniper', 'frost', 'tesla'];

  const ENEMIES = {
    grunt:  { name: 'Grunzer', hp: 50,   speed: 55,  reward: 6,  armor: 0, r: 11, color: '#d85a4f', cost: 1, gap: 0.7 },
    runner: { name: 'Läufer',  hp: 30,   speed: 108, reward: 5,  armor: 0, r: 9,  color: '#f2b24a', cost: 1, gap: 0.45 },
    flyer:  { name: 'Flieger', hp: 48,   speed: 78,  reward: 9,  armor: 0, r: 10, color: '#4bb3a8', cost: 1, gap: 0.8, air: true },
    tank:   { name: 'Panzer',  hp: 230,  speed: 38,  reward: 15, armor: 5, r: 14, color: '#7d63b0', cost: 2, gap: 1.3 },
    boss:   { name: 'Boss',    hp: 1000, speed: 32,  reward: 120, armor: 7, r: 19, color: '#2b2b33', cost: 5, gap: 2.5 }
  };
  const ENEMY_ORDER = ['grunt', 'runner', 'flyer', 'tank', 'boss'];

  const TARGET_MODES = { first: 'Vorderster', last: 'Hinterster', strong: 'Stärkster', close: 'Nächster' };
  const MODE_ORDER = ['first', 'strong', 'close', 'last'];

  const ABILITY = {
    meteor: { cd: 35, dmg: 260, radius: 100, delay: 0.9 },
    freeze: { cd: 50, factor: 0.2, time: 4 }
  };

  /* =====================================================
     HILFSFUNKTIONEN
  ===================================================== */
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rand = (a, b) => a + Math.random() * (b - a);
  const fmtAps = v => String(Math.round(v * 10) / 10).replace('.', ',');

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = clamp((n >> 16) + amt, 0, 255);
    const g = clamp(((n >> 8) & 255) + amt, 0, 255);
    const b = clamp((n & 255) + amt, 0, 255);
    return `rgb(${r},${g},${b})`;
  }

  /* =====================================================
     DOM
  ===================================================== */
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  function resizeCanvas() {
    canvas.width = W * DPR;
    canvas.height = H * DPR;
  }
  resizeCanvas();

  // Passt die Spaltenanzahl an das Seitenverhältnis des verfügbaren Platzes an
  function setCols(n) {
    n = Math.max(BASE_COLS, Math.min(MAX_COLS, n));
    if (n === COLS) return false;
    COLS = n;
    colOff = Math.floor((COLS - BASE_COLS) / 2);
    W = COLS * CELL;
    resizeCanvas();
    return true;
  }

  const elLives = $('livesVal'), elGold = $('goldVal'), elWave = $('waveVal'), elScore = $('scoreVal');
  const elTowerGrid = $('towerGrid'), elInfo = $('infoPanel'), elPreview = $('wavePreview');
  const startWaveBtn = $('startWaveBtn'), autoChk = $('autoChk');
  const abMeteor = $('abMeteor'), abFreeze = $('abFreeze');
  const pauseBtn = $('pauseBtn');
  const speedBtn = $('speedBtn'), muteBtn = $('muteBtn'), zoomBtn = $('zoomBtn');
  const mobTabs = $('mobTabs'), mobWave = $('mobWave');
  const touchBar = $('touchBar'), tbTitle = $('tbTitle'), tbSub = $('tbSub'), tbOk = $('tbOk'), tbNo = $('tbNo');
  const menuBtn = $('menuBtn'), confirmEl = $('confirmScreen');
  const menuEl = $('menu'), endEl = $('endScreen');
  const mapListEl = $('mapList'), diffListEl = $('diffList'), bestInfo = $('bestInfo'), playBtn = $('playBtn');
  const endTitle = $('endTitle'), endText = $('endText');
  const endContinueBtn = $('endContinueBtn'), endRetryBtn = $('endRetryBtn'), endMenuBtn = $('endMenuBtn');

  /* =====================================================
     SPIELZUSTAND
  ===================================================== */
  let state = null;
  let mapIdx = 0;
  let diffKey = 'normal';
  let speedMult = 1;
  let paused = false;
  let hover = null;        // {c, r, x, y}
  let buildType = null;
  let selected = null;
  let lastTime = 0;
  let muted = false;
  try { muted = localStorage.getItem('td_muted') === '1'; } catch (e) { /* ignorieren */ }
  let touchUI = false;     // letzte Eingabe kam per Finger/Stift
  let pend = null;         // Touch: vorgemerktes Feld/Ziel {c, r, x, y} – wird mit zweitem Tipp oder ✓ bestätigt
  let zoomed = false;      // Handy hochkant: Karte vergrößert (per Finger verschiebbar)
  const ZOOM_PCT = 180;
  let lastSel = null, tbKey = '';

  // Kartendaten
  let map, wpl, pts, cum, totalLen, airLen, airA, airB, pathCells, blocked, bg;

  /* =====================================================
     KARTE LADEN
  ===================================================== */
  function loadMap(i) {
    map = MAPS[i];
    wpl = map.wp.map(([c, r], i, a) => [i === 0 ? c : (i === a.length - 1 ? COLS : c + colOff), r]);
    pts = wpl.map(([c, r]) => ({ x: c * CELL + CELL / 2, y: r * CELL + CELL / 2 }));
    cum = [0];
    for (let k = 0; k < pts.length - 1; k++) cum.push(cum[k] + dist(pts[k], pts[k + 1]));
    totalLen = cum[cum.length - 1];
    airA = { x: -10, y: pts[0].y };
    airB = { x: W + 10, y: pts[pts.length - 1].y };
    airLen = dist(airA, airB);

    pathCells = new Set();
    for (let k = 0; k < wpl.length - 1; k++) {
      let [c, r] = wpl[k];
      const [c2, r2] = wpl[k + 1];
      const dc = Math.sign(c2 - c), dr = Math.sign(r2 - r);
      pathCells.add(c + ',' + r);
      while (c !== c2 || r !== r2) {
        c += dc; r += dr;
        pathCells.add(c + ',' + r);
      }
    }

    // Hindernisse (Bäume, Kakteen, Kiefern) – blockieren Baufelder
    blocked = new Set();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const key = c + ',' + r;
        if (pathCells.has(key)) continue;
        const h = mulberry32(map.seed * 1009 + (c - colOff + 100) * 37 + r * 3)();
        if (h < 0.085) blocked.add(key);
      }
    }
    buildBackground();
  }

  function posAt(d) {
    if (d >= totalLen) return { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y, angle: 0 };
    let i = 0;
    while (i < cum.length - 2 && d >= cum[i + 1]) i++;
    const a = pts[i], b = pts[i + 1];
    const t = (d - cum[i]) / (cum[i + 1] - cum[i]);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }

  const LIGHT = { tree: ['210,245,140', '10,60,30'], cactus: ['255,240,180', '140,90,30'], pine: ['255,255,255', '70,110,160'] };
  const ROCKS = {
    tree:   { base: '#8a8a84', light: '#bcbcb2', dark: '#4f4f4a', cap: '#5f9a42' },
    cactus: { base: '#c49a5c', light: '#e6c48c', dark: '#8a6234', strata: true },
    pine:   { base: '#7f8fa3', light: '#b0bfd0', dark: '#47566a', cap: '#ffffff' }
  };

  function obstacleRnd(seed, c, r) { return mulberry32(seed * 131 + (c + 100) * 57 + r * 7); }

  function blob(g, x, y, rx, ry, col) {
    g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
  }

  function strokePts(g, w, col, dy) {
    g.strokeStyle = col; g.lineWidth = w; g.setLineDash([]);
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y + (dy || 0)) : g.moveTo(p.x, p.y + (dy || 0))));
    g.stroke();
  }

  function buildBackground() {
    bg = document.createElement('canvas');
    bg.width = W * DPR;
    bg.height = H * DPR;
    const g = bg.getContext('2d');
    g.scale(DPR, DPR);
    const rnd = mulberry32(map.seed * 7 + 3);
    const th = map.theme;
    const area = COLS * ROWS / 240;   // Detaildichte relativ zur Basiskarte

    paintGround(g, rnd, th, area);
    paintScenery(g, rnd, th, area);
    paintPath(g, rnd, th);

    // Hindernisse (von oben nach unten, damit sie sich sauber überlappen)
    [...blocked].map(k => k.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0])
      .forEach(([c, r]) => drawObstacle(g, th.deco, c * CELL + CELL / 2, r * CELL + CELL / 2, obstacleRnd(map.seed, c - colOff, r)));

    drawGate(g, 0, pts[0].y, 1, '#c0392b', '#e86a5a');
    drawGate(g, W, pts[pts.length - 1].y, -1, '#2f80ed', '#6aa8ff');

    const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,10,25,.5)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    const sun = g.createLinearGradient(0, 0, W, H);
    sun.addColorStop(0, 'rgba(255,230,160,.14)'); sun.addColorStop(.5, 'rgba(255,255,255,0)'); sun.addColorStop(1, 'rgba(30,40,90,.16)');
    g.fillStyle = sun; g.fillRect(0, 0, W, H);
  }

  /* ----- Boden ----- */
  function paintGround(g, rnd, th, area) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        g.fillStyle = (c + r) % 2 ? th.g1 : th.g2;
        g.fillRect(c * CELL, r * CELL, CELL, CELL);
      }
    }
    const [lt, dk] = LIGHT[th.deco];
    for (let i = 0; i < 110 * area; i++) {
      const x = rnd() * W, y = rnd() * H, r = 40 + rnd() * 110;
      const light = rnd() < 0.5, col = light ? lt : dk;
      const b = g.createRadialGradient(x, y, 0, x, y, r);
      b.addColorStop(0, `rgba(${col},${light ? .15 : .10})`); b.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = b; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // feines Baufeld-Raster
    g.strokeStyle = 'rgba(0,0,0,.045)'; g.lineWidth = 1; g.setLineDash([]);
    g.beginPath();
    for (let c = 1; c < COLS; c++) { g.moveTo(c * CELL + .5, 0); g.lineTo(c * CELL + .5, H); }
    for (let r = 1; r < ROWS; r++) { g.moveTo(0, r * CELL + .5); g.lineTo(W, r * CELL + .5); }
    g.stroke();
  }

  function paintScenery(g, rnd, th, area) {
    g.lineCap = 'round';
    const pick = a => a[Math.floor(rnd() * a.length)];
    if (th.deco === 'tree') {
      for (let i = 0; i < 40 * area; i++) {
        blob(g, rnd() * W, rnd() * H, 14 + rnd() * 22, 7 + rnd() * 10, 'rgba(30,90,30,.10)');
      }
      for (let i = 0; i < 420 * area; i++) {
        const x = rnd() * W, y = rnd() * H;
        g.strokeStyle = pick(['#3c7a2c', '#58a042', '#356f27', '#6bb552']); g.lineWidth = 1.4;
        g.beginPath();
        for (let k = -1; k <= 1; k++) { g.moveTo(x + k * 2, y); g.lineTo(x + k * 3.5, y - 4 - rnd() * 4); }
        g.stroke();
      }
      for (let i = 0; i < 70 * area; i++) {
        const x = rnd() * W, y = rnd() * H;
        g.fillStyle = pick(['#f4e46a', '#f08fb0', '#ffffff', '#b99bff']);
        for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.beginPath(); g.arc(x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, 1.5, 0, 6.283); g.fill(); }
        blob(g, x, y, 1.2, 1.2, '#e8a21c');
      }
      for (let i = 0; i < 40 * area; i++) {
        const x = rnd() * W, y = rnd() * H, s = 2 + rnd() * 2.5;
        blob(g, x + 1, y + 1, s, s * .6, 'rgba(0,0,0,.2)'); blob(g, x, y, s, s * .7, '#9a9a92'); blob(g, x - s * .3, y - s * .3, s * .5, s * .3, '#c4c4ba');
      }
    } else if (th.deco === 'cactus') {
      for (let i = 0; i < 70 * area; i++) {
        const x = rnd() * W, y = rnd() * H, w = 30 + rnd() * 55;
        g.strokeStyle = rnd() < 0.5 ? 'rgba(255,242,195,.38)' : 'rgba(120,80,30,.18)'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(x, y, w, w * .16, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      }
      for (let i = 0; i < 700 * area; i++) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(120,80,30,.22)' : 'rgba(255,245,200,.35)';
        g.fillRect(rnd() * W, rnd() * H, 1.5, 1.5);
      }
      for (let i = 0; i < 50 * area; i++) {
        const x = rnd() * W, y = rnd() * H, s = 1.8 + rnd() * 2.2;
        blob(g, x + 1, y + 1, s, s * .6, 'rgba(90,55,20,.25)'); blob(g, x, y, s, s * .7, pick(['#b58a52', '#a07845', '#c9a06a']));
      }
      for (let i = 0; i < 60 * area; i++) {
        const x = rnd() * W, y = rnd() * H;
        g.strokeStyle = '#8f7340'; g.lineWidth = 1.2; g.beginPath();
        for (let k = -2; k <= 2; k++) { g.moveTo(x, y); g.lineTo(x + k * 2.2, y - 5 - rnd() * 3); }
        g.stroke();
      }
    } else {
      for (let i = 0; i < 55 * area; i++) {
        const x = rnd() * W, y = rnd() * H, w = 18 + rnd() * 34;
        blob(g, x, y + 3, w, w * .32, 'rgba(110,145,190,.22)');
        blob(g, x, y, w, w * .3, 'rgba(255,255,255,.6)');
      }
      for (let i = 0; i < 18 * area; i++) {
        const x = rnd() * W, y = rnd() * H, w = 22 + rnd() * 30;
        const gr = g.createLinearGradient(x - w, y - w * .4, x + w, y + w * .4);
        gr.addColorStop(0, 'rgba(170,215,245,.55)'); gr.addColorStop(1, 'rgba(120,175,225,.45)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, w, w * .45, rnd() * .6 - .3, 0, 6.283); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(x, y, w * .8, w * .32, rnd() * .6 - .3, Math.PI * 1.1, Math.PI * 1.6); g.stroke();
      }
      for (let i = 0; i < 150 * area; i++) {
        const x = rnd() * W, y = rnd() * H;
        g.strokeStyle = pick(['#a9c3d6', '#c0d6e4']); g.lineWidth = 1.3; g.beginPath();
        for (let k = -1; k <= 1; k++) { g.moveTo(x + k * 2, y); g.lineTo(x + k * 3, y - 4 - rnd() * 3); }
        g.stroke();
      }
      for (let i = 0; i < 80 * area; i++) {
        const x = rnd() * W, y = rnd() * H, s = 1.5 + rnd() * 2;
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1; g.beginPath();
        g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); g.stroke();
      }
    }
  }

  /* ----- Weg ----- */
  function paintPath(g, rnd, th) {
    g.lineJoin = 'round'; g.lineCap = 'butt';
    strokePts(g, CELL + 16, 'rgba(0,0,0,.26)', 4);
    strokePts(g, CELL + 8, th.edge);
    strokePts(g, CELL, th.path);
    strokePts(g, CELL - 14, th.path2);
    strokePts(g, CELL - 14, 'rgba(255,255,255,.09)');

    // Körnung
    for (let i = 0; i < totalLen / 4; i++) {
      const p = posAt(rnd() * totalLen);
      const ox = (rnd() - 0.5) * (CELL - 10), oy = (rnd() - 0.5) * (CELL - 10);
      g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.16)';
      g.beginPath(); g.arc(p.x + ox, p.y + oy, 0.8 + rnd() * 1.8, 0, Math.PI * 2); g.fill();
    }

    // Themen-Details auf dem Weg
    if (th.deco === 'cactus') {
      for (let i = 0; i < totalLen / 28; i++) {
        const p = posAt(rnd() * totalLen), w = 8 + rnd() * 10;
        g.strokeStyle = 'rgba(120,80,30,.2)'; g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(p.x + (rnd() - .5) * 20, p.y + (rnd() - .5) * 20, w, w * .25, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      }
    } else if (th.deco === 'pine') {
      strokePts(g, CELL - 26, 'rgba(255,255,255,.16)');
      g.strokeStyle = 'rgba(60,90,120,.4)'; g.lineWidth = 1; g.lineCap = 'round';
      for (let i = 0; i < totalLen / 70; i++) {
        let p = posAt(rnd() * totalLen), x = p.x + (rnd() - .5) * 18, y = p.y + (rnd() - .5) * 18;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 3; k++) { x += (rnd() - .5) * 14; y += (rnd() - .5) * 14; g.lineTo(x, y); }
        g.stroke();
      }
    } else {
      for (let i = 0; i < totalLen / 90; i++) {
        const p = posAt(rnd() * totalLen);
        blob(g, p.x + (rnd() - .5) * 18, p.y + (rnd() - .5) * 18, 7 + rnd() * 6, 4 + rnd() * 3, 'rgba(70,50,25,.14)');
      }
    }

    // Spurrillen
    g.lineCap = 'round';
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      const nx = -Math.sign(b.y - a.y), ny = Math.sign(b.x - a.x);
      [-1, 1].forEach(s => {
        g.strokeStyle = 'rgba(0,0,0,.10)'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(a.x + nx * s * 9, a.y + ny * s * 9); g.lineTo(b.x + nx * s * 9, b.y + ny * s * 9); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(a.x + nx * s * 11.5, a.y + ny * s * 11.5); g.lineTo(b.x + nx * s * 11.5, b.y + ny * s * 11.5); g.stroke();
      });
    }

    // Laufrichtung (dezente Pfeile)
    g.lineJoin = 'round';
    for (let d = CELL * 1.5; d < totalLen - CELL; d += CELL * 2.5) {
      const p = posAt(d);
      g.save(); g.translate(p.x, p.y); g.rotate(p.angle);
      g.strokeStyle = 'rgba(255,255,255,.17)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-5, -7); g.lineTo(3, 0); g.lineTo(-5, 7); g.stroke();
      g.restore();
    }

    // Randsteine, Gras und Schneehaufen
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], len = dist(a, b);
      const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
      for (let d = 0; d < len; d += 10 + rnd() * 9) {
        [-1, 1].forEach(s => {
          if (rnd() < 0.3) return;
          const off = CELL / 2 + 3 + rnd() * 4;
          const x = a.x + ux * d - uy * s * off, y = a.y + uy * d + ux * s * off;
          if (pathCells.has(Math.floor(x / CELL) + ',' + Math.floor(y / CELL))) return;
          drawEdgeBit(g, th.deco, x, y, rnd);
        });
      }
    }
  }

  function drawEdgeBit(g, kind, x, y, rnd) {
    const s = 2.5 + rnd() * 3.5;
    if (kind === 'tree' && rnd() < 0.45) {
      g.strokeStyle = '#2f6e27'; g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath();
      for (let k = -2; k <= 2; k++) { g.moveTo(x + k * 1.6, y + 2); g.lineTo(x + k * 2.6, y - 4 - rnd() * 3); }
      g.stroke();
      return;
    }
    const col = kind === 'cactus' ? ['#c3a56e', '#e6cd98'] : kind === 'pine' ? ['#b7c6d3', '#f6faff'] : ['#8b8b85', '#bdbdb4'];
    blob(g, x + 1, y + s * .6, s * 1.1, s * .55, 'rgba(0,0,0,.25)');
    blob(g, x, y, s, s * .78, col[0]);
    blob(g, x - s * .25, y - s * .25, s * .55, s * .4, col[1]);
  }

  /* ----- Ein- und Ausgang ----- */
  function drawGate(g, x, y, dir, flag, flagLight) {
    g.save(); g.translate(x, y); g.scale(dir, 1);
    // dunkler Torschatten über dem Weg
    const sh = g.createLinearGradient(0, 0, 26, 0);
    sh.addColorStop(0, 'rgba(0,0,0,.6)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(0, -CELL / 2, 26, CELL);
    g.fillStyle = '#2a2d36'; g.fillRect(0, -CELL / 2, 6, CELL);
    [-1, 1].forEach(s => {
      const ty = s * (CELL / 2 + 14);
      blob(g, 16, ty + 4, 20, 17, 'rgba(0,0,0,.3)');
      const gr = g.createLinearGradient(0, ty - 15, 0, ty + 15);
      gr.addColorStop(0, '#a4aab5'); gr.addColorStop(1, '#5d6370');
      g.fillStyle = gr; rr(g, 0, ty - 15, 30, 30, 5); g.fill();
      g.strokeStyle = '#2d3039'; g.lineWidth = 2; rr(g, 0, ty - 15, 30, 30, 5); g.stroke();
      // Dach in Fahnenfarbe
      const rg = g.createLinearGradient(0, ty - 11, 24, ty + 11);
      rg.addColorStop(0, flagLight); rg.addColorStop(1, flag);
      g.fillStyle = rg; rr(g, 4, ty - 11, 22, 22, 3); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(15, ty - 11); g.lineTo(15, ty + 11); g.moveTo(4, ty); g.lineTo(26, ty); g.stroke();
      // Zinnen
      g.fillStyle = '#c5cad3';
      [[0, -15], [24, -15], [0, 11], [24, 11]].forEach(([zx, zy]) => g.fillRect(zx, ty + zy, 6, 4));
      // Fackelschein
      const gl = g.createRadialGradient(32, ty, 0, 32, ty, 20);
      gl.addColorStop(0, 'rgba(255,190,80,.35)'); gl.addColorStop(1, 'rgba(255,190,80,0)');
      g.fillStyle = gl; g.fillRect(12, ty - 20, 40, 40);
    });
    g.restore();
  }

  /* ----- Hindernisse ----- */
  function drawObstacle(g, kind, x, y, rnd) {
    g.save();
    g.translate(x, y);
    const v = rnd();
    if (kind === 'tree') {
      if (v < 0.55) drawTree(g, rnd); else if (v < 0.8) drawBush(g, rnd); else drawRock(g, ROCKS.tree, rnd);
    } else if (kind === 'cactus') {
      if (v < 0.4) drawCactus(g, rnd); else if (v < 0.7) drawRock(g, ROCKS.cactus, rnd);
      else if (v < 0.9) drawTumbleweed(g, rnd); else drawSkull(g);
    } else {
      if (v < 0.55) drawPine(g, rnd); else if (v < 0.8) drawCrystal(g, rnd); else drawRock(g, ROCKS.pine, rnd);
    }
    g.restore();
  }

  function drawTree(g, rnd) {
    blob(g, 1, 14, 16, 6, 'rgba(0,0,0,.25)');
    const tg = g.createLinearGradient(-4, 0, 4, 0); tg.addColorStop(0, '#4a2f16'); tg.addColorStop(1, '#7a5430');
    g.fillStyle = tg; rr(g, -3.5, 0, 7, 15, 2); g.fill();
    blob(g, -7, -1, 10, 9, '#24591f'); blob(g, 7, 0, 10, 9, '#24591f');
    blob(g, 0, -4, 13, 12, '#2f7229');
    blob(g, -3, -8, 8, 7, '#3d8a34'); blob(g, 5, -6, 5, 4, '#4aa13f');
    blob(g, -5, -11, 3.5, 2.5, 'rgba(200,255,150,.55)');
    if (rnd() < 0.3) {
      g.fillStyle = '#d94a3a';
      [[-6, -2], [4, -9], [7, 2]].forEach(([a, b]) => { g.beginPath(); g.arc(a, b, 1.7, 0, 6.283); g.fill(); });
    }
  }

  function drawBush(g, rnd) {
    blob(g, 1, 12, 15, 5, 'rgba(0,0,0,.25)');
    blob(g, -7, 4, 8, 7, '#2a6a28'); blob(g, 7, 4, 8, 7, '#2a6a28');
    blob(g, 0, 0, 10, 9, '#3a8a34'); blob(g, -2, -3, 6, 5, '#53a84a'); blob(g, -4, -5, 2.5, 2, 'rgba(210,255,170,.5)');
    if (rnd() < 0.6) {
      g.fillStyle = rnd() < 0.5 ? '#e0446a' : '#e8c43a';
      [[-6, 3], [4, -2], [7, 6], [-1, 6]].forEach(([a, b]) => { g.beginPath(); g.arc(a, b, 1.8, 0, 6.283); g.fill(); });
    }
  }

  function drawRock(g, rk, rnd) {
    blob(g, 1, 12, 15, 5, 'rgba(0,0,0,.25)');
    const P = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.283 + .2, r = 12 + rnd() * 4;
      P.push([Math.cos(a) * r, Math.sin(a) * r * .72 + 2]);
    }
    const poly = (col, dx, dy, sc) => {
      g.fillStyle = col; g.beginPath();
      P.forEach(([px, py], i) => (i ? g.lineTo(px * sc + dx, py * sc + dy) : g.moveTo(px * sc + dx, py * sc + dy)));
      g.closePath(); g.fill();
    };
    poly(rk.dark, 0, 1.5, 1);
    poly(rk.base, 0, 0, 1);
    poly(rk.light, -2, -3, .6);
    if (rk.strata) {
      g.strokeStyle = 'rgba(90,55,20,.25)'; g.lineWidth = 1.2;
      for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-10, -3 + k * 5); g.lineTo(10, -2 + k * 5); g.stroke(); }
    }
    if (rk.cap) {
      blob(g, -1, -4, 9, 4.5, rk.cap);
      if (rk.cap === '#ffffff') blob(g, 2, -3, 5, 2, 'rgba(150,180,220,.35)');
    }
  }

  function drawCactus(g, rnd) {
    blob(g, 1, 14, 14, 5, 'rgba(0,0,0,.22)');
    const cg = g.createLinearGradient(-5, 0, 5, 0);
    cg.addColorStop(0, '#2f7a3b'); cg.addColorStop(.5, '#52ab5d'); cg.addColorStop(1, '#2f7a3b');
    g.fillStyle = cg;
    rr(g, -4.5, -15, 9, 30, 4.5); g.fill();
    rr(g, -13, 3, 11, 5, 2.5); g.fill(); rr(g, -13, -7, 5, 15, 2.5); g.fill();
    rr(g, 2, -2, 11, 5, 2.5); g.fill(); rr(g, 8, -11, 5, 14, 2.5); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, -13); g.lineTo(0, 13); g.moveTo(-10.5, -5); g.lineTo(-10.5, 6); g.moveTo(10.5, -9); g.lineTo(10.5, 1); g.stroke();
    g.fillStyle = 'rgba(255,255,230,.8)';
    [[-3, -8], [3, -2], [-3, 5], [3, 9], [-10.5, -2], [10.5, -6]].forEach(([a, b]) => g.fillRect(a, b, 1.2, 1.2));
    if (rnd() < 0.6) { blob(g, 0, -15, 3, 2.5, '#f06292'); blob(g, 0, -15, 1.2, 1.2, '#ffe082'); }
  }

  function drawTumbleweed(g, rnd) {
    blob(g, 1, 11, 11, 4, 'rgba(0,0,0,.2)');
    g.strokeStyle = '#8f7340'; g.lineWidth = 1.2;
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(0, 1, 11 - k * .8, 8 + (k % 3) * 2, k * .55, 0, 6.283); g.stroke(); }
    g.strokeStyle = '#b79a5c';
    for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(-1, 0, 8, 5 + k * 2, k * 1.1, 0, 6.283); g.stroke(); }
  }

  function drawSkull(g) {
    blob(g, 1, 8, 13, 4, 'rgba(0,0,0,.2)');
    g.strokeStyle = '#efe6cf'; g.lineWidth = 2.5; g.lineCap = 'round';
    g.beginPath(); g.arc(-8, -3, 7, Math.PI * .1, Math.PI * .9); g.stroke();
    g.beginPath(); g.arc(8, -3, 7, Math.PI * .1, Math.PI * .9, true); g.stroke();
    blob(g, 0, 1, 7, 6, '#f2ead6'); blob(g, 0, 7, 4, 3.5, '#e6dcc2');
    blob(g, -3, 0, 1.8, 2, '#3a2a14'); blob(g, 3, 0, 1.8, 2, '#3a2a14');
    g.fillStyle = '#3a2a14'; g.fillRect(-1.5, 6, 1, 2); g.fillRect(.5, 6, 1, 2);
  }

  function drawPine(g, rnd) {
    blob(g, 1, 14, 15, 5, 'rgba(60,80,120,.28)');
    g.fillStyle = '#4a3826'; g.fillRect(-2.5, 8, 5, 8);
    for (let i = 0; i < 3; i++) {
      const ay = -17 + i * 8, by = 3 + i * 6, hw = 15 - i * 1.5 + i * 2;
      g.fillStyle = i % 2 ? '#2f6e4d' : '#3a7f5b';
      g.beginPath(); g.moveTo(0, ay); g.lineTo(hw, by); g.lineTo(-hw, by); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,.18)';
      g.beginPath(); g.moveTo(0, ay); g.lineTo(hw, by); g.lineTo(0, by); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.92)';
      g.beginPath(); g.moveTo(0, ay); g.lineTo(7, ay + 9); g.lineTo(-7, ay + 9); g.closePath(); g.fill();
      blob(g, -3.5, ay + 9, 3.5, 2.2, 'rgba(255,255,255,.95)'); blob(g, 3.5, ay + 9, 3.5, 2.2, 'rgba(255,255,255,.95)');
    }
  }

  function drawCrystal(g, rnd) {
    blob(g, 1, 12, 15, 5, 'rgba(60,80,120,.28)');
    [[-8, 9, 5], [8, 7, 4.5], [0, 16, 7]].forEach(([cx, h, w], i) => {
      const base = i === 2 ? 10 : 12;
      const gr = g.createLinearGradient(cx - w, 0, cx + w, 0);
      gr.addColorStop(0, '#d6f0ff'); gr.addColorStop(1, '#6fb4e6');
      g.fillStyle = gr; g.beginPath();
      g.moveTo(cx, base - h * 2); g.lineTo(cx + w, base - h * .6); g.lineTo(cx + w * .8, base); g.lineTo(cx - w * .8, base); g.lineTo(cx - w, base - h * .6);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(40,90,140,.5)'; g.lineWidth = 1; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.65)';
      g.beginPath(); g.moveTo(cx - 1, base - h * 1.8); g.lineTo(cx - w * .6, base - h * .6); g.lineTo(cx - w * .3, base - 1); g.lineTo(cx - 1, base - h * .5); g.closePath(); g.fill();
    });
  }

  /* =====================================================
     SOUND
  ===================================================== */
  let actx = null;
  const sfxLast = {};
  const SFX = {
    arrow:  { type: 'square',   f: 620, f2: 300, d: 0.06, v: 0.025 },
    cannon: { type: 'sawtooth', f: 160, f2: 50,  d: 0.2,  v: 0.05 },
    sniper: { type: 'sawtooth', f: 900, f2: 200, d: 0.15, v: 0.035 },
    frost:  { type: 'sine',     f: 700, f2: 1300, d: 0.22, v: 0.035 },
    tesla:  { type: 'sawtooth', f: 300, f2: 1000, d: 0.12, v: 0.03 },
    kill:   { type: 'triangle', f: 520, f2: 900, d: 0.1,  v: 0.035 },
    leak:   { type: 'square',   f: 220, f2: 70,  d: 0.3,  v: 0.06 },
    meteor: { type: 'sawtooth', f: 120, f2: 30,  d: 0.6,  v: 0.1 },
    build:  { type: 'triangle', f: 300, f2: 650, d: 0.12, v: 0.05 },
    wave:   { type: 'triangle', f: 260, f2: 520, d: 0.35, v: 0.05 },
    freeze: { type: 'sine',     f: 1200, f2: 300, d: 0.5, v: 0.06 }
  };
  function unlockAudio() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { /* Audio nicht verfügbar */ }
  }
  function sfx(name) {
    if (muted) return;
    const now = performance.now();
    if (sfxLast[name] && now - sfxLast[name] < 45) return;
    sfxLast[name] = now;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const d = SFX[name];
      const t = actx.currentTime;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = d.type;
      o.frequency.setValueAtTime(d.f, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, d.f2), t + d.d);
      g.gain.setValueAtTime(d.v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d.d);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + d.d);
    } catch (e) { /* Audio nicht verfügbar */ }
  }

  /* =====================================================
     SPIEL STARTEN / ZURÜCKSETZEN
  ===================================================== */
  function newState() {
    const d = DIFFS[diffKey];
    return {
      lives: d.lives, gold: d.gold, wave: 0, score: 0, kills: 0,
      towers: [], enemies: [], projectiles: [], parts: [], effects: [], pending: [],
      queue: [], spawnT: 0, waveRunning: false,
      over: false, endless: false, auto: autoChk.checked, autoT: 3,
      time: 0, shake: 0, casting: null,
      abil: { meteor: 0, freeze: 0 }
    };
  }

  function startGame() {
    state = null;
    fitLayout();   // Spielfeldbreite vor dem Start an den Platz anpassen
    loadMap(mapIdx);
    state = newState();
    buildType = null; selected = null; paused = false; pend = null; hover = null;
    setTab('build');
    pauseBtn.textContent = '‖'; pauseBtn.title = 'Pause';
    menuEl.classList.add('hidden');
    endEl.classList.add('hidden');
    renderTowerButtons();
    renderInfo();
    updateHud();
  }

  function showMenu() {
    state = null;
    buildType = null; selected = null; pend = null;
    endEl.classList.add('hidden');
    menuEl.classList.remove('hidden');
    loadMap(mapIdx);
    buildMenu();
    renderTowerButtons();
    renderInfo();
    fitLayout();
  }

  /* =====================================================
     WELLEN
  ===================================================== */
  function composition(n) {
    const c = {};
    c.grunt = Math.round(3 + n * 1.8);
    if (n >= 4) c.runner = Math.round(1 + n * 0.95);
    if (n >= 6) c.flyer = Math.round(n * 0.65);
    if (n >= 7) c.tank = Math.floor((n - 3) / 2.2);
    if (n % 10 === 0) c.boss = n / 10;
    return c;
  }

  // Schwierigkeitsfaktor wirkt erst nach und nach (frühe Wellen bleiben für alle fair)
  function diffHp(n) {
    return 1 + (DIFFS[diffKey].hp - 1) * Math.min(1, (n - 1) / 12);
  }

  function buildQueue(n) {
    const comp = composition(n);
    const B = BALANCE;
    const hpMul = (B.hpBase + (n - 1) * B.hpLin + n * n * B.hpQuad) * Math.pow(B.hpExp, Math.max(0, n - B.hpExpStart)) * diffHp(n) * (1 + ((MAPS[mapIdx].hp || 1) - 1) * Math.min(1, (n - 1) / 12));
    const q = [];
    for (const type of ENEMY_ORDER) {
      const cnt = comp[type] || 0;
      for (let i = 0; i < cnt; i++) q.push({ type, delay: ENEMIES[type].gap, hpMul, wave: n });
      if (cnt) q[q.length - 1].delay += 1.2;
    }
    return q;
  }

  function waveActive() {
    return state.queue.length > 0 || state.enemies.length > 0;
  }

  function startWave() {
    const s = state;
    if (!s || s.over || menuEl.classList.contains('hidden') === false) return;
    if (s.wave >= FINAL_WAVE && !s.endless) return;
    if (waveActive()) return;
    const wasEmpty = s.queue.length === 0;
    s.wave++;
    const q = buildQueue(s.wave);
    for (const e of q) s.queue.push(e);
    if (wasEmpty) s.spawnT = 0.4;
    s.waveRunning = true;
    banner(`Welle ${s.wave}`);
    sfx('wave');
    updateHud();
  }

  function spawnEnemy(entry) {
    const t = ENEMIES[entry.type];
    const hp = Math.round(t.hp * entry.hpMul);
    const e = {
      type: entry.type, air: !!t.air,
      dist: 0, x: -20, y: 0, angle: 0,
      hp, maxHp: hp, speed: t.speed,
      reward: Math.round(t.reward * (1 + entry.wave * BALANCE.rewardWaveGrow) * BALANCE.rewardMul),
      armor: t.armor, r: t.r, color: t.color, cost: t.cost,
      slowT: 0, slowF: 1, flash: 0, phase: Math.random() * 6, dead: false
    };
    placeEnemy(e);
    state.enemies.push(e);
  }

  function placeEnemy(e) {
    if (e.air) {
      const t = clamp(e.dist / airLen, 0, 1);
      e.x = airA.x + (airB.x - airA.x) * t;
      e.y = airA.y + (airB.y - airA.y) * t;
      e.angle = Math.atan2(airB.y - airA.y, airB.x - airA.x);
    } else {
      const p = posAt(e.dist);
      e.x = p.x; e.y = p.y; e.angle = p.angle;
    }
  }

  const progress = e => e.dist / (e.air ? airLen : totalLen);

  /* =====================================================
     TÜRME
  ===================================================== */
  function tStats(t) {
    const d = TOWERS[t.type];
    const l = d.lv[t.level - 1];
    return {
      dmg: l.dmg,
      range: l.range,
      rate: 1 / l.aps,
      splash: l.splash || 0,
      slow: l.slow || 1,
      slowT: d.slowT || 0,
      chain: l.chain || 0
    };
  }
  const upgradeCost = t => TOWERS[t.type].up[t.level - 1];
  const sellValue = t => Math.round(t.invested * 0.6 / 5) * 5;
  const towerAt = (c, r) => state.towers.find(t => t.c === c && t.r === r);

  function canBuild(c, r) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
    const key = c + ',' + r;
    if (pathCells.has(key) || blocked.has(key)) return false;
    return !towerAt(c, r);
  }

  function placeTower(type, c, r) {
    const d = TOWERS[type];
    if (!canBuild(c, r)) { sfx('leak'); return; }
    if (state.gold < d.cost) { floatText(c * CELL + CELL / 2, r * CELL, 'Zu wenig Gold!', '#ff7b72'); return; }
    state.gold -= d.cost;
    const t = {
      type, c, r, x: c * CELL + CELL / 2, y: r * CELL + CELL / 2,
      level: 1, cd: 0.2, invested: d.cost, angle: -Math.PI / 2, recoil: 0, mode: 'first', anim: Math.random() * 6
    };
    state.towers.push(t);
    burst(t.x, t.y, '#ffffff', 8, 60);
    sfx('build');
    // Mit Shift (oder per Finger, solange das Gold reicht) mehrere Türme hintereinander bauen
    const keep = keys.shift || (touchUI && state.gold >= d.cost);
    if (!keep) buildType = null;
    selected = keep ? null : t;
    renderTowerButtons();
    renderInfo();
    updateHud();
  }

  function upgradeTower(t) {
    if (t.level >= MAX_LEVEL) return;
    const cost = upgradeCost(t);
    if (state.gold < cost) return;
    state.gold -= cost;
    t.invested += cost;
    t.level++;
    burst(t.x, t.y, '#ffd34d', 14, 90);
    sfx('build');
    renderInfo();
    updateHud();
  }

  function sellTower(t) {
    state.gold += sellValue(t);
    floatText(t.x, t.y - 10, '+' + sellValue(t), '#ffd34d');
    state.towers = state.towers.filter(x => x !== t);
    if (selected === t) selected = null;
    renderInfo();
    updateHud();
  }

  /* =====================================================
     KAMPF
  ===================================================== */
  function damageEnemy(e, dmg, pierce) {
    const armor = pierce ? 0 : e.armor;
    const real = Math.max(dmg * 0.25, dmg - armor);
    e.hp -= real;
    e.flash = 0.1;
  }

  function slowEnemy(e, factor, time) {
    if (e.slowT <= 0 || factor < e.slowF) e.slowF = factor;
    e.slowT = Math.max(e.slowT, time);
  }

  function pickTarget(t, list) {
    let best = null, bv = 0;
    for (const e of list) {
      let v;
      switch (t.mode) {
        case 'last':   v = -progress(e); break;
        case 'strong': v = e.hp; break;
        case 'close':  v = -Math.hypot(e.x - t.x, e.y - t.y); break;
        default:       v = progress(e);
      }
      if (best === null || v > bv) { best = e; bv = v; }
    }
    return best;
  }

  function updateTowers(dt) {
    for (const t of state.towers) {
      const d = TOWERS[t.type];
      const s = tStats(t);
      t.cd -= dt;
      t.recoil = Math.max(0, t.recoil - dt * 6);
      t.anim += dt;
      if (t.cd > 0) continue;

      const inRange = [];
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (e.air && !d.air) continue;
        if (e.x < -5 || e.x > W + 5) continue;
        if (Math.hypot(e.x - t.x, e.y - t.y) <= s.range) inRange.push(e);
      }
      if (!inRange.length) continue;
      const target = pickTarget(t, inRange);
      t.angle = Math.atan2(target.y - t.y, target.x - t.x);
      t.cd = s.rate;
      t.recoil = 1;

      if (d.nova) {
        for (const e of inRange) { damageEnemy(e, s.dmg, true); slowEnemy(e, s.slow, s.slowT); }
        state.effects.push({ kind: 'ring', x: t.x, y: t.y, r: s.range, life: 0.45, max: 0.45, color: '125,220,245' });
        sfx('frost');
      } else if (d.chain) {
        const hit = [target];
        let cur = target;
        for (let i = 1; i < s.chain; i++) {
          let next = null, nd = 100;
          for (const e of state.enemies) {
            if (e.dead || hit.includes(e) || (e.air && !d.air)) continue;
            const dd = Math.hypot(e.x - cur.x, e.y - cur.y);
            if (dd < nd) { nd = dd; next = e; }
          }
          if (!next) break;
          hit.push(next); cur = next;
        }
        const path = [{ x: t.x, y: t.y }];
        for (const e of hit) { damageEnemy(e, s.dmg, false); path.push({ x: e.x, y: e.y }); burst(e.x, e.y, '#d9c2ff', 3, 70); }
        state.effects.push({ kind: 'bolt', pts: zigzag(path), life: 0.2, max: 0.2 });
        sfx('tesla');
      } else {
        state.projectiles.push({
          type: t.type, x: t.x + Math.cos(t.angle) * 14, y: t.y + Math.sin(t.angle) * 14,
          target, tx: target.x, ty: target.y, speed: d.speed, dmg: s.dmg,
          splash: s.splash, pierce: !!d.pierce, air: d.air
        });
        sfx(t.type);
      }
    }
  }

  function zigzag(path) {
    const out = [];
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1];
      const segs = 6;
      for (let k = 0; k < segs; k++) {
        const f = k / segs;
        const jx = k === 0 ? 0 : rand(-6, 6), jy = k === 0 ? 0 : rand(-6, 6);
        out.push({ x: a.x + (b.x - a.x) * f + jx, y: a.y + (b.y - a.y) * f + jy });
      }
    }
    out.push(path[path.length - 1]);
    return out;
  }

  function updateProjectiles(dt) {
    for (const p of state.projectiles) {
      if (p.target && !p.target.dead) { p.tx = p.target.x; p.ty = p.target.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      const step = p.speed * dt;
      p.angle = Math.atan2(dy, dx);
      if (d <= step) {
        if (p.splash) {
          state.effects.push({ kind: 'ring', x: p.tx, y: p.ty, r: p.splash, life: 0.3, max: 0.3, color: '255,160,60', fill: true });
          burst(p.tx, p.ty, '#ffb347', 10, 130);
          for (const e of state.enemies) {
            if (!e.dead && !e.air && Math.hypot(e.x - p.tx, e.y - p.ty) <= p.splash) damageEnemy(e, p.dmg, false);
          }
          state.shake = Math.max(state.shake, 3);
        } else if (p.target && !p.target.dead) {
          damageEnemy(p.target, p.dmg, p.pierce);
          burst(p.tx, p.ty, p.pierce ? '#9bd0ff' : '#ffffff', 4, 70);
        }
        p.done = true;
      } else {
        p.x += dx / d * step;
        p.y += dy / d * step;
      }
    }
    state.projectiles = state.projectiles.filter(p => !p.done);
  }

  function killEnemy(e) {
    e.dead = true;
    state.gold += e.reward;
    state.kills++;
    state.score += (e.type === 'boss' ? 200 : 10 + e.cost * 5);
    floatText(e.x, e.y - 8, '+' + e.reward, '#ffd34d');
    burst(e.x, e.y, e.color, e.type === 'boss' ? 40 : 12, e.type === 'boss' ? 220 : 110);
    if (e.type === 'boss') state.shake = Math.max(state.shake, 10);
    sfx('kill');
  }

  /* =====================================================
     FÄHIGKEITEN
  ===================================================== */
  function castMeteor(x, y) {
    state.abil.meteor = ABILITY.meteor.cd;
    state.pending.push({ x, y, t: ABILITY.meteor.delay });
    state.casting = null;
    updateAbilityButtons();
  }

  function castFreeze() {
    if (state.abil.freeze > 0) return;
    state.abil.freeze = ABILITY.freeze.cd;
    for (const e of state.enemies) slowEnemy(e, ABILITY.freeze.factor, ABILITY.freeze.time);
    state.effects.push({ kind: 'screen', life: 0.6, max: 0.6, color: '120,210,255' });
    sfx('freeze');
  }

  function armMeteor() {
    if (!state || state.over) return;
    if (state.abil.meteor > 0) return;
    state.casting = state.casting === 'meteor' ? null : 'meteor';
    buildType = null; selected = null; pend = null;
    renderTowerButtons(); renderInfo(); updateAbilityButtons();
  }

  /* =====================================================
     EFFEKTE
  ===================================================== */
  function burst(x, y, color, n, speed) {
    if (!state) return;
    for (let i = 0; i < n && state.parts.length < 700; i++) {
      const a = Math.random() * Math.PI * 2, v = rand(0.3, 1) * speed;
      state.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.25, 0.6), max: 0.6, color, size: rand(1.5, 3.5) });
    }
  }
  function floatText(x, y, text, color) {
    state.effects.push({ kind: 'text', x, y, text, color, life: 0.9, max: 0.9 });
  }
  function banner(text) {
    state.effects.push({ kind: 'banner', text, life: 1.6, max: 1.6 });
  }

  /* =====================================================
     UPDATE
  ===================================================== */
  function update(dt) {
    const s = state;
    if (!s || s.over) return;
    s.time += dt;
    s.shake = Math.max(0, s.shake - dt * 25);
    s.abil.meteor = Math.max(0, s.abil.meteor - dt);
    s.abil.freeze = Math.max(0, s.abil.freeze - dt);

    // Auto-Start
    if (s.auto && !waveActive() && (s.wave < FINAL_WAVE || s.endless)) {
      s.autoT -= dt;
      if (s.autoT <= 0) { startWave(); s.autoT = 3; }
    }

    // Spawnen
    if (s.queue.length) {
      s.spawnT -= dt;
      if (s.spawnT <= 0) {
        const entry = s.queue.shift();
        spawnEnemy(entry);
        s.spawnT = entry.delay;
      }
    }

    // Meteore
    for (const m of s.pending) {
      m.t -= dt;
      if (m.t <= 0) {
        m.done = true;
        const A = ABILITY.meteor;
        for (const e of s.enemies) {
          if (!e.dead && Math.hypot(e.x - m.x, e.y - m.y) <= A.radius) damageEnemy(e, A.dmg, true);
        }
        s.effects.push({ kind: 'ring', x: m.x, y: m.y, r: A.radius, life: 0.6, max: 0.6, color: '255,120,40', fill: true });
        burst(m.x, m.y, '#ff8a3c', 40, 260);
        burst(m.x, m.y, '#ffe08a', 20, 160);
        s.shake = Math.max(s.shake, 12);
        sfx('meteor');
      }
    }
    s.pending = s.pending.filter(m => !m.done);

    // Gegner
    for (const e of s.enemies) {
      if (e.dead) continue;
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slowF = 1; }
      e.flash = Math.max(0, e.flash - dt);
      e.phase += dt * (e.type === 'runner' ? 14 : 8) * e.slowF;
      e.dist += e.speed * e.slowF * dt;
      const len = e.air ? airLen : totalLen;
      if (e.dist >= len) {
        e.dead = true;
        s.lives -= e.cost;
        s.shake = Math.max(s.shake, 8);
        s.effects.push({ kind: 'screen', life: 0.35, max: 0.35, color: '230,60,60' });
        sfx('leak');
        if (s.lives <= 0) { s.lives = 0; endGame(false); }
      } else {
        placeEnemy(e);
      }
    }

    updateTowers(dt);
    updateProjectiles(dt);

    for (const e of s.enemies) if (!e.dead && e.hp <= 0) killEnemy(e);
    s.enemies = s.enemies.filter(e => !e.dead);

    // Partikel & Effekte
    for (const p of s.parts) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.94; p.vy *= 0.94;
    }
    s.parts = s.parts.filter(p => p.life > 0);
    for (const f of s.effects) f.life -= dt;
    s.effects = s.effects.filter(f => f.life > 0);

    // Welle geschafft?
    if (s.waveRunning && !waveActive() && !s.over) {
      s.waveRunning = false;
      const bonus = Math.round(BALANCE.waveBonusBase + s.wave * BALANCE.waveBonusPer);
      s.gold += bonus;
      s.score += s.wave * 50;
      s.autoT = 2.5;
      banner(`Welle ${s.wave} geschafft!  +${bonus} $`);
      if (s.wave >= FINAL_WAVE && !s.endless) endGame(true);
    }
  }

  /* =====================================================
     ENDE
  ===================================================== */
  function bestKey() { return `td_best_${mapIdx}_${diffKey}`; }
  function getBest(mi, dk) {
    try { return Number(localStorage.getItem(`td_best_${mi}_${dk}`)) || 0; } catch (e) { return 0; }
  }
  function saveBest() {
    try {
      if (state.score > getBest(mapIdx, diffKey)) localStorage.setItem(bestKey(), String(state.score));
    } catch (e) { /* ignorieren */ }
  }

  function endGame(won) {
    const s = state;
    s.over = true;
    s.casting = null;
    s.shake = 0;   // Spielfeld soll nach Spielende nicht mehr wackeln
    if (won) s.score += s.lives * 50;
    saveBest();
    endTitle.textContent = won ? '★ Sieg!' : '✕ Niederlage';
    endText.textContent = won
      ? `Alle ${FINAL_WAVE} Wellen überstanden! Punkte: ${s.score}`
      : `Du bist bei Welle ${s.wave} gefallen. Punkte: ${s.score}`;
    endEl.classList.toggle('win', won);
    endEl.classList.toggle('lose', !won);
    endContinueBtn.style.display = won ? '' : 'none';
    endEl.classList.remove('hidden');
    fitLayout();
    updateHud();
  }

  /* =====================================================
     RENDERING
  ===================================================== */
  function drawTowerBase(c, type, x, y, angle, level, time, recoil) {
    const trim = ['#b9803f', '#b9803f', '#d5dde8', '#ffd34d'][level] || '#b9803f';
    const flash = (fx, col, r) => {
      const f = c.createRadialGradient(fx, 0, 0, fx, 0, r);
      f.addColorStop(0, '#fff'); f.addColorStop(.4, col); f.addColorStop(1, 'rgba(255,150,40,0)');
      c.fillStyle = f; c.beginPath(); c.arc(fx, 0, r, 0, 6.283); c.fill();
    };
    c.save(); c.translate(x, y);
    // Steinsockel mit Messingrahmen und Nieten
    const pg = c.createLinearGradient(-20, -20, 20, 20);
    pg.addColorStop(0, '#727a90'); pg.addColorStop(1, '#2c313e');
    c.fillStyle = '#171a22'; rr(c, -21, -21, 42, 42, 9); c.fill();
    c.fillStyle = pg; rr(c, -19, -19, 38, 38, 8); c.fill();
    c.strokeStyle = trim; c.lineWidth = 1.6; rr(c, -16.5, -16.5, 33, 33, 6); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(-14, -18, 28, 1.6);
    for (const [sx, sy] of [[-15, -15], [15, -15], [-15, 15], [15, 15]]) {
      c.fillStyle = '#1b1e27'; c.beginPath(); c.arc(sx, sy, 2.4, 0, 6.283); c.fill();
      c.fillStyle = trim; c.beginPath(); c.arc(sx - .3, sy - .3, 1.5, 0, 6.283); c.fill();
    }

    switch (type) {
      case 'arrow': { // Balliste
        const wd = c.createRadialGradient(-3, -3, 1, 0, 0, 12);
        wd.addColorStop(0, '#b27a3e'); wd.addColorStop(1, '#5a3819');
        c.fillStyle = wd; c.strokeStyle = '#2f1d0b'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(0, 0, 11.5, 0, 6.283); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1;
        for (let i = -6; i <= 6; i += 4) { c.beginPath(); c.moveTo(i, -9); c.lineTo(i, 9); c.stroke(); }
        c.rotate(angle); c.lineCap = 'round';
        c.fillStyle = '#8a5a2b'; c.strokeStyle = '#2f1d0b'; c.lineWidth = 1.2;
        rr(c, -9, -2.6, 26, 5.2, 2); c.fill(); c.stroke();
        c.strokeStyle = '#4b2f12'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(3, -14); c.quadraticCurveTo(10, 0, 3, 14); c.stroke();
        c.strokeStyle = trim; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(6.3, -7); c.lineTo(6.3, 7); c.stroke();
        const sx = -4 + recoil * 7;
        c.strokeStyle = '#f0ead6'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(3, -14); c.lineTo(sx, 0); c.lineTo(3, 14); c.stroke();
        if (recoil < 0.4) {
          c.strokeStyle = '#d8d8d8'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(sx, 0); c.lineTo(17, 0); c.stroke();
          c.fillStyle = '#f3f3f3'; c.beginPath(); c.moveTo(21, 0); c.lineTo(15, -3.2); c.lineTo(15, 3.2); c.fill();
          c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(sx, 0); c.lineTo(sx + 4, -3); c.lineTo(sx + 5, 0); c.lineTo(sx + 4, 3); c.fill();
        }
        c.fillStyle = trim; c.beginPath(); c.arc(-1, 0, 3, 0, 6.283); c.fill();
        break;
      }
      case 'cannon': { // Bronzekanone
        c.rotate(angle);
        const len = 21 - recoil * 5;
        c.fillStyle = '#3b2a1a'; rr(c, -13, -10, 15, 20, 4); c.fill();
        c.fillStyle = '#1c1c22'; c.beginPath(); c.arc(0, 0, 11, 0, 6.283); c.fill();
        const bg = c.createLinearGradient(0, -7, 0, 7);
        bg.addColorStop(0, '#9aa0b2'); bg.addColorStop(.45, '#4d5262'); bg.addColorStop(1, '#1f222b');
        c.fillStyle = bg; rr(c, -3, -6.5, len + 3, 13, 3); c.fill();
        c.fillStyle = trim; c.fillRect(3, -7.2, 2.6, 14.4); c.fillRect(len - 8, -7.2, 2.6, 14.4);
        c.fillStyle = '#121217'; rr(c, len - 3, -8.2, 6.5, 16.4, 2.5); c.fill();
        c.fillStyle = '#d6a15a'; c.beginPath(); c.arc(-3, 0, 6.5, 0, 6.283); c.fill();
        c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(-4.5, -2, 2.2, 0, 6.283); c.fill();
        if (recoil > 0.55) flash(len + 6, 'rgba(255,190,70,.95)', 11 * recoil);
        if (recoil > 0.1 && recoil < 0.9) { c.fillStyle = `rgba(210,210,215,${recoil * 0.4})`; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(len + 8 + (1 - recoil) * (8 + i * 6), (i - 1) * 4, 4 + i * 1.5, 0, 6.283); c.fill(); } }
        break;
      }
      case 'sniper': { // Scharfschützenturm
        c.fillStyle = '#1f2c40'; c.beginPath();
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; c.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); }
        c.closePath(); c.fill();
        const sg = c.createRadialGradient(-3, -3, 1, 0, 0, 11);
        sg.addColorStop(0, '#7fa8d8'); sg.addColorStop(1, '#2f4a70');
        c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 10, 0, 6.283); c.fill();
        c.rotate(angle);
        const len = 31 - recoil * 5;
        const bg = c.createLinearGradient(0, -3, 0, 3);
        bg.addColorStop(0, '#6b7b92'); bg.addColorStop(1, '#141b26');
        c.fillStyle = bg; c.fillRect(2, -2.5, len, 5);
        c.fillStyle = '#0e1620'; rr(c, len - 2, -4, 6, 8, 1.5); c.fill();
        c.strokeStyle = '#4f6a8c'; c.lineWidth = 1; c.beginPath(); c.moveTo(len, -4); c.lineTo(len, 4); c.moveTo(len + 2, -4); c.lineTo(len + 2, 4); c.stroke();
        c.fillStyle = '#35507a'; rr(c, -10, -5.5, 17, 11, 3); c.fill();
        c.fillStyle = trim; c.fillRect(-10, -1, 17, 2);
        c.fillStyle = '#1b2735'; rr(c, 0, -9, 13, 4.6, 2); c.fill();
        c.fillStyle = '#8ad8ff'; c.beginPath(); c.arc(13, -6.7, 2.2, 0, 6.283); c.fill();
        if (level > 0 && recoil < 0.2) { c.strokeStyle = 'rgba(255,70,70,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(len + 4, 0); c.lineTo(len + 70, 0); c.stroke(); }
        if (recoil > 0.7) flash(len + 5, 'rgba(160,220,255,.95)', 9 * recoil);
        break;
      }
      case 'frost': { // Eiskristall
        const pulse = 0.5 + 0.5 * Math.sin(time * 3);
        c.fillStyle = `rgba(120,220,245,${0.16 + pulse * 0.18})`;
        c.beginPath(); c.arc(0, 0, 17, 0, 6.283); c.fill();
        c.rotate(time * 0.5);
        for (let i = 0; i < 6; i++) {
          c.save(); c.rotate(i * Math.PI / 3);
          const sg = c.createLinearGradient(4, 0, 16, 0);
          sg.addColorStop(0, '#e8fbff'); sg.addColorStop(1, '#4ec3e0');
          c.fillStyle = sg; c.strokeStyle = '#1f7388'; c.lineWidth = 1.2;
          c.beginPath(); c.moveTo(4, -3.2); c.lineTo(15, 0); c.lineTo(4, 3.2); c.closePath(); c.fill(); c.stroke();
          c.fillStyle = '#c9f4ff'; c.beginPath(); c.moveTo(9, 0); c.lineTo(12, -4.5); c.lineTo(13, 0); c.lineTo(12, 4.5); c.closePath(); c.fill();
          c.restore();
        }
        const cg = c.createRadialGradient(0, 0, 0, 0, 0, 7);
        cg.addColorStop(0, '#ffffff'); cg.addColorStop(.6, '#8be3f5'); cg.addColorStop(1, '#2a9bb8');
        c.fillStyle = cg; c.strokeStyle = '#1f7388'; c.lineWidth = 1.5;
        c.beginPath();
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.lineTo(Math.cos(a) * 7, Math.sin(a) * 7); }
        c.closePath(); c.fill(); c.stroke();
        if (recoil > 0.5) { c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 16 + (1 - recoil) * 10, 0, 6.283); c.stroke(); }
        break;
      }
      case 'tesla': { // Teslaspule
        const cp = c.createRadialGradient(-3, -3, 1, 0, 0, 13);
        cp.addColorStop(0, '#5a5f73'); cp.addColorStop(1, '#262a37');
        c.fillStyle = cp; c.beginPath(); c.arc(0, 0, 13, 0, 6.283); c.fill();
        const pulse = 0.5 + 0.5 * Math.sin(time * 6);
        for (let i = 0; i < 4; i++) {
          c.save(); c.rotate(i * Math.PI / 2 + Math.PI / 4);
          c.fillStyle = '#c98d4a'; rr(c, 8, -2, 6, 4, 1.5); c.fill();
          c.fillStyle = `rgba(210,170,255,${0.5 + pulse * 0.5})`; c.beginPath(); c.arc(15, 0, 2, 0, 6.283); c.fill();
          if (Math.sin(time * 7 + i * 1.7) > 0.55) { c.strokeStyle = 'rgba(225,200,255,.85)'; c.lineWidth = 1; c.beginPath(); c.moveTo(15, 0); c.lineTo(17, 4); c.lineTo(14, 7); c.lineTo(17, 11); c.stroke(); }
          c.restore();
        }
        c.lineWidth = 2;
        for (let i = 0; i < 3; i++) { c.strokeStyle = i % 2 ? '#a97433' : '#d9a05a'; c.beginPath(); c.arc(0, 0, 4.5 + i * 2.7, 0, 6.283); c.stroke(); }
        const og = c.createRadialGradient(0, 0, 1, 0, 0, 8 + pulse * 2 + recoil * 3);
        og.addColorStop(0, '#ffffff'); og.addColorStop(.5, '#cfaaff'); og.addColorStop(1, 'rgba(150,100,255,0)');
        c.fillStyle = og; c.beginPath(); c.arc(0, 0, 10 + pulse * 2 + recoil * 4, 0, 6.283); c.fill();
        if (recoil > 0.3) {
          c.strokeStyle = 'rgba(225,200,255,.9)'; c.lineWidth = 1.5;
          for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 17, Math.sin(a) * 17); c.stroke(); }
        }
        break;
      }
    }
    c.restore();

    if (level > 0) {
      c.save(); c.translate(x, y);
      for (let i = 0; i < level; i++) {
        c.fillStyle = trim; c.strokeStyle = '#3b2a00'; c.lineWidth = 1;
        c.beginPath(); c.arc(-8 + i * 8, 15.5, 2.6, 0, 6.283); c.fill(); c.stroke();
      }
      c.restore();
    }
  }

  function drawTowerBody(c, type, x, y, angle, level, time, recoil) {
    const col = { arrow: '255,200,110', cannon: '255,150,60', sniper: '130,200,255', frost: '120,225,255', tesla: '200,150,255' }[type];
    c.save(); c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, x - 17, y - 12, 40, 40, 10); c.fill(); c.restore();
    drawTowerBase(c, type, x, y, angle, level, time, recoil);
    c.save(); c.translate(x, y);
    const g = c.createLinearGradient(-20, -20, 20, 20);
    g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.28)');
    c.fillStyle = g; rr(c, -20, -20, 40, 40, 8); c.fill();
    if (level > 1) { c.strokeStyle = `rgba(${col},${level === 3 ? 0.95 : 0.55})`; c.lineWidth = 2; rr(c, -21, -21, 42, 42, 9); c.stroke(); }
    if (recoil > 0) {
      c.globalCompositeOperation = 'lighter';
      const r = c.createRadialGradient(0, 0, 4, 0, 0, 36);
      r.addColorStop(0, `rgba(${col},${recoil * 0.55})`); r.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = r; c.beginPath(); c.arc(0, 0, 36, 0, 6.283); c.fill();
    }
    c.restore();
  }

  /* ---------- Gegner-Design ---------- */
  const TAU = Math.PI * 2;

  function enemyGrad(c, r, color, hi) {
    const g = c.createRadialGradient(-r * 0.3, -r * 0.35, 1, 0, 0, r * 1.35);
    g.addColorStop(0, shade(color, hi == null ? 55 : hi));
    g.addColorStop(1, shade(color, -40));
    return g;
  }

  function steel(c, x0, y0, x1, y1) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#eef1f7'); g.addColorStop(.5, '#9ba2b4'); g.addColorStop(1, '#565c6f');
    return g;
  }

  function drawGrunt(c, e, r, ph) {
    const col = e.color, sw = Math.sin(ph), OUT = '#111';
    c.lineJoin = 'round'; c.lineCap = 'round';
    // Füße (watscheln)
    for (const s of [-1, 1]) {
      const fx = Math.sin(ph + (s > 0 ? 0 : Math.PI)) * 3.8;
      c.fillStyle = '#3a2a1c'; c.strokeStyle = OUT; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(fx + 1.5, s * r * 0.72, 4.8, 3.2, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#6b4a2b'; c.beginPath(); c.ellipse(fx + 3, s * r * 0.72, 2, 1.5, 0, 0, TAU); c.fill();
    }
    // Holzschild
    c.save(); c.translate(r * 0.2, -r * 1.05); c.rotate(0.35 - sw * 0.15); c.scale(0.8, 0.8);
    const sg = c.createRadialGradient(-2, -2, 1, 0, 0, r * 0.6);
    sg.addColorStop(0, '#bd8c57'); sg.addColorStop(1, '#6b4624');
    c.fillStyle = sg; c.strokeStyle = OUT; c.lineWidth = 1.6;
    c.beginPath(); c.arc(0, 0, r * 0.52, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(40,20,5,.5)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-r * 0.22, -r * 0.46); c.lineTo(-r * 0.22, r * 0.46); c.moveTo(r * 0.22, -r * 0.46); c.lineTo(r * 0.22, r * 0.46); c.stroke();
    c.strokeStyle = '#9aa1b2'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, r * 0.45, 0, TAU); c.stroke();
    c.fillStyle = steel(c, -3, -3, 3, 3); c.strokeStyle = OUT; c.lineWidth = 1;
    c.beginPath(); c.arc(0, 0, r * 0.17, 0, TAU); c.fill(); c.stroke();
    c.restore();
    // Arm mit Stachelkeule
    c.save(); c.translate(r * 0.15, r * 0.85); c.rotate(-0.7 + sw * 0.45);
    c.strokeStyle = OUT; c.lineWidth = 1.5;
    c.fillStyle = '#7b5230'; rr(c, 0, -1.9, r * 1.15, 3.8, 1.6); c.fill(); c.stroke();
    c.strokeStyle = '#2a1a0c'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(r * 0.2, -1.9); c.lineTo(r * 0.2, 1.9); c.moveTo(r * 0.38, -1.9); c.lineTo(r * 0.38, 1.9); c.stroke();
    c.strokeStyle = OUT; c.lineWidth = 1.3;
    c.fillStyle = '#d5d8e0';
    for (const a of [-1.25, -0.65, 0, 0.65, 1.25]) {
      c.beginPath();
      c.moveTo(r * 1.25 + Math.cos(a - 0.22) * 4.4, Math.sin(a - 0.22) * 3.8);
      c.lineTo(r * 1.25 + Math.cos(a) * 8, Math.sin(a) * 7);
      c.lineTo(r * 1.25 + Math.cos(a + 0.22) * 4.4, Math.sin(a + 0.22) * 3.8);
      c.closePath(); c.fill(); c.stroke();
    }
    c.fillStyle = '#4e3119'; c.beginPath(); c.ellipse(r * 1.25, 0, 4.8, 4.2, 0, 0, TAU); c.fill(); c.stroke();
    c.restore();
    // Ohren
    for (const s of [-1, 1]) {
      c.fillStyle = shade(col, -15); c.strokeStyle = OUT; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-r * 0.05, s * r * 0.8); c.lineTo(-r * 0.9, s * r * 1.3); c.lineTo(-r * 0.55, s * r * 0.4); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,160,150,.55)';
      c.beginPath(); c.moveTo(-r * 0.2, s * r * 0.82); c.lineTo(-r * 0.7, s * r * 1.15); c.lineTo(-r * 0.5, s * r * 0.55); c.closePath(); c.fill();
    }
    // Körper
    c.fillStyle = enemyGrad(c, r, col); c.strokeStyle = OUT; c.lineWidth = 2;
    c.beginPath(); c.ellipse(0, 0, r * 1.05, r * 0.95, 0, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 1.4;
    c.beginPath(); c.ellipse(0, 0, r * 0.97, r * 0.87, 0, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
    // Lederweste mit Riemen
    c.fillStyle = '#5a3a20'; c.strokeStyle = OUT; c.lineWidth = 1.4;
    rr(c, -r * 0.92, -r * 0.62, r * 0.72, r * 1.24, 4); c.fill(); c.stroke();
    c.strokeStyle = '#9a7040'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-r * 0.86, -r * 0.55); c.lineTo(-r * 0.26, r * 0.55); c.moveTo(-r * 0.86, r * 0.55); c.lineTo(-r * 0.26, -r * 0.55); c.stroke();
    c.fillStyle = '#e0bb6f'; c.fillRect(-r * 0.56 - 1.5, -1.5, 3, 3);
    // Schulterplatten mit Dorn
    for (const s of [-1, 1]) {
      const pg = c.createRadialGradient(-r * 0.25, s * r * 0.62, 1, -r * 0.15, s * r * 0.78, r * 0.4);
      pg.addColorStop(0, '#eef1f7'); pg.addColorStop(1, '#565c6f');
      c.fillStyle = '#c9ced9'; c.strokeStyle = OUT; c.lineWidth = 1.3;
      c.beginPath(); c.moveTo(-r * 0.15 - 1.8, s * r * 0.98); c.lineTo(-r * 0.15 + 0.4, s * r * 1.32); c.lineTo(-r * 0.15 + 2.4, s * r * 0.96); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = pg; c.lineWidth = 1.5;
      c.beginPath(); c.arc(-r * 0.15, s * r * 0.8, r * 0.26, 0, TAU); c.fill(); c.stroke();
    }
    // Eisenhelm mit Irokese
    c.fillStyle = '#c0392b'; c.strokeStyle = OUT; c.lineWidth = 1.2;
    rr(c, -r * 0.78, -r * 0.12, r * 0.85, r * 0.24, 2.5); c.fill(); c.stroke();
    c.fillStyle = steel(c, -r * 0.7, -r * 0.5, r * 0.3, r * 0.5); c.lineWidth = 1.8;
    c.beginPath(); c.ellipse(-r * 0.25, 0, r * 0.5, r * 0.46, 0, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(30,30,40,.55)'; c.lineWidth = 1.1;
    c.beginPath(); c.ellipse(-r * 0.25, 0, r * 0.4, r * 0.36, 0, 0, TAU); c.stroke();
    c.fillStyle = '#d34a3a'; c.strokeStyle = OUT; c.lineWidth = 1.2;
    rr(c, -r * 0.58, -r * 0.1, r * 0.66, r * 0.2, 2); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,210,190,.5)'; c.fillRect(-r * 0.52, -0.8, r * 0.52, 1.2);
    c.fillStyle = '#aeb4c2'; c.strokeStyle = OUT; c.lineWidth = 1;
    rr(c, r * 0.2, -1.3, r * 0.45, 2.6, 1.2); c.fill(); c.stroke();
    // Hauer
    c.fillStyle = '#f6f1e3'; c.strokeStyle = OUT; c.lineWidth = 1;
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(r * 0.85, s * r * 0.12); c.lineTo(r * 1.3, s * r * 0.3); c.lineTo(r * 0.85, s * r * 0.42); c.closePath(); c.fill(); c.stroke();
    }
    // Augen + Brauen
    for (const s of [-1, 1]) {
      c.fillStyle = '#fff'; c.beginPath(); c.arc(r * 0.62, s * r * 0.42, 3.3, 0, TAU); c.fill();
      c.fillStyle = '#7a0f0b'; c.beginPath(); c.arc(r * 0.62 + 1.2, s * r * 0.42, 1.8, 0, TAU); c.fill();
      c.fillStyle = '#111'; c.beginPath(); c.arc(r * 0.62 + 1.4, s * r * 0.42, 0.9, 0, TAU); c.fill();
      c.strokeStyle = '#2a0d0a'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(r * 0.38, s * r * 0.88); c.lineTo(r * 0.92, s * r * 0.3); c.stroke();
    }
  }

  function drawRunner(c, e, r, ph) {
    const col = e.color, OUT = '#111';
    c.lineJoin = 'round'; c.lineCap = 'round';
    // Windstreifen
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      const l = (i === 0 ? 20 : 12) + Math.sin(ph * 1.3 + i) * 3;
      c.beginPath(); c.moveTo(-r * 1.55, i * r * 0.62); c.lineTo(-r * 1.55 - l, i * r * 0.62); c.stroke();
    }
    // Flatternder Schal
    const sc = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; sc.push([r * 0.6 - t * r * 2.2, Math.sin(ph * 1.8 - t * 4) * (1.5 + t * 5)]); }
    const trace = () => { c.beginPath(); sc.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
    c.strokeStyle = '#6e1511'; c.lineWidth = 6; trace(); c.stroke();
    c.strokeStyle = '#d6403a'; c.lineWidth = 3.8; trace(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.2; c.setLineDash([3, 4]); trace(); c.stroke(); c.setLineDash([]);
    // Buschiger Schwanz mit weißer Spitze
    const ex = -r * 2.5, ey = Math.sin(ph * 1.5 + 1) * 6;
    const tail = () => { c.beginPath(); c.moveTo(-r * 1.15, 0); c.quadraticCurveTo(-r * 1.8, Math.sin(ph * 1.5) * 7, ex, ey); };
    c.strokeStyle = '#1a0c04'; c.lineWidth = 8; tail(); c.stroke();
    c.strokeStyle = shade(col, -25); c.lineWidth = 6; tail(); c.stroke();
    c.strokeStyle = shade(col, 20); c.lineWidth = 2.4; tail(); c.stroke();
    c.fillStyle = '#fff'; c.strokeStyle = OUT; c.lineWidth = 1.2;
    c.beginPath(); c.arc(ex, ey, 3.6, 0, TAU); c.fill(); c.stroke();
    // Vier Beine mit Pfoten
    for (let i = 0; i < 2; i++) {
      for (const s of [-1, 1]) {
        const k = Math.sin(ph + i * Math.PI + (s > 0 ? 0 : Math.PI * 0.5));
        const bx = r * 0.55 - i * r * 1.05, px = bx + k * 5.5, py = s * (r * 0.5 + 6);
        c.strokeStyle = shade(col, -75); c.lineWidth = 3; c.beginPath(); c.moveTo(bx, s * r * 0.5); c.lineTo(px, py); c.stroke();
        c.fillStyle = '#2a170a'; c.beginPath(); c.ellipse(px + 1, py, 2.8, 2, 0, 0, TAU); c.fill();
      }
    }
    // Körper
    c.strokeStyle = OUT; c.lineWidth = 2; c.fillStyle = enemyGrad(c, r, col);
    c.beginPath(); c.ellipse(0, 0, r * 1.35, r * 0.85, 0, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.4;
    c.beginPath(); c.ellipse(0, 0, r * 1.27, r * 0.77, 0, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
    c.strokeStyle = 'rgba(80,35,0,.5)'; c.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      const x = -r * 0.75 + i * r * 0.45;
      c.beginPath(); c.moveTo(x, -r * 0.62); c.quadraticCurveTo(x + 3, 0, x, r * 0.62); c.stroke();
    }
    c.fillStyle = 'rgba(70,30,0,.5)';
    c.beginPath(); c.ellipse(-r * 0.15, 0, r * 0.95, r * 0.14, 0, 0, TAU); c.fill();
    // Ohren (nach hinten gelegt, innen rosa)
    for (const s of [-1, 1]) {
      c.fillStyle = shade(col, -20); c.strokeStyle = OUT; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(r * 0.55, s * r * 0.5); c.lineTo(-r * 0.35, s * r * 1.25); c.lineTo(r * 0.05, s * r * 0.4); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,150,150,.6)';
      c.beginPath(); c.moveTo(r * 0.38, s * r * 0.55); c.lineTo(-r * 0.12, s * r * 1.0); c.lineTo(r * 0.1, s * r * 0.5); c.closePath(); c.fill();
    }
    // Halsband-Knoten des Schals
    c.strokeStyle = '#6e1511'; c.lineWidth = 6; c.beginPath(); c.moveTo(r * 0.62, -r * 0.78); c.quadraticCurveTo(r * 0.92, 0, r * 0.62, r * 0.78); c.stroke();
    c.strokeStyle = '#d6403a'; c.lineWidth = 3.8; c.beginPath(); c.moveTo(r * 0.62, -r * 0.78); c.quadraticCurveTo(r * 0.92, 0, r * 0.62, r * 0.78); c.stroke();
    // Schnauze
    const sg = c.createLinearGradient(r * 0.8, 0, r * 1.8, 0); sg.addColorStop(0, shade(col, 35)); sg.addColorStop(1, shade(col, 5));
    c.fillStyle = sg; c.strokeStyle = OUT; c.lineWidth = 2;
    c.beginPath(); c.moveTo(r * 0.8, -r * 0.5); c.lineTo(r * 1.8, 0); c.lineTo(r * 0.8, r * 0.5); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 0.9;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(r * 1.45, s * r * 0.1); c.lineTo(r * 1.95, s * r * 0.42); c.stroke(); }
    c.fillStyle = '#111'; c.beginPath(); c.arc(r * 1.72, 0, 1.9, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(r * 1.68, -0.6, 0.6, 0, TAU); c.fill();
    // Schlitzaugen mit Brauen
    for (const s of [-1, 1]) {
      c.save(); c.translate(r * 1.0, s * r * 0.28); c.rotate(s * 0.45);
      c.fillStyle = '#ffe9a0'; c.beginPath(); c.ellipse(0, 0, 3.2, 1.9, 0, 0, TAU); c.fill();
      c.fillStyle = '#111'; c.beginPath(); c.ellipse(1, 0, 1.1, 1.5, 0, 0, TAU); c.fill();
      c.strokeStyle = '#3a1500'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-3.5, -s * 2.4); c.lineTo(3.5, -s * 0.6); c.stroke();
      c.restore();
    }
  }

  function drawFlyer(c, e, r, ph) {
    const col = e.color, OUT = '#111';
    const flap = Math.sin(ph * 2.2), flap2 = Math.sin(ph * 2.2 - 0.9);
    c.lineJoin = 'round'; c.lineCap = 'round';
    // Schimmernde Aura
    c.globalCompositeOperation = 'lighter';
    const au = c.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.2);
    au.addColorStop(0, 'rgba(90,255,230,.18)'); au.addColorStop(1, 'rgba(90,255,230,0)');
    c.fillStyle = au; c.beginPath(); c.arc(0, 0, r * 2.2, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';
    // Flügel (hinteres + vorderes Paar)
    const wing = (s, ox, f, len, a) => {
      const tip = r * (0.9 + 1.2 * f) * len;
      const g = c.createLinearGradient(ox, 0, ox - r, s * tip);
      g.addColorStop(0, `rgba(220,255,250,${a})`); g.addColorStop(1, `rgba(110,225,215,${a * 0.45})`);
      c.fillStyle = g; c.strokeStyle = 'rgba(25,105,95,.9)'; c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(ox + r * 0.3, s * r * 0.3);
      c.quadraticCurveTo(ox + r * 0.25, s * tip * 0.95, ox - r * 0.9, s * tip);
      c.quadraticCurveTo(ox - r * 0.55, s * r * 0.95, ox - r * 0.5, s * r * 0.35);
      c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(25,105,95,.55)'; c.lineWidth = 0.9;
      c.beginPath();
      for (let k = 0; k < 4; k++) { const t = k / 3; c.moveTo(ox + r * 0.1, s * r * 0.35); c.lineTo(ox + r * 0.2 - t * r * 1.0, s * tip * (0.55 + 0.4 * t)); }
      c.moveTo(ox - r * 0.1, s * tip * 0.55); c.lineTo(ox - r * 0.72, s * tip * 0.8);
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,.5)';
      c.beginPath(); c.ellipse(ox - r * 0.35, s * tip * 0.78, r * 0.18, r * 0.05, s * 0.4, 0, TAU); c.fill();
    };
    for (const s of [-1, 1]) wing(s, -r * 0.35, flap2, 0.8, 0.42);
    for (const s of [-1, 1]) wing(s, r * 0.05, flap, 1, 0.58);
    // Beine
    c.strokeStyle = '#0d3b36'; c.lineWidth = 1.4;
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
      const bx = r * (0.55 - j * 0.38), w = Math.sin(ph * 2 + j) * 1.5;
      c.beginPath(); c.moveTo(bx, s * r * 0.5); c.lineTo(bx - 2 + w, s * r * 1.0); c.stroke();
    }
    // Segmentierter Hinterleib mit Stachel
    c.fillStyle = '#ffd24a'; c.strokeStyle = OUT; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(-r * 1.95, -r * 0.1); c.lineTo(-r * 2.55 + Math.sin(ph * 1.2) * 1.5, 0); c.lineTo(-r * 1.95, r * 0.1); c.closePath(); c.fill(); c.stroke();
    for (let i = 3; i >= 0; i--) {
      c.fillStyle = i % 2 ? '#17413c' : shade(col, -15); c.strokeStyle = OUT; c.lineWidth = 1.4;
      c.beginPath(); c.ellipse(-r * (0.5 + i * 0.4), Math.sin(ph * 1.2 - i * 0.5) * 1.2, r * (0.52 - i * 0.07), r * (0.48 - i * 0.08), 0, 0, TAU); c.fill(); c.stroke();
    }
    // Brustkorb
    c.fillStyle = enemyGrad(c, r, col, 75); c.strokeStyle = OUT; c.lineWidth = 2;
    c.beginPath(); c.ellipse(r * 0.15, 0, r * 0.78, r * 0.6, 0, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(215,255,245,.55)'; c.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, px = r * 0.15 + Math.cos(a) * r * 0.76, py = Math.sin(a) * r * 0.58;
      c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * 2.2, py + Math.sin(a) * 2.2); c.stroke();
    }
    c.strokeStyle = 'rgba(10,60,55,.45)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(-r * 0.3, 0); c.lineTo(r * 0.6, 0); c.stroke();
    // Kopf
    c.fillStyle = shade(col, 20); c.strokeStyle = OUT; c.lineWidth = 2;
    c.beginPath(); c.ellipse(r * 1.0, 0, r * 0.5, r * 0.55, 0, 0, TAU); c.fill(); c.stroke();
    // Kiefer
    c.fillStyle = '#0d2e2a'; c.strokeStyle = OUT; c.lineWidth = 1;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(r * 1.4, s * r * 0.1); c.lineTo(r * 1.72, s * r * 0.34); c.lineTo(r * 1.5, s * r * 0.04); c.closePath(); c.fill(); c.stroke(); }
    // Fühler
    c.strokeStyle = '#0d3b36'; c.lineWidth = 1.4;
    for (const s of [-1, 1]) {
      const ax = r * 1.95, ay = s * r * (0.85 + flap * 0.1);
      c.beginPath(); c.moveTo(r * 1.25, s * r * 0.22); c.quadraticCurveTo(r * 1.7, s * r * 0.35, ax, ay); c.stroke();
      c.fillStyle = '#ffe36a'; c.beginPath(); c.arc(ax, ay, 1.7, 0, TAU); c.fill();
    }
    // Facettenaugen
    for (const s of [-1, 1]) {
      const ex = r * 1.15, ey = s * r * 0.36, er = r * 0.34;
      const eg = c.createRadialGradient(ex - er * 0.3, ey - er * 0.3, 1, ex, ey, er);
      eg.addColorStop(0, '#fff6b8'); eg.addColorStop(.5, '#f0b92a'); eg.addColorStop(1, '#7a4a00');
      c.fillStyle = eg; c.strokeStyle = OUT; c.lineWidth = 1.3;
      c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(90,50,0,.45)'; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(ex - er, ey); c.lineTo(ex + er, ey); c.moveTo(ex, ey - er); c.lineTo(ex, ey + er); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(ex - er * 0.35, ey - er * 0.35, er * 0.2, 0, TAU); c.fill();
    }
  }

  function drawTank(c, e, r, ph) {
    const col = e.color, OUT = '#111';
    c.lineJoin = 'round'; c.lineCap = 'round';
    // Auspuff-Rauch
    for (let i = 0; i < 4; i++) {
      const t = (ph * 0.35 + i / 4) % 1;
      c.fillStyle = `rgba(70,70,80,${0.38 * (1 - t)})`;
      c.beginPath(); c.arc(-r * 1.2 - t * r * 1.2, (i % 2 ? 1 : -1) * r * 0.32 + Math.sin(t * 6 + i) * 1.5, 2 + t * 4.5, 0, TAU); c.fill();
    }
    // Ketten mit Laufrollen
    for (const s of [-1, 1]) {
      const y0 = s > 0 ? r * 0.6 : -r * 1.05, h = r * 0.45;
      c.fillStyle = '#1d1d24'; c.strokeStyle = '#0a0a0e'; c.lineWidth = 1.5;
      rr(c, -r * 1.1, y0, r * 2.2, h, 4); c.fill(); c.stroke();
      c.strokeStyle = '#6a6a78'; c.lineWidth = 1.3;
      const span = r * 2.1;
      for (let k = 0; k < 10; k++) {
        const x = -r * 1.05 + ((k * (span / 10) + ph * 4) % span);
        c.beginPath(); c.moveTo(x, y0 + 1.5); c.lineTo(x, y0 + h - 1.5); c.stroke();
      }
      for (let k = 0; k < 4; k++) {
        const x = -r * 0.8 + k * r * 0.53;
        c.fillStyle = '#3c3c48'; c.strokeStyle = '#0a0a0e'; c.lineWidth = 1;
        c.beginPath(); c.arc(x, y0 + h / 2, h * 0.34, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = '#9a9aa9'; c.beginPath(); c.arc(x, y0 + h / 2, h * 0.12, 0, TAU); c.fill();
      }
    }
    // Rumpf mit Frontkeil
    const hg = c.createLinearGradient(0, -r * 0.82, 0, r * 0.82);
    hg.addColorStop(0, shade(col, 55)); hg.addColorStop(.5, shade(col, 5)); hg.addColorStop(1, shade(col, -45));
    c.fillStyle = hg; c.strokeStyle = OUT; c.lineWidth = 2;
    rr(c, -r * 0.98, -r * 0.82, r * 1.75, r * 1.64, 6); c.fill(); c.stroke();
    c.fillStyle = shade(col, 28);
    c.beginPath(); c.moveTo(r * 0.65, -r * 0.82); c.lineTo(r * 1.15, -r * 0.5); c.lineTo(r * 1.15, r * 0.5); c.lineTo(r * 0.65, r * 0.82); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(r * 0.7, -r * 0.7); c.lineTo(r * 1.08, -r * 0.44); c.stroke();
    c.strokeStyle = '#c4c8d6'; c.lineWidth = 1.5;
    rr(c, -r * 0.86, -r * 0.7, r * 1.55, r * 1.4, 4); c.stroke();
    // Warnstreifen an der Front
    c.fillStyle = '#f2c230';
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
      c.beginPath(); c.moveTo(r * 0.82 + k * 5, s * r * 0.62); c.lineTo(r * 0.82 + k * 5 + 3, s * r * 0.62); c.lineTo(r * 1.02 + k * 3, s * r * 0.4); c.lineTo(r * 1.02 + k * 3 - 3, s * r * 0.4); c.closePath(); c.fill();
    }
    // Motorraum mit Gitter und Auspuffen
    c.fillStyle = '#2b2b35'; c.strokeStyle = OUT; c.lineWidth = 1.2;
    rr(c, -r * 0.92, -r * 0.5, r * 0.42, r * 1.0, 2); c.fill(); c.stroke();
    c.strokeStyle = '#6a6a7a'; c.lineWidth = 1;
    for (let i = 0; i < 5; i++) { const y = -r * 0.4 + i * r * 0.2; c.beginPath(); c.moveTo(-r * 0.88, y); c.lineTo(-r * 0.54, y); c.stroke(); }
    for (const s of [-1, 1]) {
      c.fillStyle = '#17171d'; c.beginPath(); c.arc(-r * 1.0, s * r * 0.32, 3, 0, TAU); c.fill();
      c.fillStyle = `rgba(255,140,40,${0.5 + 0.3 * Math.sin(ph * 3 + s)})`; c.beginPath(); c.arc(-r * 1.0, s * r * 0.32, 1.5, 0, TAU); c.fill();
    }
    // Scheinwerfer
    c.globalCompositeOperation = 'lighter';
    for (const s of [-1, 1]) {
      const lg = c.createRadialGradient(r * 1.12, s * r * 0.4, 0, r * 1.12, s * r * 0.4, 6);
      lg.addColorStop(0, 'rgba(255,225,140,.4)'); lg.addColorStop(1, 'rgba(255,225,140,0)');
      c.fillStyle = lg; c.beginPath(); c.arc(r * 1.12, s * r * 0.4, 6, 0, TAU); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    // Kanonenrohr
    const bg = c.createLinearGradient(0, -r * 0.14, 0, r * 0.14);
    bg.addColorStop(0, '#c9ced9'); bg.addColorStop(.5, '#7e8497'); bg.addColorStop(1, '#3d4252');
    c.fillStyle = bg; c.strokeStyle = OUT; c.lineWidth = 1.5;
    rr(c, r * 0.3, -r * 0.14, r * 1.55, r * 0.28, 2); c.fill(); c.stroke();
    c.fillStyle = '#505669'; rr(c, r * 1.62, -r * 0.22, r * 0.3, r * 0.44, 2); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(r * 1.0, -r * 0.14); c.lineTo(r * 1.0, r * 0.14); c.moveTo(r * 1.72, -r * 0.2); c.lineTo(r * 1.72, r * 0.2); c.moveTo(r * 1.82, -r * 0.2); c.lineTo(r * 1.82, r * 0.2); c.stroke();
    // Turm
    const tg = c.createRadialGradient(-r * 0.35, -r * 0.25, 1, -r * 0.1, 0, r * 0.8);
    tg.addColorStop(0, shade(col, 85)); tg.addColorStop(1, shade(col, -30));
    c.fillStyle = tg; c.strokeStyle = OUT; c.lineWidth = 1.8;
    rr(c, -r * 0.58, -r * 0.54, r * 1.06, r * 1.08, 8); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1.2;
    rr(c, -r * 0.5, -r * 0.46, r * 0.9, r * 0.92, 6); c.stroke();
    // Zielgerät
    c.fillStyle = '#ffb347'; rr(c, r * 0.3, -r * 0.4, r * 0.13, r * 0.22, 1.5); c.fill();
    c.fillStyle = 'rgba(255,200,100,.35)'; rr(c, r * 0.26, -r * 0.45, r * 0.2, r * 0.32, 2.5); c.fill();
    // Luke mit Griff
    const dg = c.createRadialGradient(-r * 0.3, -r * 0.3, 1, -r * 0.2, -r * 0.2, r * 0.3);
    dg.addColorStop(0, '#eef1f7'); dg.addColorStop(1, '#6d7285');
    c.fillStyle = dg; c.strokeStyle = OUT; c.lineWidth = 1.4;
    c.beginPath(); c.arc(-r * 0.2, -r * 0.2, r * 0.22, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = '#2b2b35'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-r * 0.3, -r * 0.2); c.lineTo(-r * 0.1, -r * 0.2); c.stroke();
    // Antenne
    const sway = Math.sin(ph * 0.6) * 3;
    c.strokeStyle = '#222'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-r * 0.4, r * 0.3); c.quadraticCurveTo(-r * 1.0, r * 0.45 + sway * 0.5, -r * 1.5, r * 0.55 + sway); c.stroke();
    c.fillStyle = '#ff4a3d'; c.beginPath(); c.arc(-r * 1.5, r * 0.55 + sway, 1.4, 0, TAU); c.fill();
    // Nieten
    c.fillStyle = '#d7dae6';
    for (const [x, y] of [[-0.8, -0.6], [-0.8, 0.6], [0.55, -0.62], [0.55, 0.62]]) { c.beginPath(); c.arc(x * r, y * r, 1.3, 0, TAU); c.fill(); }
  }

  function drawBoss(c, e, r, ph) {
    const col = e.color;
    const pulse = 0.5 + 0.5 * Math.sin(ph * 0.9);
    c.lineJoin = 'round'; c.lineCap = 'round';
    // Aura
    c.globalCompositeOperation = 'lighter';
    const a = c.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 2.4);
    a.addColorStop(0, `rgba(255,60,40,${0.28 + pulse * 0.16})`); a.addColorStop(1, 'rgba(255,60,40,0)');
    c.fillStyle = a; c.beginPath(); c.arc(0, 0, r * 2.4, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';
    // Rotierender Runenring und Funken
    c.save(); c.rotate(ph * 0.12);
    c.strokeStyle = `rgba(255,110,50,${0.28 + pulse * 0.14})`; c.lineWidth = 1.6;
    c.beginPath(); c.arc(0, 0, r * 1.75, 0, TAU); c.stroke();
    c.setLineDash([4, 7]); c.beginPath(); c.arc(0, 0, r * 1.55, 0, TAU); c.stroke(); c.setLineDash([]);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6; c.save(); c.rotate(a); c.translate(r * 1.75, 0);
      c.fillStyle = `rgba(255,140,60,${0.5 + pulse * 0.3})`;
      c.beginPath(); c.moveTo(0, -4); c.lineTo(3, 0); c.lineTo(0, 4); c.lineTo(-3, 0); c.closePath(); c.fill(); c.restore();
    }
    c.restore();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) {
      const a = ph * (0.25 + (i % 3) * 0.08) + i * 0.7, d = r * (1.15 + 0.5 * ((i * 0.37 + ph * 0.05) % 1));
      c.fillStyle = `rgba(255,${150 + i * 8},60,${0.75 - 0.5 * ((i * 0.37 + ph * 0.05) % 1)})`;
      c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, 1.6, 0, TAU); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    // Rückenstacheln
    c.fillStyle = '#6b1a17'; c.strokeStyle = '#0a0a0f'; c.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      const ang = Math.PI * 0.6 + i * (Math.PI * 0.8 / 6);
      const bx = Math.cos(ang) * r * 0.85, by = Math.sin(ang) * r * 0.85;
      const tx = Math.cos(ang) * r * 1.5, ty = Math.sin(ang) * r * 1.5;
      const nx = -Math.sin(ang) * 4, ny = Math.cos(ang) * 4;
      c.beginPath(); c.moveTo(bx + nx, by + ny); c.lineTo(tx, ty); c.lineTo(bx - nx, by - ny); c.closePath(); c.fill(); c.stroke();
    }
    // Stampfende Füße
    for (const s of [-1, 1]) {
      const fx = Math.sin(ph * 0.9 + (s > 0 ? 0 : Math.PI)) * 5;
      c.fillStyle = '#17171d'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(fx + r * 0.1, s * r * 0.85, 7, 5, 0, 0, TAU); c.fill(); c.stroke();
    }
    // Körper
    c.fillStyle = enemyGrad(c, r, col, 45); c.strokeStyle = '#05050a'; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(0, 0, r * 1.05, r * 0.98, 0, 0, TAU); c.fill(); c.stroke();
    // Lavarisse
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    const lava = [[-0.3, 0, -0.8, -0.55, -0.95, -0.2], [-0.3, 0, -0.85, 0.5, -0.5, 0.85], [-0.3, 0, 0.1, -0.62, 0.35, -0.85], [-0.3, 0, 0.1, 0.62, 0.4, 0.8]];
    for (const [x0, y0, x1, y1, x2, y2] of lava) {
      c.strokeStyle = `rgba(255,${100 + pulse * 70},30,${0.55 + pulse * 0.3})`; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x0 * r, y0 * r); c.lineTo(x1 * r, y1 * r); c.lineTo(x2 * r, y2 * r); c.stroke();
      c.strokeStyle = `rgba(255,220,120,${0.35 + pulse * 0.2})`; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(x0 * r, y0 * r); c.lineTo(x1 * r, y1 * r); c.lineTo(x2 * r, y2 * r); c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
    // Schulterpanzer mit Dornen
    for (const s of [-1, 1]) {
      c.fillStyle = '#3a3a46'; c.strokeStyle = '#000'; c.lineWidth = 1.8;
      c.beginPath(); c.arc(-r * 0.05, s * r * 0.92, r * 0.38, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#c9302c';
      c.beginPath(); c.moveTo(r * 0.15, s * r * 1.0); c.lineTo(r * 0.45, s * r * 1.55); c.lineTo(-r * 0.2, s * r * 1.15); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#8b8fa3'; c.beginPath(); c.arc(-r * 0.05, s * r * 0.92, 2.4, 0, TAU); c.fill();
    }
    // Brust-Rune
    c.save(); c.translate(-r * 0.3, 0);
    c.fillStyle = `rgba(255,${70 + pulse * 70},40,${0.7 + pulse * 0.3})`;
    c.beginPath(); c.moveTo(0, -r * 0.35); c.lineTo(r * 0.22, 0); c.lineTo(0, r * 0.35); c.lineTo(-r * 0.22, 0); c.closePath(); c.fill();
    c.restore();
    // Goldener Reif
    c.strokeStyle = '#ffd34d'; c.lineWidth = 2.2;
    c.beginPath(); c.arc(0, 0, r - 3.5, -Math.PI * 0.42, Math.PI * 0.42); c.stroke();
    for (const s of [-1, 1]) {
      c.fillStyle = '#ffd34d'; c.beginPath(); c.moveTo(r * 0.6, s * r * 0.55); c.lineTo(r * 0.92, s * r * 0.78); c.lineTo(r * 0.78, s * r * 0.45); c.closePath(); c.fill();
    }
    // Hörner
    for (const s of [-1, 1]) {
      c.fillStyle = '#eadfc4'; c.strokeStyle = '#2b2416'; c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(r * 0.2, s * r * 0.42);
      c.quadraticCurveTo(r * 0.9, s * r * 1.15, r * 1.65, s * r * 0.6);
      c.quadraticCurveTo(r * 1.05, s * r * 0.75, r * 0.6, s * r * 0.28);
      c.closePath(); c.fill(); c.stroke();
    }
    // Hornrillen
    c.strokeStyle = 'rgba(70,50,20,.55)'; c.lineWidth = 1.2;
    for (const s of [-1, 1]) for (let i = 1; i <= 3; i++) {
      const t = 0.2 + i * 0.2, hx = r * (0.2 + 1.45 * t), hy = s * r * (0.42 + 0.55 * Math.sin(t * Math.PI) * 0.95 + 0.0);
      c.beginPath(); c.moveTo(hx - 1.5, hy - s * 3.2); c.lineTo(hx + 1.5, hy + s * 1.2); c.stroke();
    }
    // Maul mit Zähnen
    c.fillStyle = '#1a0606'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(r * 0.75, -r * 0.28); c.lineTo(r * 1.1, 0); c.lineTo(r * 0.75, r * 0.28); c.closePath(); c.fill();
    c.globalCompositeOperation = 'lighter';
    const mg = c.createRadialGradient(r * 0.9, 0, 0, r * 0.9, 0, r * 0.4);
    mg.addColorStop(0, `rgba(255,150,40,${0.6 + pulse * 0.3})`); mg.addColorStop(1, 'rgba(255,100,20,0)');
    c.fillStyle = mg; c.beginPath(); c.arc(r * 0.9, 0, r * 0.4, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#f4efe0';
    for (let i = -1; i <= 1; i++) {
      c.beginPath(); c.moveTo(r * 0.78, i * r * 0.18 - 1.4); c.lineTo(r * 0.98, i * r * 0.1); c.lineTo(r * 0.78, i * r * 0.18 + 1.4); c.closePath(); c.fill();
    }
    // Glühende Augen
    for (const s of [-1, 1]) {
      c.globalCompositeOperation = 'lighter';
      const eg = c.createRadialGradient(r * 0.55, s * r * 0.42, 0, r * 0.55, s * r * 0.42, 7);
      eg.addColorStop(0, 'rgba(255,60,40,.9)'); eg.addColorStop(1, 'rgba(255,60,40,0)');
      c.fillStyle = eg; c.beginPath(); c.arc(r * 0.55, s * r * 0.42, 7, 0, TAU); c.fill();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#ffe9b0'; c.beginPath(); c.ellipse(r * 0.55, s * r * 0.42, 3.2, 1.8, s * -0.5, 0, TAU); c.fill();
      c.fillStyle = '#ff2a2a'; c.beginPath(); c.arc(r * 0.62, s * r * 0.42, 1.2, 0, TAU); c.fill();
    }
  }

  const ENEMY_DRAW = { grunt: drawGrunt, runner: drawRunner, flyer: drawFlyer, tank: drawTank, boss: drawBoss };

  function drawEnemy(e) {
    const c = ctx;
    const oy = e.air ? -16 : 0;
    const heavy = e.type === 'tank' || e.type === 'boss';
    // Schatten
    c.fillStyle = 'rgba(0,0,0,.28)';
    c.beginPath(); c.ellipse(e.x, e.y + e.r * 0.8 + (e.air ? 14 : 0), e.r * (e.air ? 0.8 : 1.15), e.r * 0.45, 0, 0, TAU); c.fill();

    c.save();
    c.translate(e.x, e.y + oy);
    c.translate(0, Math.sin(e.phase) * (heavy ? 0.8 : e.air ? 2.2 : 1.4));
    c.rotate(e.angle);
    if (Math.cos(e.angle) < 0) c.scale(1, -1); // nie kopfüber laufen

    ENEMY_DRAW[e.type](c, e, e.r, e.phase);

    // Statuseffekte
    const sr = e.r * (e.type === 'runner' ? 1.35 : 1.15);
    if (e.slowT > 0) {
      c.fillStyle = 'rgba(130,215,255,.42)';
      c.beginPath(); c.ellipse(0, 0, sr, sr * 0.85, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(235,250,255,.9)';
      for (let i = 0; i < 3; i++) {
        const a = e.phase * 0.3 + i * (TAU / 3), px = Math.cos(a) * sr, py = Math.sin(a) * sr * 0.85;
        c.beginPath(); c.moveTo(px, py - 3); c.lineTo(px + 2, py); c.lineTo(px, py + 3); c.lineTo(px - 2, py); c.closePath(); c.fill();
      }
    }
    if (e.flash > 0) {
      c.fillStyle = 'rgba(255,255,255,.7)';
      c.beginPath(); c.ellipse(0, 0, sr, sr * 0.85, 0, 0, TAU); c.fill();
    }
    c.restore();

    // Lebensbalken
    if (e.hp < e.maxHp || e.type === 'boss') {
      const big = e.type === 'boss', w = e.r * 2 + 8 + (big ? 14 : 0), h = big ? 7 : 5;
      const bx = e.x - w / 2, by = e.y + oy - e.r - (big ? 24 : 14);
      c.fillStyle = 'rgba(10,12,20,.88)'; rr(c, bx - 2, by - 2, w + 4, h + 4, (h + 4) / 2); c.fill();
      if (big) { c.strokeStyle = '#ffd34d'; c.lineWidth = 1.2; rr(c, bx - 2, by - 2, w + 4, h + 4, (h + 4) / 2); c.stroke(); }
      const f = clamp(e.hp / e.maxHp, 0, 1);
      const col = f > 0.5 ? ['#7af09a', '#2fae52'] : f > 0.25 ? ['#ffe27a', '#d9a21c'] : ['#ff8f84', '#c8332a'];
      const gg = c.createLinearGradient(0, by, 0, by + h);
      gg.addColorStop(0, col[0]); gg.addColorStop(1, col[1]);
      const fw = Math.max(h, w * f);
      c.fillStyle = gg; rr(c, bx, by, fw, h, h / 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,.3)'; rr(c, bx + 1, by + 0.8, Math.max(2, fw - 2), h * 0.35, h * 0.2); c.fill();
    }
  }

  function draw() {
    const c = ctx;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, W, H);
    c.save();
    if (state && state.shake > 0 && !state.over) c.translate(rand(-1, 1) * state.shake, rand(-1, 1) * state.shake);
    if (bg) c.drawImage(bg, 0, 0, W, H);
    { const t = state ? state.time : performance.now() / 1000; c.fillStyle = 'rgba(0,10,30,.08)';
      for (let i = 0; i < 4; i++) { const x = ((t * 14 + i * 310) % (W + 400)) - 200, y = 90 + i * 130 + Math.sin(t * .2 + i) * 30; c.beginPath(); c.ellipse(x, y, 160, 48, 0, 0, 6.283); c.fill(); } }

    if (!state) { c.restore(); return; }
    const s = state;

    // Bau-Vorschau
    if (hover && buildType) {
      const d = TOWERS[buildType];
      const ok = canBuild(hover.c, hover.r) && s.gold >= d.cost;
      const cx = hover.c * CELL + CELL / 2, cy = hover.r * CELL + CELL / 2;
      c.fillStyle = ok ? 'rgba(90,220,130,.35)' : 'rgba(230,70,70,.35)';
      c.fillRect(hover.c * CELL, hover.r * CELL, CELL, CELL);
      c.beginPath(); c.arc(cx, cy, d.range, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,255,255,.08)'; c.fill();
      c.strokeStyle = ok ? 'rgba(255,255,255,.6)' : 'rgba(255,120,120,.6)'; c.lineWidth = 2; c.stroke();
      c.globalAlpha = 0.65;
      drawTowerBody(c, buildType, cx, cy, -Math.PI / 4, 0, s.time, 0);
      c.globalAlpha = 1;
    } else if (hover && !s.casting) {
      const t = towerAt(hover.c, hover.r);
      if (t && t !== selected) {
        c.beginPath(); c.arc(t.x, t.y, tStats(t).range, 0, Math.PI * 2);
        c.fillStyle = 'rgba(255,255,255,.06)'; c.fill();
        c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.5; c.stroke();
      }
    }
    if (selected) {
      c.beginPath(); c.arc(selected.x, selected.y, tStats(selected).range, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,211,77,.1)'; c.fill();
      c.strokeStyle = 'rgba(255,211,77,.85)'; c.lineWidth = 2; c.stroke();
    }

    // Türme
    for (const t of s.towers) drawTowerBody(c, t.type, t.x, t.y, t.angle, t.level, t.anim, t.recoil);

    // Gegner (sortiert nach y, Flieger zuletzt)
    const ground = s.enemies.filter(e => !e.air).sort((a, b) => a.y - b.y);
    const air = s.enemies.filter(e => e.air).sort((a, b) => a.y - b.y);
    ground.forEach(drawEnemy);
    air.forEach(drawEnemy);

    // Projektile
    for (const p of s.projectiles) {
      if (p.type === 'cannon') {
        c.fillStyle = '#1b1b1f'; c.beginPath(); c.arc(p.x, p.y, 5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ff9a3c'; c.beginPath(); c.arc(p.x - 1, p.y - 1, 2, 0, Math.PI * 2); c.fill();
      } else if (p.type === 'sniper') {
        c.strokeStyle = 'rgba(160,215,255,.9)'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - Math.cos(p.angle) * 24, p.y - Math.sin(p.angle) * 24); c.stroke();
      } else {
        c.strokeStyle = '#e9e1c9'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - Math.cos(p.angle) * 12, p.y - Math.sin(p.angle) * 12); c.stroke();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(p.x, p.y, 2, 0, Math.PI * 2); c.fill();
      }
    }

    // Meteor-Warnung & Flug
    for (const m of s.pending) {
      const f = 1 - m.t / ABILITY.meteor.delay;
      c.strokeStyle = `rgba(255,90,40,${0.4 + 0.4 * Math.sin(s.time * 20)})`;
      c.lineWidth = 3;
      c.beginPath(); c.arc(m.x, m.y, ABILITY.meteor.radius * f, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(m.x, m.y, ABILITY.meteor.radius, 0, Math.PI * 2); c.setLineDash([6, 6]); c.stroke(); c.setLineDash([]);
      const my = m.y - (1 - f) * 420, mx = m.x - (1 - f) * 120;
      const g = c.createRadialGradient(mx, my, 2, mx, my, 22);
      g.addColorStop(0, '#fff6c0'); g.addColorStop(0.4, '#ff9a3c'); g.addColorStop(1, 'rgba(255,60,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(mx, my, 22, 0, Math.PI * 2); c.fill();
    }

    // Partikel
    c.globalCompositeOperation = 'lighter';
    for (const p of s.parts) {
      c.globalAlpha = clamp(p.life / p.max, 0, 1);
      c.fillStyle = p.color;
      c.beginPath(); c.arc(p.x, p.y, p.size * 0.8, 0, 6.283); c.fill();
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';

    // Effekte
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const f of s.effects) {
      const a = clamp(f.life / f.max, 0, 1);
      if (f.kind === 'ring') {
        const r = f.r * (f.fill ? (0.5 + 0.5 * (1 - a)) : (1 - a * 0.3));
        if (f.fill) { c.fillStyle = `rgba(${f.color},${a * 0.45})`; c.beginPath(); c.arc(f.x, f.y, r, 0, Math.PI * 2); c.fill(); }
        c.strokeStyle = `rgba(${f.color},${a})`; c.lineWidth = 3;
        c.beginPath(); c.arc(f.x, f.y, r, 0, Math.PI * 2); c.stroke();
      } else if (f.kind === 'bolt') {
        c.shadowColor = '#b48cff'; c.shadowBlur = 16; c.strokeStyle = `rgba(225,205,255,${a})`; c.lineWidth = 3; c.lineJoin = 'round';
        c.beginPath(); f.pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke();
        c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 1.2; c.stroke(); c.shadowBlur = 0;
      } else if (f.kind === 'text') {
        c.font = 'bold 14px system-ui, sans-serif';
        c.lineWidth = 3; c.strokeStyle = `rgba(0,0,0,${a})`;
        const y = f.y - (1 - a) * 28;
        c.strokeText(f.text, f.x, y);
        c.globalAlpha = a; c.fillStyle = f.color; c.fillText(f.text, f.x, y); c.globalAlpha = 1;
      } else if (f.kind === 'screen') {
        c.fillStyle = `rgba(${f.color},${a * 0.28})`; c.fillRect(0, 0, W, H);
      }
    }
    for (const f of s.effects) {
      if (f.kind !== 'banner') continue;
      const a = clamp(f.life / f.max, 0, 1);
      const al = Math.min(1, a * 3, (1 - a) * 6 + 0.2);
      c.font = '700 38px Cinzel, Georgia, serif';
      c.lineWidth = 6; c.strokeStyle = `rgba(0,0,0,${al * 0.8})`;
      c.strokeText(f.text, W / 2, H / 2 - 60 - (1 - a) * 20);
      c.fillStyle = `rgba(255,236,160,${al})`;
      c.fillText(f.text, W / 2, H / 2 - 60 - (1 - a) * 20);
    }

    // Meteor-Zielkreuz
    if (s.casting === 'meteor' && hover) {
      c.strokeStyle = 'rgba(255,120,60,.9)'; c.lineWidth = 2;
      c.beginPath(); c.arc(hover.x, hover.y, ABILITY.meteor.radius, 0, Math.PI * 2); c.stroke();
      c.fillStyle = 'rgba(255,100,40,.15)'; c.fill();
      c.beginPath(); c.moveTo(hover.x - 10, hover.y); c.lineTo(hover.x + 10, hover.y);
      c.moveTo(hover.x, hover.y - 10); c.lineTo(hover.x, hover.y + 10); c.stroke();
    }

    c.restore();

    if (paused && !s.over) {
      c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff'; c.font = 'bold 48px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('Pause', W / 2, H / 2);
    }
  }

  /* =====================================================
     UI
  ===================================================== */
  function updateHud() {
    const s = state;
    if (!s) return;
    elLives.textContent = s.lives;
    elGold.textContent = Math.floor(s.gold);
    elWave.textContent = s.endless ? `${s.wave} ∞` : `${s.wave} / ${FINAL_WAVE}`;
    elScore.textContent = s.score;

    const next = s.wave + 1;
    const finished = s.wave >= FINAL_WAVE && !s.endless;
    startWaveBtn.disabled = s.over || finished || waveActive();
    mobWave.disabled = startWaveBtn.disabled;
    mobWave.textContent = finished ? '★ Geschafft' : (waveActive() ? `Welle ${s.wave} …` : `▶ Welle ${next}`);
    if (finished) {
      startWaveBtn.textContent = 'Alle Wellen geschafft';
      setPreview('<div class="pv-head"><span>Geschafft!</span></div>');
    } else {
      startWaveBtn.textContent = waveActive() ? `Welle ${s.wave} läuft …` : `▶ Welle ${next} starten`;
      const comp = composition(next);
      const chips = ENEMY_ORDER.filter(k => comp[k]).map(k =>
        `<span class="wchip${k === 'boss' ? ' boss' : ''}"><i class="dot" style="background:${ENEMIES[k].color}"></i><b>${comp[k]}×</b>${ENEMIES[k].name}</span>`).join('');
      setPreview(`<div class="pv-head"><span>Nächste Welle</span><b>${next}</b></div><div class="chips">${chips}</div>`);
    }
    refreshAffordability();
    updateAbilityButtons();
  }

  let lastPreview = '';
  function setPreview(h) {
    if (h === lastPreview) return;
    lastPreview = h;
    elPreview.innerHTML = h;
    fitInfo();
  }

  function updateAbilityButtons() {
    if (!state) return;
    const a = state.abil;
    abMeteor.style.setProperty('--cd', (a.meteor / ABILITY.meteor.cd * 100) + '%');
    abFreeze.style.setProperty('--cd', (a.freeze / ABILITY.freeze.cd * 100) + '%');
    abMeteor.classList.toggle('armed', state.casting === 'meteor');
    abMeteor.disabled = a.meteor > 0 || state.over;
    abFreeze.disabled = a.freeze > 0 || state.over;
    setAbilityState(abMeteor, a.meteor, state.casting === 'meteor' ? 'Zielen …' : 'Bereit');
    setAbilityState(abFreeze, a.freeze, 'Bereit');
  }

  function setAbilityState(btn, cd, readyText) {
    const el = btn.querySelector('.ab-state');
    const txt = cd > 0 ? Math.ceil(cd) + ' s' : readyText;
    if (el.textContent !== txt) el.textContent = txt;
    btn.classList.toggle('ready', cd <= 0);
  }

  function renderTowerButtons() {
    elTowerGrid.innerHTML = '';
    TOWER_ORDER.forEach((key, i) => {
      const d = TOWERS[key];
      const b = document.createElement('button');
      b.className = 'tower-btn';
      b.dataset.type = key;
      b.title = d.desc;
      const cv = document.createElement('canvas');
      cv.width = 44; cv.height = 44;
      const cc = cv.getContext('2d');
      cc.scale(0.95, 0.95);
      drawTowerBody(cc, key, 23, 23, -Math.PI / 4, 0, 0, 0);
      const info = document.createElement('div');
      info.innerHTML = `<div class="t-name">${d.name}</div><div class="t-cost">${d.cost} $</div><div class="t-desc">${d.desc}</div>`;
      b.appendChild(cv); b.appendChild(info);
      b.addEventListener('click', () => selectBuild(key));
      elTowerGrid.appendChild(b);
    });
    refreshAffordability();
  }

  function refreshAffordability() {
    const kids = elTowerGrid.children;
    for (let i = 0; i < kids.length; i++) {
      const b = kids[i];
      const d = TOWERS[b.dataset.type];
      b.classList.toggle('selected', buildType === b.dataset.type);
      b.classList.toggle('poor', !!state && state.gold < d.cost);
    }
    if (panelUpgrade && selected) panelUpgrade.disabled = state.gold < upgradeCost(selected);
  }

  function selectBuild(key) {
    if (!state || state.over) return;
    buildType = buildType === key ? null : key;
    selected = null;
    state.casting = null;
    renderTowerButtons(); renderInfo(); updateAbilityButtons();
  }

  let panelUpgrade = null;
  function renderInfo() { renderInfoContent(); fitInfo(); }

  /* Info-Karte: Inhalt wird erst kompakter, dann verkleinert, bis er ohne Scrollen hineinpasst */
  function fitInfo() {
    const card = elInfo.parentElement;
    if (document.body.classList.contains('mob')) {   // mobil scrollt das Feld, statt zu verkleinern
      elInfo.style.zoom = ''; elInfo.classList.remove('compact'); card.classList.remove('tight');
      return;
    }
    const room = () => {
      const cs = getComputedStyle(card);
      return card.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    };
    elInfo.style.zoom = '';
    elInfo.classList.remove('compact'); card.classList.remove('tight');
    if (room() <= 0 || elInfo.scrollHeight <= room()) return;
    elInfo.classList.add('compact'); card.classList.add('tight');
    const avail = room(), need = elInfo.scrollHeight;
    if (avail > 0 && need > avail) elInfo.style.zoom = String(Math.max(0.5, avail / need));
  }

  function renderInfoContent() {
    panelUpgrade = null;
    if (!state) {
      elInfo.innerHTML = '<h4>Willkommen!</h4><p class="muted">Wähle eine Karte und starte das Spiel.</p>';
      return;
    }
    if (buildType) {
      const d = TOWERS[buildType];
      elInfo.innerHTML = `<h4>${d.name}</h4><p class="muted">${d.desc}</p>
        <table>
          <tr><td>Kosten</td><td>${d.cost} $</td></tr>
          <tr><td>Schaden</td><td>${d.dmg}</td></tr>
          <tr><td>Reichweite</td><td>${d.range}</td></tr>
          <tr><td>Angriffe/Sek.</td><td>${fmtAps(1 / d.rate)}</td></tr>
        </table>
        <p class="muted">${touchUI ? 'Tippe auf ein freies Feld und bestätige mit ✓. Danach kannst du direkt den nächsten Turm setzen.' : 'Klicke auf ein freies Feld. Shift + Klick = mehrere bauen, Rechtsklick = abbrechen.'}</p>`;
      return;
    }
    if (state.casting === 'meteor') {
      elInfo.innerHTML = `<h4>✹ Meteor</h4><p class="muted">${touchUI ? 'Tippe auf die Karte und bestätige mit ✓.' : 'Klicke auf die Karte, um ihn dort einschlagen zu lassen.'} Großer Flächenschaden, ignoriert Rüstung.</p>`;
      return;
    }
    if (selected) {
      const t = selected, d = TOWERS[t.type], st = tStats(t);
      let rows = `<tr><td>Schaden</td><td>${Math.round(st.dmg)}</td></tr>
        <tr><td>Reichweite</td><td>${Math.round(st.range)}</td></tr>
        <tr><td>Angriffe/Sek.</td><td>${fmtAps(1 / st.rate)}</td></tr>`;
      if (st.splash) rows += `<tr><td>Splash-Radius</td><td>${Math.round(st.splash)}</td></tr>`;
      if (d.slow) rows += `<tr><td>Verlangsamung</td><td>${Math.round((1 - st.slow) * 100)} %</td></tr>`;
      if (st.chain) rows += `<tr><td>Blitz-Sprünge</td><td>${st.chain}</td></tr>`;
      elInfo.innerHTML = `<h4>${d.name} <span class="lvl">${'★'.repeat(t.level)}${'☆'.repeat(MAX_LEVEL - t.level)}</span></h4>
        <table>${rows}</table><div class="row"></div>`;
      const row = elInfo.querySelector('.row');
      if (!d.nova) {
        const mb = document.createElement('button');
        mb.textContent = `◎ ${TARGET_MODES[t.mode]}`;
        mb.title = 'Zielauswahl wechseln';
        mb.addEventListener('click', () => cycleMode(t));
        row.appendChild(mb);
      }
      if (t.level < MAX_LEVEL) {
        const up = document.createElement('button');
        up.textContent = `▲ Upgrade ${upgradeCost(t)} $`;
        up.disabled = state.gold < upgradeCost(t);
        up.addEventListener('click', () => upgradeTower(t));
        row.appendChild(up);
        panelUpgrade = up;
      }
      const sell = document.createElement('button');
      sell.className = 'danger';
      sell.textContent = `Verkaufen +${sellValue(t)}`;
      sell.addEventListener('click', () => sellTower(t));
      row.appendChild(sell);
      return;
    }
    elInfo.innerHTML = `<h4>Gegner</h4>
      <div class="legend">${ENEMY_ORDER.map(k => `<span><i class="dot" style="background:${ENEMIES[k].color}"></i>${ENEMIES[k].name}</span>`).join('')}</div>`;
  }

  function cycleMode(t) {
    t.mode = MODE_ORDER[(MODE_ORDER.indexOf(t.mode) + 1) % MODE_ORDER.length];
    renderInfo();
  }

  /* ----- Menü ----- */
  function drawThumb(c, m) {
    const sc = c.canvas.width / BASE_W;
    c.save(); c.scale(sc, sc);
    const th = m.theme, rnd = mulberry32(m.seed * 5 + 1);
    const gr = c.createLinearGradient(0, 0, BASE_W, H);
    gr.addColorStop(0, th.g2); gr.addColorStop(1, th.g1);
    c.fillStyle = gr; c.fillRect(0, 0, BASE_W, H);
    const [lt, dk] = LIGHT[th.deco];
    for (let i = 0; i < 28; i++) {
      const x = rnd() * BASE_W, y = rnd() * H, r = 50 + rnd() * 110, light = rnd() < 0.5, col = light ? lt : dk;
      const b = c.createRadialGradient(x, y, 0, x, y, r);
      b.addColorStop(0, `rgba(${col},${light ? .18 : .12})`); b.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = b; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.lineJoin = 'round';
    const line = (w, col, dy) => {
      c.strokeStyle = col; c.lineWidth = w; c.beginPath();
      m.wp.forEach(([cc, rr_], i) => {
        const x = cc * CELL + CELL / 2, y = rr_ * CELL + CELL / 2 + (dy || 0);
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      });
      c.stroke();
    };
    line(CELL + 16, 'rgba(0,0,0,.25)', 4);
    line(CELL + 8, th.edge); line(CELL, th.path); line(CELL - 14, th.path2); line(CELL - 14, 'rgba(255,255,255,.1)');

    // Hindernisse wie auf der echten Karte
    const cells = new Set();
    for (let k = 0; k < m.wp.length - 1; k++) {
      let [x, y] = m.wp[k];
      const [x2, y2] = m.wp[k + 1], dx = Math.sign(x2 - x), dy = Math.sign(y2 - y);
      cells.add(x + ',' + y);
      while (x !== x2 || y !== y2) { x += dx; y += dy; cells.add(x + ',' + y); }
    }
    for (let r = 0; r < ROWS; r++) {
      for (let cc = 0; cc < BASE_COLS; cc++) {
        if (cells.has(cc + ',' + r)) continue;
        if (mulberry32(m.seed * 1009 + (cc + 100) * 37 + r * 3)() >= 0.085) continue;
        drawObstacle(c, th.deco, cc * CELL + CELL / 2, r * CELL + CELL / 2, obstacleRnd(m.seed, cc, r));
      }
    }
    c.restore();
  }

  function buildMenu() {
    mapListEl.innerHTML = '';
    MAPS.forEach((m, i) => {
      const card = document.createElement('button');
      card.className = 'map-card' + (i === mapIdx ? ' active' : '');
      const cv = document.createElement('canvas');
      cv.width = 200; cv.height = 120;
      drawThumb(cv.getContext('2d'), m);
      const bestM = getBest(i, diffKey);
      const t = document.createElement('div');
      t.className = 'map-meta';
      t.innerHTML = `<b>${m.name}</b><small>${m.desc}</small><span class="map-best">${bestM ? '★ ' + bestM : '— kein Rekord'}</span>`;
      const check = document.createElement('i');
      check.className = 'map-check'; check.textContent = '✓';
      card.appendChild(check); card.appendChild(cv); card.appendChild(t);
      card.addEventListener('click', () => { mapIdx = i; loadMap(i); buildMenu(); });
      mapListEl.appendChild(card);
    });
    diffListEl.innerHTML = '';
    Object.keys(DIFFS).forEach(k => {
      const b = document.createElement('button');
      b.className = 'diff-btn' + (k === diffKey ? ' active' : '');
      const ico = { easy: '◇', normal: '◆', hard: '◈' }[k];
      b.innerHTML = `<span class="diff-ico">${ico}</span><b>${DIFFS[k].label}</b><small>${DIFFS[k].note} · ${DIFFS[k].gold} $</small>`;
      b.addEventListener('click', () => { diffKey = k; buildMenu(); });
      diffListEl.appendChild(b);
    });
    const best = getBest(mapIdx, diffKey);
    bestInfo.textContent = best ? `★ Highscore auf dieser Karte: ${best}` : 'Noch kein Highscore auf dieser Karte.';
  }

  /* =====================================================
     EINGABEN
  ===================================================== */
  const keys = { shift: false };

  function mouseInfo(ev) {
    const rect = canvas.getBoundingClientRect();
    const x = (ev.clientX - rect.left) * (W / rect.width);
    const y = (ev.clientY - rect.top) * (H / rect.height);
    return { x, y, c: Math.floor(x / CELL), r: Math.floor(y / CELL) };
  }

  canvas.addEventListener('mousemove', ev => { hover = mouseInfo(ev); });
  canvas.addEventListener('mouseleave', () => { if (!touchUI) hover = null; });

  // Zuletzt benutzte Eingabeart merken (Finger oder Maus) und Ton auf dem Handy freischalten
  window.addEventListener('pointerdown', ev => { touchUI = ev.pointerType !== 'mouse'; unlockAudio(); }, true);

  /* Touch: erster Tipp merkt Feld/Ziel vor (mit Vorschau), zweiter Tipp auf dasselbe Feld oder ✓ bestätigt */
  function nearestTower(m) {
    let best = null, bd = CELL * 0.75;
    for (const t of state.towers) {
      const d = Math.hypot(t.x - m.x, t.y - m.y);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  function confirmBuild() {
    if (!buildType || !pend) return;
    const n = state.towers.length;
    placeTower(buildType, pend.c, pend.r);
    if (state.towers.length > n) { pend = null; hover = null; }
  }
  function touchTap(m) {
    if (state.casting === 'meteor') {
      if (pend && Math.hypot(pend.x - m.x, pend.y - m.y) < CELL * 0.6) {
        castMeteor(pend.x, pend.y); pend = null; hover = null; renderInfo();
      } else pend = { x: m.x, y: m.y, c: m.c, r: m.r };
      return;
    }
    if (buildType) {
      const tw = towerAt(m.c, m.r);
      if (tw) {                                   // vorhandenen Turm antippen = auswählen
        buildType = null; pend = null; selected = tw;
        renderTowerButtons(); renderInfo(); updateAbilityButtons();
        return;
      }
      if (pend && pend.c === m.c && pend.r === m.r) confirmBuild();
      else pend = { x: m.x, y: m.y, c: m.c, r: m.r };
      return;
    }
    selected = nearestTower(m);
    renderInfo();
  }

  tbOk.addEventListener('click', () => {
    if (!state || state.over || !pend) return;
    if (state.casting === 'meteor') { castMeteor(pend.x, pend.y); pend = null; hover = null; renderInfo(); }
    else if (buildType) confirmBuild();
  });
  tbNo.addEventListener('click', () => { cancelAll(); hover = null; });

  canvas.addEventListener('click', ev => {
    if (!state || state.over || paused) return;
    const m = mouseInfo(ev);
    hover = m;
    if (touchUI) { touchTap(m); return; }
    if (state.casting === 'meteor') { castMeteor(m.x, m.y); renderInfo(); return; }
    if (buildType) { placeTower(buildType, m.c, m.r); return; }
    selected = towerAt(m.c, m.r) || null;
    renderInfo();
  });

  canvas.addEventListener('contextmenu', ev => {
    ev.preventDefault();
    if (!touchUI) cancelAll();     // langes Drücken mit dem Finger soll nichts abbrechen
  });

  function cancelAll() {
    if (!state) return;
    buildType = null; selected = null; state.casting = null; pend = null;
    renderTowerButtons(); renderInfo(); updateAbilityButtons();
  }

  function togglePause() {
    if (!state || state.over) return;
    paused = !paused;
    pauseBtn.textContent = paused ? '▶' : '‖';
    pauseBtn.title = paused ? 'Weiter' : 'Pause';
  }

  window.addEventListener('keydown', ev => {
    if (ev.key === 'Shift') keys.shift = true;
  });
  window.addEventListener('keyup', ev => { if (ev.key === 'Shift') keys.shift = false; });

  startWaveBtn.addEventListener('click', startWave);
  autoChk.addEventListener('change', () => { if (state) state.auto = autoChk.checked; });
  abMeteor.addEventListener('click', armMeteor);
  abFreeze.addEventListener('click', () => { if (state && !state.over) { castFreeze(); updateAbilityButtons(); } });
  pauseBtn.addEventListener('click', togglePause);

  /* Geschwindigkeit (1× / 2×) und Ton */
  function updateSpeedBtn() {
    const fast = speedMult > 1;
    speedBtn.textContent = fast ? '2×' : '1×';
    speedBtn.title = fast ? 'Geschwindigkeit: doppelt' : 'Geschwindigkeit: normal';
    speedBtn.classList.toggle('active', fast);
  }
  function updateMuteBtn() {
    muteBtn.classList.toggle('off', muted);
    muteBtn.title = muted ? 'Ton einschalten' : 'Ton ausschalten';
    muteBtn.setAttribute('aria-label', muteBtn.title);
  }
  speedBtn.addEventListener('click', () => { speedMult = speedMult > 1 ? 1 : 2; updateSpeedBtn(); });
  muteBtn.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem('td_muted', muted ? '1' : '0'); } catch (e) { /* ignorieren */ }
    updateMuteBtn();
  });
  updateSpeedBtn();
  updateMuteBtn();
  /* Mobil: Reiter, Karte vergrößern, Schnellstart */
  function setTab(t) {
    document.body.dataset.tab = t;
    mobTabs.querySelectorAll('.mob-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  }
  mobTabs.addEventListener('click', ev => {
    const b = ev.target.closest('.mob-tab');
    if (b) setTab(b.dataset.tab);
  });
  mobWave.addEventListener('click', startWave);
  zoomBtn.addEventListener('click', () => {
    zoomed = !zoomed;
    zoomBtn.classList.toggle('active', zoomed);
    zoomBtn.title = zoomed ? 'Karte verkleinern' : 'Karte vergrößern';
    fitLayout();
  });
  setTab('build');
  // Beim Wechsel in eine andere App/Tab nicht weiterlaufen lassen
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state && !state.over && !paused) togglePause();
  });

  /* Neustart mit Bestätigung */
  let pausedBeforeConfirm = false;
  function askRestart() {
    if (!state) return;               // im Startmenü gibt es nichts zurückzusetzen
    pausedBeforeConfirm = paused;
    paused = true;                    // Spiel läuft nicht weiter, solange das Fenster offen ist
    confirmEl.classList.remove('hidden');
    fitLayout();
  }
  function closeConfirm() {
    confirmEl.classList.add('hidden');
    paused = pausedBeforeConfirm;
  }
  menuBtn.addEventListener('click', askRestart);
  $('confirmNoBtn').addEventListener('click', closeConfirm);
  $('confirmYesBtn').addEventListener('click', () => {
    confirmEl.classList.add('hidden');
    speedMult = 1;
    updateSpeedBtn();
    autoChk.checked = false;
    startGame();                      // setzt Spielstand, Pause, Auswahl und Anzeige zurück
  });
  playBtn.addEventListener('click', startGame);
  endRetryBtn.addEventListener('click', startGame);
  endMenuBtn.addEventListener('click', showMenu);
  endContinueBtn.addEventListener('click', () => {
    state.over = false;
    state.endless = true;
    endEl.classList.add('hidden');
    updateHud();
  });

  /* =====================================================
     HAUPTSCHLEIFE
  ===================================================== */
  let hudTimer = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    if (state && !paused) {
      for (let i = 0; i < speedMult; i++) update(dt);
      hudTimer += dt;
      if (hudTimer > 0.12) { hudTimer = 0; updateHud(); }
    }
    draw();
    syncMobile();
    requestAnimationFrame(loop);
  }

  /* =====================================================
     LAYOUT: alles passt in den Bildschirm
  ===================================================== */
  // Bildschirm-Art bestimmen: mobil (schmal oder niedrig), quer oder hochkant
  function applyMode() {
    const w = window.innerWidth, h = window.innerHeight;
    const mob = w <= 900 || h <= 520;
    const land = mob && w > h;
    const cl = document.body.classList;
    cl.toggle('mob', mob); cl.toggle('land', land); cl.toggle('port', mob && !land);
    if (!(mob && !land)) zoomed = false;
    zoomBtn.classList.toggle('active', zoomed);
    return { mob, land, port: mob && !land };
  }

  function fitLayout() {
    const wrap = $('stageWrap'), stage = canvas.parentElement;
    const mode = applyMode();
    const idle = !state || (state.wave === 0 && !state.waveRunning && state.towers.length === 0);
    if (mode.port) {
      // Handy hochkant: Karte in voller Breite (optional vergrößert und dann per Finger verschiebbar)
      wrap.classList.toggle('zoomed', zoomed);
      stage.style.width = zoomed ? ZOOM_PCT + '%' : '';
      if (idle && setCols(BASE_COLS)) loadMap(mapIdx);
    } else {
      wrap.classList.remove('zoomed');
      // Spielfeld verbreitern, bis es den Platz ausfüllt (nur wenn noch nichts gebaut wurde)
      if (idle && wrap.clientWidth > 0 && wrap.clientHeight > 0) {
        const want = Math.round(wrap.clientWidth / wrap.clientHeight * ROWS);
        if (setCols(want)) { loadMap(mapIdx); }
      }
      const w = Math.max(320, Math.min(wrap.clientWidth, wrap.clientHeight * W / H));
      stage.style.width = Math.floor(w) + 'px';
    }
    const sw = stage.clientWidth, sh = stage.clientHeight;
    document.querySelectorAll('.screen .menu-box').forEach(b => {
      b.style.scale = '1';
      if (mode.mob || !b.offsetHeight) return;
      const s = Math.min(1, (sh - 14) / b.offsetHeight, (sw - 14) / b.offsetWidth);
      b.style.scale = String(Math.max(0.4, s));
    });
  }

  // Touch-Leiste (✓ / ✕) und automatischer Reiterwechsel
  function syncMobile() {
    if (selected !== lastSel) {
      lastSel = selected;
      if (selected && document.body.classList.contains('mob')) setTab('info');
    }
    const meteor = !!state && state.casting === 'meteor';
    if (!buildType && !meteor) pend = null;

    let show = false, title = '', sub = '', ok = false, top = false;
    if (touchUI && state && !state.over && !paused) {
      if (meteor) {
        show = true; title = '✹ Meteor';
        if (pend) { sub = 'Nochmal tippen oder ✓ = einschlagen'; ok = true; top = pend.y > H / 2; }
        else sub = 'Ziel auf der Karte antippen';
      } else if (buildType) {
        const d = TOWERS[buildType];
        show = true; title = `${d.name} · ${d.cost} $`;
        if (pend) {
          const free = canBuild(pend.c, pend.r), rich = state.gold >= d.cost;
          ok = free && rich;
          sub = !free ? 'Dieses Feld ist nicht frei' : (!rich ? 'Zu wenig Gold' : 'Nochmal tippen oder ✓ = bauen');
          top = pend.r >= ROWS / 2;
        } else sub = 'Freies Feld antippen';
      }
    }

    let key = 'off', rect = null;
    if (show) {
      rect = $('stageWrap').getBoundingClientRect();
      key = [title, sub, ok, top, Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height)].join('|');
    }
    if (key === tbKey) return;
    tbKey = key;
    touchBar.hidden = !show;
    if (!show) return;
    tbTitle.textContent = title; tbSub.textContent = sub; tbOk.disabled = !ok;
    const bw = Math.max(200, Math.min(520, rect.width - 12));
    touchBar.style.width = bw + 'px';
    touchBar.style.left = (rect.left + (rect.width - bw) / 2) + 'px';
    // Leiste auf die Seite legen, die das gewählte Feld nicht verdeckt
    touchBar.style.top = (top ? rect.top + 6 : rect.bottom - 50 - 6) + 'px';
  }

  window.addEventListener('resize', () => { fitLayout(); fitInfo(); });
  window.addEventListener('orientationchange', () => { fitLayout(); fitInfo(); });
  if (window.ResizeObserver) new ResizeObserver(() => { fitLayout(); fitInfo(); }).observe($('stageWrap'));

  /* =====================================================
     START
  ===================================================== */
  applyMode();
  loadMap(mapIdx);
  renderTowerButtons();
  renderInfo();
  buildMenu();
  fitLayout();
  requestAnimationFrame(t => { lastTime = t; loop(t); });
})();