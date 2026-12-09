import {describe, expect, it, jest} from '@jest/globals';

jest.mock('../../context/ThemeContext', () => ({useThemeOptional: () => null}));

import {darkenStyles} from '../themedStyles';
import {darkColors} from '../semanticColors';

describe('darkenStyles', () => {
  const base = {
    container: {flex: 1, backgroundColor: '#FFFFFF'},
    card: {backgroundColor: '#fff', borderColor: '#e5e5e5'},
    title: {color: '#060b1e'},
    link: {color: '#005151'},
    primaryButton: {backgroundColor: '#005151'},
    primaryButtonText: {color: '#FFFFFF'},
    badge: {backgroundColor: '#E7F5FF', color: '#333'},
    input: {backgroundColor: '#F2F5FA', color: '#060b1e'},
  };
  const out = darkenStyles(base, darkColors);

  it('maps white panels to theme surfaces', () => {
    expect(out.container.backgroundColor).toBe(darkColors.background);
    expect(out.card.backgroundColor).toBe(darkColors.card);
    expect(out.card.borderColor).toBe(darkColors.border);
    expect(out.input.backgroundColor).toBe(darkColors.surface);
  });

  it('maps neutral text and teal accents', () => {
    expect(out.title.color).toBe(darkColors.textPrimary);
    expect(out.link.color).toBe(darkColors.accent);
    expect(out.input.color).toBe(darkColors.textPrimary);
  });

  it('keeps brand fills and text on fixed light fills', () => {
    expect(out.primaryButton.backgroundColor).toBe('#005151');
    expect(out.primaryButtonText.color).toBe('#FFFFFF');
    expect(out.badge).toEqual(base.badge);
  });
});
