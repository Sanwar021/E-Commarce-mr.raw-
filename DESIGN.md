# Integrow Clothing

## Overview

**Product:** Integrow Clothing
**URL:** https://integrow.techportify.com/
**Surface type:** e-commerce
**Audience:** Consumers and shoppers
**Brand character:** Product-focused shopping experience with a rich, diverse color palette and 3 typefaces.

### Design Principles

- Trust signals first — credibility reduces friction more than clever copy.
- Clear path to action — one primary CTA per view, never stacked.
- Speed over polish — perceived performance is part of the design system.

## Colors

| Token | Value | Role |
|-------|-------|------|
| --bg | `#FFFFFF` | Background |
| --surface | `#FFF7F0` | Surface |
| --accent-ink-hover | `#8F1E18` | Accent |
| --accent | `#B3261E` | Accent |
| --brand-ink-hover | `#01668F` | Accent |
| --accent-ink-hover | `#B53716` | Accent |
| --brand-ink | `#0276A7` | Accent |
| --accent-ink | `#CF3F19` | Accent |
| --brand | `#028DC7` | Accent |
| --accent | `#FC4D1E` | Accent |
| --brand-light | `#5FB5DC` | Accent |
| --border-strong | `#D6D2CC` | Border |
| --border-strong | `#E6D3C3` | Border |
| --border | `#F0E4D9` | Border |
| color-1 | `#0A0A0A` | Text Primary |
| color-8 | `#0D6EFD` | Accent |
| color-12 | `#25D366` | Accent |

## Typography

**Font stack:** Montserrat, Inter, Times New Roman

| Level | Size | Usage |
|-------|------|-------|
| text-xs | 11px | Captions, metadata |
| text-sm | 16px | Labels, secondary text |
| text-base | 18px | Body text (default) |
| text-lg | 20px | Subheadings, emphasis |
| text-xl | 26px | Section headings |
| text-2xl | 48px | Section headings |
| text-3xl | 90px | Section headings |

**Weight scale:** 400 · 600
**Line heights:** 89.6px · 24px · 17.28px · 29.568px · 16.32px · 50.4px · 10.88px · 29.28px · 26.4px · 17.76px · 16.8px · 11.84px · 38.4px

## Spacing

**Base unit:** 4px

`space-1: 1px` · `space-2: 2px` · `space-3: 4px` · `space-4: 6px` · `space-5: 8px` · `space-6: 9px` · `space-7: 10px` · `space-8: 11px` · `space-9: 12px` · `space-10: 14px` · `space-11: 16px` · `space-12: 18px` · `space-13: 19px` · `space-14: 20px` · `space-15: 22px` · `space-16: 24px` · `space-17: 32px` · `space-18: 173px`

## Shapes

**Border radius:** `radius-full: 50%`

## Elevation

- **shadow-sm:** `rgba(37, 211, 102, 0.7) 0px 10px 24px -8px`
- **shadow-md:** `rgba(13, 110, 253, 0.7) 0px 10px 24px -8px`

## Motion

- **duration-fast:** `all`
- **duration-fast:** `none`
- **duration-base:** `opacity 0.2s`
- **duration-base:** `color 0.2s`
- **duration-base:** `transform 0.2s`
- **duration-base:** `background 0.3s, color 0.3s`
- **duration-base:** `transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)`
- **duration-slow:** `background-color 0.4s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.4s, color 0.4s, top 0.3s, box-shadow 0.4s`
- **duration-slow:** `opacity 0.4s`
- **duration-slow:** `color 0.45s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.45s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.45s cubic-bezier(0.22, 1, 0.36, 1)`
- **duration-slow:** `0.6s cubic-bezier(0.22, 1, 0.36, 1) both igPage`
- **duration-slow:** `opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.38s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.38s`
- **duration-slow:** `opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.25s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.25s`
- **duration-slow:** `opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.52s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.52s`
- **duration-slow:** `opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.66s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.66s`
- **duration-slow:** `opacity 0.9s`
- **duration-slow:** `opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1), visibility 1.1s`
- **duration-slow:** `transform 1.4s cubic-bezier(0.22, 1, 0.36, 1)`
- **duration-slow:** `2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite igScroll`
- **duration-slow:** `transform 7s linear`

