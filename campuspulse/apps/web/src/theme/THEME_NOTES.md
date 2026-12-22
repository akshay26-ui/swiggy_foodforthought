# CampusPulse Theme Notes — Swiggy Design System Tokens

## Single Source of Truth

All colors, typography, radii, and soft shadows live exclusively in [`tokens.ts`](./tokens.ts). Component, page, and stylesheet files **must not** contain raw hex color literals.

This rule is enforced automatically by:
1. ESLint (`no-restricted-syntax` in `eslint.config.mjs`) targeting `apps/web/src/**/*.{ts,tsx}` (excluding `src/theme/tokens.ts` and `*.test.*`).
2. Vitest guard test (`src/theme/no-hex-literals.test.ts`), which scans all `.ts`, `.tsx`, and `.css` files under `apps/web/src/`.

---

## Contrast Decision: Charcoal on Brand Orange

| Foreground | Background | WCAG 2.1 Ratio | Result (Normal Text ≥ 4.5:1) |
| --- | --- | --- | --- |
| Charcoal `#282C3F` | Brand Orange `#FC8019` | **5.41 : 1** | **PASS (AA)** |
| White `#FFFFFF` | Brand Orange `#FC8019` | **2.55 : 1** | **FAIL** |

**Rule:** Every filled brand-orange button (`accent.solid` / default `Button` solid variant) uses **charcoal text (`#282C3F`)**, never white text.

---

## Full Token Contrast Audit

| Pair | Ratio | Status |
| --- | --- | --- |
| Light foreground `#282C3F` on `#FFFFFF` | 13.80 : 1 | AAA |
| Light muted `#686B78` on `#FFFFFF` | 5.30 : 1 | AA |
| Dark foreground `#E9E9EB` on `#121212` | 15.45 : 1 | AAA |
| Dark muted `#93959F` on `#121212` | 6.28 : 1 | AA |
| Dark muted `#93959F` on `#1A1A1A` | 5.83 : 1 | AA |
| Charcoal `#282C3F` on offer yellow `#F3C334` | 8.32 : 1 | AAA |
| Semantic success `#1E8E3E` on `#FFFFFF` | 4.21 : 1 | Passes AA Large / UI (3:1); badges use darker `#136B2D` on tinted background |
| Semantic danger `#D93025` on `#FFFFFF` | 4.77 : 1 | AA |
| Semantic info `#1A73E8` on `#FFFFFF` | 4.51 : 1 | AA |
| Demo banner charcoal `#282C3F` on `#FFF4E5` (light) | 12.69 : 1 | AAA |
| Demo banner `#E9E9EB` on `#3A2A14` (dark) | 11.39 : 1 | AAA (note: `#282C3F` on `#3A2A14` is 1.00 : 1 and unreadable) |
| Role chip charcoal `#282C3F` on `#FFEAD5` (light) | 11.81 : 1 | AAA |

## Breakpoint Note

Chakra UI's `lg` breakpoint is set to `900px` in [`system.ts`](./system.ts) so global navigation switches cleanly between mobile (`< 900px` bottom navigation) and desktop (`≥ 900px` full top bar) using Chakra responsive props with no hand-written media queries.

---

## Chakra UI v3 Note

`@chakra-ui/react` v3 replaces v2's `extendTheme` with `createSystem(defaultConfig, defineConfig(...))`. All semantic tokens in [`system.ts`](./system.ts) map `_light` and `_dark` conditions directly to values from `tokens.ts`, allowing live light/dark switching via the `light` / `dark` class on `<html>` with zero page reload.

## Shadows Policy

Only the soft elevation shadow (`0 1px 2px rgba(40,44,63,0.08)`) is used across app screens. The pop-art hard shadow (`4px 4px 0 #282C3F`) is defined separately as `marketingShadows.hard` and applied exclusively to the `/landing` hero CTA and feature cards.

## Instamart Palette Contrast Note

| Pair | Ratio | Status |
| --- | --- | --- |
| White `#FFFFFF` on Instamart header `#0B2A4A` | 14.54 : 1 | AAA |
| White `#FFFFFF` on `#1F9D55` | 3.49 : 1 | FAIL (normal text) |
| White `#FFFFFF` on `#167A42` (`primaryAccessible`) | 5.39 : 1 | AA |

`#1F9D55` is kept as the Instamart accent/border token while button fills with white text use `#167A42` so every interactive button passes WCAG AA (≥ 4.5:1).
