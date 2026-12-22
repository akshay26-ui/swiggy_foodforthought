/**
 * Swiggy-inspired design system tokens for CampusPulse.
 * SINGLE SOURCE OF TRUTH — do not use raw hex color literals outside this file.
 */

export const colors = {
  brand: {
    orange: '#FC8019',
    orangeHover: '#E57012',
    orangeTintLight: '#FFEAD5',
    orangeSubtleLight: 'rgba(252, 128, 25, 0.12)',
    orangeSubtleDark: 'rgba(252, 128, 25, 0.18)',
    charcoal: '#282C3F',
    offerYellow: '#F3C334',
    offerYellowHover: '#DFB022',
    offerYellowTintLight: 'rgba(243, 195, 52, 0.2)',
    offerYellowTintDark: 'rgba(243, 195, 52, 0.16)',
  },
  banner: {
    demoBgLight: '#FFF4E5',
    demoBgDark: '#3A2A14',
    demoBorderLight: '#F3D2A2',
    demoBorderDark: '#5C4321',
  },
  light: {
    background: '#FFFFFF',
    foreground: '#282C3F',
    brand: '#FC8019',
    accent: '#FC8019',
    muted: '#686B78',
    border: '#E9E9EB',
    card: '#FFFFFF',
    elevated: '#F7F7F8',
    neutralBadgeBg: '#F1F2F4',
    neutralBadgeFg: '#4A4E5E',
  },
  dark: {
    background: '#121212',
    foreground: '#E9E9EB',
    brand: '#FC8019',
    accent: '#FC8019',
    muted: '#93959F',
    border: '#282C3F',
    card: '#1A1A1A',
    elevated: '#222226',
    neutralBadgeBg: 'rgba(147, 149, 159, 0.18)',
    neutralBadgeFg: '#E9E9EB',
  },
  /**
   * Semantic status palette (new, not in the base design system — used only
   * for status indicators). Each includes light- and dark-mode badge tints.
   */
  semantic: {
    success: '#1E8E3E',
    successTintLight: 'rgba(30, 142, 62, 0.12)',
    successTintDark: 'rgba(30, 142, 62, 0.2)',
    successFgLight: '#136B2D',
    successFgDark: '#7AD996',

    danger: '#D93025',
    dangerTintLight: 'rgba(217, 48, 37, 0.1)',
    dangerTintDark: 'rgba(217, 48, 37, 0.2)',
    dangerFgLight: '#A52017',
    dangerFgDark: '#FF9E96',

    info: '#1A73E8',
    infoTintLight: 'rgba(26, 115, 232, 0.1)',
    infoTintDark: 'rgba(26, 115, 232, 0.2)',
    infoFgLight: '#1254AC',
    infoFgDark: '#8AB8FF',

    warning: '#F3C334',
    warningTintLight: 'rgba(243, 195, 52, 0.22)',
    warningTintDark: 'rgba(243, 195, 52, 0.18)',
    warningFgLight: '#5F4600',
    warningFgDark: '#F8D667',

    neutralBorderLight: '#D4D5DC',
    neutralBorderDark: '#3A3F54',
    white: '#FFFFFF',
    black: '#000000',
    ratingBgLight: '#136B2D',
    ratingBgDark: '#136B2D',
  },
  pill: {
    timeBgLight: '#F3F3F4',
    timeBgDark: '#282C3F',
  },
  category: {
    thaliBg: 'linear-gradient(135deg, #5C3D2E 0%, #B85C38 100%)',
    dosaBg: 'linear-gradient(135deg, #4A4E5E 0%, #7C6A4E 100%)',
    biryaniBg: 'linear-gradient(135deg, #3A2A14 0%, #8C4A1C 100%)',
    defaultBg: 'linear-gradient(135deg, #282C3F 0%, #4A4E5E 100%)',
  },
  /**
   * Chart series palette (derived from Swiggy tokens for data visualizations).
   */
  chart: {
    registered: '#1A73E8',
    selected: '#686B78',
    paid: '#F3C334',
    locked: '#FC8019',
    collected: '#1E8E3E',
  },
  /**
   * Compatibility ramp aliases kept strictly inside tokens.ts so existing
   * Chakra semantic props map cleanly to the Swiggy design system without
   * changing screen layouts.
   */
  ramp: {
    orange50: '#FFF4EA',
    orange100: '#FFE4CC',
    orange200: '#FFC899',
    orange300: '#FDA861',
    orange400: '#FC923B',
    orange500: '#FC8019',
    orange600: '#E57012',
    orange700: '#C45D0D',
    orange800: '#9A4809',
    orange900: '#703406',
    orange950: '#421E03',
    charcoal50: '#F7F7F8',
    charcoal100: '#E9E9EB',
    charcoal200: '#C9CBD2',
    charcoal300: '#93959F',
    charcoal400: '#686B78',
    charcoal500: '#4A4E5E',
    charcoal600: '#373B4E',
    charcoal700: '#282C3F',
    charcoal800: '#1F212B',
    charcoal900: '#1A1A1A',
    charcoal950: '#121212',
  },
  /**
   * Instamart (grocery/pantry) theme variant differentiating grocery from food.
   */
  instamart: {
    headerBg: '#0B2A4A',
    headerFg: '#FFFFFF',
    primary: '#1F9D55',
    primaryAccessible: '#167A42', // 5.39:1 AA with white text (vs 3.49:1 on #1F9D55)
    primaryHover: '#126336',
    subtleLight: 'rgba(31, 157, 85, 0.12)',
    subtleDark: 'rgba(31, 157, 85, 0.22)',
    borderLight: 'rgba(31, 157, 85, 0.45)',
    borderDark: 'rgba(31, 157, 85, 0.55)',
    fgLight: '#0B2A4A',
    fgDark: '#7AD996',
  },
  /**
   * Focus ring color (high visibility on both light and dark surfaces).
   */
  focusRingLight: '#1A73E8',
  focusRingDark: '#FC8019',
  qrDark: '#282C3F',
  qrLight: '#FFFFFF',
  linkLight: '#B44F00',
  linkDark: '#FDA861',
  backdrop: 'rgba(18, 18, 18, 0.72)',
  overlaySubtle: 'rgba(40, 44, 63, 0.2)',
  progressTrackLight: '#E9E9EB',
  progressTrackDark: 'rgba(233, 233, 235, 0.16)',
  borderSuccessLight: 'rgba(30, 142, 62, 0.35)',
  borderSuccessDark: 'rgba(30, 142, 62, 0.5)',
  borderDangerLight: 'rgba(217, 48, 37, 0.35)',
  borderDangerDark: 'rgba(217, 48, 37, 0.5)',
  borderInfoLight: 'rgba(26, 115, 232, 0.35)',
  borderInfoDark: 'rgba(26, 115, 232, 0.5)',
  borderWarningLight: 'rgba(243, 195, 52, 0.65)',
  borderWarningDark: 'rgba(243, 195, 52, 0.5)',
  borderBrandLight: 'rgba(252, 128, 25, 0.45)',
  borderBrandDark: 'rgba(252, 128, 25, 0.55)',
  focusHaloBrand: 'rgba(252, 128, 25, 0.2)',
  shadowSoftColor: 'rgba(40, 44, 63, 0.08)',
} as const;

