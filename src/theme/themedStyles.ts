import {useMemo} from 'react';
import {useThemeOptional} from '../context/ThemeContext';
import type {SemanticColors} from './semanticColors';

/**
 * Dark-mode overrides for legacy `StyleSheet.create` blocks that hard-code a
 * light palette (white panels, light-grey borders, near-black text, teal
 * accents). Light mode returns the stylesheet untouched.
 *
 * Only neutral colours are remapped. Brand/status fills (teal buttons, green
 * or amber badges) and their text keep their fixed colours, so text sitting
 * on a fixed light fill never turns white-on-light.
 */

const norm = (v: unknown) =>
  typeof v === 'string' ? v.trim().toLowerCase() : '';

const WHITE = new Set(['#fff', '#ffffff', 'white']);
const SOFT_BG = new Set([
  '#f7f7f7',
  '#f5f5f5',
  '#f8f8f8',
  '#f8f9fa',
  '#fafafa',
  '#f9fafb',
  '#f9f9f9',
  '#f3f4f6',
  '#f4f4f4',
  '#f2f2f2',
  '#f1f5f9',
  '#f8fafc',
  '#f2f5fa',
  '#eff2f7',
  '#f7f9fd',
  '#ececec',
  '#ebebeb',
  '#e8eaed',
]);
const LINE = new Set([
  '#e5e5e5',
  '#eee',
  '#eeeeee',
  '#ddd',
  '#dddddd',
  '#e0e0e0',
  '#e5e7eb',
  '#f0f0f0',
  '#e8e8e8',
  '#e2e8f0',
  '#d1d5db',
  '#ccc',
  '#cccccc',
]);
const TEXT_PRIMARY = new Set([
  '#060b1e',
  '#000',
  '#000000',
  'black',
  '#111',
  '#111111',
  '#222',
  '#222222',
  '#333',
  '#333333',
  '#111827',
  '#1f2937',
  '#1a1a1a',
]);
const TEXT_SECONDARY = new Set([
  '#3b4a46',
  '#4a5568',
  '#444',
  '#444444',
  '#555',
  '#555555',
  '#666',
  '#666666',
  '#757575',
  '#374151',
  '#4b5563',
  '#6b7280',
  '#718096',
]);
const ACCENT = new Set(['#005151', '#003d3d']);

const BORDER_KEYS = [
  'borderColor',
  'borderTopColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderRightColor',
  'borderStartColor',
  'borderEndColor',
];

/** Root/screen containers take the page background, other panels the card colour. */
const SCREEN_KEY =
  /^(container|safeArea|safeAreaView|screen|root|page|pageRoot|mainContainer|modalContainer|accessDeniedContainer|contactsScreen|editItemModalRoot|editItemModalFlex)$/i;

function isNeutralBg(v: string): boolean {
  return WHITE.has(v) || SOFT_BG.has(v) || LINE.has(v);
}

function darkenEntry(
  key: string,
  style: Record<string, unknown>,
  colors: SemanticColors,
): Record<string, unknown> {
  const out: Record<string, unknown> = {...style};
  const bg = norm(style.backgroundColor);
  // A fixed non-neutral fill (badge, button) keeps its text colours.
  const fixedFill =
    bg !== '' && bg !== 'transparent' && !isNeutralBg(bg) && !bg.startsWith('rgba');

  if (WHITE.has(bg)) {
    out.backgroundColor = SCREEN_KEY.test(key) ? colors.background : colors.card;
  } else if (SOFT_BG.has(bg)) {
    out.backgroundColor = colors.surface;
  } else if (LINE.has(bg)) {
    out.backgroundColor = colors.border;
  }

  for (const k of BORDER_KEYS) {
    const v = norm(style[k]);
    if (LINE.has(v) || SOFT_BG.has(v) || WHITE.has(v)) {
      out[k] = colors.border;
    } else if (ACCENT.has(v) && !fixedFill) {
      out[k] = colors.accent;
    }
  }

  if (!fixedFill) {
    for (const k of ['color', 'tintColor']) {
      const v = norm(style[k]);
      if (TEXT_PRIMARY.has(v)) {
        out[k] = colors.textPrimary;
      } else if (TEXT_SECONDARY.has(v)) {
        out[k] = colors.textSecondary;
      } else if (ACCENT.has(v)) {
        out[k] = colors.accent;
      }
    }
  }
  return out;
}

export function darkenStyles<T extends Record<string, any>>(
  base: T,
  colors: SemanticColors,
): T {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(base)) {
    const entry = base[key];
    out[key] =
      entry && typeof entry === 'object' && !Array.isArray(entry)
        ? darkenEntry(key, entry, colors)
        : entry;
  }
  return out as T;
}

/**
 * `const styles = useThemedStyles(baseStyles);` — the same stylesheet in light
 * mode, neutral colours swapped for theme colours in dark mode.
 */
export function useThemedStyles<T extends Record<string, any>>(base: T): T {
  const theme = useThemeOptional();
  const isDark = theme?.isDark ?? false;
  const colors = theme?.colors;
  return useMemo(
    () => (isDark && colors ? darkenStyles(base, colors) : base),
    [base, isDark, colors],
  );
}

/**
 * `const dc = useDarkColor();` then `color={dc(COLORS.primary, 'accent')}`:
 * the given light value in light mode, the semantic colour in dark mode.
 */
export function useDarkColor(): (
  light: string,
  dark: keyof SemanticColors,
) => string {
  const theme = useThemeOptional();
  const isDark = theme?.isDark ?? false;
  const colors = theme?.colors;
  return useMemo(
    () => (light: string, dark: keyof SemanticColors) =>
      isDark && colors ? colors[dark] : light,
    [isDark, colors],
  );
}
