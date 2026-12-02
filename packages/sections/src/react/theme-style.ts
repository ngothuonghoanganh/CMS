import type { PageMotion } from '@plp/contracts';
import type { CSSProperties } from 'react';
import { MOTION_LEVELS, type ResolvedSectionMotion } from '../schema/motion.js';
import type { ColorScheme, ThemePreset } from '../schema/themes.js';

export function schemeStyle(scheme: ColorScheme): CSSProperties {
  return {
    '--plp-bg': scheme.background,
    '--plp-surface': scheme.surface,
    '--plp-heading': scheme.heading,
    '--plp-text': scheme.text,
    '--plp-muted': scheme.muted,
    '--plp-accent': scheme.accent,
    '--plp-accent-text': scheme.accentText,
    '--plp-link': scheme.link,
    '--plp-border': scheme.border,
    '--plp-danger': scheme.danger,
  };
}

/**
 * The preset's fonts, corner radii and heading style as CSS variables (ADR-038). A heading field
 * the preset leaves out sets no variable, so each section keeps its own value there.
 */
export function themeStyle(theme: ThemePreset): CSSProperties {
  const { type } = theme;
  return {
    '--plp-font-heading': theme.fonts.heading,
    '--plp-font-body': theme.fonts.body,
    '--plp-radius-card': theme.shape.card,
    '--plp-radius-button': theme.shape.button,
    '--plp-radius-image': theme.shape.image,
    '--plp-radius-input': theme.shape.input,
    ...(type.weight === undefined ? {} : { '--plp-heading-weight': type.weight }),
    ...(type.case === undefined ? {} : { '--plp-heading-case': type.case }),
    ...(type.tracking === undefined ? {} : { '--plp-heading-tracking': type.tracking }),
    ...(type.leading === undefined ? {} : { '--plp-heading-leading': type.leading }),
  };
}

/** How far and from what scale parts move at the page's level (ADR-032). */
export function motionLevelStyle(motion: Pick<PageMotion, 'level'>): CSSProperties {
  const level = MOTION_LEVELS[motion.level];
  return {
    '--plp-m-distance': `${level.distancePx}px`,
    '--plp-m-scale': level.scale,
    '--plp-m-pop': level.popScale,
  };
}

/** How long a section's parts take to enter, and how far apart they start. */
export function motionStyle(motion: ResolvedSectionMotion | null): CSSProperties {
  return motion
    ? { '--plp-m-dur': `${motion.durationMs}ms`, '--plp-m-step': `${motion.stepMs}ms` }
    : {};
}
