// Generates src/utilities.css: definitions for the Tailwind-style utility
// classes used across src/**/*.jsx. The project has no Tailwind installed
// (no dependency, no CDN), so without this layer every utility class was a
// no-op — QuickListInputModal, AnimatedPalaceStoryBook and
// CelebrityCastingModal rendered unstyled (no overlay, no flex, no sizing).
// Only tokens actually used are emitted. Unrecognized tokens (custom
// semantic class names) are reported, not invented.
// Usage: node scripts/generate-utilities.mjs
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;

function jsxFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return jsxFiles(p);
    return p.endsWith('.jsx') ? [p] : [];
  });
}

const tokens = new Set();
for (const file of jsxFiles(join(ROOT, 'src'))) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\}|\{"([^"]*)"\})/g)) {
    const txt = (m[1] || m[2] || m[3] || '').replace(/\$\{[^}]*\}/g, ' ');
    for (const tok of txt.split(/\s+/)) if (tok) tokens.add(tok);
  }
}

const PALETTE = {
  amber: { 100: '#fef3c7', 200: '#fde68a', 300: '#fcd34d', 400: '#fbbf24', 500: '#f59e0b', 600: '#d97706', 700: '#b45309', 800: '#92400e', 900: '#78350f', 950: '#451a03' },
  stone: { 400: '#a8a29e', 500: '#78716c', 800: '#292524', 900: '#1c1917', 950: '#0c0a09' },
  red: { 200: '#fecaca', 300: '#fca5a5', 400: '#f87171', 500: '#ef4444', 900: '#7f1d1d', 950: '#450a0a' },
  emerald: { 300: '#6ee7b7', 500: '#10b981', 600: '#059669', 700: '#047857', 900: '#064e3b', 950: '#022c22' },
  yellow: { 300: '#fde047', 400: '#facc15', 500: '#eab308' },
  cyan: { 300: '#67e8f9' },
  green: { 400: '#4ade80' },
  teal: { 600: '#0d9488' },
  black: '#000000', white: '#ffffff', transparent: 'transparent',
};

