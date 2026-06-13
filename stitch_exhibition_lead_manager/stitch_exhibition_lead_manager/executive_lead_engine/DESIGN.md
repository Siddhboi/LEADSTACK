---
name: Executive Lead Engine
colors:
  surface: '#fcf8fa'
  surface-dim: '#dcd9db'
  surface-bright: '#fcf8fa'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f3f5'
  surface-container: '#f0edef'
  surface-container-high: '#eae7e9'
  surface-container-highest: '#e4e2e4'
  on-surface: '#1b1b1d'
  on-surface-variant: '#45464d'
  inverse-surface: '#303032'
  inverse-on-surface: '#f3f0f2'
  outline: '#76777d'
  outline-variant: '#c6c6cd'
  surface-tint: '#565e74'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#131b2e'
  on-primary-container: '#7c839b'
  inverse-primary: '#bec6e0'
  secondary: '#0058be'
  on-secondary: '#ffffff'
  secondary-container: '#2170e4'
  on-secondary-container: '#fefcff'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#271901'
  on-tertiary-container: '#98805d'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dae2fd'
  primary-fixed-dim: '#bec6e0'
  on-primary-fixed: '#131b2e'
  on-primary-fixed-variant: '#3f465c'
  secondary-fixed: '#d8e2ff'
  secondary-fixed-dim: '#adc6ff'
  on-secondary-fixed: '#001a42'
  on-secondary-fixed-variant: '#004395'
  tertiary-fixed: '#fcdeb5'
  tertiary-fixed-dim: '#dec29a'
  on-tertiary-fixed: '#271901'
  on-tertiary-fixed-variant: '#574425'
  background: '#fcf8fa'
  on-background: '#1b1b1d'
  surface-variant: '#e4e2e4'
typography:
  display-lg:
    fontFamily: Manrope
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Manrope
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  title-sm:
    fontFamily: Manrope
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-md:
    fontFamily: Manrope
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Manrope
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-caps:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  data-table:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  container-margin: 32px
  gutter-table: 16px
  stack-compact: 8px
  stack-loose: 24px
  card-padding: 20px
---

## Brand & Style

The design system is engineered for a **high-end, professional lead management** environment. It targets enterprise-level power users who require efficiency without sacrificing aesthetic quality. The personality is authoritative yet approachable, emphasizing clarity, precision, and executive sophistication.

The chosen style is **Corporate Modern**, characterized by:
- **High-Density Logic:** Maximizing information on screen through tight vertical rhythms while maintaining "airiness" through generous horizontal gutters.
- **Subtle Depth:** Utilizing soft, layered shadows and tonal shifts rather than harsh borders to define containment.
- **Refined Minimalism:** A strict adherence to a limited palette where color is used exclusively for functional signaling (status) and primary actions.
- **Tactile Precision:** Sharp interactive states and microscopic details (like 1px dividers) that suggest a finely-tuned instrument.

## Colors

The palette is anchored by a deep **Navy Primary (#0F172A)**, evoking stability and enterprise trust. The canvas uses a slightly cool **Light Gray (#F8FAFC)** to reduce eye strain and provide a clean backdrop for pure white cards.

- **Primary:** Reserved for high-level navigation, primary buttons, and critical branding elements.
- **Secondary:** An "Action Blue" used for interactive text, links, and secondary indicators.
- **Status Tints:** Each status color (Success, Warning, Danger, Info) must be used as a pair: a high-contrast ink color on a low-opacity (8-10%) background tint for "soft" badges.
- **Neutral Gradients:** Text uses a tiered hierarchy of Slate grays to ensure that secondary information doesn't compete with primary data points.

## Typography

The system utilizes **Manrope** for its modern, geometric structure which provides a premium feel in headings and body copy. **Inter** is used as a utility typeface for data-heavy elements (tables, labels, and caps) due to its exceptional legibility at small sizes and superior numerical alignment.

- **Information Density:** Use `body-sm` for secondary metadata and `data-table` for primary row content.
- **Scale:** On mobile devices, `display-lg` scales down to 24px to prevent horizontal overflow in lead headers.
- **Contrast:** Always use `neutral_text_main` for names and titles, and `neutral_text_muted` for IDs, timestamps, and placeholder text.

## Layout & Spacing

This design system employs a **12-column Fixed Grid** (max-width 1440px) centered on the viewport. The layout relies on a strict 4px/8px baseline shift to maintain mathematical harmony.

- **High-Density Data:** Data tables use a 12px vertical padding per row to maximize visible records, while maintaining a 24px horizontal padding to ensure the "airy" enterprise feel.
- **Responsive Behavior:** 
    - **Desktop:** Sidebar is fixed (240px), content occupies the remaining span.
    - **Tablet:** Sidebar collapses to icons only; margins reduce to 20px.
    - **Mobile:** Single column flow; card components stack vertically; horizontal margins 16px.

## Elevation & Depth

The system avoids heavy borders, using **Tonal Layers** and **Ambient Shadows** to create a sense of hierarchy.

- **Level 0 (Canvas):** `#F8FAFC` - The base background.
- **Level 1 (Cards/Surface):** Pure `#FFFFFF` with a microscopic 1px border in `#E2E8F0` and a "soft glow" shadow: `0px 1px 3px rgba(0,0,0,0.02), 0px 4px 12px rgba(0,0,0,0.03)`.
- **Level 2 (Dropdowns/Modals):** Floating elements use a more pronounced shadow to indicate focus: `0px 10px 32px rgba(15, 23, 42, 0.08)`.
- **Depth Interaction:** On hover, table rows or cards should transition to a subtle `#F1F5F9` background rather than lifting via shadow, maintaining a flat, professional plane.

## Shapes

The shape language is "Softly Geometric." A standard `0.5rem` (8px) radius is applied to cards and primary containers to balance the rigidity of enterprise data.

- **Small Components:** Checkboxes and small status badges use a `4px` (0.25rem) radius for a sharper, more technical appearance.
- **Buttons:** Follow the primary `8px` radius for a consistent tactile feel.
- **Avatars:** Always circular to provide a visual break from the predominantly rectangular grid.

## Components

### Buttons
- **Primary:** Deep navy background, white text. No gradient. High-contrast hover state (slight lighten).
- **Ghost:** Transparent background with `#64748B` text. Used for tertiary actions like "Export" or "Cancel."

### Status Badges
- **Style:** Pill-shaped, using the `label-caps` typography. 
- **Visuals:** Background opacity at 10% of the status color, text at 100% opacity of the status color. No borders.

### Data Tables
- **Header:** Use `label-caps` with a subtle bottom divider. Background should be transparent or very light gray.
- **Rows:** 1px divider (`#F1F5F9`) between rows. No alternating row colors; use hover highlights instead.
- **Cells:** Vertical alignment should always be centered. Primary text (e.g., Lead Name) should be bold.

### Lead Cards (Metric Summaries)
- **Top Section:** High-level metrics (e.g., "Total Clients") should use `display-lg` for the number and `label-caps` for the title. 
- **Trend Indicators:** Small, inline icons (arrow up/down) with `body-sm` text indicating percentage change, colored by status (Success/Danger).

### Input Fields
- **Default State:** 1px border `#CBD5E1`, white background.
- **Focus State:** 1px border `primary_color_hex` with a 3px soft outer halo in 10% primary color.