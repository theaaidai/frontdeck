/* =========================================================
   FrontDeck — app.js
   Store (localStorage) → реестр вкладок и карточек → рендер →
   делегирование событий. Без зависимостей.
   ========================================================= */
(() => {
'use strict';

/* ---------- Утилиты ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const escH = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clone = o => JSON.parse(JSON.stringify(o));
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const n = (v, d = 3) => String(+(+v).toFixed(d));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function merge(base, over) {
  const out = clone(base);
  if (!isObj(over)) return out;
  for (const k of Object.keys(over)) {
    if (isObj(out[k]) && isObj(over[k])) out[k] = merge(out[k], over[k]);
    else if ((k in out && typeof over[k] === typeof out[k]) || out[k] === null) out[k] = over[k];
  }
  return out;
}

/* ---------- Цвет ---------- */
const hex2rgb = h => {
  h = String(h).replace('#', '');
  if (h.length === 3) h = [...h].map(c => c + c).join('');
  const i = parseInt(h, 16) || 0;
  return [(i >> 16) & 255, (i >> 8) & 255, i & 255];
};
const rgb2hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const rgba = (h, a) => `rgba(${hex2rgb(h).join(', ')}, ${a})`;
const mix = (h, t, p) => { const a = hex2rgb(h), b = hex2rgb(t); return rgb2hex(a.map((v, i) => v + (b[i] - v) * p)); };
const lum = h => {
  const [r, g, b] = hex2rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const onColor = h => (lum(h) > 0.179 ? '#04131a' : '#ffffff');
const hex2hsl = h => {
  const [r, g, b] = hex2rgb(h).map(v => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let hh = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hh *= 60;
  }
  return `hsl(${Math.round(hh)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
};
const fmtColor = (h, f) => (f === 'rgb' ? `rgb(${hex2rgb(h).join(', ')})` : f === 'hsl' ? hex2hsl(h) : h.toUpperCase());

/* ---------- Иконки ---------- */
const I = {
  flex: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  btn: '<path d="M9 9V4.5a1.5 1.5 0 0 1 3 0V12l3.2.6a2 2 0 0 1 1.6 2.3L16 20H9l-3.4-4.6a1.5 1.5 0 0 1 2.2-2L9 14.6"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
  color: '<circle cx="13.5" cy="6.5" r="1.3"/><circle cx="17.5" cy="10.5" r="1.3"/><circle cx="8.5" cy="7.5" r="1.3"/><circle cx="6.5" cy="12.5" r="1.3"/><path d="M12 2a10 10 0 1 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 9.8C22 5.5 17.5 2 12 2z"/>',
  type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  form: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m8 12 3 3 5-6"/>',
  layer: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  snip: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const ico = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[k] || ''}</svg>`;

/* ---------- i18n ---------- */
const UI = {
  ru: {
    sub: 'шпаргалка по фронтенду & UI', search: 'Поиск паттерна или CSS…', searchLabel: 'Поиск по паттернам, свойствам и сниппетам',
    fav: 'Избранное', clear: 'Очистить поиск', tabsLabel: 'Разделы', skip: 'Перейти к содержимому',
    copy: 'Копировать CSS', copied: 'Скопировано', copiedCss: 'CSS скопирован в буфер обмена',
    copyFail: 'Буфер недоступен — код выделен, нажмите Ctrl+C', favAdd: 'Добавить в избранное', favDel: 'Убрать из избранного',
    favOn: 'Добавлено в избранное', favOff: 'Убрано из избранного',
    results: 'Результаты поиска', favs: 'Избранные сниппеты', showAll: 'Показать разделы',
    found: c => `Найдено карточек: ${c}`, none: 'Ничего не найдено', noneHint: 'Попробуйте «grid», «shadow», «clamp», «focus» или «sticky».',
    noFav: 'Пока пусто', noFavHint: 'Нажмите звёздочку на любой карточке, чтобы собрать свою подборку.',
    reset: 'Сбросить песочницы', resetDone: 'Песочницы сброшены к значениям по умолчанию',
    foot: 'FrontDeck · состояние песочниц, тема, язык и избранное хранятся в localStorage этого браузера.',
    themeToDark: 'Включить тёмную тему', themeToLight: 'Включить светлую тему',
  },
  en: {
    sub: 'frontend & UI cheat sheet', search: 'Search patterns or CSS…', searchLabel: 'Search patterns, properties and snippets',
    fav: 'Favorites', clear: 'Clear search', tabsLabel: 'Sections', skip: 'Skip to content',
    copy: 'Copy CSS', copied: 'Copied', copiedCss: 'CSS copied to clipboard',
    copyFail: 'Clipboard unavailable — code selected, press Ctrl+C', favAdd: 'Add to favorites', favDel: 'Remove from favorites',
    favOn: 'Added to favorites', favOff: 'Removed from favorites',
    results: 'Search results', favs: 'Favorite snippets', showAll: 'Back to sections',
    found: c => `Cards found: ${c}`, none: 'Nothing found', noneHint: 'Try “grid”, “shadow”, “clamp”, “focus” or “sticky”.',
    noFav: 'Nothing here yet', noFavHint: 'Tap the star on any card to build your own collection.',
    reset: 'Reset playgrounds', resetDone: 'Playgrounds reset to defaults',
    foot: 'FrontDeck · playground state, theme, language and favorites live in this browser’s localStorage.',
    themeToDark: 'Switch to dark theme', themeToLight: 'Switch to light theme',
  },
};

/* ---------- Данные ---------- */
const EASE = {
  standard: 'ease',
  smooth: 'cubic-bezier(0.4, 0, 0.2, 1)',
  out: 'cubic-bezier(0.16, 1, 0.3, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  linear: 'linear',
};
const ROLES = [
  ['Accent', '#06B6D4', ['Ссылки, фокус, активные табы', 'Links, focus, active tabs']],
  ['Primary', '#8B5CF6', ['Главные действия, бренд', 'Primary actions, brand']],
  ['Success', '#10B981', ['Успех, валидное поле', 'Success, valid field']],
  ['Warning', '#F59E0B', ['Предупреждения, избранное', 'Warnings, favorites']],
  ['Danger', '#EF4444', ['Ошибки, удаление', 'Errors, destructive']],
  ['Base', '#131A26', ['Фон поверхностей', 'Surface background']],
];
const GRADS = [
  ['Aurora', 'linear-gradient(135deg, #06b6d4 0%, #8b5cf6 100%)'],
  ['Lagoon', 'linear-gradient(120deg, #0ea5e9 0%, #10b981 100%)'],
  ['Sunset', 'linear-gradient(135deg, #f59e0b 0%, #ef4444 55%, #8b5cf6 100%)'],
  ['Citrus', 'linear-gradient(90deg, #facc15 0%, #f97316 100%)'],
  ['Graphite', 'linear-gradient(180deg, #334155 0%, #0b1120 100%)'],
  ['Mint glow', 'radial-gradient(circle at 30% 20%, #34d399 0%, #0f766e 45%, #0b1120 100%)'],
  ['Nebula', 'radial-gradient(ellipse at top, #8b5cf6 0%, #1e1b4b 60%, #0b1120 100%)'],
  ['Spectrum', 'conic-gradient(from 180deg at 50% 50%, #06b6d4, #8b5cf6, #ef4444, #f59e0b, #10b981, #06b6d4)'],
];
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const IMG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e7490"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs><rect width="600" height="400" fill="url(#s)"/><circle cx="450" cy="110" r="46" fill="#fde68a"/><path d="M0 300 140 170 250 270 360 150 600 330V400H0z" fill="#0b1120" opacity=".7"/><path d="M0 340 180 250 330 330 470 260 600 320V400H0z" fill="#111a2b"/></svg>');

const TABS = [
  { id: 'flex', icon: 'flex', t: ['Flexbox', 'Flexbox'], d: ['Одномерная раскладка: оси, выравнивание, перенос и распределение свободного места.', 'One-dimensional layout: axes, alignment, wrapping and free-space distribution.'] },
  { id: 'grid', icon: 'grid', t: ['Grid & Сетки', 'Grid & Layouts'], d: ['Двумерные сетки: авто-колонки, готовые макеты и пропорции медиа.', 'Two-dimensional layouts: auto columns, ready-made layouts and media ratios.'] },
  { id: 'btn', icon: 'btn', t: ['Кнопки & Состояния', 'Buttons & States'], d: ['Все интерактивные состояния и размеры кнопок с корректной зоной касания.', 'Every interactive button state and size with proper touch targets.'] },
  { id: 'card', icon: 'card', t: ['Карточки & Тени', 'Cards & Shadows'], d: ['Границы, мягкие тени, стекло, неоморфизм и шкала elevation.', 'Borders, soft shadows, glass, neumorphism and an elevation scale.'] },
  { id: 'color', icon: 'color', t: ['Палитры & Градиенты', 'Palettes & Gradients'], d: ['Роли цветов и тона, генератор градиентов и градиентный текст. Клик по цвету копирует значение.', 'Color roles and tints, gradient generator and gradient text. Click a color to copy it.'] },
  { id: 'type', icon: 'type', t: ['Типографика', 'Typography'], d: ['Fluid-размеры через clamp(), переносы строк, табличные цифры и обрезка текста.', 'Fluid sizes with clamp(), line wrapping, tabular numbers and text truncation.'] },
  { id: 'form', icon: 'form', t: ['Формы & A11y', 'Forms & A11y'], d: ['Поля и контролы, валидация, видимый фокус и подсказки для скринридеров.', 'Fields and controls, validation, visible focus and screen-reader hints.'] },
  { id: 'layer', icon: 'layer', t: ['Слои & Скролл', 'Layers & Scroll'], d: ['Шкала z-index, кастомный скроллбар, scroll-snap, overscroll и sticky.', 'z-index scale, custom scrollbar, scroll-snap, overscroll and sticky.'] },
  { id: 'snip', icon: 'snip', t: ['Сниппеты & Анимации', 'Snippets & Motion'], d: ['Hover-эффекты с настраиваемой кривой и быстрые сниппеты на каждый день.', 'Hover effects with tunable easing and quick everyday snippets.'] },
];

/* ---------- Store ---------- */
const KEY = 'frontdeck:v1';
const DEF = {
  tab: 'flex', query: '', lang: 'ru', theme: null, favOnly: false, favs: [],
  pg: {
    flex: { dir: 'row', justify: 'space-between', align: 'center', wrap: 'nowrap', gap: 12, n: 4 },
    flexitem: { grow: 1, shrink: 1, basis: '0%', order: 0 },
    gridauto: { mode: 'auto-fit', min: 220, gap: 16, n: 6, w: 100 },
    layout: { p: 'bento', gap: 12, row: 96, side: 180 },
    ratio: { r: '16 / 9', fit: 'cover', rad: 12 },
    btnstates: { v: 'hover', c: '#06b6d4' },
    btnsize: { size: 'md', r: 10 },
    cardvar: { v: 'hover', r: 14, blur: 12 },
    elev: { lvl: 'md', a: 30, c: '#020617' },
    swatch: { fmt: 'hex' },
    gradgen: { type: 'linear', angle: 135, shape: 'circle', c1: '#06b6d4', c2: '#8b5cf6', c3: '#f59e0b', three: false },
    gradtext: { preset: 'Aurora', text: 'FrontDeck', size: 52 },
    gradlib: {},
    clamp: { min: 28, max: 56, vmin: 360, vmax: 1280, lh: 1.1, ls: -0.02, w: 768 },
    balance: { mode: 'balance', w: 28 },
    nums: { v: 'tabular', z: false },
    lclamp: { n: 2 },
    inputs: { c: '#06b6d4', r: 10 },
    checks: { c: '#06b6d4', sz: 20 },
    a11y: { ring: 'outline' },
    zindex: { step: 100 },
    scrollbar: { w: 10, c: '#06b6d4', round: true },
    snap: { type: 'mandatory', align: 'center', size: 70 },
    sticky: { contain: true },
    hover: { fx: 'scale', ease: 'smooth', dur: 250 },
    center: { m: 'grid' },
    reset: {},
    motion: {},
    smooth: { off: 72 },
    bp: { mode: 'min' },
  },
};

let S = clone(DEF);
const load = () => { try { return merge(DEF, JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return clone(DEF); } };
const persist = debounce(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* приватный режим / квота */ } }, 150);
const store = {
  get: () => S,
  set(patch) { Object.assign(S, patch); persist(); },
  setPg(card, prop, v) { S.pg[card][prop] = v; persist(); },
};

const T = k => UI[S.lang][k];
const L = a => (Array.isArray(a) ? a[S.lang === 'ru' ? 0 : 1] : a);
const isDark = () => (S.theme || document.documentElement.dataset.theme || 'dark') !== 'light';

/* ---------- Контролы ---------- */
const optPair = o => (Array.isArray(o) ? o : [o, o]);
const C = {
  sel: (p, label, opts, v) => `<label class="f"><span>${esc(L(label))}</span><select data-k="${p}">${opts.map(o => {
    const [val, txt] = optPair(o);
    return `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(L(txt))}</option>`;
  }).join('')}</select></label>`,
  rng: (p, label, min, max, step, v, unit = '') => `<label class="f"><span>${esc(L(label))} <output>${v}${unit}</output></span><input type="range" data-k="${p}" data-u="${unit}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`,
  seg: (p, label, opts, v, wide) => {
    const id = 'l-' + p.replace('.', '-');
    return `<div class="f${wide ? ' f-wide' : ''}"><span id="${id}">${esc(L(label))}</span><div class="seg" role="group" aria-labelledby="${id}">${opts.map(o => {
      const [val, txt] = optPair(o);
      return `<button type="button" data-k="${p}" data-v="${esc(val)}" aria-pressed="${String(val) === String(v)}">${esc(L(txt))}</button>`;
    }).join('')}</div></div>`;
  },
  col: (p, label, v) => `<label class="f"><span>${esc(L(label))}</span><span class="colw"><input type="color" data-k="${p}" value="${v}"><code>${v.toUpperCase()}</code></span></label>`,
  chk: (p, label, v) => `<label class="f f-chk"><input type="checkbox" class="sw" role="switch" data-k="${p}"${v ? ' checked' : ''}><span>${esc(L(label))}</span></label>`,
  txt: (p, label, v) => `<label class="f"><span>${esc(L(label))}</span><input type="text" id="t-${p.replace('.', '-')}" data-k="${p}" value="${esc(v)}" maxlength="40" autocomplete="off"></label>`,
};
const only = (cond, html) => `<div class="only" data-only="${cond}">${html}</div>`;

/* ---------- Генераторы для нескольких карточек ---------- */
const BTN_VARS = [
  ['default', 'Default'], ['hover', 'Hover'], ['active', 'Active'], ['focus', 'Focus-visible'],
  ['disabled', 'Disabled'], ['ghost', 'Ghost'], ['loading', 'Loading'],
];
const SIZES = { sm: { py: 6, px: 12, fs: 13, h: 32 }, md: { py: 10, px: 18, fs: 14, h: 44 }, lg: { py: 12, px: 24, fs: 16, h: 52 } };
const ELEV = {
  sm: (c, a) => `0 1px 2px ${rgba(c, n(a * 0.8, 2))}`,
  md: (c, a) => `0 4px 12px ${rgba(c, n(a, 2))}`,
  lg: (c, a) => `0 10px 24px ${rgba(c, n(a, 2))}, 0 2px 6px ${rgba(c, n(a / 2, 2))}`,
  xl: (c, a) => `0 24px 48px ${rgba(c, n(a, 2))}, 0 8px 16px ${rgba(c, n(a / 2, 2))}`,
};
const NEU = () => (isDark() ? { bg: '#1a2335', d: '#111827', l: '#232f47' } : { bg: '#e6ebf2', d: '#c3cad6', l: '#ffffff' });
const SK = () => (isDark() ? ['#1e293b', '#334155'] : ['#e2e8f0', '#f8fafc']);
const gradOf = s => {
  const stops = [s.c1, s.c2].concat(s.three ? [s.c3] : []).join(', ');
  if (s.type === 'radial') return `radial-gradient(${s.shape} at center, ${stops})`;
  if (s.type === 'conic') return `conic-gradient(from ${s.angle}deg, ${stops}${s.three ? '' : ', ' + s.c1})`;
  return `linear-gradient(${s.angle}deg, ${stops})`;
};
const clampCalc = s => {
  const mn = Math.min(s.min, s.max), mx = Math.max(s.min, s.max);
  const slope = (mx - mn) / Math.max(1, s.vmax - s.vmin);
  const icpt = mn - slope * s.vmin;
  const at = w => Math.min(mx, Math.max(mn, icpt + slope * w));
  const mid = `${n(icpt / 16, 4)}rem + ${n(slope * 100, 4)}vw`;
  return { mn, mx, at, expr: `clamp(${n(mn / 16, 4)}rem, ${mid}, ${n(mx / 16, 4)}rem)` };
};
const Z = ['base', 'sticky', 'dropdown', 'overlay', 'modal', 'toast'];
const ZC = ['#334155', '#0e7490', '#7c3aed', '#475569', '#0f766e', '#b45309'];
const FX = [
  ['scale', 'Scale up', 'transform: scale(1.05)'],
  ['slide', 'Slide', '::before translateX'],
  ['pulse', 'Pulse', '@keyframes pulse'],
  ['glow', 'Glow', 'box-shadow glow'],
  ['shimmer', 'Skeleton shimmer', '@keyframes shimmer'],
];
const BPS = [360, 768, 1024, 1280];
const BP_NAME = { 360: ['телефоны', 'phones'], 768: ['планшеты', 'tablets'], 1024: ['ноутбуки', 'laptops'], 1280: ['десктоп', 'desktop'] };
const BP_PAD = { 360: 16, 768: 24, 1024: 32, 1280: 40 };

/* =========================================================
   Карточки паттернов. Каждая: ctrl(s,p) / view(s) / css(s)
   css(s) — единственный источник кода, он же питает превью.
   ========================================================= */
const CARDS = [
  /* ---------- 1. Flexbox ---------- */
  {
    id: 'flex', tab: 'flex', wide: true,
    t: ['Флексбокс-песочница', 'Flexbox playground'],
    d: ['Меняйте свойства контейнера — превью и CSS обновляются мгновенно.', 'Tweak container properties — preview and CSS update instantly.'],
    kw: 'flex flexbox flex-direction justify-content align-items flex-wrap gap row column контейнер выравнивание',
    ctrl: (s, p) =>
      C.sel(p('dir'), 'flex-direction', ['row', 'row-reverse', 'column', 'column-reverse'], s.dir) +
      C.sel(p('justify'), 'justify-content', ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'], s.justify) +
      C.sel(p('align'), 'align-items', ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'], s.align) +
      C.sel(p('wrap'), 'flex-wrap', ['nowrap', 'wrap', 'wrap-reverse'], s.wrap) +
      C.rng(p('gap'), 'gap', 0, 48, 2, s.gap, 'px') +
      C.rng(p('n'), ['Блоков', 'Items'], 1, 8, 1, s.n),
    view: s => `<div class="fx" style="flex-direction:${s.dir};flex-wrap:${s.wrap};justify-content:${s.justify};align-items:${s.align};gap:${s.gap}px">${
      Array.from({ length: s.n }, (_, i) => `<div class="it" style="padding-block:${[10, 22, 14, 28, 12, 18, 24, 16][i]}px">${i + 1}</div>`).join('')}</div>`,
    css: s => `.container {\n  display: flex;\n  flex-direction: ${s.dir};\n  flex-wrap: ${s.wrap};\n  justify-content: ${s.justify};\n  align-items: ${s.align};\n  gap: ${s.gap}px;\n}`,
  },
  {
    id: 'flexitem', tab: 'flex',
    t: ['Гибкий элемент: flex-grow / shrink / basis', 'Flex item: grow / shrink / basis'],
    d: ['Как элемент B забирает свободное место и меняет порядок.', 'How item B takes free space and changes order.'],
    kw: 'flex-grow flex-shrink flex-basis order flex: 1 item элемент',
    ctrl: (s, p) =>
      C.rng(p('grow'), 'flex-grow', 0, 4, 1, s.grow) +
      C.rng(p('shrink'), 'flex-shrink', 0, 4, 1, s.shrink) +
      C.sel(p('basis'), 'flex-basis', ['auto', '0%', '120px', '50%'], s.basis) +
      C.rng(p('order'), 'order', -1, 3, 1, s.order),
    view: s => `<div class="fx-row"><div class="it">A</div><div class="it alt" style="flex:${s.grow} ${s.shrink} ${s.basis};order:${s.order}">B</div><div class="it">C</div></div>`,
    css: s => `.item--b {\n  flex: ${s.grow} ${s.shrink} ${s.basis};\n  order: ${s.order};\n}\n/* flex: 1 → 1 1 0% · flex: auto → 1 1 auto · flex: none → 0 0 auto */`,
  },

  /* ---------- 2. Grid ---------- */
  {
    id: 'gridauto', tab: 'grid', wide: true,
    t: ['Авто-сетка без медиа-запросов', 'Auto grid without media queries'],
    d: ['repeat() + minmax(): колонки появляются сами, когда хватает места.', 'repeat() + minmax(): columns appear on their own when there is room.'],
    kw: 'grid grid-template-columns repeat auto-fit auto-fill minmax gap адаптивная сетка колонки',
    ctrl: (s, p) =>
      C.seg(p('mode'), ['Режим', 'Mode'], ['auto-fit', 'auto-fill'], s.mode) +
      C.rng(p('min'), ['Мин. ширина колонки', 'Min column width'], 80, 320, 10, s.min, 'px') +
      C.rng(p('gap'), 'gap', 0, 40, 2, s.gap, 'px') +
      C.rng(p('n'), ['Элементов', 'Items'], 1, 12, 1, s.n) +
      C.rng(p('w'), ['Ширина превью', 'Preview width'], 30, 100, 5, s.w, '%'),
    view: s => `<div class="meta"><span>${L(['колонок', 'columns'])}: <b data-cols>—</b></span><span>${L(['ширина', 'width'])}: <b data-gw>—</b></span></div><div class="gwrap" style="width:${s.w}%"><div class="gr" style="display:grid;grid-template-columns:repeat(${s.mode}, minmax(min(100%, ${s.min}px), 1fr));gap:${s.gap}px">${
      Array.from({ length: s.n }, (_, i) => `<div>${i + 1}</div>`).join('')}</div></div>`,
    after: el => {
      const g = $('.gr', el); if (!g) return;
      const cols = getComputedStyle(g).gridTemplateColumns.split(' ').filter(Boolean).length;
      $('[data-cols]', el).textContent = cols;
      $('[data-gw]', el).textContent = Math.round(g.clientWidth) + 'px';
    },
    css: s => `.grid {\n  display: grid;\n  grid-template-columns: repeat(${s.mode}, minmax(min(100%, ${s.min}px), 1fr));\n  gap: ${s.gap}px;\n}\n/* min(100%, ${s.min}px) не даёт сетке вылезти за экран 360px */`,
  },
  {
    id: 'layout', tab: 'grid', wide: true,
    t: ['Готовые макеты: Bento · Holy Grail · 12 колонок', 'Layouts: Bento · Holy Grail · 12 columns'],
    d: ['Три проверенных паттерна раскладки страниц и дашбордов.', 'Three proven page and dashboard layout patterns.'],
    kw: 'bento holy grail 12 колонок columns grid-template-areas grid-column span layout макет',
    ctrl: (s, p) =>
      C.seg(p('p'), ['Паттерн', 'Pattern'], [['bento', 'Bento'], ['holy', 'Holy Grail'], ['cols', ['12 колонок', '12 columns']]], s.p) +
      C.rng(p('gap'), 'gap', 0, 32, 2, s.gap, 'px') +
      only('p=bento', C.rng(p('row'), 'grid-auto-rows', 48, 160, 4, s.row, 'px')) +
      only('p=holy', C.rng(p('side'), ['Ширина боковых', 'Sidebar width'], 100, 280, 10, s.side, 'px')),
    view: s => {
      if (s.p === 'holy') return `<div class="holy" style="gap:${s.gap}px;--side:${s.side}px"><header>header</header><nav>nav</nav><main>main</main><aside>aside</aside><footer>footer</footer></div>`;
      if (s.p === 'cols') {
        const rows = [[12], [6, 6], [4, 4, 4], [3, 3, 3, 3], [8, 4], [2, 10]];
        return `<div class="cols" style="gap:${s.gap}px">${rows.flat().map(x => `<div style="grid-column:span ${x}">${x}</div>`).join('')}</div>`;
      }
      return `<div class="bento" style="gap:${s.gap}px;grid-auto-rows:${s.row}px">${['Hero 2×2', 'Wide', 'A', 'B', 'Wide', 'Wide'].map(x => `<div>${x}</div>`).join('')}</div>`;
    },
    css: s => {
      if (s.p === 'holy') return `.page {\n  display: grid;\n  grid-template:\n    "header header header" auto\n    "nav    main   aside" 1fr\n    "footer footer footer" auto / ${s.side}px minmax(0, 1fr) ${s.side}px;\n  gap: ${s.gap}px;\n  min-height: 100dvh;\n}\n.page > header { grid-area: header; }\n.page > nav { grid-area: nav; }\n.page > main { grid-area: main; }\n.page > aside { grid-area: aside; }\n.page > footer { grid-area: footer; }\n@media (max-width: 768px) {\n  .page {\n    grid-template:\n      "header" auto "nav" auto "main" 1fr\n      "aside" auto "footer" auto / minmax(0, 1fr);\n  }\n}`;
      if (s.p === 'cols') return `.row {\n  display: grid;\n  grid-template-columns: repeat(12, minmax(0, 1fr));\n  gap: ${s.gap}px;\n}\n.col-2 { grid-column: span 2; }\n.col-3 { grid-column: span 3; }\n.col-4 { grid-column: span 4; }\n.col-6 { grid-column: span 6; }\n.col-8 { grid-column: span 8; }\n.col-10 { grid-column: span 10; }\n.col-12 { grid-column: 1 / -1; }`;
      return `.bento {\n  display: grid;\n  grid-template-columns: repeat(4, minmax(0, 1fr));\n  grid-auto-rows: ${s.row}px;\n  gap: ${s.gap}px;\n}\n.bento > :nth-child(1) { grid-column: span 2; grid-row: span 2; }\n.bento > :nth-child(2),\n.bento > :nth-child(5),\n.bento > :nth-child(6) { grid-column: span 2; }\n@media (max-width: 768px) {\n  .bento { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n}`;
    },
  },
  {
    id: 'ratio', tab: 'grid',
    t: ['aspect-ratio для медиа', 'aspect-ratio for media'],
    d: ['Фиксированные пропорции без padding-хаков.', 'Fixed proportions without padding hacks.'],
    kw: 'aspect-ratio 16/9 1/1 4/3 object-fit cover contain пропорции видео изображение',
    ctrl: (s, p) =>
      C.seg(p('r'), 'aspect-ratio', ['16 / 9', '4 / 3', '1 / 1', '21 / 9', '9 / 16'], s.r, true) +
      C.seg(p('fit'), 'object-fit', ['cover', 'contain'], s.fit) +
      C.rng(p('rad'), 'border-radius', 0, 32, 2, s.rad, 'px'),
    view: s => `<div class="ar-wrap"><div class="ar" style="aspect-ratio:${s.r};border-radius:${s.rad}px;width:${s.r === '9 / 16' ? 'min(100%, 180px)' : '100%'}"><img alt="" src="${IMG}" style="object-fit:${s.fit}"><span>${s.r}</span></div></div>`,
    css: s => `.media {\n  aspect-ratio: ${s.r};\n  width: 100%;\n  overflow: hidden;\n  border-radius: ${s.rad}px;\n}\n.media > img,\n.media > video {\n  width: 100%;\n  height: 100%;\n  object-fit: ${s.fit};\n}`,
  },

  /* ---------- 3. Кнопки ---------- */
  {
    id: 'btnstates', tab: 'btn', wide: true,
    t: ['Кнопки и состояния', 'Buttons & states'],
    d: ['Наведите, нажмите, пройдите Tab — состояния настоящие. Код показывает выбранный вариант.', 'Hover, press, Tab through — states are real. Code shows the selected variant.'],
    kw: 'button кнопка hover active focus-visible disabled ghost loading spinner aria-busy состояния',
    ctrl: (s, p) => C.seg(p('v'), ['Вариант в коде', 'Variant in code'], BTN_VARS, s.v, true) + C.col(p('c'), ['Цвет акцента', 'Accent color'], s.c),
    view: s => {
      const lbl = { default: ['Основная', 'Primary'], hover: ['Ховер', 'Hover'], active: ['Нажата', 'Pressed'], focus: ['Фокус', 'Focus'], disabled: ['Недоступна', 'Disabled'], ghost: ['Контурная', 'Outline'], loading: ['Загрузка', 'Loading'] };
      const attrs = { default: 'class="b"', hover: 'class="b is-hover"', active: 'class="b is-active"', focus: 'class="b is-focus"', disabled: 'class="b" disabled', ghost: 'class="b b--ghost"', loading: 'class="b" aria-busy="true"' };
      return `<div class="btns" style="--c:${s.c};--on:${onColor(s.c)};--c3:${rgba(s.c, 0.3)};--c12:${rgba(s.c, 0.12)}">${BTN_VARS.map(([k, cap]) =>
        `<figure class="bx${k === s.v ? ' on' : ''}"><button type="button" ${attrs[k]}>${esc(L(lbl[k]))}</button><figcaption>${cap}</figcaption></figure>`).join('')}</div>`;
    },
    css: s => {
      const c = s.c, base = `.btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 8px;\n  min-height: 44px;\n  padding: 10px 18px;\n  border: 1px solid transparent;\n  border-radius: 10px;\n  background: ${c};\n  color: ${onColor(c)};\n  font-weight: 600;\n  cursor: pointer;\n  transition: transform 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;\n}`;
      const v = {
        default: '',
        hover: `.btn:hover {\n  transform: translateY(-2px);\n  box-shadow: 0 4px 12px ${rgba(c, 0.3)};\n}`,
        active: `.btn:active {\n  transform: translateY(0) scale(0.98);\n  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.25);\n}`,
        focus: `.btn:focus-visible {\n  outline: 2px solid ${c};\n  outline-offset: 3px;\n}`,
        disabled: `.btn:disabled,\n.btn[aria-disabled="true"] {\n  opacity: 0.45;\n  cursor: not-allowed;\n  transform: none;\n  box-shadow: none;\n}`,
        ghost: `.btn--ghost {\n  background: transparent;\n  border-color: ${c};\n  color: ${c};\n}\n.btn--ghost:hover {\n  background: ${rgba(c, 0.12)};\n}`,
        loading: `/* <button class="btn" aria-busy="true">Загрузка</button> */\n.btn[aria-busy="true"] {\n  pointer-events: none;\n  opacity: 0.85;\n}\n.btn[aria-busy="true"]::before {\n  content: "";\n  width: 14px;\n  height: 14px;\n  border: 2px solid currentColor;\n  border-right-color: transparent;\n  border-radius: 50%;\n  animation: spin 0.7s linear infinite;\n}\n@keyframes spin { to { transform: rotate(360deg); } }`,
      }[s.v];
      return base + (v ? '\n' + v : '');
    },
  },
  {
    id: 'btnsize', tab: 'btn',
    t: ['Размеры и скругления', 'Sizes & radius'],
    d: ['Шкала sm / md / lg и кнопка-иконка с aria-label.', 'sm / md / lg scale and an icon button with aria-label.'],
    kw: 'button size small large radius pill icon button aria-label размер кнопки touch target 44px',
    ctrl: (s, p) => C.seg(p('size'), ['Размер в коде', 'Size in code'], ['sm', 'md', 'lg'], s.size) + C.rng(p('r'), 'border-radius', 0, 28, 1, s.r, 'px'),
    view: s => `<div class="btns" style="--c:#06b6d4;--on:#04131a;--c3:rgba(6,182,212,.3);--c12:rgba(6,182,212,.12);align-items:center">${Object.entries(SIZES).map(([k, z]) =>
      `<figure class="bx${k === s.size ? ' on' : ''}"><button type="button" class="b" style="min-height:${z.h}px;padding:${z.py}px ${z.px}px;font-size:${z.fs}px;border-radius:${s.r}px">${k.toUpperCase()}</button><figcaption>${z.h}px</figcaption></figure>`).join('')}
      <figure class="bx"><button type="button" class="b b-icon" aria-label="${esc(T('favAdd'))}" style="min-height:${SIZES[s.size].h}px;width:${SIZES[s.size].h}px;border-radius:${s.r}px">${ico('star')}</button><figcaption>icon</figcaption></figure></div>`,
    css: s => {
      const z = SIZES[s.size];
      return `.btn--${s.size} {\n  min-height: ${z.h}px;\n  padding: ${z.py}px ${z.px}px;\n  font-size: ${z.fs}px;\n  border-radius: ${s.r}px;\n}\n.btn--icon {\n  inline-size: ${z.h}px;\n  padding: 0;\n}\n/* <button class="btn btn--icon" aria-label="В избранное">…</button> */${z.h < 44 ? '\n/* Зона касания < 44px: расширьте её через ::after { inset: -6px } */' : ''}`;
    },
  },

  /* ---------- 4. Карточки ---------- */
  {
    id: 'cardvar', tab: 'card', wide: true,
    t: ['Карточки: границы, тени, стекло, неоморфизм', 'Cards: border, shadow, glass, neumorphism'],
    d: ['Пять стилей поверхности. Наведите на «Эффект парения».', 'Five surface styles. Hover the “Lift effect” card.'],
    kw: 'card карточка border box-shadow тень hover lift glassmorphism backdrop-filter blur neumorphism неоморфизм',
    ctrl: (s, p) =>
      C.seg(p('v'), ['Вариант в коде', 'Variant in code'], [['border', ['Граница', 'Border']], ['soft', ['Мягкая тень', 'Soft shadow']], ['hover', ['Парение', 'Lift']], ['glass', 'Glass'], ['neu', 'Neumorphism']], s.v, true) +
      C.rng(p('r'), 'border-radius', 0, 28, 1, s.r, 'px') +
      only('v=glass', C.rng(p('blur'), 'backdrop-filter: blur', 0, 30, 1, s.blur, 'px')),
    view: s => {
      const items = [
        ['border', ['Тонкая граница', 'Thin border'], '1px border', ''],
        ['soft', ['Мягкая тень', 'Soft shadow'], '0 4px 16px', ''],
        ['hover', ['Эффект парения', 'Lift effect'], 'hover lift', ''],
        ['glass', 'Glassmorphism', 'backdrop-filter', ' glass-bg'],
        ['neu', 'Neumorphism', 'dual shadow', ' neu-bg'],
      ];
      return `<div class="cvs" style="--r:${s.r}px;--blur:${s.blur}px">${items.map(([k, t, sub, bg]) =>
        `<div class="cv${bg}"><div class="dc dc--${k}${k === s.v ? ' sel' : ''}" tabindex="0"><b>${esc(L(t))}</b><small>${sub}</small></div></div>`).join('')}</div>`;
    },
    css: s => {
      const r = s.r;
      if (s.v === 'border') return `.card {\n  padding: 20px;\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: ${r}px;\n}`;
      if (s.v === 'soft') return `.card--soft {\n  padding: 20px;\n  background: var(--surface);\n  border: 1px solid transparent;\n  border-radius: ${r}px;\n  box-shadow: 0 4px 16px rgba(2, 6, 23, 0.35);\n}`;
      if (s.v === 'glass') return `.card--glass {\n  padding: 20px;\n  border-radius: ${r}px;\n  background: rgba(255, 255, 255, 0.08);\n  border: 1px solid rgba(255, 255, 255, 0.18);\n  -webkit-backdrop-filter: blur(${s.blur}px) saturate(160%);\n  backdrop-filter: blur(${s.blur}px) saturate(160%);\n}`;
      if (s.v === 'neu') { const z = NEU(); return `/* фон родителя должен совпадать: ${z.bg} */\n.card--neu {\n  padding: 20px;\n  border-radius: ${r}px;\n  background: ${z.bg};\n  box-shadow: 8px 8px 16px ${z.d}, -8px -8px 16px ${z.l};\n}`; }
      return `.card--lift {\n  border: 1px solid var(--border);\n  border-radius: ${r}px;\n  transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.25s, border-color 0.25s;\n}\n.card--lift:hover,\n.card--lift:focus-visible {\n  transform: translateY(-4px);\n  border-color: rgba(6, 182, 212, 0.5);\n  box-shadow: 0 12px 28px rgba(6, 182, 212, 0.25);\n}`;
    },
  },
  {
    id: 'elev', tab: 'card', wide: true,
    t: ['Шкала elevation', 'Elevation scale'],
    d: ['Четыре уровня теней как токены дизайн-системы.', 'Four shadow levels as design-system tokens.'],
    kw: 'elevation shadow тень box-shadow токены sm md lg xl уровни depth',
    ctrl: (s, p) =>
      C.seg(p('lvl'), ['Уровень для .card', 'Level for .card'], ['sm', 'md', 'lg', 'xl'], s.lvl) +
      C.rng(p('a'), ['Плотность тени', 'Shadow opacity'], 10, 70, 5, s.a, '%') +
      C.col(p('c'), ['Цвет тени', 'Shadow color'], s.c),
    view: s => `<div class="els">${Object.keys(ELEV).map(k => `<div class="el${k === s.lvl ? ' sel' : ''}" style="box-shadow:${ELEV[k](s.c, s.a / 100)}">${k}<small>--elev-${k}</small></div>`).join('')}</div>`,
    css: s => `:root {\n${Object.keys(ELEV).map(k => `  --elev-${k}: ${ELEV[k](s.c, s.a / 100)};`).join('\n')}\n}\n.card {\n  box-shadow: var(--elev-${s.lvl});\n  transition: box-shadow 0.2s ease;\n}`,
  },

  /* ---------- 5. Палитры ---------- */
  {
    id: 'swatch', tab: 'color', wide: true,
    t: ['Цвета и роли UI-палитры', 'UI palette colors & roles'],
    d: ['Клик по плашке или тону копирует значение. Формат переключается.', 'Click a swatch or tint to copy it. Switch the format.'],
    kw: 'color palette swatch hex rgb hsl accent primary success warning danger base роли цвета палитра tints тона',
    ctrl: (s, p) => C.seg(p('fmt'), ['Формат', 'Format'], [['hex', 'HEX'], ['rgb', 'RGB'], ['hsl', 'HSL']], s.fmt),
    view: s => `<div class="sws">${ROLES.map(([name, hex, role]) => {
      const v = fmtColor(hex, s.fmt);
      const tints = [0.8, 0.6, 0.4, 0.2].map(t => mix(hex, '#ffffff', t)).concat([hex], [0.3, 0.55].map(t => mix(hex, '#000000', t)));
      return `<div class="swc"><button type="button" class="swb" style="--sw:${hex};--on:${onColor(hex)}" data-act="copyval" data-val="${esc(v)}" aria-label="${esc(`${T('copy').split(' ')[0]} ${name} ${v}`)}"><b>${name}</b><span>${esc(v)}</span><span>${s.fmt === 'hex' ? `rgb(${hex2rgb(hex).join(', ')})` : hex}</span><em>${esc(L(role))}</em></button>
        <div class="tints">${tints.map(t => `<button type="button" style="--t:${t}" data-act="copyval" data-val="${esc(fmtColor(t, s.fmt))}" aria-label="${esc(fmtColor(t, s.fmt))}" title="${esc(fmtColor(t, s.fmt))}"></button>`).join('')}</div></div>`;
    }).join('')}</div>
    <div class="tags">${ROLES.map(([name, hex]) => `<span class="tag" style="--t:${name === 'Base' ? 'var(--muted)' : hex}">${name}</span>`).join('')}</div>`,
    css: s => `:root {\n${ROLES.map(([name, hex]) => `  --${name.toLowerCase()}: ${fmtColor(hex, s.fmt)};`).join('\n')}\n}\n.tag {\n  padding: 3px 12px;\n  border-radius: 999px;\n  color: var(--accent);\n  background: color-mix(in srgb, var(--accent) 15%, transparent);\n  border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent);\n}`,
  },
  {
    id: 'gradgen', tab: 'color',
    t: ['Генератор градиентов', 'Gradient generator'],
    d: ['Линейный, радиальный или конический — с 2–3 цветами.', 'Linear, radial or conic — with 2–3 colors.'],
    kw: 'gradient градиент linear-gradient radial-gradient conic-gradient angle генератор background',
    ctrl: (s, p) =>
      C.seg(p('type'), ['Тип', 'Type'], ['linear', 'radial', 'conic'], s.type, true) +
      only('type=linear|conic', C.rng(p('angle'), ['Угол', 'Angle'], 0, 360, 5, s.angle, 'deg')) +
      only('type=radial', C.seg(p('shape'), ['Форма', 'Shape'], ['circle', 'ellipse'], s.shape)) +
      C.col(p('c1'), ['Цвет 1', 'Color 1'], s.c1) + C.col(p('c2'), ['Цвет 2', 'Color 2'], s.c2) +
      C.chk(p('three'), ['Третий цвет', 'Third color'], s.three) +
      only('three=true', C.col(p('c3'), ['Цвет 3', 'Color 3'], s.c3)),
    view: s => `<div class="gprev" style="background:${gradOf(s)}"></div>`,
    css: s => `.gradient {\n  background-color: ${s.c1}; /* fallback */\n  background-image: ${gradOf(s)};\n}`,
  },
  {
    id: 'gradtext', tab: 'color',
    t: ['Градиентный текст', 'Gradient text'],
    d: ['background-clip: text с любым пресетом из коллекции.', 'background-clip: text with any preset from the collection.'],
    kw: 'gradient text градиентный текст background-clip text -webkit-background-clip color transparent заголовок',
    ctrl: (s, p) =>
      C.sel(p('preset'), ['Градиент', 'Gradient'], GRADS.map(g => g[0]), s.preset) +
      C.txt(p('text'), ['Текст', 'Text'], s.text) +
      C.rng(p('size'), 'font-size', 24, 80, 2, s.size, 'px'),
    view: s => { const g = (GRADS.find(x => x[0] === s.preset) || GRADS[0])[1]; return `<p class="gt" style="background-image:${g};font-size:${s.size}px">${esc(s.text || 'FrontDeck')}</p>`; },
    css: s => { const g = (GRADS.find(x => x[0] === s.preset) || GRADS[0])[1]; return `.gradient-text {\n  font-size: ${s.size}px;\n  font-weight: 700;\n  background-image: ${g};\n  -webkit-background-clip: text;\n  background-clip: text;\n  color: transparent;\n}`; },
  },
  {
    id: 'gradlib', tab: 'color', wide: true,
    t: ['Коллекция градиентов', 'Gradient collection'],
    d: ['Клик по плитке копирует строку background.', 'Click a tile to copy its background declaration.'],
    kw: 'gradient collection коллекция градиентов aurora sunset nebula radial conic пресеты',
    view: () => `<div class="gls">${GRADS.map(([name, g]) => `<button type="button" class="gl" style="background:${g}" data-act="copyval" data-val="${esc(`background: ${g};`)}" aria-label="${esc(name)}"><span>${name}</span></button>`).join('')}</div>`,
    css: () => GRADS.map(([name, g]) => `.bg-${slug(name)} {\n  background: ${g};\n}`).join('\n'),
  },

  /* ---------- 6. Типографика ---------- */
  {
    id: 'clamp', tab: 'type', wide: true,
    t: ['Fluid-заголовки через clamp()', 'Fluid headings with clamp()'],
    d: ['Задайте размеры на краях диапазона — формулу посчитает FrontDeck.', 'Set sizes at the range edges — FrontDeck does the math.'],
    kw: 'clamp font-size fluid typography адаптивный заголовок vw rem line-height letter-spacing типографика',
    ctrl: (s, p) =>
      C.rng(p('min'), ['Мин. размер', 'Min size'], 12, 48, 1, s.min, 'px') +
      C.rng(p('max'), ['Макс. размер', 'Max size'], 24, 96, 1, s.max, 'px') +
      C.rng(p('vmin'), ['Экран от', 'Viewport from'], 320, 768, 8, s.vmin, 'px') +
      C.rng(p('vmax'), ['Экран до', 'Viewport to'], 960, 1920, 16, s.vmax, 'px') +
      C.rng(p('lh'), 'line-height', 0.9, 1.8, 0.05, s.lh) +
      C.rng(p('ls'), 'letter-spacing', -0.06, 0.1, 0.005, s.ls, 'em') +
      C.rng(p('w'), ['Симуляция ширины экрана', 'Simulated viewport'], 320, 1920, 8, s.w, 'px'),
    view: s => {
      const c = clampCalc(s), pos = v => ((v - 320) / 1600 * 100).toFixed(2) + '%';
      return `<div class="meta"><span>font-size @ ${s.w}px = <b>${n(c.at(s.w), 1)}px</b></span><span>min <b>${c.mn}px</b></span><span>max <b>${c.mx}px</b></span></div>
      <div class="cl-bar" aria-hidden="true"><div class="rng" style="left:${pos(s.vmin)};width:calc(${pos(s.vmax)} - ${pos(s.vmin)})"></div><div class="pin" style="left:${pos(s.w)}"></div><span class="lb" style="left:${pos(s.vmin)}">${s.vmin}</span><span class="lb" style="left:${pos(s.vmax)}">${s.vmax}</span></div>
      <h3 class="cl-h" style="font-size:${n(c.at(s.w), 2)}px;line-height:${s.lh};letter-spacing:${s.ls}em">${esc(L(['Адаптивный заголовок без единого медиа-запроса', 'A fluid heading without a single media query']))}</h3>`;
    },
    css: s => { const c = clampCalc(s); return `h1 {\n  /* ${c.mn}px @ ${s.vmin}px → ${c.mx}px @ ${s.vmax}px */\n  font-size: ${c.expr};\n  line-height: ${s.lh};\n  letter-spacing: ${s.ls}em;\n  text-wrap: balance;\n}`; },
  },
  {
    id: 'balance', tab: 'type',
    t: ['text-wrap: balance и pretty', 'text-wrap: balance & pretty'],
    d: ['Ровные строки заголовков без висячих слов. Потяните угол рамки.', 'Even heading lines without orphans. Drag the box corner.'],
    kw: 'text-wrap balance pretty перенос строк заголовок orphan висячие слова',
    ctrl: (s, p) => C.seg(p('mode'), 'text-wrap', ['balance', 'pretty', 'wrap'], s.mode) + C.rng(p('w'), 'max-inline-size', 12, 48, 1, s.w, 'ch'),
    view: s => {
      const tx = esc(L(['Длинный заголовок, который аккуратно переносится на несколько строк', 'A long headline that wraps neatly across several lines']));
      return `<div class="bal-box"><span class="lbl">text-wrap: ${s.mode}</span><h4 class="bal" style="text-wrap:${s.mode};max-inline-size:${s.w}ch">${tx}</h4>${s.mode !== 'wrap' ? `<div class="bal-ref"><span class="lbl">text-wrap: wrap</span><h4 class="bal" style="max-inline-size:${s.w}ch">${tx}</h4></div>` : ''}</div>`;
    },
    css: s => `h2,\nh3 {\n  text-wrap: ${s.mode};\n  max-inline-size: ${s.w}ch;\n}${s.mode === 'balance' ? '\np {\n  text-wrap: pretty; /* для абзацев */\n}' : ''}`,
  },
  {
    id: 'nums', tab: 'type',
    t: ['tabular-nums для цифр и таблиц', 'tabular-nums for numbers & tables'],
    d: ['Сравните секундомер: пропорциональные цифры «прыгают».', 'Watch the stopwatch: proportional digits jitter.'],
    kw: 'tabular-nums font-variant-numeric цифры таблица proportional slashed-zero моноширинные цифры',
    ctrl: (s, p) => C.seg(p('v'), 'font-variant-numeric', [['tabular', 'tabular-nums'], ['proportional', 'proportional-nums']], s.v, true) + C.chk(p('z'), 'slashed-zero', s.z),
    view: s => {
      const fv = `${s.v}-nums${s.z ? ' slashed-zero' : ''}`;
      const rows = S.lang === 'ru'
        ? [['Starter', '1 111,10', '+1,1%', 1], ['Pro', '8 088,00', '−0,8%', 0], ['Team', '24 519,99', '+12,4%', 1], ['Enterprise', '101 000,50', '+3,0%', 1]]
        : [['Starter', '1,111.10', '+1.1%', 1], ['Pro', '8,088.00', '−0.8%', 0], ['Team', '24,519.99', '+12.4%', 1], ['Enterprise', '101,000.50', '+3.0%', 1]];
      return `<div class="tick" data-tick style="font-variant-numeric:${fv}">00:00.00</div>
      <table class="tbl" style="font-variant-numeric:${fv}"><thead><tr><th>${L(['План', 'Plan'])}</th><th class="num">${L(['Выручка', 'Revenue'])}</th><th class="num">Δ</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td class="num">${r[1]}</td><td class="num ${r[3] ? 'up' : 'down'}">${r[2]}</td></tr>`).join('')}</tbody></table>`;
    },
    css: s => `.num,\ntable td {\n  font-variant-numeric: ${s.v}-nums${s.z ? ' slashed-zero' : ''};\n}\n.num {\n  text-align: right;\n}`,
  },
  {
    id: 'lclamp', tab: 'type',
    t: ['Обрезка текста: 1 строка и line-clamp', 'Truncation: single line & line-clamp'],
    d: ['1 строка — text-overflow: ellipsis, 2+ строки — -webkit-line-clamp.', '1 line — text-overflow: ellipsis, 2+ lines — -webkit-line-clamp.'],
    kw: 'text-overflow ellipsis line-clamp -webkit-line-clamp обрезка текста многоточие truncate',
    ctrl: (s, p) => C.rng(p('n'), ['Строк', 'Lines'], 1, 5, 1, s.n),
    view: s => {
      const st = s.n === 1 ? 'overflow:hidden;white-space:nowrap;text-overflow:ellipsis' : `display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${s.n};line-clamp:${s.n};overflow:hidden`;
      return `<article class="lc"><h4>${L(['Карточка статьи', 'Article card'])}</h4><p style="${st}">${esc(L([
        'Длинное описание карточки, которое не должно ломать сетку: когда текста больше, чем помещается, он аккуратно обрезается многоточием, а высота карточки остаётся предсказуемой. Это особенно важно в каталогах товаров, лентах новостей и карточках дашборда, где соседние блоки должны оставаться ровными.',
        'A long card description that must not break the grid: when there is more text than fits, it is neatly truncated with an ellipsis and the card height stays predictable. This matters a lot in product catalogs, news feeds and dashboard cards where neighbouring blocks must stay aligned.']))}</p></article>`;
    },
    css: s => s.n === 1
      ? `.truncate {\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}`
      : `.line-clamp {\n  display: -webkit-box;\n  -webkit-box-orient: vertical;\n  -webkit-line-clamp: ${s.n};\n  line-clamp: ${s.n};\n  overflow: hidden;\n}`,
  },

  /* ---------- 7. Формы ---------- */
  {
    id: 'inputs', tab: 'form', wide: true,
    t: ['Поля форм и валидация', 'Form fields & validation'],
    d: ['Email проверяется вживую; сообщение объявляется через aria-live.', 'Email validates live; the message is announced via aria-live.'],
    kw: 'input select textarea form форма поле валидация error success aria-invalid aria-describedby focus-visible',
    ctrl: (s, p) => C.col(p('c'), ['Цвет фокуса', 'Focus color'], s.c) + C.rng(p('r'), 'border-radius', 0, 20, 1, s.r, 'px'),
    vars: s => `--c:${s.c};--c3:${rgba(s.c, 0.3)};--r:${s.r}px`,
    view: () => `<form class="fd-form" novalidate data-demo-form>
      <div class="field"><label for="fd-name">${L(['Имя', 'Name'])}</label><input id="fd-name" type="text" autocomplete="name" placeholder="${L(['Анна', 'Anna'])}"></div>
      <div class="field"><label for="fd-email">Email</label><input id="fd-email" type="email" inputmode="email" autocomplete="email" data-validate="email" aria-describedby="fd-email-msg" placeholder="name@mail.com"><small id="fd-email-msg" class="msg" aria-live="polite">${L(['Введите адрес — проверка вживую', 'Type an address — validated live'])}</small></div>
      <div class="field"><label for="fd-plan">${L(['Тариф', 'Plan'])}</label><select id="fd-plan"><option>Free</option><option selected>Pro</option><option>Team</option></select></div>
      <div class="field"><label for="fd-err">${L(['Состояние ошибки', 'Error state'])}</label><input id="fd-err" type="email" value="admin@" aria-invalid="true" aria-describedby="fd-err-msg"><small id="fd-err-msg" class="msg msg--err">${L(['Неверный формат email', 'Invalid email format'])}</small></div>
      <div class="field"><label for="fd-ok">${L(['Состояние успеха', 'Success state'])}</label><input id="fd-ok" type="email" class="is-valid" value="anna@mail.com" aria-describedby="fd-ok-msg"><small id="fd-ok-msg" class="msg msg--ok">${L(['Адрес подтверждён', 'Address looks good'])}</small></div>
      <div class="field field--full"><label for="fd-msg">${L(['Сообщение', 'Message'])}</label><textarea id="fd-msg" rows="3" placeholder="${L(['Расскажите о задаче…', 'Tell us about your task…'])}"></textarea></div>
    </form>`,
    css: s => `.field :is(input, select, textarea) {\n  width: 100%;\n  min-height: 44px;\n  padding: 10px 12px;\n  font: inherit;\n  font-size: 16px; /* iOS не зумит поле */\n  background: var(--surface);\n  border: 1px solid var(--border);\n  border-radius: ${s.r}px;\n  transition: border-color 0.15s, box-shadow 0.15s;\n}\n.field :is(input, select, textarea):focus-visible {\n  outline: none;\n  border-color: ${s.c};\n  box-shadow: 0 0 0 3px ${rgba(s.c, 0.3)};\n}\n.field select {\n  appearance: none;\n  padding-right: 36px;\n  background:\n    linear-gradient(45deg, transparent 50%, currentColor 50%) right 18px center / 6px 6px no-repeat,\n    linear-gradient(135deg, currentColor 50%, transparent 50%) right 12px center / 6px 6px no-repeat,\n    var(--surface);\n}\n.field [aria-invalid="true"] { border-color: #ef4444; }\n.field .is-valid { border-color: #10b981; }\n.msg--err { color: #ef4444; }\n.msg--ok { color: #10b981; }`,
  },
  {
    id: 'checks', tab: 'form',
    t: ['Чекбокс, радио и toggle-свитч', 'Checkbox, radio & toggle switch'],
    d: ['Нативные input с appearance: none — клавиатура и скринридеры работают.', 'Native inputs with appearance: none — keyboard and screen readers just work.'],
    kw: 'checkbox radio toggle switch чекбокс радиокнопка свитч appearance none role switch custom controls',
    ctrl: (s, p) => C.col(p('c'), ['Цвет', 'Color'], s.c) + C.rng(p('sz'), ['Размер', 'Size'], 16, 28, 1, s.sz, 'px'),
    vars: s => `--c:${s.c};--sz:${s.sz}px`,
    view: () => `<div class="ctl-grid">
      <fieldset><legend>checkbox</legend>
        <label class="opt"><input type="checkbox" class="check" checked> ${L(['Уведомления', 'Notifications'])}</label>
        <label class="opt"><input type="checkbox" class="check"> ${L(['Рассылка', 'Newsletter'])}</label>
        <label class="opt"><input type="checkbox" class="check" disabled> ${L(['Недоступно', 'Disabled'])}</label>
      </fieldset>
      <fieldset><legend>radio</legend>
        <label class="opt"><input type="radio" class="radio" name="fd-r" checked> ${L(['Месяц', 'Monthly'])}</label>
        <label class="opt"><input type="radio" class="radio" name="fd-r"> ${L(['Год', 'Yearly'])}</label>
        <label class="opt"><input type="radio" class="radio" name="fd-r"> ${L(['Навсегда', 'Lifetime'])}</label>
      </fieldset>
      <fieldset><legend>switch</legend>
        <label class="opt"><input type="checkbox" class="switch" role="switch" checked> ${L(['Тёмный режим', 'Dark mode'])}</label>
        <label class="opt"><input type="checkbox" class="switch" role="switch"> ${L(['Автосохранение', 'Autosave'])}</label>
        <label class="opt"><input type="checkbox" class="switch" role="switch" disabled> ${L(['Заблокировано', 'Locked'])}</label>
      </fieldset></div>`,
    css: s => `.check,\n.radio,\n.switch {\n  appearance: none;\n  margin: 0;\n  font-size: ${s.sz}px;\n  cursor: pointer;\n}\n.check,\n.radio {\n  width: 1em;\n  height: 1em;\n  display: inline-grid;\n  place-content: center;\n  border: 2px solid var(--border);\n  border-radius: 6px;\n  transition: background-color 0.15s, border-color 0.15s;\n}\n.radio { border-radius: 50%; }\n.check::before {\n  content: "";\n  width: 0.6em;\n  height: 0.6em;\n  background: #fff;\n  clip-path: polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0%, 43% 62%);\n  transform: scale(0);\n  transition: transform 0.15s;\n}\n.radio::before {\n  content: "";\n  width: 0.5em;\n  height: 0.5em;\n  border-radius: 50%;\n  background: ${s.c};\n  transform: scale(0);\n}\n.check:checked { background: ${s.c}; border-color: ${s.c}; }\n.radio:checked { border-color: ${s.c}; }\n.check:checked::before,\n.radio:checked::before { transform: scale(1); }\n/* <input type="checkbox" class="switch" role="switch"> */\n.switch {\n  position: relative;\n  width: 1.8em;\n  height: 1em;\n  border-radius: 1em;\n  background: var(--border);\n  transition: background-color 0.2s;\n}\n.switch::before {\n  content: "";\n  position: absolute;\n  top: 0.1em;\n  left: 0.1em;\n  width: 0.8em;\n  height: 0.8em;\n  border-radius: 50%;\n  background: #fff;\n  transition: transform 0.2s;\n}\n.switch:checked { background: ${s.c}; }\n.switch:checked::before { transform: translateX(0.8em); }\n:is(.check, .radio, .switch):focus-visible {\n  outline: 2px solid ${s.c};\n  outline-offset: 2px;\n}`,
  },
  {
    id: 'a11y', tab: 'form',
    t: [':focus-visible, .sr-only и aria-live', ':focus-visible, .sr-only & aria-live'],
    d: ['Пройдите Tab по элементам и нажмите «Объявить».', 'Tab through the elements and press “Announce”.'],
    kw: 'a11y accessibility доступность focus-visible sr-only visually hidden aria-label aria-live скринридер screen reader',
    ctrl: (s, p) => C.seg(p('ring'), ['Стиль фокуса', 'Focus style'], [['outline', 'outline'], ['shadow', ['двойное кольцо', 'double ring']]], s.ring),
    view: s => `<div class="a11y" data-ring="${s.ring}">
      <div class="a11y-row">
        <button type="button" class="x" aria-label="${L(['Закрыть диалог', 'Close dialog'])}">${ico('x')}</button>
        <button type="button" data-act="announce">${ico('bell')} ${L(['Объявить', 'Announce'])}</button>
        <a href="#fd-main">${L(['Ссылка с фокусом', 'Focusable link'])}</a>
      </div>
      <p class="live" role="status" aria-live="polite" data-live>${L(['Здесь появится сообщение для скринридера', 'A screen-reader message will appear here'])}</p>
      <p class="hint">${L(['Нажмите', 'Press'])} <kbd>Tab</kbd> — ${L(['кольцо видно только при работе с клавиатуры.', 'the ring shows only for keyboard users.'])} <span class="sr-only">${L(['Этот текст слышат только скринридеры.', 'Only screen readers hear this text.'])}</span></p>
    </div>`,
    css: s => `.sr-only {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  padding: 0;\n  margin: -1px;\n  overflow: hidden;\n  clip: rect(0, 0, 0, 0);\n  white-space: nowrap;\n  border: 0;\n}\n${s.ring === 'outline'
      ? ':focus-visible {\n  outline: 2px solid #06b6d4;\n  outline-offset: 2px;\n}'
      : ':focus-visible {\n  outline: 2px solid transparent; /* виден в Forced Colors */\n  box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px #06b6d4;\n}'}\n:focus:not(:focus-visible) {\n  outline: none;\n}\n/* <button aria-label="Закрыть"><svg aria-hidden="true">…</svg></button> */\n/* <p role="status" aria-live="polite"></p> */`,
  },

  /* ---------- 8. Слои & Скролл ---------- */
  {
    id: 'zindex', tab: 'layer',
    t: ['Шкала z-index', 'z-index scale'],
    d: ['Именованные уровни вместо z-index: 9999.', 'Named layers instead of z-index: 9999.'],
    kw: 'z-index слои layers stacking context sticky dropdown modal toast overlay isolation',
    ctrl: (s, p) => C.seg(p('step'), ['Шаг шкалы', 'Scale step'], [1, 10, 100, 1000], s.step),
    view: s => `<div class="zstack">${Z.map((name, i) => `<div class="zl" style="left:${i * 7.5}%;top:${i * 30}px;z-index:${i * s.step};background:${ZC[i]}"><b>${name}</b><span>z-index: ${i * s.step}</span></div>`).join('')}</div>`,
    css: s => `:root {\n${Z.map((name, i) => `  --z-${name}: ${i * s.step};`).join('\n')}\n}\n.header { position: sticky; top: 0; z-index: var(--z-sticky); }\n.menu { position: absolute; z-index: var(--z-dropdown); }\n.modal { position: fixed; inset: 0; z-index: var(--z-modal); }\n.toast { position: fixed; z-index: var(--z-toast); }\n/* Изолировать слои компонента: */\n.widget { isolation: isolate; }`,
  },
  {
    id: 'scrollbar', tab: 'layer',
    t: ['Кастомный скроллбар', 'Custom scrollbar'],
    d: ['Стандарт scrollbar-color + fallback ::-webkit-scrollbar.', 'Standard scrollbar-color plus ::-webkit-scrollbar fallback.'],
    kw: 'scrollbar скроллбар scrollbar-color scrollbar-width webkit-scrollbar thumb track',
    ctrl: (s, p) => C.rng(p('w'), ['Толщина', 'Width'], 4, 16, 1, s.w, 'px') + C.col(p('c'), ['Цвет ползунка', 'Thumb color'], s.c) + C.chk(p('round'), ['Скруглённый', 'Rounded'], s.round),
    vars: s => `--sb-w:${s.w}px;--sb-c:${s.c};--sb-r:${s.round ? s.w : 0}px;--sb-mode:${s.w <= 8 ? 'thin' : 'auto'}`,
    view: () => `<div class="sbox" tabindex="0" role="region" aria-label="${L(['Прокручиваемая область', 'Scrollable area'])}">${Array.from({ length: 18 }, (_, i) => `<p>${L(['Строка', 'Row'])} ${i + 1}</p>`).join('')}</div>`,
    css: s => `.scroll-area {\n  overflow: auto;\n  scrollbar-width: ${s.w <= 8 ? 'thin' : 'auto'};\n  scrollbar-color: ${s.c} transparent;\n}\n/* Safari и старые Chromium */\n.scroll-area::-webkit-scrollbar {\n  width: ${s.w}px;\n  height: ${s.w}px;\n}\n.scroll-area::-webkit-scrollbar-thumb {\n  background: ${s.c};\n  border-radius: ${s.round ? s.w : 0}px;\n  border: 2px solid transparent;\n  background-clip: padding-box;\n}\n.scroll-area::-webkit-scrollbar-track {\n  background: transparent;\n}`,
  },
  {
    id: 'snap', tab: 'layer', wide: true,
    t: ['scroll-snap: горизонтальная карусель', 'scroll-snap: horizontal carousel'],
    d: ['Свайп, кнопки или стрелки ← → на фокусе.', 'Swipe, buttons or ← → arrow keys when focused.'],
    kw: 'scroll-snap карусель carousel scroll-snap-type scroll-snap-align mandatory proximity slider свайп',
    ctrl: (s, p) =>
      C.seg(p('type'), 'scroll-snap-type', ['mandatory', 'proximity'], s.type) +
      C.seg(p('align'), 'scroll-snap-align', ['start', 'center', 'end'], s.align) +
      C.rng(p('size'), ['Ширина слайда', 'Slide width'], 40, 100, 5, s.size, '%'),
    view: s => `<div class="snap-w"><button type="button" class="ib" data-act="snap" data-dir="-1" aria-label="${L(['Предыдущий слайд', 'Previous slide'])}">${ico('left')}</button>
      <div class="snap" tabindex="0" role="region" aria-label="${L(['Карусель', 'Carousel'])}" style="scroll-snap-type:x ${s.type};--sz:${s.size}%">${GRADS.slice(0, 7).map(([name, g], i) => `<div class="slide" style="background:${g};scroll-snap-align:${s.align}"><span>${i + 1} · ${name}</span></div>`).join('')}</div>
      <button type="button" class="ib" data-act="snap" data-dir="1" aria-label="${L(['Следующий слайд', 'Next slide'])}">${ico('right')}</button></div>`,
    css: s => `.carousel {\n  display: flex;\n  gap: 12px;\n  overflow-x: auto;\n  scroll-snap-type: x ${s.type};\n  overscroll-behavior-x: contain;\n  scroll-behavior: smooth;\n}\n.carousel > * {\n  flex: 0 0 ${s.size}%;\n  scroll-snap-align: ${s.align};\n}`,
  },
  {
    id: 'sticky', tab: 'layer', wide: true,
    t: ['position: sticky + overscroll-behavior', 'position: sticky + overscroll-behavior'],
    d: ['Долистайте до конца: с contain страница не прокручивается дальше.', 'Scroll to the end: with contain the page doesn’t scroll further.'],
    kw: 'position sticky overscroll-behavior contain scroll chaining липкая шапка sticky header панель',
    ctrl: (s, p) => C.chk(p('contain'), 'overscroll-behavior: contain', s.contain),
    view: s => `<div class="panel" tabindex="0" role="region" aria-label="${L(['Список с липкими заголовками', 'List with sticky headers'])}" style="overscroll-behavior:${s.contain ? 'contain' : 'auto'}">${['A', 'B', 'C', 'D'].map(g => `<h5>${L(['Группа', 'Group'])} ${g}</h5>${[1, 2, 3, 4].map(i => `<p>${g}${i} — ${L(['элемент списка', 'list item'])}</p>`).join('')}`).join('')}</div>`,
    css: s => `.panel {\n  max-height: 320px;\n  overflow-y: auto;\n  overscroll-behavior: ${s.contain ? 'contain' : 'auto'};\n}\n.panel__header {\n  position: sticky;\n  top: 0;\n  z-index: var(--z-sticky, 100);\n  background: var(--surface);\n  -webkit-backdrop-filter: blur(8px);\n  backdrop-filter: blur(8px);\n}\n/* sticky не работает, если у предка overflow: hidden */`,
  },

  /* ---------- 9. Сниппеты & Анимации ---------- */
  {
    id: 'hover', tab: 'snip', wide: true,
    t: ['Анимации и hover-эффекты', 'Animations & hover effects'],
    d: ['Наведите на плитки. Кривая и длительность общие, код — для выбранной.', 'Hover the tiles. Easing and duration are shared; code is for the selected one.'],
    kw: 'animation hover transition cubic-bezier keyframes scale slide pulse glow skeleton shimmer анимация эффект',
    ctrl: (s, p) =>
      C.seg(p('fx'), ['Эффект в коде', 'Effect in code'], FX.map(f => [f[0], f[1]]), s.fx, true) +
      C.sel(p('ease'), 'timing-function', Object.keys(EASE).map(k => [k, `${k} · ${EASE[k]}`]), s.ease) +
      C.rng(p('dur'), 'duration', 100, 1000, 50, s.dur, 'ms'),
    view: s => `<div class="tiles" style="--d:${s.dur}ms;--e:${EASE[s.ease]}">${FX.map(([k, t, sub]) =>
      `<div class="tile t-${k}${k === s.fx ? ' sel' : ''}" tabindex="0">${k === 'shimmer' ? '<div class="sk sk-a"></div>' : '<span class="tico"></span>'}<b>${t}</b>${k === 'shimmer' ? '<div class="sk"></div><div class="sk sk-s"></div>' : `<small>${sub}</small>`}</div>`).join('')}</div>`,
    css: s => {
      const d = s.dur, e = EASE[s.ease];
      if (s.fx === 'slide') return `.tile {\n  position: relative;\n  overflow: hidden;\n}\n.tile::before {\n  content: "";\n  position: absolute;\n  inset: 0;\n  background: linear-gradient(90deg, transparent, rgba(6, 182, 212, 0.25));\n  transform: translateX(-100%);\n  transition: transform ${d}ms ${e};\n}\n.tile:hover::before {\n  transform: translateX(0);\n}`;
      if (s.fx === 'pulse') return `.tile:hover {\n  animation: pulse ${d * 4}ms ${e} infinite;\n}\n@keyframes pulse {\n  0% { box-shadow: 0 0 0 0 rgba(6, 182, 212, 0.55); }\n  70% { box-shadow: 0 0 0 12px rgba(6, 182, 212, 0); }\n  100% { box-shadow: 0 0 0 0 rgba(6, 182, 212, 0); }\n}`;
      if (s.fx === 'glow') return `.tile {\n  transition: box-shadow ${d}ms ${e}, border-color ${d}ms ${e};\n}\n.tile:hover {\n  border-color: #06b6d4;\n  box-shadow: 0 0 0 1px #06b6d4, 0 0 24px rgba(6, 182, 212, 0.45);\n}`;
      if (s.fx === 'shimmer') { const [a, b] = SK(); return `.skeleton {\n  border-radius: 8px;\n  background: linear-gradient(90deg, ${a} 25%, ${b} 50%, ${a} 75%);\n  background-size: 200% 100%;\n  animation: shimmer ${d * 6}ms linear infinite;\n}\n@keyframes shimmer {\n  from { background-position: 200% 0; }\n  to { background-position: -200% 0; }\n}`; }
      return `.tile {\n  transition: transform ${d}ms ${e};\n}\n.tile:hover,\n.tile:focus-visible {\n  transform: scale(1.05);\n}`;
    },
  },
  {
    id: 'center', tab: 'snip',
    t: ['Центрирование блока', 'Centering a block'],
    d: ['Четыре способа — от одной строки grid до absolute.', 'Four ways — from one-line grid to absolute.'],
    kw: 'center центрирование place-items grid flex absolute margin auto выравнивание по центру',
    ctrl: (s, p) => C.seg(p('m'), ['Способ', 'Method'], [['grid', 'grid'], ['flex', 'flex'], ['absolute', 'absolute'], ['margin', 'margin-inline']], s.m, true),
    view: s => {
      const box = { grid: 'display:grid;place-items:center', flex: 'display:flex;justify-content:center;align-items:center', absolute: 'position:relative', margin: '' }[s.m];
      const dot = { grid: '', flex: '', absolute: 'position:absolute;inset:0;margin:auto', margin: 'margin-inline:auto' }[s.m];
      return `<div class="cbox" style="${box}"><div class="dot" style="${dot}"></div></div>`;
    },
    css: s => ({
      grid: `.parent {\n  display: grid;\n  place-items: center;\n}`,
      flex: `.parent {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n}`,
      absolute: `.parent {\n  position: relative;\n}\n.child {\n  position: absolute;\n  inset: 0;\n  margin: auto;\n  width: fit-content;\n  height: fit-content;\n}`,
      margin: `/* только по горизонтали */\n.child {\n  margin-inline: auto;\n  max-width: 60ch;\n}`,
    }[s.m]),
  },
  {
    id: 'reset', tab: 'snip',
    t: ['Современный CSS Reset', 'Modern CSS Reset'],
    d: ['Минимальная база, с которой удобно начинать любой проект.', 'A minimal baseline to start any project with.'],
    kw: 'css reset сброс стилей normalize box-sizing base',
    css: () => `*,\n*::before,\n*::after {\n  box-sizing: border-box;\n}\n* {\n  margin: 0;\n}\nhtml {\n  -webkit-text-size-adjust: 100%;\n}\nbody {\n  min-height: 100dvh;\n  line-height: 1.5;\n  -webkit-font-smoothing: antialiased;\n}\nimg,\npicture,\nvideo,\ncanvas,\nsvg {\n  display: block;\n  max-width: 100%;\n}\ninput,\nbutton,\ntextarea,\nselect {\n  font: inherit;\n}\np,\nh1,\nh2,\nh3 {\n  overflow-wrap: break-word;\n}\nh1,\nh2,\nh3 {\n  text-wrap: balance;\n}`,
  },
  {
    id: 'motion', tab: 'snip',
    t: ['prefers-reduced-motion', 'prefers-reduced-motion'],
    d: ['Отключаем анимации тем, кому от них плохо.', 'Turn motion off for people who need it.'],
    kw: 'prefers-reduced-motion reduce animation accessibility анимация доступность media query',
    view: () => { const r = reduceMotion(); return `<div class="stat">${L(['Ваша система сейчас:', 'Your system right now:'])} <b>${r ? 'reduce' : 'no-preference'}</b></div>`; },
    css: () => `@media (prefers-reduced-motion: reduce) {\n  *,\n  *::before,\n  *::after {\n    animation-duration: 0.01ms !important;\n    animation-iteration-count: 1 !important;\n    transition-duration: 0.01ms !important;\n    scroll-behavior: auto !important;\n  }\n}`,
  },
  {
    id: 'smooth', tab: 'snip',
    t: ['Плавный скролл к якорям', 'Smooth anchor scrolling'],
    d: ['scroll-padding-top учитывает высоту sticky-шапки.', 'scroll-padding-top accounts for the sticky header.'],
    kw: 'smooth scroll плавный скролл scroll-behavior scroll-padding-top anchor якорь',
    ctrl: (s, p) => C.rng(p('off'), 'scroll-padding-top', 0, 120, 4, s.off, 'px'),
    view: () => `<button type="button" class="tb" data-act="totop">${ico('up')} ${L(['Плавно наверх', 'Smoothly to top'])}</button>`,
    css: s => `html {\n  scroll-behavior: smooth;\n  scroll-padding-top: ${s.off}px; /* высота sticky-шапки */\n}\n@media (prefers-reduced-motion: reduce) {\n  html { scroll-behavior: auto; }\n}`,
  },
  {
    id: 'bp', tab: 'snip', wide: true,
    t: ['Брейкпоинты 360 / 768 / 1024 / 1280', 'Breakpoints 360 / 768 / 1024 / 1280'],
    d: ['Mobile-first через min-width или desktop-first через max-width.', 'Mobile-first with min-width or desktop-first with max-width.'],
    kw: 'media query медиа-запросы breakpoints брейкпоинты 360 768 1024 1280 mobile-first desktop-first min-width max-width адаптив',
    ctrl: (s, p) => C.seg(p('mode'), ['Подход', 'Approach'], [['min', 'mobile-first (min-width)'], ['max', 'desktop-first (max-width)']], s.mode, true),
    view: () => `<div class="bps"><div class="stat">${L(['Ширина окна', 'Viewport width'])}: <b data-vw>—</b></div><div class="bp-row">${BPS.map(b => `<span class="bp" data-bp="${b}">${b}px · ${esc(L(BP_NAME[b]))}</span>`).join('')}</div></div>`,
    after: el => {
      const w = window.innerWidth, v = $('[data-vw]', el); if (!v) return;
      v.textContent = w + 'px';
      let act = BPS[0]; BPS.forEach(b => { if (w >= b) act = b; });
      $$('[data-bp]', el).forEach(x => x.classList.toggle('act', +x.dataset.bp === act));
    },
    css: s => s.mode === 'min'
      ? `/* Mobile-first: база — для 360px */\n.container { padding-inline: ${BP_PAD[360]}px; }\n${BPS.slice(1).map(b => `@media (min-width: ${b}px) {\n  .container { padding-inline: ${BP_PAD[b]}px; } /* ${L(BP_NAME[b])} */\n}`).join('\n')}`
      : `/* Desktop-first: база — для 1280px+ */\n.container { padding-inline: ${BP_PAD[1280]}px; }\n${BPS.slice(0, 3).reverse().map((b, i, a) => { const up = [1280, 1024, 768][i]; return `@media (max-width: ${up - 0.02}px) {\n  .container { padding-inline: ${BP_PAD[b]}px; } /* < ${up}px */\n}`; }).join('\n')}`,
  },
];
const CARD = Object.fromEntries(CARDS.map(c => [c.id, c]));
const st = c => S.pg[c.id] || {};

/* ---------- Подсветка CSS ---------- */
const VAL_RE = /(#[0-9a-fA-F]{3,8}\b)|("[^"]*"|'[^']*')|([a-zA-Z-]+)(?=\()|((?<![\w.#-])-?\d*\.?\d+(?:px|rem|em|%|ms|s|vw|vh|dvh|deg|fr|ch)?)/g;
const valC = v => v.replace(VAL_RE, (m, hex, str, fn, num) =>
  hex ? `<span class="tn">${hex}</span>` : str ? `<span class="tq">${str}</span>` : fn ? `<span class="tf">${fn}</span>` : `<span class="tn">${num}</span>`);
const declC = s => s.replace(/([a-z-]+)(\s*:\s*)([^;{}]+)/gi, (m, p, c, v) => `<span class="tp">${p}</span>${c}${valC(v)}`);
function hl(src) {
  return src.split('\n').map(raw => {
    let line = escH(raw), tail = '';
    if (/^\s*\/\*.*\*\/\s*$/.test(line)) return `<span class="tc">${line}</span>`;
    const cm = line.match(/\s*\/\*.*\*\/\s*$/);
    if (cm) { tail = `<span class="tc">${cm[0]}</span>`; line = line.slice(0, cm.index); }
    const bi = line.indexOf('{');
    if (bi > -1) return `<span class="ts">${line.slice(0, bi)}</span>${declC(line.slice(bi))}${tail}`;
    if (/,\s*$/.test(line) && !/:\s/.test(line)) return `<span class="ts">${line}</span>${tail}`;
    const m = line.match(/^(\s*)([a-z-]+)(\s*:\s*)(.*)$/i);
    if (m) return `${m[1]}<span class="tp">${m[2]}</span>${m[3]}${valC(m[4])}${tail}`;
    return valC(line) + tail;
  }).join('\n');
}

/* ---------- Рендер ---------- */
const els = {};

function cardHTML(c, global) {
  const s = st(c), fav = S.favs.includes(c.id), p = k => `${c.id}.${k}`;
  const tab = TABS.find(t => t.id === c.tab);
  return `<article class="card${c.wide ? ' wide' : ''}" data-card="${c.id}" aria-labelledby="h-${c.id}">
    <header class="ch"><span class="ci">${ico(c.icon || tab.icon)}</span>
      <div class="ct"><h2 id="h-${c.id}">${esc(L(c.t))}</h2><p>${esc(L(c.d))}</p>${global ? `<span class="from">${esc(L(tab.t))}</span>` : ''}</div>
      <button type="button" class="ib star" data-act="fav" aria-pressed="${fav}" aria-label="${esc(T(fav ? 'favDel' : 'favAdd'))}" title="${esc(T(fav ? 'favDel' : 'favAdd'))}">${ico('star')}</button>
    </header>
    ${c.ctrl ? `<div class="ctrls">${c.ctrl(s, p)}</div>` : ''}
    ${c.view ? `<div class="pv"${c.vars ? ` style="${c.vars(s)}"` : ''}>${c.view(s)}</div>` : ''}
    <div class="code"><div class="cbar"><span>CSS</span><button type="button" class="cbtn" data-act="copy">${ico('copy')}<span>${esc(T('copy'))}</span></button></div>
      <pre tabindex="0" aria-label="CSS: ${esc(L(c.t))}"><code>${hl(c.css(s))}</code></pre></div>
  </article>`;
}

function updateOnly(el, s) {
  $$('[data-only]', el).forEach(o => {
    const [k, vals] = o.dataset.only.split('=');
    o.hidden = !vals.split('|').includes(String(s[k]));
  });
}

const hayCache = new Map();
function hay(c) {
  return [c.t, c.d].flat().join(' ').toLowerCase() + ' ' + c.kw.toLowerCase() + ' ' + c.css(st(c)).toLowerCase() + ' ' + TABS.find(t => t.id === c.tab).t.join(' ').toLowerCase();
}
function matches(c, terms) {
  const h = hay(c);
  return terms.every(t => h.includes(t));
}
const terms = () => S.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
const isGlobal = () => !!S.query.trim() || S.favOnly;

function visibleCards() {
  if (!isGlobal()) return CARDS.filter(c => c.tab === S.tab);
  const q = terms();
  return CARDS.filter(c => (!S.favOnly || S.favs.includes(c.id)) && matches(c, q));
}

function renderTabs() {
  const global = isGlobal(), q = terms();
  els.tabs.innerHTML = TABS.map(t => {
    const all = CARDS.filter(c => c.tab === t.id);
    const cnt = global ? all.filter(c => (!S.favOnly || S.favs.includes(c.id)) && matches(c, q)).length : all.length;
    const sel = !global && t.id === S.tab;
    return `<button type="button" class="tab" role="tab" id="tab-${t.id}" data-tab="${t.id}" aria-selected="${sel}" aria-controls="fd-main" tabindex="${sel || (global && t.id === S.tab) ? 0 : -1}">${ico(t.icon)}<span>${esc(L(t.t))}</span><span class="n${global ? (cnt ? ' hit' : ' zero') : ''}">${cnt}</span></button>`;
  }).join('');
  els.main.setAttribute('aria-labelledby', 'tab-' + S.tab);
}

function renderMain() {
  const global = isGlobal(), list = visibleCards(), q = S.query.trim();
  let head;
  if (global) {
    head = `<div class="intro"><h1>${ico(S.favOnly ? 'star' : 'snip')} ${esc(S.favOnly ? T('favs') : T('results'))}</h1><p>${esc(T('found')(list.length))}${q ? ` · «${esc(q)}»` : ''}</p><button type="button" class="chip" data-act="clearfilters">${esc(T('showAll'))}</button></div>`;
  } else {
    const t = TABS.find(x => x.id === S.tab);
    head = `<div class="intro"><h1>${ico(t.icon)} ${esc(L(t.t))}</h1><p>${esc(L(t.d))}</p></div>`;
  }
  let body;
  if (list.length) body = `<div class="cards">${list.map(c => cardHTML(c, global)).join('')}</div>`;
  else if (S.favOnly && !q) body = `<div class="empty"><b>${esc(T('noFav'))}</b>${esc(T('noFavHint'))}</div>`;
  else body = `<div class="empty"><b>${esc(T('none'))}</b>${esc(T('noneHint'))}</div>`;
  els.main.innerHTML = head + body;
  list.forEach(c => { const el = cardEl(c.id); updateOnly(el, st(c)); c.after && c.after(el, st(c)); });
}

const cardEl = id => els.main.querySelector(`[data-card="${id}"]`);

function refreshCard(id) {
  const c = CARD[id], el = cardEl(id); if (!c || !el) return;
  const s = st(c), pv = $('.pv', el);
  if (pv) { if (c.vars) pv.style.cssText = c.vars(s); else pv.innerHTML = c.view(s); }
  $('pre code', el).innerHTML = hl(c.css(s));
  updateOnly(el, s);
  c.after && c.after(el, s);
}

function renderAll() {
  renderTabs();
  renderMain();
  syncHeader();
}

function syncHeader() {
  els.favCnt.textContent = S.favs.length;
  els.favBtn.setAttribute('aria-pressed', String(S.favOnly));
  els.clr.hidden = !S.query;
  const dark = isDark();
  els.themeBtn.setAttribute('aria-label', T(dark ? 'themeToLight' : 'themeToDark'));
  els.themeBtn.title = T(dark ? 'themeToLight' : 'themeToDark');
}

function applyI18n() {
  document.documentElement.lang = S.lang;
  $$('[data-i18n]').forEach(e => { e.textContent = T(e.dataset.i18n); });
  $$('[data-i18n-ph]').forEach(e => { e.placeholder = T(e.dataset.i18nPh); });
  $$('[data-i18n-al]').forEach(e => { e.setAttribute('aria-label', T(e.dataset.i18nAl)); });
}

function applyTheme() {
  if (S.theme) document.documentElement.dataset.theme = S.theme;
  else if (!document.documentElement.dataset.theme) document.documentElement.dataset.theme = 'dark';
}

/* ---------- Toast & буфер обмена ---------- */
let toastT;
function toast(msg, err) {
  const t = els.toast;
  t.textContent = '';
  t.classList.toggle('err', !!err);
  requestAnimationFrame(() => { t.textContent = msg; t.classList.add('show'); });
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2400);
}
function legacyCopy(text) {
  const active = document.activeElement;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  if (active && active.focus) active.focus({ preventScroll: true });
  return ok;
}
function selectNode(node) {
  try { const r = document.createRange(); r.selectNodeContents(node); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } catch (e) { /* noop */ }
}
async function copyText(text, { okMsg, node, btn } = {}) {
  let ok = false;
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); ok = true; }
  } catch (e) { ok = false; }
  if (!ok) ok = legacyCopy(text);
  if (ok) {
    toast(okMsg || `${T('copied')}: ${text.length > 48 ? text.slice(0, 46) + '…' : text}`);
    if (btn) { btn.classList.add('ok'); const sp = $('span', btn); if (sp) sp.textContent = T('copied'); setTimeout(() => { btn.classList.remove('ok'); if (sp) sp.textContent = T('copy'); }, 1400); }
  } else {
    if (node) selectNode(node);
    toast(T('copyFail'), true);
  }
}

/* ---------- Действия ---------- */
function setTab(id) {
  if (!TABS.some(t => t.id === id)) return;
  store.set({ tab: id, query: '', favOnly: false });
  els.q.value = '';
  renderAll();
  if (location.hash.slice(1) !== id) { try { history.replaceState(null, '', '#' + id); } catch (e) { /* sandbox */ } }
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function setVal(path, raw, el) {
  const [cid, prop] = path.split('.');
  if (!S.pg[cid] || !(prop in S.pg[cid])) return;
  const cur = S.pg[cid][prop];
  let v = raw;
  if (typeof cur === 'number') v = parseFloat(raw);
  else if (typeof cur === 'boolean') v = !!el.checked;
  if (typeof v === 'number' && Number.isNaN(v)) return;
  store.setPg(cid, prop, v);

  if (el.type === 'range') { const o = el.closest('.f').querySelector('output'); if (o) o.textContent = v + (el.dataset.u || ''); }
  if (el.type === 'color') { const cd = el.parentElement.querySelector('code'); if (cd) cd.textContent = String(v).toUpperCase(); }
  if (el.dataset.v !== undefined) $$('button', el.parentElement).forEach(b => b.setAttribute('aria-pressed', String(b === el)));
  refreshCard(cid);
  if (isGlobal() && S.query) renderTabs();
}

function toggleFav(id, btn) {
  const has = S.favs.includes(id);
  store.set({ favs: has ? S.favs.filter(x => x !== id) : S.favs.concat(id) });
  toast(T(has ? 'favOff' : 'favOn'));
  if (S.favOnly) { renderAll(); return; }
  btn.setAttribute('aria-pressed', String(!has));
  btn.setAttribute('aria-label', T(!has ? 'favDel' : 'favAdd'));
  btn.title = T(!has ? 'favDel' : 'favAdd');
  syncHeader();
}

function snapBy(scroller, dir) {
  const first = scroller.firstElementChild; if (!first) return;
  const gap = parseFloat(getComputedStyle(scroller).columnGap) || 0;
  scroller.scrollBy({ left: dir * (first.getBoundingClientRect().width + gap), behavior: reduceMotion() ? 'auto' : 'smooth' });
}

let announceN = 0;
function onClick(e) {
  const b = e.target.closest('[data-act],[data-k][data-v],[data-tab]');
  if (!b) return;
  if (b.dataset.tab) { e.preventDefault(); setTab(b.dataset.tab); return; }
  if (b.dataset.k && b.dataset.v !== undefined) { setVal(b.dataset.k, b.dataset.v, b); return; }
  const cEl = b.closest('[data-card]'), id = cEl && cEl.dataset.card;
  switch (b.dataset.act) {
    case 'copy': copyText(CARD[id].css(st(CARD[id])), { okMsg: T('copiedCss'), node: $('pre code', cEl), btn: b }); break;
    case 'copyval': copyText(b.dataset.val); break;
    case 'fav': toggleFav(id, b); break;
    case 'favfilter':
      store.set({ favOnly: !S.favOnly });
      renderAll();
      break;
    case 'theme':
      store.set({ theme: isDark() ? 'light' : 'dark' });
      applyTheme(); renderMain(); syncHeader();
      break;
    case 'lang':
      store.set({ lang: S.lang === 'ru' ? 'en' : 'ru' });
      applyI18n(); renderAll();
      break;
    case 'clearq':
      store.set({ query: '' }); els.q.value = ''; renderAll(); els.q.focus();
      break;
    case 'clearfilters':
      store.set({ query: '', favOnly: false }); els.q.value = ''; renderAll();
      break;
    case 'reset':
      store.set({ pg: clone(DEF.pg) }); renderMain(); toast(T('resetDone'));
      break;
    case 'snap': snapBy($('.snap', cEl), +b.dataset.dir); break;
    case 'announce': {
      const live = $('[data-live]', cEl);
      announceN += 1;
      if (live) live.textContent = L([`Уведомление №${announceN}: изменения сохранены`, `Notice #${announceN}: changes saved`]);
      break;
    }
    case 'totop': window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' }); break;
    default: break;
  }
}

function validateEmail(el) {
  const msg = document.getElementById(el.getAttribute('aria-describedby'));
  const v = el.value.trim();
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  el.classList.toggle('is-valid', ok);
  if (!v) { el.removeAttribute('aria-invalid'); msg.className = 'msg'; msg.textContent = L(['Введите адрес — проверка вживую', 'Type an address — validated live']); return; }
  el.setAttribute('aria-invalid', String(!ok));
  msg.className = 'msg ' + (ok ? 'msg--ok' : 'msg--err');
  msg.textContent = ok ? L(['Отлично, адрес корректный', 'Great, the address is valid']) : L(['Проверьте формат: name@domain.com', 'Check the format: name@domain.com']);
}

function onInput(e) {
  const el = e.target;
  if (el.dataset.validate === 'email') { validateEmail(el); return; }
  if (el.dataset.k && el.dataset.v === undefined) setVal(el.dataset.k, el.value, el);
}

const onSearch = debounce(() => {
  store.set({ query: els.q.value });
  renderTabs(); renderMain(); syncHeader();
}, 180);

function onKey(e) {
  const t = e.target, editable = t.closest && t.closest('input, textarea, select, [contenteditable="true"]');
  if (e.key === '/' && !editable && !e.metaKey && !e.ctrlKey) { e.preventDefault(); els.q.focus(); els.q.select(); return; }
  if (t === els.q && e.key === 'Escape') { if (els.q.value) { e.preventDefault(); els.q.value = ''; onSearch(); els.clr.hidden = true; } return; }
  if (t.classList && t.classList.contains('tab') && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
    e.preventDefault();
    const i = TABS.findIndex(x => x.id === t.dataset.tab);
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
    setTab(TABS[j].id);
    const nb = document.getElementById('tab-' + TABS[j].id);
    if (nb) { nb.focus(); nb.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    return;
  }
  if (t.classList && t.classList.contains('snap') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    e.preventDefault(); snapBy(t, e.key === 'ArrowRight' ? 1 : -1);
  }
}

/* ---------- Секундомер для tabular-nums ---------- */
const t0 = performance.now();
const pad = v => String(v).padStart(2, '0');
setInterval(() => {
  if (document.hidden) return;
  const ticks = $$('[data-tick]'); if (!ticks.length) return;
  const t = (performance.now() - t0) / 1000;
  const txt = `${pad(Math.floor(t / 60) % 60)}:${pad(Math.floor(t) % 60)}.${pad(Math.floor(t * 100) % 100)}`;
  ticks.forEach(x => { x.textContent = txt; });
}, 47);

/* ---------- Init ---------- */
let booted = false;
function init(data) {
  if (booted) return;
  booted = true;
  S = load();
  if (data && isObj(data.pg)) S = merge(DEF, data);
  S.favs = S.favs.filter(id => CARD[id]);
  if (!TABS.some(t => t.id === S.tab)) S.tab = 'flex';
  const h = location.hash.slice(1);
  if (TABS.some(t => t.id === h)) S.tab = h;

  Object.assign(els, {
    main: $('#fd-main'), tabs: $('#tabs'), q: $('#q'), clr: $('.search .clr'), toast: $('#toast'),
    favCnt: $('#favCnt'), favBtn: $('[data-act="favfilter"]'), themeBtn: $('[data-act="theme"]'),
  });
  els.q.value = S.query;

  applyTheme();
  applyI18n();
  renderAll();

  ['#top', '#nav', '#fd-main', '#foot'].forEach(sel => $(sel).addEventListener('click', onClick));
  els.main.addEventListener('input', onInput);
  els.main.addEventListener('submit', e => e.preventDefault());
  els.q.addEventListener('input', () => { els.clr.hidden = !els.q.value; onSearch(); });
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (TABS.some(t => t.id === id) && (id !== S.tab || isGlobal())) setTab(id); });
  window.addEventListener('resize', debounce(() => visibleCards().forEach(c => { if (c.after) { const el = cardEl(c.id); el && c.after(el, st(c)); } }), 150));
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => refreshCard('motion'));

  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => S);
}

const hot = window.claude && window.claude.hot;
if (hot && typeof hot.ready === 'function') {
  hot.ready(d => init(d));
  setTimeout(() => init(null), 1200);
} else {
  init(hot && hot.data);
}
})();