function colorValue(spec) {
  // amber-500, amber-500/40, black/85, white, transparent
  const m = spec.match(/^([a-z]+)(?:-(\d+))?(?:\/(\d+))?$/);
  if (!m) return null;
  const [, name, shade, alpha] = m;
  let hex = PALETTE[name];
  if (hex && typeof hex === 'object') hex = hex[shade];
  if (!hex) return null;
  if (alpha == null || hex === 'transparent') return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Number(alpha) / 100})`;
}

const SPACING = { 0: '0', '0.2': '0.05rem', '0.5': '0.125rem', 1: '0.25rem', '1.5': '0.375rem', 2: '0.5rem', '2.5': '0.625rem', 3: '0.75rem', '3.5': '0.875rem', 4: '1rem', 5: '1.25rem', 6: '1.5rem', 7: '1.75rem', 8: '2rem', 10: '2.5rem', 12: '3rem', 16: '4rem', 24: '6rem', 28: '7rem', 48: '12rem' };
const TEXT_SIZE = { xs: '0.75rem', sm: '0.875rem', base: '1rem', lg: '1.125rem', xl: '1.25rem', '2xl': '1.5rem', '3xl': '1.875rem' };
const RADIUS = { '': '0.25rem', lg: '0.5rem', xl: '0.75rem', '2xl': '1rem', '3xl': '1.5rem', full: '9999px', b: '0 0 0.25rem 0.25rem', 't-xl': '0.75rem 0.75rem 0 0' };
const SHADOW = {
  md: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)',
  lg: '0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)',
  xl: '0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)',
  '2xl': '0 25px 50px -12px rgba(0,0,0,0.25)',
  inner: 'inset 0 2px 4px 0 rgba(0,0,0,0.05)',
};
const MAXW = { xs: '20rem', xl: '36rem', '4xl': '56rem' };

const STATIC = {
  fixed: 'position: fixed', absolute: 'position: absolute', relative: 'position: relative',
  block: 'display: block', flex: 'display: flex', grid: 'display: grid', hidden: 'display: none',
  'flex-col': 'flex-direction: column', 'flex-col-reverse': 'flex-direction: column-reverse',
  'flex-row': 'flex-direction: row', 'flex-1': 'flex: 1 1 0%', 'shrink-0': 'flex-shrink: 0',
  'items-center': 'align-items: center', 'justify-center': 'justify-content: center',
  'justify-between': 'justify-content: space-between', 'justify-end': 'justify-content: flex-end',
  'text-center': 'text-align: center', 'text-right': 'text-align: right', 'text-left': 'text-align: left',
  'font-bold': 'font-weight: 700', 'font-black': 'font-weight: 900', 'font-extrabold': 'font-weight: 800',
  'font-medium': 'font-weight: 500', italic: 'font-style: italic',
  'font-sans': "font-family: 'Rubik', sans-serif", 'font-serif': 'font-family: Georgia, serif',
  'font-mono': 'font-family: ui-monospace, monospace',
  'leading-relaxed': 'line-height: 1.625', 'tracking-tight': 'letter-spacing: -0.025em',
  'tracking-wider': 'letter-spacing: 0.05em', 'break-words': 'overflow-wrap: break-word',
  'whitespace-pre-line': 'white-space: pre-line', truncate: 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap',
  'line-clamp-2': 'display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden',
  'overflow-hidden': 'overflow: hidden', 'overflow-y-auto': 'overflow-y: auto',
  'pointer-events-none': 'pointer-events: none', 'cursor-pointer': 'cursor: pointer',
  'cursor-not-allowed': 'cursor: not-allowed', 'select-text': 'user-select: text',
  'w-full': 'width: 100%', 'h-full': 'height: 100%', 'w-auto': 'width: auto',
  'min-w-0': 'min-width: 0', 'm-auto': 'margin: auto', 'my-auto': 'margin-top: auto; margin-bottom: auto',
  'inset-0': 'top: 0; right: 0; bottom: 0; left: 0', 'inset-y-0': 'top: 0; bottom: 0',
  'backdrop-blur-md': 'backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px)',
  'backdrop-blur-sm': 'backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px)',
  transition: 'transition: all 0.15s ease', 'transition-all': 'transition: all 0.15s ease',
  transform: 'transform: var(--tw-transform, none)', 'underline': 'text-decoration: underline',
  'outline-none': 'outline: none', 'brightness-110': 'filter: brightness(1.1)',
  'drop-shadow-md': 'filter: drop-shadow(0 4px 3px rgba(0,0,0,0.4))',
  border: 'border-width: 1px; border-style: solid', 'border-2': 'border-width: 2px; border-style: solid',
  'border-4': 'border-width: 4px; border-style: solid', 'border-dashed': 'border-style: dashed',
  'border-b': 'border-bottom-width: 1px; border-bottom-style: solid',
  'border-b-2': 'border-bottom-width: 2px; border-bottom-style: solid',
  'border-t': 'border-top-width: 1px; border-top-style: solid',
  'border-t-2': 'border-top-width: 2px; border-top-style: solid',
  'border-l-2': 'border-left-width: 2px; border-left-style: solid',
  'border-r-2': 'border-right-width: 2px; border-right-style: solid',
  'bg-gradient-to-r': 'background-image: linear-gradient(to left, var(--g-from, transparent), var(--g-via, var(--g-to, transparent)), var(--g-to, transparent))',
  'bg-gradient-to-br': 'background-image: linear-gradient(to bottom left, var(--g-from, transparent), var(--g-via, var(--g-to, transparent)), var(--g-to, transparent))',
  'animate-fade-in': 'animation: lq-fade-in 0.25s ease both',
  'animate-scale-in': 'animation: lq-scale-in 0.25s ease both',
  'animate-slide-down': 'animation: lq-slide-down 0.3s ease both',
  'animate-bounce': 'animation: lq-bounce 1s infinite',
  'animate-bounce-gentle': 'animation: lq-bounce 2.2s ease-in-out infinite',
  'animate-pulse': 'animation: lq-pulse 2s ease-in-out infinite',
  'animate-spin': 'animation: lq-spin 1s linear infinite',
  'animate-float-fade': 'animation: lq-float-fade 3s ease-in-out infinite',
  'glow-pulse': 'animation: lq-glow-pulse 2s ease-in-out infinite',
  'halo-spin': 'animation: lq-spin 12s linear infinite',
  'animate-spin-slow': 'animation: lq-spin 6s linear infinite',
  'spin-slow': 'animation: lq-spin 6s linear infinite',
  spin: 'animation: lq-spin 1s linear infinite',
  'fire-flicker': 'animation: lq-flicker 0.9s ease-in-out infinite alternate',
  'text-gold': 'color: #fbbf24', 'text-blue': 'color: #60a5fa', 'text-green': 'color: #4ade80',
  'text-purple': 'color: #c084fc',
};

function declFor(base) {
  if (STATIC[base]) return STATIC[base];
  let m;
  // arbitrary values: text-[11px], max-h-[88vh], min-w-[44px], shadow-[...], border-l-[10px]
  if ((m = base.match(/^(text|max-h|min-h|min-w|w|h|border-l|border-r|border-t)-\[([^\]]+)\]$/))) {
    const prop = { text: 'font-size', 'max-h': 'max-height', 'min-h': 'min-height', 'min-w': 'min-width', w: 'width', h: 'height', 'border-l': 'border-left-width', 'border-r': 'border-right-width', 'border-t': 'border-top-width' }[m[1]];
    const extra = m[1].startsWith('border-') ? '; border-style: solid' : '';
    return `${prop}: ${m[2]}${extra}`;
  }
  if ((m = base.match(/^shadow-\[(.+)\]$/))) return `box-shadow: ${m[1].replace(/_/g, ' ')}`;
  // spacing: p-3, px-2.5, py-0.2, pt-2, pb-3, mb-4, mt-2, gap-1.5, inset-4, top-3...
  if ((m = base.match(/^(p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|inset|top|bottom|left|right|w|h)-([\d.]+)$/)) && SPACING[m[2]]) {
    const v = SPACING[m[2]];
    const props = {
      p: ['padding'], px: ['padding-left', 'padding-right'], py: ['padding-top', 'padding-bottom'],
      pt: ['padding-top'], pb: ['padding-bottom'], pl: ['padding-left'], pr: ['padding-right'],
      m: ['margin'], mx: ['margin-left', 'margin-right'], my: ['margin-top', 'margin-bottom'],
      mt: ['margin-top'], mb: ['margin-bottom'], ml: ['margin-left'], mr: ['margin-right'],
      gap: ['gap'], inset: ['top', 'right', 'bottom', 'left'], top: ['top'], bottom: ['bottom'],
      left: ['left'], right: ['right'], w: ['width'], h: ['height'],
    }[m[1]];
    return props.map((p) => `${p}: ${v}`).join('; ');
  }
  if ((m = base.match(/^(left|right|w)-(\d+)\/(\d+)$/))) {
    const pct = `${(Number(m[2]) / Number(m[3])) * 100}%`;
    return `${m[1] === 'w' ? 'width' : m[1]}: ${pct}`;
  }
  if (base === '-translate-x-1/2') return 'transform: translateX(-50%)';
  if ((m = base.match(/^space-y-([\d.]+)$/)) && SPACING[m[1]]) return null; // handled as child rule below
  if ((m = base.match(/^text-(xs|sm|base|lg|xl|2xl|3xl)$/))) return `font-size: ${TEXT_SIZE[m[1]]}`;
  if ((m = base.match(/^rounded(?:-(lg|xl|2xl|3xl|full|b|t-xl))?$/))) return `border-radius: ${RADIUS[m[1] || '']}`;
  if ((m = base.match(/^shadow-(md|lg|xl|2xl|inner)$/))) return `box-shadow: ${SHADOW[m[1]]}`;
  if ((m = base.match(/^max-w-(xs|xl|4xl)$/))) return `max-width: ${MAXW[m[1]]}`;
  if ((m = base.match(/^max-h-48$/))) return 'max-height: 12rem';
  if ((m = base.match(/^z-(\d+)$/))) return `z-index: ${m[1]}`;
  if ((m = base.match(/^opacity-(\d+)$/))) return `opacity: ${Number(m[1]) / 100}`;
  if ((m = base.match(/^duration-(\d+)$/))) return `transition-duration: ${m[1]}ms`;
  if ((m = base.match(/^grid-cols-(\d+)$/))) return `grid-template-columns: repeat(${m[1]}, minmax(0, 1fr))`;
  if ((m = base.match(/^scale-(\d+)$/))) return `transform: scale(${Number(m[1]) / 100})`;
  if ((m = base.match(/^border-(l|r|t|b)-(.+)$/)) && colorValue(m[2])) {
    const side = { l: 'left', r: 'right', t: 'top', b: 'bottom' }[m[1]];
    return `border-${side}-color: ${colorValue(m[2])}`;
  }
  // colors: bg-*, text-*, border-*, from-*, via-*, to-*, fill-*, placeholder-*
  if ((m = base.match(/^(bg|text|border|from|via|to|fill|placeholder)-(.+)$/))) {
    const val = colorValue(m[2]);
    if (val) {
      if (m[1] === 'bg') return `background-color: ${val}`;
      if (m[1] === 'text') return `color: ${val}`;
      if (m[1] === 'border') return `border-color: ${val}`;
      if (m[1] === 'fill') return `fill: ${val}`;
      if (m[1] === 'placeholder') return null; // ::placeholder rule below
      return `--g-${m[1]}: ${val}`;
    }
  }
  return undefined;
}

function escapeClass(tok) {
  return tok.replace(/([^a-zA-Z0-9_-])/g, '\\$1');
}

const rules = [];
const unrecognized = [];
const variants = { sm: '@media (min-width: 640px)', md: '@media (min-width: 768px)' };

for (const tok of [...tokens].sort()) {
  const parts = tok.split(':');
  const base = parts.pop();
  const variant = parts.join(':');
  const spaceY = base.match(/^space-y-([\d.]+)$/);
  const placeholder = base.match(/^placeholder-(.+)$/);
  let decl = declFor(base);
  let selector = `.${escapeClass(tok)}`;
  if (spaceY && SPACING[spaceY[1]]) {
    selector += ' > * + *';
    decl = `margin-top: ${SPACING[spaceY[1]]}`;
  } else if (placeholder && colorValue(placeholder[1])) {
    selector += '::placeholder';
    decl = `color: ${colorValue(placeholder[1])}`;
  }
  if (!decl) { unrecognized.push(tok); continue; }
  if (variant === 'hover' || variant === 'focus' || variant === 'active') selector += `:${variant}`;
  else if (variant === 'disabled') selector += ':disabled';
  else if (variant && !variants[variant]) { unrecognized.push(tok); continue; }
  const rule = `${selector} { ${decl}; }`;
  rules.push(variant && variants[variant] ? `${variants[variant]} { ${rule} }` : rule);
}

const header = `/* GENERATED by scripts/generate-utilities.mjs — do not edit by hand.
   Tailwind-style utility classes used across the JSX sources. The project has no
   Tailwind installed, so before this layer existed every utility class was
   a no-op and the core modals (list input, story book, casting) rendered
   unstyled. Regenerate after adding new utility classes. */