export const typography = {
  fontFamily: '"Basis Grotesque Pro", system-ui, sans-serif',
  bodySize: '14px',
  bodyLineHeight: '1.4',
  headingWeight: 700,
  headingLetterSpacing: '-0.02em',
  numericBoldWeight: 800,
} as const;

export const radii = {
  default: '0px', // Marketing surfaces only
  md: '8px', // All UI components: cards, inputs, buttons, modals
  full: '9999px', // Chips, status badges, avatars
} as const;

/**
 * Soft shadows only for app screens.
 */
export const shadows = {
  soft: '0 1px 2px rgba(40, 44, 63, 0.08)',
} as const;

/**
 * Pop-art hard shadow reserved EXCLUSIVELY for the marketing landing page
 * hero CTA and feature cards — never use inside dense app screens.
 */
export const marketingShadows = {
  hard: '4px 4px 0 #282C3F',
} as const;

export const gradients = {
  offerBanner: 'linear-gradient(90deg, #FC8019 0%, #F3C334 100%)',
  categoryOverlay:
    'linear-gradient(180deg, rgba(18, 18, 18, 0) 20%, rgba(18, 18, 18, 0.86) 100%)',
} as const;

export const designTokens = {
  colors,
  gradients,
  typography,
  radii,
  shadows,
  marketingShadows,
} as const;

export type DesignTokens = typeof designTokens;
