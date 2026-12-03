import {
  Baloo_2,
  Barlow,
  Barlow_Condensed,
  Bricolage_Grotesque,
  Cormorant_Garamond,
  Fraunces,
  Inter,
  Lexend,
  Manrope,
  Noto_Serif,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from 'next/font/google';

/*
 * Fonts of the theme presets of ADR-038, under the CSS variables `@plp/sections` themes name. None
 * is preloaded: a page downloads the files of its own theme's fonts only. Each keeps the weights its
 * presets draw, with Google Fonts' Vietnamese subset.
 */
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  weight: ['700'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
  preload: false,
});
const fraunces = Fraunces({
  subsets: ['latin', 'vietnamese'],
  weight: ['600'],
  variable: '--font-fraunces',
  display: 'swap',
  preload: false,
});
const playfairDisplay = Playfair_Display({
  subsets: ['latin', 'vietnamese'],
  weight: ['600'],
  variable: '--font-playfair-display',
  display: 'swap',
  preload: false,
});
const manrope = Manrope({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-manrope',
  display: 'swap',
  preload: false,
});
const cormorantGaramond = Cormorant_Garamond({
  subsets: ['latin', 'vietnamese'],
  weight: ['600'],
  variable: '--font-cormorant-garamond',
  display: 'swap',
  preload: false,
});
const barlowCondensed = Barlow_Condensed({
  subsets: ['latin', 'vietnamese'],
  weight: ['700'],
  variable: '--font-barlow-condensed',
  display: 'swap',
  preload: false,
});
const barlow = Barlow({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-barlow',
  display: 'swap',
  preload: false,
});
const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ['latin', 'vietnamese'],
  weight: ['800'],
  variable: '--font-bricolage-grotesque',
  display: 'swap',
  preload: false,
});
const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
  preload: false,
});
const notoSerif = Noto_Serif({
  subsets: ['latin', 'vietnamese'],
  weight: ['600', '800'],
  variable: '--font-noto-serif',
  display: 'swap',
  preload: false,
});
const lexend = Lexend({
  subsets: ['latin', 'vietnamese'],
  weight: ['500'],
  variable: '--font-lexend',
  display: 'swap',
  preload: false,
});
const baloo2 = Baloo_2({
  subsets: ['latin', 'vietnamese'],
  weight: ['700'],
  variable: '--font-baloo-2',
  display: 'swap',
  preload: false,
});

/** The class names that define every variable above, for the root element. */
export const themeFontVariables = [
  plusJakartaSans,
  fraunces,
  playfairDisplay,
  manrope,
  cormorantGaramond,
  barlowCondensed,
  barlow,
  bricolageGrotesque,
  inter,
  notoSerif,
  lexend,
  baloo2,
]
  .map((font) => font.variable)
  .join(' ');