@keyframes lq-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes lq-scale-in { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
@keyframes lq-slide-down { from { opacity: 0; transform: translateY(-12px); } to { opacity: 1; transform: translateY(0); } }
@keyframes lq-bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-25%); } }
@keyframes lq-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
@keyframes lq-spin { to { transform: rotate(360deg); } }
@keyframes lq-float-fade { 0%, 100% { opacity: 0.65; transform: translateY(0); } 50% { opacity: 1; transform: translateY(-6px); } }
@keyframes lq-glow-pulse { 0%, 100% { filter: drop-shadow(0 0 4px rgba(251, 191, 36, 0.55)); } 50% { filter: drop-shadow(0 0 14px rgba(251, 191, 36, 0.95)); } }
@keyframes lq-flicker { from { opacity: 0.82; transform: scale(1); } to { opacity: 1; transform: scale(1.06); } }

/* Generic modal chrome: modal-overlay/modal-card/... were used by
   BuildingModal, QuestsModal, VillageStatsModal, StoryToMonumentModal
   but defined nowhere, so those modals had no overlay at all. */
.modal-overlay {
  position: fixed; inset: 0; z-index: 9000;
  display: flex; align-items: center; justify-content: center;
  padding: 12px; background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
}
.modal-card {
  width: 100%; max-width: 640px; max-height: 92dvh; overflow-y: auto;
  border-radius: 20px; padding: 20px; color: #f8fafc;
}
.modal-header, .modal-header-left {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
}
.modal-header-left { justify-content: flex-start; }
.modal-title { font-size: 1.15rem; font-weight: 800; }
.modal-subtitle { font-size: 0.85rem; opacity: 0.75; }
.modal-body { margin-top: 12px; }
.modal-footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; }
.modal-close-btn {
  min-width: 44px; min-height: 44px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  border-radius: 12px; border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.06); color: inherit; cursor: pointer;
}
`;

writeFileSync(join(ROOT, 'src/utilities.css'), header + '\n' + rules.join('\n') + '\n');
console.log(`tokens scanned: ${tokens.size}`);
console.log(`utility rules emitted: ${rules.length}`);
console.log(`unrecognized (custom semantic names, left as-is): ${unrecognized.length}`);
console.log(unrecognized.join(' '));
