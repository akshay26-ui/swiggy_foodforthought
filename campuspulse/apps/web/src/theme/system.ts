import {
  createSystem,
  defaultConfig,
  defineConfig,
  defineRecipe,
} from '@chakra-ui/react';
import {
  colors,
  gradients,
  marketingShadows,
  radii,
  shadows,
  typography,
} from './tokens';

const buttonRecipe = defineRecipe({
  base: {
    borderRadius: radii.md,
    fontWeight: 600,
    fontFamily: 'body',
  },
  variants: {
    variant: {
      /**
       * Default brand button: orange fill (#FC8019) with charcoal text (#282C3F).
       * Never white text on brand orange (see THEME_NOTES.md).
       */
      solid: {
        bg: 'accent.solid',
        color: 'fg.onBrand',
        _hover: {
          bg: 'accent.hover',
        },
        _active: {
          bg: 'accent.hover',
        },
      },
      outline: {
        borderRadius: radii.md,
      },
      ghost: {
        borderRadius: radii.md,
      },
      plain: {
        borderRadius: radii.md,
      },
    },
  },
  defaultVariants: {
    variant: 'solid',
  },
});

const badgeRecipe = defineRecipe({
  base: {
    borderRadius: radii.full,
    fontWeight: 600,
  },
});

const inputRecipe = defineRecipe({
  base: {
    borderRadius: radii.md,
  },
});

/**
 * CampusPulse Chakra UI v3 theme built exclusively from `tokens.ts`.
 * (Chakra UI v3 uses `createSystem` + `defineConfig` in place of v2's `extendTheme`.)
 * All semantic tokens define explicit `_light` and `_dark` values so switching
 * the `light` / `dark` class on `<html>` updates the entire app without reload.
 */