## Components

- **Buttons:** 97 detected
- **Links:** 148 detected
- **Inputs:** 3 detected
- **Navigation:** 3 elements
- **Lists:** 6 detected
- **Forms:** 3 detected
- **Images:** 50 detected

## Do's and Don'ts

### Do

- Reference tokens by name, not raw values — agents and developers should use `color.text.primary`, not `#171717`.
- Define all interactive states: default, hover, focus-visible, active, disabled.
- Use the spacing scale for all padding, margin, and gap values.
- Write content in sentence case. Reserve ALL CAPS for acronyms only.
- Test every component at the smallest and largest breakpoint before shipping.

### Don't

- Do not introduce colors outside the extracted palette.
- Do not use arbitrary spacing values — stick to the scale.
- Do not mix border-radius values. Pin to the detected set (50%).
- Do not stack more than one primary CTA per viewport.
- Do not use red for non-error UI — reserve it for destructive actions and warnings.
- Do not ship components without defining hover, focus-visible, and disabled states.

## Writing Tone

Persuasive, benefit-driven, trustworthy. Active voice, urgency without pressure.

## Authoring Workflow

When creating or updating a component guideline for this system, follow this sequence:

1. **State the intent** — one sentence on what the component does and why it exists.
2. **Map tokens** — list every color, spacing, typography, and radius token the component uses. No raw values.
3. **Define anatomy** — break the component into named parts (container, label, icon, etc.) with their token assignments.
4. **Specify states** — document every state: default, hover, focus-visible, active, disabled, loading, error, empty.
5. **Describe interactions** — keyboard, pointer, and touch behavior, including edge cases (long content, overflow, truncation).
6. **Add accessibility criteria** — write testable pass/fail checks (e.g. "focus ring must be visible at 3:1 contrast").
7. **List anti-patterns** — concrete examples of misuse with a brief explanation of why each is wrong.
8. **Close with a QA checklist** — a mechanical list of verifiable items (see Definition of Done below).

## Required Output Structure

Every component guideline produced from this system must contain these sections, in order:

1. Overview — purpose, when to use, when not to use.
2. Tokens and foundations — all referenced tokens from the tables above.
3. Anatomy and variants — named parts, variant matrix, responsive behavior.
4. States and interactions — full state table, keyboard/pointer/touch behavior.
5. Accessibility — ARIA attributes, contrast requirements, focus management, screen reader behavior.
6. Content guidelines — copy length, tone, capitalisation, placeholder text rules.
7. Anti-patterns — explicit examples of what not to build, with reasoning.

## Component Requirements

Every component built against this system must:

- Reference only tokens defined in the tables above — no hardcoded hex, px, or font values.
- Define all interactive states: default, hover, focus-visible, active, disabled, loading, error.
- Specify responsive behavior at the smallest and largest supported breakpoint.
- Handle edge cases: empty state, overflow / truncation, maximum content length.
- Include keyboard navigation (Tab, Enter, Escape, Arrow keys where applicable).
- Document ARIA roles, labels, and live-region behavior where relevant.
- Include known page component density: - **Buttons:** 97 detected
- **Links:** 148 detected
- **Inputs:** 3 detected
- **Navigation:** 3 elements
- **Lists:** 6 detected
- **Forms:** 3 detected
- **Images:** 50 detected

## Definition of Done

A component is not complete until every item below is checked:

- Renders correctly in its default state (smoke test).
- All states documented and visually verified (hover, focus, disabled, loading, error, empty).
- All visual values use design tokens — zero hardcoded values.
- Keyboard navigation works without a pointer.
- No critical accessibility violations (contrast, ARIA, focus order).
- Tested at smallest and largest breakpoint.
- Anti-patterns section lists at least one concrete misuse example.
- Documentation covers purpose, usage, props/API, and limitations.
