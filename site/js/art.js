/* Hostel Hub360 — drawn SVG art: logo, hero, item pictures, UI icons */
(function () {
  'use strict';
  const HH = (window.HH = window.HH || {});

  const C = {
    ink: '#0D1B2A', cream: '#F4F1DE', white: '#FFFDF7', sand: '#E3D8BE', sand2: '#D4C4A8',
    tan: '#778D7A', amber: '#F2A541', brown: '#415A77', dark: '#1B263B', clay: '#A98F6B', green: '#4D6B53'
  };
  const S = `stroke="${C.ink}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  const shadow = (cx = 100, cy = 168, rx = 62) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="7" fill="${C.ink}" opacity=".12"/>`;

  // ---------- item drawings (200×200) ----------
  const ITEMS = {
    mattress: () => `${shadow(100, 150, 80)}
      <path d="M40 84h120c12 0 18 8 18 16v4H22v-4c0-8 6-16 18-16z" fill="${C.white}" ${S}/>
      <rect x="22" y="102" width="156" height="40" rx="9" fill="${C.cream}" ${S}/>
      <path d="M22 116h156" ${S} fill="none" opacity=".35"/>
      <g fill="${C.ink}">${[48, 74, 100, 126, 152].map((x) => `<circle cx="${x}" cy="128" r="2.6"/>`).join('')}</g>
      <rect x="120" y="68" width="48" height="20" rx="10" fill="${C.sand}" ${S}/>`,
    pillow: () => `${shadow(100, 152, 70)}
      <path d="M38 118c0-26 8-40 62-40s62 14 62 40-8 28-62 28-62-2-62-28z" fill="${C.cream}" ${S}/>
      <path d="M60 100c10 6 70 6 80 0" fill="none" ${S} opacity=".4"/>
      <path d="M44 132c20-8 34-6 46 2 12 8 40 6 66-4v16H44z" fill="${C.tan}" ${S}/>`,
    cooler: () => `${shadow(100, 166, 50)}
      <rect x="62" y="36" width="76" height="118" rx="12" fill="${C.cream}" ${S}/>
      <rect x="74" y="50" width="52" height="56" rx="5" fill="${C.white}" ${S}/>
      <g ${S}>${[60, 68, 76, 84, 92].map((y) => `<path d="M82 ${y}h36"/>`).join('')}</g>
      <rect x="74" y="116" width="52" height="16" rx="4" fill="${C.sand}" ${S}/>
      <circle cx="86" cy="124" r="3.5" fill="${C.brown}"/><circle cx="100" cy="124" r="3.5" fill="${C.brown}"/>
      <rect x="108" y="121" width="12" height="6" rx="2" fill="${C.dark}"/>
      <circle cx="76" cy="160" r="6" fill="${C.dark}" ${S}/><circle cx="124" cy="160" r="6" fill="${C.dark}" ${S}/>`,
    heater: () => `${shadow(100, 164, 62)}
      <rect x="44" y="60" width="112" height="90" rx="10" fill="${C.cream}" ${S}/>
      <g>${[58, 76, 94, 112, 130].map((x) => `<rect x="${x}" y="68" width="12" height="74" rx="6" fill="${C.white}" ${S}/>`).join('')}</g>
      <rect x="132" y="44" width="22" height="16" rx="4" fill="${C.brown}" ${S}/>
      <circle cx="143" cy="52" r="3" fill="${C.cream}"/>
      <path d="M58 150v10M142 150v10" ${S}/>
      <path d="M72 44c-6-8 6-12 0-20M92 44c-6-8 6-12 0-20M112 44c-6-8 6-12 0-20" fill="none" stroke="${C.clay}" stroke-width="3" stroke-linecap="round"/>`,
    fan: () => `${shadow(100, 170, 44)}
      <path d="M100 118v42" ${S}/><path d="M72 166h56" ${S}/>
      <circle cx="100" cy="76" r="50" fill="${C.cream}" ${S}/>
      <circle cx="100" cy="76" r="40" fill="none" ${S} opacity=".3"/>
      <g fill="${C.tan}" ${S}>
        <path d="M100 76c-4-18 6-30 16-30 8 0 10 12-16 30z"/>
        <path d="M100 76c18-4 30 6 30 16 0 8-12 10-30-16z"/>
        <path d="M100 76c4 18-6 30-16 30-8 0-10-12 16-30z"/>
        <path d="M100 76c-18 4-30-6-30-16 0-8 12-10 30 16z"/></g>
      <circle cx="100" cy="76" r="7" fill="${C.dark}" ${S}/>`,
    kettle: () => `${shadow(100, 162, 52)}
      <path d="M62 150c-4-40 2-74 38-78 36 4 42 38 38 78z" fill="${C.cream}" ${S}/>
      <path d="M136 92c22 0 26 40 2 46" fill="none" ${S}/>
      <path d="M66 104l-22-14 4-8 22 10" fill="${C.white}" ${S}/>
      <path d="M74 66c0-10 52-10 52 0" fill="none" ${S}/>
      <rect x="92" y="56" width="16" height="10" rx="3" fill="${C.dark}" ${S}/>
      <rect x="56" y="148" width="88" height="12" rx="4" fill="${C.dark}" ${S}/>
      <rect x="80" y="112" width="8" height="24" rx="4" fill="${C.sand2}"/>`,
    mug: () => `${shadow(100, 162, 64)}
      <ellipse cx="100" cy="150" rx="60" ry="10" fill="${C.white}" ${S}/>
      <ellipse cx="100" cy="146" rx="40" ry="6" fill="${C.sand}" ${S}/>
      <path d="M70 140V86h52v54c0 6-52 6-52 0z" fill="${C.clay}" ${S}/>
      <path d="M122 96c22-2 22 32 0 32" fill="none" ${S}/>
      <ellipse cx="96" cy="86" rx="26" ry="5" fill="${C.dark}" ${S}/>
      <path d="M88 72c-6-8 6-12 0-20M104 72c-6-8 6-12 0-20" fill="none" stroke="${C.tan}" stroke-width="3" stroke-linecap="round"/>`,
    books: () => `${shadow(100, 164, 66)}
      <rect x="40" y="130" width="120" height="26" rx="3" fill="${C.tan}" ${S}/>
      <rect x="50" y="104" width="104" height="26" rx="3" fill="${C.dark}" ${S}/>
      <rect x="44" y="78" width="110" height="26" rx="3" fill="${C.cream}" ${S}/>
      <path d="M52 62l96-8 2 24-96 8z" fill="${C.brown}" ${S}/>
      <path d="M64 117h40M58 143h56M56 91h32" stroke="${C.cream}" stroke-width="4" stroke-linecap="round"/>
      <path d="M140 78v26" ${S} opacity=".4"/>`,
    laptop: () => `${shadow(100, 156, 78)}
      <rect x="46" y="54" width="108" height="76" rx="7" fill="${C.dark}" ${S}/>
      <rect x="54" y="62" width="92" height="60" rx="3" fill="${C.sand}"/>
      <path d="M64 76h40M64 88h60M64 100h28" stroke="${C.tan}" stroke-width="5" stroke-linecap="round"/>
      <path d="M28 132h144l-10 16H38z" fill="${C.cream}" ${S}/>
      <path d="M88 138h24" ${S}/>`,
    phone: () => `${shadow(100, 166, 38)}
      <rect x="70" y="34" width="60" height="122" rx="12" fill="${C.dark}" ${S}/>
      <rect x="76" y="46" width="48" height="96" rx="5" fill="${C.sand}"/>
      <rect x="82" y="56" width="16" height="16" rx="4" fill="${C.tan}"/><rect x="102" y="56" width="16" height="16" rx="4" fill="${C.cream}"/>
      <rect x="82" y="78" width="16" height="16" rx="4" fill="${C.cream}"/><rect x="102" y="78" width="16" height="16" rx="4" fill="${C.clay}"/>
      <path d="M92 40h16" stroke="${C.cream}" stroke-width="3" stroke-linecap="round"/>`,
    headphones: () => `${shadow(100, 160, 56)}
      <path d="M50 118v-20c0-30 22-50 50-50s50 20 50 50v20" fill="none" stroke="${C.ink}" stroke-width="8" stroke-linecap="round"/>
      <path d="M50 118v-20c0-30 22-50 50-50s50 20 50 50v20" fill="none" stroke="${C.tan}" stroke-width="3" stroke-linecap="round"/>
      <rect x="36" y="100" width="28" height="50" rx="12" fill="${C.dark}" ${S}/>
      <rect x="136" y="100" width="28" height="50" rx="12" fill="${C.dark}" ${S}/>
      <rect x="56" y="108" width="10" height="34" rx="5" fill="${C.cream}" ${S}/><rect x="134" y="108" width="10" height="34" rx="5" fill="${C.cream}" ${S}/>`,
    lamp: () => `${shadow(96, 164, 46)}
      <ellipse cx="96" cy="156" rx="34" ry="8" fill="${C.dark}" ${S}/>
      <path d="M96 150l18-56-34-30" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="114" cy="94" r="5" fill="${C.tan}" ${S}/><circle cx="80" cy="64" r="5" fill="${C.tan}" ${S}/>
      <path d="M70 38l46 22-14 22-44-26z" fill="${C.clay}" ${S}/>
      <path d="M100 84l26 40" stroke="${C.tan}" stroke-width="2" stroke-dasharray="4 6" opacity=".7"/>`,
    chair: () => `${shadow(100, 168, 50)}
      <path d="M70 34h60l-4 62H74z" fill="${C.tan}" ${S}/>
      <path d="M80 48h40M80 62h40M80 76h40" stroke="${C.brown}" stroke-width="3" stroke-linecap="round"/>
      <path d="M62 98h76l-4 14H66z" fill="${C.brown}" ${S}/>
      <path d="M70 112l-6 52M130 112l6 52M78 112l2 40M122 112l-2 40" ${S}/>
      <path d="M68 140h64" ${S}/>`,
    table: () => `${shadow(100, 166, 70)}
      <rect x="30" y="80" width="140" height="14" rx="3" fill="${C.tan}" ${S}/>
      <path d="M40 94v66M160 94v66" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
      <rect x="108" y="94" width="46" height="34" rx="3" fill="${C.brown}" ${S}/>
      <path d="M124 110h14" stroke="${C.cream}" stroke-width="3" stroke-linecap="round"/>
      <rect x="54" y="58" width="34" height="22" rx="2" fill="${C.cream}" ${S}/><path d="M60 66h22" ${S} opacity=".5"/>
      <path d="M118 80V54" ${S}/><path d="M108 56l20-6 6 10-20 6z" fill="${C.clay}" ${S}/>`,
    shelf: () => `${shadow(100, 168, 56)}
      <rect x="52" y="30" width="96" height="132" rx="4" fill="${C.tan}" ${S}/>
      <path d="M52 74h96M52 118h96" ${S}/>
      <rect x="60" y="44" width="10" height="30" fill="${C.dark}" ${S}/><rect x="72" y="40" width="10" height="34" fill="${C.cream}" ${S}/>
      <rect x="84" y="48" width="10" height="26" fill="${C.clay}" ${S}/>
      <rect x="112" y="92" width="26" height="26" rx="2" fill="${C.cream}" ${S}/>
      <circle cx="78" cy="106" r="10" fill="${C.sand}" ${S}/>
      <rect x="62" y="132" width="36" height="30" fill="${C.cream}" ${S}/><rect x="104" y="132" width="36" height="30" fill="${C.cream}" ${S}/>`,
    hoodie: () => `${shadow(100, 168, 58)}
      <path d="M72 44c6-10 50-10 56 0l30 22 14 52-22 6-8-30v66H58V94l-8 30-22-6 14-52z" fill="${C.brown}" ${S}/>
      <path d="M78 44c4 22 40 22 44 0" fill="${C.dark}" ${S}/>
      <path d="M94 66v20M106 66v20" ${S}/>
      <rect x="76" y="118" width="48" height="22" rx="4" fill="${C.dark}" ${S}/>
      <path d="M58 150h84" ${S} opacity=".5"/>`,
    shoes: () => `${shadow(100, 152, 76)}
      <path d="M30 142v-28c0-6 6-10 12-8 16 4 28-2 40-14l10-8c4-3 9-1 10 4 4 22 22 30 46 34 14 2 22 10 22 20H30z" fill="${C.white}" ${S}/>
      <path d="M30 128h140v14H30z" fill="${C.tan}" ${S}/>
      <path d="M88 98l18 16M80 106l16 14" ${S}/>
      <path d="M118 120c10-4 22-2 30 4" fill="none" stroke="${C.clay}" stroke-width="6" stroke-linecap="round"/>`,
    calculator: () => `${shadow(100, 166, 44)}
      <rect x="62" y="30" width="76" height="126" rx="10" fill="${C.dark}" ${S}/>
      <rect x="72" y="42" width="56" height="26" rx="3" fill="${C.sand}" ${S}/>
      <text x="124" y="61" text-anchor="end" font-family="ui-monospace, monospace" font-size="13" font-weight="700" fill="${C.ink}">3.1416</text>
      <g>${[0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${72 + c * 14.5}" y="${78 + r * 14}" width="11" height="9" rx="2" fill="${(c === 3) ? C.clay : C.cream}"/>`).join('')).join('')}</g>`,
    backpack: () => `${shadow(100, 166, 50)}
      <path d="M84 42c0-14 32-14 32 0" fill="none" ${S}/>
      <rect x="58" y="42" width="84" height="118" rx="24" fill="${C.clay}" ${S}/>
      <rect x="72" y="100" width="56" height="44" rx="8" fill="${C.brown}" ${S}/>
      <path d="M72 116h56" ${S}/><path d="M64 70c16 8 56 8 72 0" fill="none" ${S}/>`,
    dumbbell: () => `${shadow(100, 150, 70)}
      <rect x="62" y="104" width="76" height="12" rx="4" fill="${C.sand2}" ${S}/>
      <rect x="36" y="84" width="18" height="52" rx="5" fill="${C.dark}" ${S}/><rect x="52" y="92" width="14" height="36" rx="4" fill="${C.brown}" ${S}/>
      <rect x="146" y="84" width="18" height="52" rx="5" fill="${C.dark}" ${S}/><rect x="134" y="92" width="14" height="36" rx="4" fill="${C.brown}" ${S}/>`,
    bucket: () => `${shadow(100, 166, 50)}
      <path d="M58 70h84l-10 88H68z" fill="${C.tan}" ${S}/>
      <ellipse cx="100" cy="70" rx="42" ry="9" fill="${C.cream}" ${S}/>
      <path d="M60 72c0-40 80-40 80 0" fill="none" ${S}/>
      <path d="M64 104h72" ${S} opacity=".4"/>`,
    iron: () => `${shadow(100, 152, 66)}
      <path d="M36 140c0-30 24-54 70-54h44c8 0 12 6 12 12v42z" fill="${C.cream}" ${S}/>
      <path d="M36 140h126" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
      <path d="M80 86c0-22 10-30 30-30h30c8 0 10 6 10 12v18" fill="none" ${S}/>
      <circle cx="112" cy="116" r="8" fill="${C.clay}" ${S}/>`,
    box: () => `${shadow(100, 166, 66)}
      <path d="M40 80l60-22 60 22v66l-60 20-60-20z" fill="${C.tan}" ${S}/>
      <path d="M40 80l60 20 60-20M100 100v66" fill="none" ${S}/>
      <path d="M40 80l-14-20 60-22 14 20z" fill="${C.sand2}" ${S}/>
      <path d="M160 80l14-20-60-22-14 20z" fill="${C.sand2}" ${S}/>
      <path d="M118 130l26-9" stroke="${C.cream}" stroke-width="5" stroke-linecap="round"/>`,
    bicycle: () => `${shadow(100, 158, 78)}
      <circle cx="54" cy="122" r="30" fill="none" ${S}/><circle cx="146" cy="122" r="30" fill="none" ${S}/>
      <path d="M54 122l28-46h48l16 46M82 76l22 46h-50M104 122l26-46" fill="none" stroke="${C.clay}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M74 66h20M126 62l8-10h12" ${S}/>`
  };

  const KEYWORDS = [
    [/mattress|matress|foam|\bbed\b/i, 'mattress'], [/pillow|blanket|quilt|razai|sheet|duvet|comforter/i, 'pillow'],
    [/cooler/i, 'cooler'], [/heater|radiator/i, 'heater'], [/\bfan\b/i, 'fan'], [/kettle/i, 'kettle'],
    [/mug|cup|plate|crockery|utensil|\bpan\b|\bpot\b|cooker/i, 'mug'], [/calculator|casio/i, 'calculator'],
    [/book|textbook|\bnotes\b|novel|guide/i, 'books'], [/laptop|macbook|notebook pc|monitor/i, 'laptop'],
    [/phone|iphone|samsung|mobile|tablet|ipad/i, 'phone'], [/headphone|earphone|airpod|headset|speaker/i, 'headphones'],
    [/lamp|light/i, 'lamp'], [/chair|stool/i, 'chair'], [/table|desk/i, 'table'], [/shelf|rack|cupboard|drawer/i, 'shelf'],
    [/hoodie|jacket|sweater|shirt|kurta|coat|jersey|blazer|uniform/i, 'hoodie'], [/shoe|sneaker|joggers|boots|slipper|trainers/i, 'shoes'],
    [/bag|backpack/i, 'backpack'], [/dumbbell|gym|weights|racket|\bbat\b|football|cricket|yoga/i, 'dumbbell'],
    [/bucket/i, 'bucket'], [/\biron\b/i, 'iron'], [/cycle|bicycle/i, 'bicycle'], [/box|move-out|moving|bundle|kit/i, 'box']
  ];
  const CATEGORY_ART = { bedding: 'mattress', cooling: 'cooler', kitchen: 'kettle', books: 'books', electronics: 'laptop',
    furniture: 'chair', clothes: 'hoodie', study: 'calculator', sports: 'dumbbell', other: 'box' };

  function artKey(l) {
    if (l.is_bundle) return 'box';
    const t = (l.title || '') + ' ' + (l.category || '');
    for (const [re, k] of KEYWORDS) if (re.test(l.title || '')) return k;
    return CATEGORY_ART[l.category] || 'box';
  }
  function itemSvg(key, label) {
    const f = ITEMS[key] || ITEMS.box;
    return `<svg class="item-art" viewBox="0 0 200 200" role="img" aria-label="${HH.esc(label || 'Drawing of the item')}" focusable="false">${f()}</svg>`;
  }
  const listingArt = (l) => itemSvg(artKey(l), 'Drawing of ' + (l.title || 'the item'));
  const categoryArt = (cat) => itemSvg(CATEGORY_ART[cat] || 'box', '');

  // ---------- logo ----------
  function logoMark(size) {
    size = size || 40;
    return `<svg class="logo-mark" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="12" fill="var(--logo-bg, ${C.ink})"/>
      <path d="M24 9.5a14.5 14.5 0 1 1-12.9 7.9" fill="none" stroke="var(--logo-fg, ${C.cream})" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M8.6 12.4l2.6 5.6 5.8-2.2" fill="none" stroke="var(--logo-fg, ${C.cream})" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M16.5 25.5L24 19l7.5 6.5V33h-15z" fill="var(--logo-accent, ${C.tan})" stroke="var(--logo-fg, ${C.cream})" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="21.6" y="27.4" width="4.8" height="5.6" rx="1" fill="var(--logo-fg, ${C.cream})"/>
    </svg>`;
  }

  // ---------- hero scene ----------
  function heroSvg() {
    const orbit = ['mattress', 'cooler', 'books', 'kettle', 'lamp', 'chair', 'calculator', 'hoodie'];
    const cx = 300, cy = 290, R = 205;
    const medals = orbit.map((k, i) => {
      const a = (-90 + i * 45) * Math.PI / 180;
      const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
      return `<g class="hero-medal" style="--d:${(i * 0.35).toFixed(2)}s">
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="48" fill="${C.white}" stroke="${C.ink}" stroke-width="3"/>
        <g transform="translate(${(x - 42).toFixed(1)} ${(y - 44).toFixed(1)}) scale(.42)">${ITEMS[k]()}</g></g>`;
    }).join('');
    const arrows = orbit.map((_, i) => {
      const a = (-90 + i * 45 + 22.5) * Math.PI / 180;
      const x = cx + R * Math.cos(a), y = cy + R * Math.sin(a);
      const rot = -90 + i * 45 + 22.5 + 90;
      return `<path d="M-7 -6L3 0L-7 6" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot})" fill="none" stroke="${C.ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join('');
    const win = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      win.push(`<rect x="${248 + c * 38}" y="${232 + r * 36}" width="24" height="22" rx="2" fill="${(r + c) % 4 === 1 ? C.amber : (r + c) % 4 === 3 ? C.tan : C.dark}" stroke="${C.ink}" stroke-width="2.5"/>`);
    }
    return `<svg class="hero-art" viewBox="0 0 600 600" role="img" aria-labelledby="hero-art-t" focusable="false">
      <title id="hero-art-t">A NUST hostel surrounded by a ring of student items that move from one room to the next: a mattress, an air cooler, books, a kettle, a lamp, a chair, a calculator and a hoodie.</title>
      <circle cx="${cx}" cy="${cy}" r="265" fill="var(--hero-disc, ${C.sand})"/>
      <circle class="hero-ring" cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${C.ink}" stroke-width="2.5" stroke-dasharray="3 12" stroke-linecap="round" opacity=".55"/>
      ${arrows}
      <ellipse cx="${cx}" cy="400" rx="104" ry="10" fill="${C.ink}" opacity=".14"/>
      <path d="M216 214L300 160l84 54" fill="${C.clay}" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round"/>
      <rect x="230" y="212" width="140" height="188" fill="${C.cream}" stroke="${C.ink}" stroke-width="3"/>
      ${win.join('')}
      <rect x="286" y="368" width="28" height="32" fill="${C.dark}" stroke="${C.ink}" stroke-width="2.5"/>
      <path d="M300 160v-26" stroke="${C.ink}" stroke-width="3"/><path d="M300 134h22l-6 7 6 7h-22" fill="${C.amber}" stroke="${C.ink}" stroke-width="2.5" stroke-linejoin="round"/>
      <g class="hero-check"><circle cx="372" cy="206" r="22" fill="${C.green}" stroke="${C.ink}" stroke-width="3"/>
      <path d="M362 206l7 7 13-14" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>
      ${medals}
    </svg>`;
  }

  // ---------- UI icons (24×24, stroke = currentColor) ----------
  const P = {
    menu: 'M4 7h16M4 12h16M4 17h16',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
    plus: 'M12 5v14M5 12h14',
    close: 'M6 6l12 12M18 6L6 18',
    arrowR: 'M5 12h14M13 6l6 6-6 6',
    arrowL: 'M19 12H5M11 6l-6 6 6 6',
    chevronR: 'M9 6l6 6-6 6',
    chevronD: 'M6 9l6 6 6-6',
    bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
    sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
    globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9s1-6.3 3.5-9z',
    filter: 'M4 6h16M7 12h10M10 18h4',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    shield: 'M12 3l8 3v6c0 4.6-3.4 8.4-8 9-4.6-.6-8-4.4-8-9V6z',
    shieldCheck: 'M12 3l8 3v6c0 4.6-3.4 8.4-8 9-4.6-.6-8-4.4-8-9V6zM8.5 12l2.5 2.5 4.5-5',
    pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    chat: 'M5 18.5V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8z',
    flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
    refresh: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
    upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
    download: 'M12 4v12M7 11l5 5 5-5M5 20h14',
    eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    star: 'M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
    box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
    swap: 'M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
    gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-2-4-6-4-6-1 0 1 2 1 6 1zM12 7c2-4 6-4 6-1 0 1-2 1-6 1z',
    tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    block: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8',
    phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
    home: 'M3 11l9-7 9 7M5 9.5V20h14V9.5',
    logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
    lock: 'M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
    install: 'M12 3v12M7 10l5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
    send: 'M4 12l16-8-6 16-2.5-6.5z',
    copy: 'M9 9h11v11H9zM15 9V4H4v11h5'
  };
  function icon(name, cls) {
    const d = P[name] || P.info;
    return `<svg class="icon ${cls || ''}" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  HH.art = { ITEMS, C, itemSvg, listingArt, categoryArt, artKey, logoMark, heroSvg, icon, CATEGORY_ART };
  HH.icon = icon;
})();
