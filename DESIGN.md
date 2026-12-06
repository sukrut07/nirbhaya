---
version: alpha
name: Ataccama
description: "Light interface measured from ataccama.com: Poppins type, pink accents, tonal surfaces and pill-shaped controls."
colors:
  background: "#FFFFFF"
  surface: "#FFFFFF"
  on-surface: "#000000"
  on-background: "#000000"
  on-surface-variant: "#1A0C42"
  on-surface-muted: "#212529"
  on-surface-subtle: "#665D81"
  surface-container-low: "#F7F3FF"
  outline: "#1A0C421A"
  outline-variant: "#C6C6C6"
  primary: "#F655B5"
  on-primary: "#FFFFFF"
  secondary: "#6A2CF5"
  tertiary: "#CDB9FC"
  link: "#F10090"
typography:
  headline-display:
    fontFamily: Poppins
    fontSize: 56px
    fontWeight: 600
    lineHeight: 1.2
  headline-lg:
    fontFamily: Poppins
    fontSize: 44px
    fontWeight: 600
    lineHeight: 1.2
  headline-md:
    fontFamily: Poppins
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.2
  headline-sm:
    fontFamily: Poppins
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.2
  title-lg:
    fontFamily: Poppins
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.2
  body-md:
    fontFamily: Poppins
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Poppins
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
  caption:
    fontFamily: Poppins
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.6
  label-md:
    fontFamily: Poppins
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.5
rounded:
  sm: 24px
  md: 48px
  lg: 64px
  full: 9999px
spacing:
  base: 8px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  section: 120px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.lg}"
    padding: 0px 24px
    height: 48px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.lg}"
    padding: 0px 24px
    height: 48px
  input-field:
    backgroundColor: "{colors.background}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 0px 24px
  card:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-surface-muted}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    padding: 24px
  link:
    textColor: "{colors.link}"
---

# Ataccama Design System

## Overview

Ataccama describes itself as: “Rewind through the shifts in data quality, agentic data management, and governed context that shaped trusted AI in 2026, then fast-forward to what’s ahead in 2027.” The interface is light, built on **White (#FFFFFF)** with **Near Black (#000000)** text, and **Pink (#F655B5)** as the main accent.

Type is set in **Poppins**. Headlines run large; body text is 16px. The surface language is flat. Controls are pill-shaped.

Measured from [ataccama.com](https://www.ataccama.com/fwrd2026) on December 1, 2026 at 1440×900 and 390×844 from 318 rendered elements. Values are computed styles from the live page, not the original source files.

## Colors

The palette has 13 roles.

- **White (#FFFFFF):** Page background, seen 28 times. Token `background`.
- **Near Black (#000000):** Primary text and headings, seen 77 times. Token `on-surface`.
- **Deep Violet (#1A0C42):** Secondary text, seen 4 times. Token `on-surface-variant`.
- **Cool Graphite (#212529):** Muted text and metadata, seen 4 times. Token `on-surface-muted`.
- **Violet (#665D81):** Subtle text and placeholders, seen 3 times. Token `on-surface-subtle`.
- **Cool Snow (#F7F3FF):** Raised areas one step from the page, seen 1 time. Token `surface-container-low`, CSS `--bs-purple-10`.
- **Deep Violet 10% (#1A0C421A):** Borders and dividers, seen 11 times. Token `outline`.
- **Silver (#C6C6C6):** Secondary dividers, seen 2 times. Token `outline-variant`.
- **Pink (#F655B5):** Brand color in logos and imagery, seen 5 times. Token `primary`.
- **White (#FFFFFF):** Text and icons on primary. Token `on-primary`.
- **Vivid Violet (#6A2CF5):** Secondary buttons, seen 6 times. Token `secondary`, CSS `--bs-primary`.
- **Light Violet (#CDB9FC):** Accent on large areas, seen 28 times. Token `tertiary`.
- **Vivid Pink (#F10090):** Inline links, seen 1 time. Token `link`.

## Typography

**Poppins** carries the whole interface. Fallback stack: `Poppins, -apple-system, BlinkMacSystemFont, Segoe UI`.

- **headline-display:** Poppins 56px at weight 600, line height 1.2. Page title (h1).
- **headline-lg:** Poppins 44px at weight 600, line height 1.2. Section headings (h2).
- **headline-md:** Poppins 32px at weight 600, line height 1.2. Sub-section headings.
- **headline-sm:** Poppins 28px at weight 600, line height 1.2. Card and feature titles.
- **title-lg:** Poppins 24px at weight 600, line height 1.2. Small titles.
- **body-md:** Poppins 16px at weight 400, line height 1.5. Body text.
- **body-sm:** Poppins 14px at weight 400, line height 1.6. Secondary and small text.
- **caption:** Poppins 12px at weight 400, line height 1.6. Captions and fine print.
- **label-md:** Poppins 14px at weight 500, line height 1.5. Buttons, navigation and labels.

## Layout

Spacing follows a 8px grid: 97% of measured gaps and paddings are multiples of 8px.

- **Scale:** xs 4px, sm 8px, md 16px, lg 24px.
- **Sections:** 120px vertical padding between major sections.
- **Breakpoints:** 530px, 600px, 779.98px, 780px, 1199.98px, 1279.98px, 1280px, 1369.98px, 1750px, 1760px, 1920px.

## Elevation & Depth

The design is flat: no shadows were measured. Hierarchy comes from tonal surface steps (#F7F3FF) and #1A0C421A borders.

## Shapes

Interactive controls are pill-shaped. Measured radii, most used first:

- **full (9999px):** 92 elements.
- **sm (24px):** 88 elements.
- **lg (64px):** 16 elements.
- **md (48px):** 8 elements.

## Components

Measured from the rendered page. Token values reference the tokens above.

- **button-primary (“Register now”):** #F655B5 fill, #FFFFFF text, 14px/500, 64px radius, padding 0px 24px.
- **button-secondary (“Register now”):** #6A2CF5 fill, #FFFFFF text, 14px/500, 64px radius, padding 0px 24px.
- **input-field (“Enter your email”):** #FFFFFF fill, #000000 text, 14px/400, 48px radius, padding 0px 24px, border 1px solid #CCC9D5.
- **card:** #CDB9FC fill, #212529 text, 16px/400, 24px radius, padding 24px.
- **link:** transparent fill, #F10090 text, padding 0px.

## Do's and Don'ts

- Do use #FFFFFF for the page and lift surfaces in small steps: #F7F3FF.
- Do keep text in 4 levels: #000000, #1A0C42, #212529, #665D81.
- Do use #F655B5 as the brand accent: header, logo and key highlights.
- Do keep spacing on the 8px grid.
- Do make buttons and chips fully rounded (9999px); most other elements use 24px corners.
- Don't add drop shadows for depth; use tonal surfaces.
- Don't introduce new font families beyond Poppins.
- Don't use #F655B5 for large backgrounds or body text.
- Don't make interface transitions slower than 0.6s.

## Motion

Interface transitions are quick: 0.6s, 0.4s, 0.3s.

- **Easing:** `ease`, `ease-in-out`.
- **Reduced motion:** the page responds to `prefers-reduced-motion`.

Generated by [Sitepeel](https://sitepeel.dev/design-md/ataccama.com/fwrd2026/), the free DESIGN.md generator (engine 2026.10.29+f0c146f7cdfd).
