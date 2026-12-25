---
name: ai-coo-ui-craft-gate
description: Enforce DESIGN.md Nusantara Ledger tokens, WCAG 2.2 AA Dark+Light contrast, keyboard/focus accessibility, mobile 44px touch targets, and zero-slop UI hygiene in apps/web.
---

# AI COO UI Craft Gate

Use this skill whenever creating or modifying any Next.js page, modal, drawer, chart, or UI primitive in `apps/web`.

## Mandatory UI & Accessibility Checks
1. **Dual-Theme Semantic Tokens (`DESIGN.md` & `globals.css`)**:
   - Use semantic utilities (`bg-canvas`, `bg-surface`, `bg-elevated`, `text-ink`, `text-ink-secondary`, `text-ink-muted`, `bg-accent`, `text-accent-fg`, `text-accent-text`, `border-line`, `border-line-control`, `text-success`, `text-danger`) so both Dark and Light themes maintain WCAG 2.2 AA contrast.
   - Never hardcode `.glass-panel`, ambient glow orbs, pulsing eyebrow pills, or decorative graph-paper grids.
2. **Semantics & Keyboard Access**:
   - Exactly one `<h1>` per page (never in topbar shell).
   - Never nest interactive elements (`<Link><Button>` -> use `<Link className={buttonVariants(...)}>`).
   - Never attach click handlers to `<div>` or `<tr>` without semantic `<button>` or keyboard support.
   - Use `Modal` and `Drawer` primitives for focus trapping, `aria-labelledby`, `Escape` dismissal, and focus restoration.
3. **Mobile & Print Craft**:
   - Use `h-dvh` for viewport shells, `min-h-[44px]` for mobile tap targets, and card-stack reflow below `md` for operational tables.
   - Mark navigation/shell chrome `print-hidden` and keep `.receipt-printable` crisp black-on-white for 58mm/80mm thermal printers.
4. **Honest States & Indonesian Copy**:
   - Render `ErrorState` on failed server fetches (never mask API errors as empty lists).
   - Zero em dashes (`—`), zero `localStorage` pretending to persist server state, and explicit `Data Contoh` labels on landing previews.

## Verification
Run `pnpm --filter @ai-coo/web typecheck`, `pnpm --filter @ai-coo/web lint`, `pnpm --filter @ai-coo/web test`, and `pnpm --filter @ai-coo/web build`.
