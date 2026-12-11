import type { ThemePalette } from '../types';

export const DEFAULT_THEME_PALETTE: ThemePalette = {
  id: 'crocodile',
  name: 'تمساح (Crocodile)',
  bg: '#0B1006',
  surface: '#18220A',
  primary: '#5D781B',
  secondary: '#B3A938',
  accent: '#FBCA6B',
  text: '#EAEBED',
};

export const PRESET_THEME_PALETTES: ThemePalette[] = [
  DEFAULT_THEME_PALETTE,
  {
    id: 'emerald-mist',
    name: 'زمرد ليلي مريح',
    bg: '#05120D',
    surface: '#0D251B',
    primary: '#147A57',
    secondary: '#4EB68D',
    accent: '#6EE7B7',
    text: '#ECFDF5',
  },
  {
    id: 'deep-ocean',
    name: 'أزرق محيطي',
    bg: '#060D17',
    surface: '#0F1E33',
    primary: '#1D6FA5',
    secondary: '#5299C7',
    accent: '#5EEAD4',
    text: '#F0F9FF',
  },
  {
    id: 'warm-amber',
    name: 'كهرماني دافئ',
    bg: '#120C06',
    surface: '#24180B',
    primary: '#9A5B13',
    secondary: '#C88A36',
    accent: '#FBBF24',
    text: '#FEF9EC',
  },
  {
    id: 'royal-violet',
    name: 'بنفسجي ملكي',
    bg: '#090514',
    surface: '#170D2E',
    primary: '#6D28D9',
    secondary: '#9D7CE8',
    accent: '#D8B4FE',
    text: '#F5F3FF',
  },
  {
    id: 'velvet-rose',
    name: 'ياقوتي أنيق',
    bg: '#14070B',
    surface: '#280F18',
    primary: '#9F1239',
    secondary: '#D46A84',
    accent: '#FDA4AF',
    text: '#FFF1F2',
  },
  {
    id: 'nordic-slate',
    name: 'رمادي تيتانيوم',
    bg: '#090B0E',
    surface: '#151A22',
    primary: '#3B5B8C',
    secondary: '#7A93B8',
    accent: '#93C5FD',
    text: '#F1F5F9',
  },
];

const LOCAL_PALETTE_KEY = 'laqta_custom_palette_v1';

export function normalizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(cleaned)) return cleaned;
  return fallback;
}

export function sanitizePalette(
  raw: Partial<ThemePalette> | null | undefined,
  fallback: ThemePalette = DEFAULT_THEME_PALETTE
): ThemePalette {
  if (!raw || typeof raw !== 'object') return fallback;
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : 'custom',
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'ألوان مخصصة',
    bg: normalizeHexColor(raw.bg, fallback.bg),
    surface: normalizeHexColor(raw.surface, fallback.surface),
    primary: normalizeHexColor(raw.primary, fallback.primary),
    secondary: normalizeHexColor(raw.secondary, fallback.secondary),
    accent: normalizeHexColor(raw.accent, fallback.accent),
    text: normalizeHexColor(raw.text, fallback.text),
  };
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = normalizeHexColor(hex, '#000000').slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function hexToCommaRgb(hex: string): string {
  return hexToRgbTuple(hex).join(', ');
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgbTuple(hexA);
  const [r2, g2, b2] = hexToRgbTuple(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(r1 * (1 - w) + r2 * w, g1 * (1 - w) + g2 * w, b1 * (1 - w) + b2 * w);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgbTuple(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastInk(bgHex: string): string {
  return relativeLuminance(bgHex) > 0.38 ? '#111807' : '#FFFFFF';
}

export function applyThemePaletteToDom(inputPalette: ThemePalette): void {
  if (typeof document === 'undefined') return;
  const p = sanitizePalette(inputPalette);
  const root = document.documentElement.style;

  const setColorPair = (name: string, hex: string) => {
    const [r, g, b] = hexToRgbTuple(hex);
    root.setProperty(`--color-${name}`, hex);
    root.setProperty(`--${name}-rgb`, `${r} ${g} ${b}`);
    root.setProperty(`--${name}-comma`, `${r}, ${g}, ${b}`);
  };

  setColorPair('brand-bg', p.bg);
  setColorPair('brand-surface', p.surface);
  setColorPair('brand-primary', p.primary);
  setColorPair('brand-secondary', p.secondary);
  setColorPair('brand-accent', p.accent);
  setColorPair('brand-text', p.text);

  root.setProperty('--brand-accent-ink', getContrastInk(p.accent));
  root.setProperty('--brand-primary-ink', getContrastInk(p.primary));

  // Derive balanced light-mode colors from the active palette
  const lightBg =
    p.id === 'crocodile' ? '#EAEBED' : mixHex('#F4F5F7', p.primary, 0.06);
  const lightInk = mixHex('#141A0E', p.bg, 0.35);
  const lightInk2 = mixHex(lightInk, '#FFFFFF', 0.18);
  const lightInk3 = mixHex(lightInk, '#FFFFFF', 0.32);
  const lightInkMuted = mixHex(lightInk, '#FFFFFF', 0.45);
  const lightAccent =
    relativeLuminance(p.primary) > 0.32 ? mixHex(p.primary, '#0B1006', 0.38) : p.primary;

  root.setProperty('--brand-light-bg', lightBg);
  root.setProperty('--brand-light-ink', lightInk);
  root.setProperty('--brand-light-ink-2', lightInk2);
  root.setProperty('--brand-light-ink-3', lightInk3);
  root.setProperty('--brand-light-ink-muted', lightInkMuted);
  root.setProperty('--brand-light-accent', lightAccent);
  const [lar, lag, lab] = hexToRgbTuple(lightAccent);
  root.setProperty('--brand-light-accent-comma', `${lar}, ${lag}, ${lab}`);
  root.setProperty('--brand-light-accent-ink', getContrastInk(lightAccent));
}

export function loadLocalThemePalette(): ThemePalette | null {
  try {
    const raw = localStorage.getItem(LOCAL_PALETTE_KEY);
    if (!raw) return null;
    return sanitizePalette(JSON.parse(raw) as Partial<ThemePalette>);
  } catch {
    return null;
  }
}

export function saveLocalThemePalette(palette: ThemePalette): void {
  try {
    localStorage.setItem(LOCAL_PALETTE_KEY, JSON.stringify(sanitizePalette(palette)));
  } catch {
    // ignore storage errors
  }
}

export function clearLocalThemePalette(): void {
  try {
    localStorage.removeItem(LOCAL_PALETTE_KEY);
  } catch {
    // ignore
  }
}