const config = defineConfig({
  theme: {
    breakpoints: {
      lg: '900px',
    },
    recipes: {
      button: buttonRecipe,
      badge: badgeRecipe,
      input: inputRecipe,
    },
    tokens: {
      fonts: {
        heading: { value: typography.fontFamily },
        body: { value: typography.fontFamily },
      },
      fontSizes: {
        body: { value: typography.bodySize },
      },
      lineHeights: {
        body: { value: typography.bodyLineHeight },
      },
      fontWeights: {
        heading: { value: String(typography.headingWeight) },
        metric: { value: String(typography.numericBoldWeight) },
      },
      letterSpacings: {
        heading: { value: typography.headingLetterSpacing },
      },
      radii: {
        none: { value: radii.default },
        md: { value: radii.md },
        lg: { value: radii.md },
        xl: { value: radii.md },
        full: { value: radii.full },
      },
      shadows: {
        soft: { value: shadows.soft },
        sm: { value: shadows.soft },
        md: { value: shadows.soft },
      },
      colors: {
        brand: {
          orange: { value: colors.brand.orange },
          orangeHover: { value: colors.brand.orangeHover },
          charcoal: { value: colors.brand.charcoal },
          offerYellow: { value: colors.brand.offerYellow },
        },
        // Compatibility ramps sourced strictly from tokens.ts
        pulse: {
          50: { value: colors.ramp.orange50 },
          100: { value: colors.ramp.orange100 },
          200: { value: colors.ramp.orange200 },
          300: { value: colors.ramp.orange300 },
          400: { value: colors.ramp.orange400 },
          500: { value: colors.ramp.orange500 },
          600: { value: colors.ramp.orange600 },
          700: { value: colors.ramp.orange700 },
          800: { value: colors.ramp.orange800 },
          900: { value: colors.ramp.orange900 },
          950: { value: colors.ramp.orange950 },
        },
        night: {
          50: { value: colors.ramp.charcoal50 },
          100: { value: colors.ramp.charcoal100 },
          200: { value: colors.ramp.charcoal200 },
          300: { value: colors.ramp.charcoal300 },
          400: { value: colors.ramp.charcoal400 },
          500: { value: colors.ramp.charcoal500 },
          600: { value: colors.ramp.charcoal600 },
          700: { value: colors.ramp.charcoal700 },
          800: { value: colors.ramp.charcoal800 },
          900: { value: colors.ramp.charcoal900 },
          950: { value: colors.ramp.charcoal950 },
        },
        semantic: {
          success: { value: colors.semantic.success },
          danger: { value: colors.semantic.danger },
          info: { value: colors.semantic.info },
          warning: { value: colors.semantic.warning },
        },
      },
    },
    semanticTokens: {
      colors: {
        'bg.canvas': {
          value: {
            base: colors.dark.background,
            _light: colors.light.background,
            _dark: colors.dark.background,
          },
        },
        'bg.surface': {
          value: {
            base: colors.dark.card,
            _light: colors.light.card,
            _dark: colors.dark.card,
          },
        },
        'bg.card': {
          value: {
            base: colors.dark.card,
            _light: colors.light.card,
            _dark: colors.dark.card,
          },
        },
        'bg.elevated': {
          value: {
            base: colors.dark.elevated,
            _light: colors.light.elevated,
            _dark: colors.dark.elevated,
          },
        },
        'border.subtle': {
          value: {
            base: colors.dark.border,
            _light: colors.light.border,
            _dark: colors.dark.border,
          },
        },
        'fg.default': {
          value: {
            base: colors.dark.foreground,
            _light: colors.light.foreground,
            _dark: colors.dark.foreground,
          },
        },
        'fg.muted': {
          value: {
            base: colors.dark.muted,
            _light: colors.light.muted,
            _dark: colors.dark.muted,
          },
        },
        'fg.subtle': {
          value: {
            base: colors.dark.muted,
            _light: colors.light.muted,
            _dark: colors.dark.muted,
          },
        },
        // Charcoal text (#282C3F) on brand orange (#FC8019) = 5.41:1 (WCAG AA)
        'fg.onBrand': {
          value: {
            base: colors.brand.charcoal,
            _light: colors.brand.charcoal,
            _dark: colors.brand.charcoal,
          },
        },
        'fg.link': {
          value: {
            base: colors.linkDark,
            _light: colors.linkLight,
            _dark: colors.linkDark,
          },
        },
        'accent.solid': {
          value: {
            base: colors.dark.accent,
            _light: colors.light.accent,
            _dark: colors.dark.accent,
          },
        },
        'accent.hover': {
          value: {
            base: colors.brand.orangeHover,
            _light: colors.brand.orangeHover,
            _dark: colors.brand.orangeHover,
          },
        },
        'accent.subtle': {
          value: {
            base: colors.brand.orangeSubtleDark,
            _light: colors.brand.orangeSubtleLight,
            _dark: colors.brand.orangeSubtleDark,
          },
        },
        'brand.border': {
          value: {
            base: colors.borderBrandDark,
            _light: colors.borderBrandLight,
            _dark: colors.borderBrandDark,
          },
        },
        'brand.offer': {
          value: {
            base: colors.brand.offerYellow,
            _light: colors.brand.offerYellow,
            _dark: colors.brand.offerYellow,
          },
        },
        'sim.bg': {
          value: {
            base: colors.brand.offerYellowTintDark,
            _light: colors.brand.offerYellowTintLight,
            _dark: colors.brand.offerYellowTintDark,
          },
        },
        'sim.border': {
          value: {
            base: colors.borderWarningDark,
            _light: colors.borderWarningLight,
            _dark: colors.borderWarningDark,
          },
        },
        'sim.fg': {
          value: {
            base: colors.semantic.warningFgDark,
            _light: colors.semantic.warningFgLight,
            _dark: colors.semantic.warningFgDark,
          },
        },
        'sim.badgeBorder': {
          value: {
            base: colors.dark.muted,
            _light: colors.light.muted,
            _dark: colors.dark.muted,
          },
        },
        'sim.badgeFg': {
          value: {
            base: colors.dark.muted,
            _light: colors.light.muted,
            _dark: colors.dark.muted,
          },
        },
        'pill.timeBg': {
          value: {
            base: colors.pill.timeBgDark,
            _light: colors.pill.timeBgLight,
            _dark: colors.pill.timeBgDark,
          },
        },
        'pill.priceBg': {
          value: {
            base: colors.brand.offerYellow,
            _light: colors.brand.offerYellow,
            _dark: colors.brand.offerYellow,
          },
        },
        'pill.priceFg': {
          value: {
            base: colors.brand.charcoal,
            _light: colors.brand.charcoal,
            _dark: colors.brand.charcoal,
          },
        },
        'rating.bg': {
          value: {
            base: colors.semantic.ratingBgLight,
            _light: colors.semantic.ratingBgLight,
            _dark: colors.semantic.ratingBgDark,
          },
        },
        'rating.fg': {
          value: {
            base: colors.semantic.white,
            _light: colors.semantic.white,
            _dark: colors.semantic.white,
          },
        },
        'fg.onMedia': {
          value: {
            base: colors.semantic.white,
            _light: colors.semantic.white,
            _dark: colors.semantic.white,
          },
        },
        'meal.placeholderBg': {
          value: {
            base: colors.dark.elevated,
            _light: colors.pill.timeBgLight,
            _dark: colors.dark.elevated,
          },
        },
        'status.success': { value: colors.semantic.success },
        'status.successBg': {
          value: {
            base: colors.semantic.successTintDark,
            _light: colors.semantic.successTintLight,
            _dark: colors.semantic.successTintDark,
          },
        },
        'status.successFg': {
          value: {
            base: colors.semantic.successFgDark,
            _light: colors.semantic.successFgLight,
            _dark: colors.semantic.successFgDark,
          },
        },
        'status.successBorder': {
          value: {
            base: colors.borderSuccessDark,
            _light: colors.borderSuccessLight,
            _dark: colors.borderSuccessDark,
          },
        },
        'status.danger': { value: colors.semantic.danger },
        'status.dangerBg': {
          value: {
            base: colors.semantic.dangerTintDark,
            _light: colors.semantic.dangerTintLight,
            _dark: colors.semantic.dangerTintDark,
          },
        },
        'status.dangerFg': {
          value: {
            base: colors.semantic.dangerFgDark,
            _light: colors.semantic.dangerFgLight,
            _dark: colors.semantic.dangerFgDark,
          },
        },
        'status.dangerBorder': {
          value: {
            base: colors.borderDangerDark,
            _light: colors.borderDangerLight,
            _dark: colors.borderDangerDark,
          },
        },
        'status.info': { value: colors.semantic.info },
        'status.infoBg': {
          value: {
            base: colors.semantic.infoTintDark,
            _light: colors.semantic.infoTintLight,
            _dark: colors.semantic.infoTintDark,
          },
        },
        'status.infoFg': {
          value: {
            base: colors.semantic.infoFgDark,
            _light: colors.semantic.infoFgLight,
            _dark: colors.semantic.infoFgDark,
          },
        },
        'status.infoBorder': {
          value: {
            base: colors.borderInfoDark,
            _light: colors.borderInfoLight,
            _dark: colors.borderInfoDark,
          },
        },
        'status.warning': { value: colors.semantic.warning },
        'status.warningBg': {
          value: {
            base: colors.semantic.warningTintDark,
            _light: colors.semantic.warningTintLight,
            _dark: colors.semantic.warningTintDark,
          },
        },
        'status.warningFg': {
          value: {
            base: colors.semantic.warningFgDark,
            _light: colors.semantic.warningFgLight,
            _dark: colors.semantic.warningFgDark,
          },
        },
        'status.warningBorder': {
          value: {
            base: colors.borderWarningDark,
            _light: colors.borderWarningLight,
            _dark: colors.borderWarningDark,
          },
        },
        'status.neutralBg': {
          value: {
            base: colors.dark.neutralBadgeBg,
            _light: colors.light.neutralBadgeBg,
            _dark: colors.dark.neutralBadgeBg,
          },
        },
        'status.neutralFg': {
          value: {
            base: colors.dark.neutralBadgeFg,
            _light: colors.light.neutralBadgeFg,
            _dark: colors.dark.neutralBadgeFg,
          },
        },
        'status.neutralBorder': {
          value: {
            base: colors.semantic.neutralBorderDark,
            _light: colors.semantic.neutralBorderLight,
            _dark: colors.semantic.neutralBorderDark,
          },
        },
        'banner.demoBg': {
          value: {
            base: colors.banner.demoBgDark,
            _light: colors.banner.demoBgLight,
            _dark: colors.banner.demoBgDark,
          },
        },
        'banner.demoBorder': {
          value: {
            base: colors.banner.demoBorderDark,
            _light: colors.banner.demoBorderLight,
            _dark: colors.banner.demoBorderDark,
          },
        },
        'chip.roleBg': {
          value: {
            base: colors.brand.orangeSubtleDark,
            _light: colors.brand.orangeTintLight,
            _dark: colors.brand.orangeSubtleDark,
          },
        },
        'chip.roleFg': {
          value: {
            base: colors.dark.foreground,
            _light: colors.brand.charcoal,
            _dark: colors.dark.foreground,
          },
        },
        'instamart.headerBg': {
          value: {
            base: colors.instamart.headerBg,
            _light: colors.instamart.headerBg,
            _dark: colors.instamart.headerBg,
          },
        },
        'instamart.headerFg': {
          value: {
            base: colors.instamart.headerFg,
            _light: colors.instamart.headerFg,
            _dark: colors.instamart.headerFg,
          },
        },
        'instamart.primary': {
          value: {
            base: colors.instamart.primaryAccessible,
            _light: colors.instamart.primaryAccessible,
            _dark: colors.instamart.primaryAccessible,
          },
        },
        'instamart.accent': {
          value: {
            base: colors.instamart.primary,
            _light: colors.instamart.primary,
            _dark: colors.instamart.primary,
          },
        },
        'instamart.primaryHover': {
          value: {
            base: colors.instamart.primaryHover,
            _light: colors.instamart.primaryHover,
            _dark: colors.instamart.primaryHover,
          },
        },
        'instamart.border': {
          value: {
            base: colors.instamart.borderDark,
            _light: colors.instamart.borderLight,
            _dark: colors.instamart.borderDark,
          },
        },
        'focus.ring': {
          value: {
            base: colors.focusRingDark,
            _light: colors.focusRingLight,
            _dark: colors.focusRingDark,
          },
        },
      },
    },
  },
  globalCss: {
    'html, body': {
      backgroundColor: 'bg.canvas',
      color: 'fg.default',
      fontFamily: typography.fontFamily,
      fontSize: typography.bodySize,
      lineHeight: typography.bodyLineHeight,
      minHeight: '100vh',
      overflowX: 'clip',
    },
    ':root': {
      '--cp-progress-track': colors.progressTrackLight,
      '--cp-progress-fill': colors.brand.orange,
      '--cp-progress-fill-unlocked': colors.semantic.success,
      '--cp-count-pop': colors.brand.orange,
      '--cp-count-pop-peak': colors.brand.offerYellow,
      '--cp-icon-cutout': colors.light.background,
      '--cp-offer-gradient': gradients.offerBanner,
      '--cp-category-overlay': gradients.categoryOverlay,
      '--cp-cat-thali': colors.category.thaliBg,
      '--cp-cat-dosa': colors.category.dosaBg,
      '--cp-cat-biryani': colors.category.biryaniBg,
      '--cp-cat-default': colors.category.defaultBg,
      '--cp-shadow-hard': marketingShadows.hard,
      '--cp-instamart-primary': colors.instamart.primary,
      '--cp-instamart-header': colors.instamart.headerBg,
    },
    '.cp-theme-instamart': {
      '--cp-progress-fill': colors.instamart.primary,
      '--chakra-colors-focus-ring': colors.instamart.primary,
    },
    '.dark': {
      '--cp-progress-track': colors.progressTrackDark,
      '--cp-icon-cutout': colors.dark.background,
    },
    'h1, h2, h3, h4, h5, h6': {
      fontWeight: typography.headingWeight,
      letterSpacing: typography.headingLetterSpacing,
    },
    '.cp-numeric-bold': {
      fontWeight: typography.numericBoldWeight,
      fontVariantNumeric: 'tabular-nums',
    },
    ':where(a, button, input, select, textarea, summary, [role="tab"], [role="checkbox"], [tabindex]:not([tabindex="-1"])):focus-visible':
      {
        outline: '2px solid',
        outlineColor: 'focus.ring',
        outlineOffset: '2px',
      },
    '.cp-skip-link': {
      position: 'fixed',
      top: '-100px',
      left: '12px',
      zIndex: 9999,
      padding: '10px 14px',
      backgroundColor: 'accent.solid',
      color: 'fg.onBrand',
      borderRadius: radii.md,
      fontSize: typography.bodySize,
      fontWeight: 700,
      textDecoration: 'none',
      boxShadow: shadows.soft,
    },
    '.cp-skip-link:focus-visible': {
      top: '12px',
      outline: '2px solid',
      outlineColor: 'fg.default',
      outlineOffset: '2px',
    },
    'button, a[href], select, input': {
      '@media (pointer: coarse)': {
        minHeight: '36px',
      },
    },
  },
});

export const campusPulseSystem = createSystem(defaultConfig, config);
