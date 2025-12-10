# Expenses Portal UI/UX Guidelines

## Visual Identity
- **Palette:** Pair deep navy gradients with electric cyan/pink accents in dark mode. Mirror vibrancy in light mode using luminous pastel gradients, not flat whites. Share accent colors across modes for consistency.
- **Typography:** Use a clean geometric sans (Geist/Inter). Titles at 600 weight, metric numbers 500–600, helper text 400. Uppercase microcopy features wide tracking (0.3–0.4em).
- **Iconography:** Use thin-stroke icons (Lucide). Color icons to match context and keep size between 16–24px.

## Layout & Structure
- **Grid:** Constrain content to 7xl width with 24px gutters. Sections stack with 24px vertical rhythm. Dashboards use 4-column grids on XL, 2 columns on tablets, 1 column on mobile.
- **Panels:** All cards use the `GlassPanel` pattern—rounded-3xl corners, frosted gradients, variant-specific border/shadow tokens. Headers contain title, optional subtitle, and right-aligned actions.
- **Sticky Elements:** Keep desktop sidebar fixed (≈160px). Main content scrolls independently; ensure key widgets stay near the fold.

## Color & States
- **Status Colors:** Credit/positive chips use emerald/cyan; debit/warnings use rose/sunset. Ensure contrast via theme-aware text overrides (e.g., darker text on light-mode badges).
- **Interactions:** Hover states lighten borders and increase backdrop opacity; active buttons cast subtle shadows. Disabled elements drop to 40% opacity.

## Data Presentation
- **Tables:** Sticky headers with translucent backgrounds. Provide search, pagination, and sort controls. Use min-width wrappers and consistent divider styling.
- **Metrics:** Cards list label, formatted INR currency, and Credit/Debit trend chip with icon. Include helper text for projections.
- **Lists:** Limit dashboard lists to top 3–5 entries with "View all" navigation. Order projects by status priority then recency.

## Controls & Forms
- **Filters:** Use pill-style dropdowns with uppercase labels and default "All" option. Changing filters resets pagination to page 1.
- **Modals:** Overlay with 80% blurred backdrop, max width 2xl–3xl. Close button lives top-right. Forms adopt 2-column grids on desktop, stack on mobile.
- **Buttons:** Rounded-full pills for primary actions (solid gradient fill) and ghost styles for secondary (transparent with border). Consistent padding: px-4/py-2 for primary, px-3/py-1 for small pills.

## Motion & Micro-interactions
- Animate hover/active transitions over 150–200ms. Trend bars can animate width on mount (ease-out). Avoid looping animations that distract from data.

## Responsiveness
- **Breakpoints:** ≤640px stack everything; 641–1024px use 2 columns; ≥1024px restore sidebar + 3–4 columns.
- Tables gain horizontal scroll with sticky headers on small screens. Modals become full-screen sheets on mobile with close icon.

## Content & Copy
- Favor concise, action-focused language ("Add expense" vs. "Submit"). 
- Provide context subtitles ("Autocalculated every save") so users know how data updates.
- Alerts specify type and actionable detail. When data is empty, show friendly placeholders with CTA to add entries.

## Accessibility
- Maintain ≥4.5:1 contrast ratios; adjust text colors per theme. 
- Ensure keyboard traversal for all actionable elements; focus rings use high-contrast outlines.
- Provide ARIA labels for icon-only controls. Charts should have textual summaries for screen readers.

## Feedback & Validation
- Confirm saves/deletes with toasts or inline messages. Highlight invalid form fields with red border + helper text.
- Indicate active sorting (arrow direction) and filters (pill styles). Keep error states consistent across forms.

## Scalability & Reuse
- Centralize design tokens (colors, shadows, radii) via CSS variables to reuse across projects.
- Build new sections from core components (`GlassPanel`, `MetricRow`, `TableToolbar`, `StatusBadge`) to maintain coherence.
- For other products, reuse layout scaffolding (sidebar + main gradients) while swapping domain-specific content for fast onboarding.
