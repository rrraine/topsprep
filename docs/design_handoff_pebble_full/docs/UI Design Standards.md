# Pebble — UI/UX Design Standards & Guidelines

**Status:** Official · single source of truth for UI work
**Applies to:** every screen and component in `Pebble v4.dc.html` and anything built after it
**Derived from:** `Pebble v4.dc.html` (values below are the ones actually in use)

**Rule keywords**

- **MUST / MUST NOT**: mandatory. A PR or agent change that breaks it gets rejected.
- **SHOULD**: the default. Deviations need a reason in the PR.
- **MAY**: optional.

---

## 1. Design principles

1. **Calm and quiet.** Off-white surfaces, one dark ink color, green as the only brand accent. Red is reserved for errors, destructive actions and exam/weak signals.
2. **Reuse before you invent.** Use a token from this document. A new value is allowed only when no existing token fits, and it must be added here in the same change.
3. **Readable labels over symbols.** Write "65 min", "Rest", "Done", "Exam" instead of icon-only or symbol-only states.
4. **Pill-shaped and soft.** Interactive controls are fully rounded (`999px`). Containers use large radii (16–24px).
5. **Flat by default.** Separate elements with borders and surface steps, not shadows. Shadows are for floating layers only.
6. **Accessible by default.** 44px hit areas, visible focus, labelled controls, 4.5:1 text contrast.
7. **Show controls only when they apply.** Contextual controls such as "Go to today" are hidden when they would do nothing.

---

## 2. Color

### 2.1 Rules

- **MUST NOT** use pure white `#FFFFFF` anywhere.
- **MUST** use `#353535` as the standard black, including in shadows and scrims (`rgba(53,53,53,…)`). **MUST NOT** use `#000`.
- **MUST** use only the hex values in this section. Third-party brand marks (e.g. the Google logo) are the only exception.

### 2.2 Tokens

**Neutrals**

| Token           | HEX       | Usage                                                                                         |
| --------------- | --------- | --------------------------------------------------------------------------------------------- |
| `ink`           | `#353535` | Primary text, primary button fill, strong borders, focus border                               |
| `ink-hover`     | `#474747` | Hover state of `ink`-filled buttons                                                           |
| `text-muted`    | `#696969` | Secondary text, descriptions, captions, meta                                                  |
| `text-faint`    | `#A3A3A3` | Decorative glyphs (›), legend dots, "not started" dashes. **Not for text that must be read.** |
| `text-disabled` | `#BDBDBD` | Disabled or empty decorative states only                                                      |
| `surface`       | `#F9F9F7` | Page background, cards, inputs, dialogs                                                       |
| `surface-2`     | `#F3F3F1` | One step deeper: hover on surface cards, subtle fills                                         |
| `surface-3`     | `#EEEEEC` | Two steps deeper: icon tiles, neutral chips, hover on ghost buttons                           |
| `border`        | `#EAEAEA` | Default card, container and divider border                                                    |
| `border-strong` | `#DCDCDC` | Input-like and code/example borders, dashed empty states                                      |
| `divider-soft`  | `#F0F0F0` | Row separators inside tables and lists                                                        |

**Brand green**

| Token          | HEX       | Usage                                                                                             |
| -------------- | --------- | ------------------------------------------------------------------------------------------------- |
| `green-700`    | `#137A3C` | Green text, green buttons, link hover, positive status text                                       |
| `green-800`    | `#0F6531` | Hover on `green-700` buttons                                                                      |
| `green-500`    | `#6CC487` | Progress fills, "done" dots, charts                                                               |
| `green-300`    | `#A8D5B0` | "Building" level marker, secondary chart fill                                                     |
| `green-200`    | `#CDE8D2` | Green card border, selected day, icon accent fill                                                 |
| `green-100`    | `#DDF7E7` | Green chip background, green card hover                                                           |
| `green-50`     | `#EEF8F0` | Green card background, "Building" chip                                                            |
| `green-accent` | `#25D366` | Decorative only: the hourglass illustration, "Common goal" badge, domain color. **Not for text.** |

**Red (errors, destructive, exam, weak)**

| Token     | HEX       | Usage                                                                |
| --------- | --------- | -------------------------------------------------------------------- |
| `red-600` | `#D3253F` | Error text, destructive button fill, required/attention text         |
| `red-700` | `#B03A4D` | Hover on `red-600` buttons; text on red tints ("Weak", "Wrong")      |
| `red-300` | `#E0848F` | Exam-date ring, focus-topic link, outlined red badges                |
| `red-50`  | `#FDF0F2` | Red tint background (wrong answer, subproblem chip, red ghost hover) |

**Domain colors (charts and legends only)**

`sw #25D366` · `data #C98AD6` · `arch #7CC6D6` · `sec #E3B36A` · `biz #8EA3DF` · `comm #A8D5B0` · `mix #DCDCDC`

Domain colors are fills only (bars, rings, swatches). **MUST NOT** be used for text or reused as UI colors.

### 2.3 Status mapping (MUST)

| State                                     | Background | Text      |
| ----------------------------------------- | ---------- | --------- |
| Not started                               | `#EEEEEC`  | `#696969` |
| Weak (below `weakThreshold`, default 55%) | `#FDF0F2`  | `#B03A4D` |
| Building (threshold–74%)                  | `#EEF8F0`  | `#137A3C` |
| Strong (75%+) / Correct                   | `#DDF7E7`  | `#137A3C` |
| Wrong                                     | `#FDF0F2`  | `#B03A4D` |

**Measured contrast in light mode (WCAG)**

| Pair                                                | Ratio              | Result          |
| --------------------------------------------------- | ------------------ | --------------- |
| ink #353535 on surface #F9F9F7                      | 11.6:1             | Pass            |
| ink on green-50 #EEF8F0 / green-200 #CDE8D2         | 11.3 / 9.4:1       | Pass            |
| muted #696969 on surface #F9F9F7                    | 5.3:1              | Pass            |
| muted on surface-2 #F3F3F1                          | 5.0:1              | Pass            |
| muted on surface-3 #EEEEEC                          | 4.7:1              | Pass            |
| green-700 #137A3C on surface / green-50 / green-100 | 5.1 / 5.0 / 4.8:1  | Pass            |
| red-600 #D3253F on surface                          | 4.9:1              | Pass            |
| red-700 #B03A4D on red-50 #FDF0F2                   | 5.3:1              | Pass            |
| surface text on ink / green-700 / red-600 buttons   | 11.6 / 5.1 / 4.9:1 | Pass            |
| faint #A3A3A3 on surface                            | 2.4:1              | Decorative only |
| disabled #BDBDBD on surface                         | 1.8:1              | Decorative only |

- `muted` text passes on every neutral surface. **MUST NOT** lighten it, and **MUST NOT** fade text with opacity or `color-mix`.

### 2.4 Overlays

- Modal scrim: `rgba(var(--pb-shade),0.32)` (MUST).

### 2.5 Theme tokens & dark mode (MUST)

- Code **MUST** reference colors through `var(--pb-*)` tokens and **MUST NOT** use hex literals for any color in the tables above. The tokens are defined once in the `<helmet>` `:root` rule.
- Dark mode is turned on by `data-theme="dark"` on `<html>`. It's set from the Account → Dark mode toggle and saved in `localStorage` (`pebble-dark`).
- Every token flips together, so a token's role (surface, ink, accent) is the same in both themes. Primary buttons invert: a light ink fill with dark surface text.
- Icons are rebuilt per theme (`buildIcons(dark)`), because image data URIs can't read CSS variables.
- Image assets have dark variants that swap in automatically: `pebble-icon-light.svg` (off-white `#ECECEA`, never pure white), `welcome-dark.svg`, `studying-bro-dark.svg`. New illustrations **MUST** ship with a `-dark` variant.
- Not themed: domain chart colors, `#25D366`, and third-party brand marks.

| Token                                         | Light    | Dark    |
| --------------------------------------------- | -------- | ------- |
| `--pb-surface`                                | #F9F9F7  | #1B1B1A |
| `--pb-surface-2`                              | #F3F3F1  | #232322 |
| `--pb-surface-3`                              | #EEEEEC  | #2B2B2A |
| `--pb-border`                                 | #EAEAEA  | #333332 |
| `--pb-border-strong`                          | #DCDCDC  | #444443 |
| `--pb-divider`                                | #F0F0F0  | #2A2A29 |
| `--pb-ink`                                    | #353535  | #ECECEA |
| `--pb-ink-hover`                              | #474747  | #D4D4D2 |
| `--pb-muted`                                  | #696969  | #A6A6A4 |
| `--pb-faint`                                  | #A3A3A3  | #8A8A88 |
| `--pb-disabled`                               | #BDBDBD  | #5C5C5B |
| `--pb-green-700`                              | #137A3C  | #6CC487 |
| `--pb-green-800`                              | #0F6531  | #8AD3A0 |
| `--pb-green-500`                              | #6CC487  | #4DAE6C |
| `--pb-green-300`                              | #A8D5B0  | #3F7A52 |
| `--pb-green-200`                              | #CDE8D2  | #2F5A3D |
| `--pb-green-150`                              | #D3EEDB  | #2A4D35 |
| `--pb-green-100`                              | #DDF7E7  | #264430 |
| `--pb-green-50`                               | #EEF8F0  | #1F3327 |
| `--pb-red-600`                                | #D3253F  | #F0707F |
| `--pb-red-700`                                | #B03A4D  | #F59AA5 |
| `--pb-red-300`                                | #E0848F  | #A8505C |
| `--pb-red-50`                                 | #FDF0F2  | #3A2226 |
| `--pb-shade` (rgb triplet for shadows/scrims) | 53,53,53 | 6,6,6   |

Hover steps from CLAUDE.md apply in both themes through the same tokens (e.g. `surface → surface-2`, `green-50 → green-100`).

### 2.6 Dark mode palette

The dark palette is a remapping of the same tokens, not a separate color system. Surfaces get **lighter** as they step up (opposite of light mode's darkening), and accents get **lighter and less saturated** so they keep their contrast on dark grounds.

**Neutrals: usage in dark**

| Token                | Dark HEX | Role in dark                                                                        |
| -------------------- | -------- | ----------------------------------------------------------------------------------- |
| `--pb-surface`       | #1B1B1A  | Page background, cards, inputs, dialogs. Also the text color on ink-filled buttons. |
| `--pb-surface-2`     | #232322  | Hover on surface cards, subtle fills                                                |
| `--pb-surface-3`     | #2B2B2A  | Icon tiles, neutral chips, ghost-button hover                                       |
| `--pb-divider`       | #2A2A29  | Row separators in tables and lists                                                  |
| `--pb-border`        | #333332  | Default card and container border                                                   |
| `--pb-border-strong` | #444443  | Inputs, example/code blocks, dashed empty states                                    |
| `--pb-ink`           | #ECECEA  | Primary text, primary button fill, strong borders, focus ring                       |
| `--pb-ink-hover`     | #D4D4D2  | Hover on ink-filled buttons                                                         |
| `--pb-muted`         | #A6A6A4  | Secondary text and descriptions                                                     |
| `--pb-faint`         | #8A8A88  | Decorative glyphs only, never readable text                                         |
| `--pb-disabled`      | #5C5C5B  | Disabled and empty decorative states                                                |

**Green and red: usage in dark**

| Token            | Dark HEX | Role in dark                                                |
| ---------------- | -------- | ----------------------------------------------------------- |
| `--pb-green-700` | #6CC487  | Green text, green buttons (with `surface` text), link hover |
| `--pb-green-800` | #8AD3A0  | Hover on green buttons                                      |
| `--pb-green-500` | #4DAE6C  | Progress fills, done dots, charts                           |
| `--pb-green-300` | #3F7A52  | "Building" marker, secondary chart fill                     |
| `--pb-green-200` | #2F5A3D  | Green card border, selected day, icon accent fill           |
| `--pb-green-150` | #2A4D35  | Rare intermediate green tint                                |
| `--pb-green-100` | #264430  | Green chip background, green card hover                     |
| `--pb-green-50`  | #1F3327  | Green card background                                       |
| `--pb-red-600`   | #F0707F  | Error text, destructive button fill                         |
| `--pb-red-700`   | #F59AA5  | Hover on red buttons; text on red tints                     |
| `--pb-red-300`   | #A8505C  | Exam ring, outlined red badges                              |
| `--pb-red-50`    | #3A2226  | Red tint background                                         |

**Status mapping in dark (same tokens as §2.3)**

| State            | Background | Text    |
| ---------------- | ---------- | ------- |
| Not started      | #2B2B2A    | #A6A6A4 |
| Weak / Wrong     | #3A2226    | #F59AA5 |
| Building         | #1F3327    | #6CC487 |
| Strong / Correct | #264430    | #6CC487 |

**Component states in dark**

| Component        | Resting                                  | Hover                                      |
| ---------------- | ---------------------------------------- | ------------------------------------------ |
| Primary button   | bg #ECECEA, text #1B1B1A                 | bg #D4D4D2                                 |
| Secondary button | bg #1B1B1A, border #ECECEA, text #ECECEA | bg #2B2B2A                                 |
| Green button     | bg #6CC487, text #1B1B1A                 | bg #8AD3A0                                 |
| Danger button    | bg #F0707F, text #1B1B1A                 | bg #F59AA5                                 |
| Input            | bg #1B1B1A, border #333332               | Focus border #ECECEA, error border #F0707F |
| Surface card     | bg #1B1B1A, border #333332               | bg #232322, border #ECECEA                 |
| Green card       | bg #1F3327, border #2F5A3D               | bg #264430, border #ECECEA                 |

**Measured contrast (WCAG)**

| Pair                                                | Ratio                        |
| --------------------------------------------------- | ---------------------------- |
| ink #ECECEA on surface #1B1B1A                      | 14.6:1                       |
| muted #A6A6A4 on surface / surface-2 / surface-3    | 7.1 / 6.5 / 5.8:1            |
| green-700 #6CC487 on surface / green-50 / green-100 | 8.1 / 6.3 / 5.1:1            |
| red-600 #F0707F on surface                          | 6.0:1                        |
| red-700 #F59AA5 on red-50                           | 7.0:1                        |
| surface text on green / red buttons                 | 8.1 / 6.0:1                  |
| faint #8A8A88 on surface                            | 4.9:1, still decorative only |

**Dark mode rules**

- **MUST** reach every dark color through its `--pb-*` token. **MUST NOT** hard-code dark hex values or add `[data-theme="dark"]` overrides for single components.
- **MUST NOT** use pure white `#FFFFFF` for text or icons in dark mode. The lightest value is `#ECECEA`.
- **MUST NOT** use `#000`. The darkest surface is `#1B1B1A`, and shadows use `--pb-shade` (6,6,6).
- Elevation in dark comes from surface steps and borders. Shadows are nearly invisible on dark grounds, so never rely on them alone.
- Image assets **MUST** have a dark variant (see §2.5). The dark-mode CSS rule swaps it in, so the template keeps the light file path.
- Domain chart colors and the `#25D366` accent stay the same in both themes, and they are fills only.
- New tokens **MUST** be added to both the light and dark rules in `:root`, and to the tables in §2.5 and §2.6.

---

## 3. Typography

### 3.1 Families (MUST)

| Role                     | Stack                                          | Weights            |
| ------------------------ | ---------------------------------------------- | ------------------ |
| UI (everything)          | `'Inter', system-ui, sans-serif`               | 400, 500, 600, 700 |
| Wordmark ("pebble") only | `'Sour Gummy', 'Inter', system-ui, sans-serif` | 900                |
| Code                     | `ui-monospace, Menlo, Consolas, monospace`     | 400                |

- **MUST NOT** use Sour Gummy for anything except the wordmark.
- Form controls **MUST** inherit the font (`font-family: inherit`).

### 3.2 Type scale

| Token           | Size / weight  | Line height | Letter spacing | Usage                                               |
| --------------- | -------------- | ----------- | -------------- | --------------------------------------------------- |
| `display`       | 38px / 700     | 1.2         | -0.02em        | Sign-in / register titles                           |
| `page-title`    | 30px / 700     | 1.2         | -0.02em        | `h1` on app screens, auth hero panel                |
| `metric`        | 48px / 700     | 1           | -0.02em        | Hero numbers (score, days left)                     |
| `stat`          | 22px / 700     | 1.2         | -0.02em        | Card titles, large numbers, in-exam heading         |
| `section-title` | 17px / 700     | 1.3         | -0.01em        | `h2` card/section headings                          |
| `lead`          | 18px / 700     | 1.45        | -0.01em        | Question text, large card headings                  |
| `card-title`    | 15px / 700     | 1.3         | —              | `h3` inside settings or form sections, number tiles |
| `body-lg`       | 14px / 500     | 1.6         | —              | Primary button labels, emphasized body              |
| `body`          | 13px / 400–600 | 1.6         | —              | Default body, inputs, buttons                       |
| `small`         | 12px / 500–600 | 1.5         | —              | Field labels, meta, small buttons, errors           |
| `caption`       | 11px / 600     | 1.4         | —              | Chips, badges, legends                              |
| `micro`         | 10px / 600–700 | 1.3         | —              | Tiny badges ("Next", "Focus") only                  |

- Body text **MUST** be 12px or larger. 10–11px is only for chips and badges.
- Descriptions **MUST** use `text-muted` at 12–13px with line height 1.6 and `text-wrap: pretty`.
- Numeric tables and timers **SHOULD** use `font-variant-numeric: tabular-nums`.

---

## 4. Spacing & layout

### 4.1 Spacing scale (MUST)

`2 · 4 · 6 · 8 · 10 · 12 · 14 · 16 · 20 · 24 · 28 · 36 · 48` (px)

Off-scale values (1, 3, 5, 7, 9, 11, 18, 22px) **MUST NOT** be used for gap or padding.

- **Between form fields:** 20px (MUST).
- **Label → input:** 6px (MUST).
- **Inside button and chip groups:** 8px (SHOULD).
- **Between cards:** 16–20px (SHOULD).
- **Inside a card's content stack:** 14–16px (SHOULD).
- Lay out sibling groups with flex/grid and `gap` (MUST), not margins or whitespace.
- **Exception — auth column (login/register):** uses a 16px field gap instead of 20px, with
  reduced heading/divider/footer margins (`container-auth`, §4.3). Register's six fields otherwise
  push the form past common laptop viewport heights, forcing a scroll on a screen the design
  treats as a single, uninterrupted flow. The 48px input/button height (§6.2) is never reduced —
  only the whitespace around it.

### 4.2 Padding

| Element                | Padding                                                                          |
| ---------------------- | -------------------------------------------------------------------------------- |
| Card (standard)        | `20px 22px`                                                                      |
| Card (large / section) | `24px 26px`                                                                      |
| Dialog                 | `28px`                                                                           |
| Pill input             | `0 22px` (add room on the right for an inline icon button, e.g. `0 64px 0 22px`) |
| Button                 | `0 16px` (sm), `0 18px` (md), `0 22px` (lg)                                      |
| Chip                   | `4px 10px`                                                                       |
| Micro badge            | `2px 8px`                                                                        |

**Main content area (app shell)** (MUST)

| Edge         | Value |
| ------------ | ----- |
| Top          | 48px  |
| Right / left | 32px  |
| Bottom       | 64px  |

- Written as `padding: 48px 32px 64px` on the app shell's `<main>`.
- The header buttons (notifications, profile) are positioned `top: 40px`, so they line up with the page title. Profile sits at `right: 32px` and notifications at `right: 92px` (48px button + 12px gap).
- Their dropdowns open at `top: 98px` (button bottom + 10px), right-aligned to the button.
- Full-screen modes (exam, Zen, auth) use their own layouts and are excluded.

### 4.3 Containers

| Token              | Max width | Usage                                              |
| ------------------ | --------- | -------------------------------------------------- |
| `container-xl`     | 1280px    | App content area, centered inside the main padding |
| `container-lg`     | 820px     | Reading and exam column                            |
| `container-md`     | 720px     | Question text                                      |
| `container-form`   | 420px     | Settings forms                                     |
| `container-dialog` | 400px     | Confirmation dialogs                               |
| `container-auth`   | 380px     | Sign-in / register column                          |

### 4.4 Radii (MUST)

| Token         | Value   | Usage                                                                    |
| ------------- | ------- | ------------------------------------------------------------------------ |
| `radius-pill` | 999px   | Buttons, inputs, chips, avatars, dots                                    |
| `radius-xl`   | 24px    | Dialogs, hero/mode cards                                                 |
| `radius-icon` | 18px    | 56px icon tiles only                                                     |
| `radius-lg`   | 20–22px | Content cards (use 22px for dashboard cards, 20px for settings sections) |
| `radius-md`   | 16px    | Option rows, example blocks, list cards                                  |
| `radius-sm`   | 12px    | Icon buttons in toolbars, small tiles                                    |
| `radius-xs`   | 10px    | Small tiles and in-card controls                                         |
| `radius-2xs`  | 4px     | Bars and legend swatches                                                 |

### 4.5 Responsive

- **Breakpoint:** `640px` (MUST). Below it, layouts stack and popovers become bottom panels.
- Use fluid widths (`max-width`, `minmax(0,1fr)`, `flex: 1 1 <basis>`). **MUST NOT** fix the height of a box that holds text.
- Card rows **SHOULD** wrap with `flex: 1 1 300px; min-width: 0`.

---

## 5. Borders, shadows, elevation

### 5.1 Borders

| Use                   | Value                 |
| --------------------- | --------------------- |
| Default container     | `1px solid #EAEAEA`   |
| Input / example block | `1px solid #DCDCDC`   |
| Green card            | `1px solid #CDE8D2`   |
| Outlined button       | `1.5px solid #353535` |
| Error input           | `1px solid #D3253F`   |
| Empty state           | `1px dashed #DCDCDC`  |

### 5.2 Shadows (floating layers only)

| Token          | Value                             | Usage                   |
| -------------- | --------------------------------- | ----------------------- |
| `shadow-pop`   | `0 12px 32px rgba(53,53,53,0.08)` | Menus, popovers, toasts |
| `shadow-modal` | `0 24px 64px rgba(53,53,53,0.16)` | Dialogs over a scrim    |

Cards **MUST NOT** have shadows.

### 5.3 Z-index

`2–6` in-component layering · `20–21` sticky headers and bars · `50` scrim · `51` popover/dialog · `52` trigger above scrim · `70` toast

---

## 6. Components

### 6.1 Buttons (MUST)

| Variant             | Resting                                              | Hover                 |
| ------------------- | ---------------------------------------------------- | --------------------- |
| Primary             | bg `#353535`, text `#F9F9F7`, border `1.5px #353535` | bg + border `#474747` |
| Secondary (outline) | bg `#F9F9F7`, text `#353535`, border `1.5px #353535` | bg `#EEEEEC`          |
| Green               | bg `#137A3C`, text `#F9F9F7`                         | bg + border `#0F6531` |
| Danger              | bg `#D3253F`, text `#F9F9F7`                         | bg + border `#B03A4D` |
| Ghost               | transparent, no border                               | bg `#EEEEEC`          |
| Danger ghost        | transparent, text `#D3253F`                          | bg `#FDF0F2`          |

**Sizes**

| Size           | Height       | Font                       |
| -------------- | ------------ | -------------------------- |
| `lg`           | 48px         | 14px / 700                 |
| `md`           | 42px         | 13px / 700                 |
| `sm`           | 36px         | 12–13px / 600              |
| `xs`           | 34px         | 12px / 600                 |
| Icon (round)   | 48px or 44px | —                          |
| Icon (compact) | 30px         | — (with hit-area extender) |

- All buttons are `radius-pill` except toolbar tiles (`radius-sm`).
- Buttons smaller than 44px **MUST** include the hit-area extender: an absolutely positioned child of `max(100%, 44px)` × `max(100%, 44px)`, centered.
- Icon-only buttons **MUST** have both `aria-label` and `title`.
- Segmented pairs (Prev/Next) **MUST** use `999px 0 0 999px` and `0 999px 999px 0`, with a shared border.
- Focus: a global `:focus-visible` rule draws `2px solid var(--pb-ink)` with a 2px offset on buttons, links, `[role=button]`, `[role=tab]`, `[tabindex]` and `select`, and a 1px offset on inputs and textareas. **MUST NOT** override it.
- Disabled buttons **MUST** use the native `disabled` attribute and keep their normal colors. A global rule sets `opacity: .4` and `pointer-events: none`. **MUST NOT** swap in gray fills or set per-button opacity for disabled states.
- Toggles **MUST** be `<button role="switch" aria-checked aria-label>`.
- Busy state **MUST** set `aria-busy` and show the spinner (`pbspin` keyframes, `2px solid currentColor`).

### 6.2 Inputs (MUST)

- Height 48px, `radius-pill`, padding `0 22px`, 13px, bg `#F9F9F7`, text `#353535`.
- Border `1px solid #EAEAEA` → focus `#353535` → error `#D3253F`.
- **Focus wins over error** (MUST): a field with an active error border still switches to the ink
  focus border the moment it's focused/clicked into. The error only reasserts on blur if the field
  still fails validation. Never let the red border persist through focus.
- `outline: none` is allowed **only** because the focus border replaces it.
- Label above the field: 12px / 600, `#353535`, 6px gap, **14px left indent** so it lines up with the text inside the field.
- Error message under the field: 12px, `#D3253F`, 14px left indent, `role="alert"`; set `aria-invalid` on the input.
- Show validation errors on blur or submit, not while the user is still typing.
- Password fields have an inline 30px show/hide button, inset 9px from the right edge. The
  hidden-password glyph is a closed eyelid with three short lash marks below it (§7) — **MUST
  NOT** use a crossed-out/slashed eye.
- **Register's password hint:** the real-time requirements list (length, uppercase, lowercase,
  number — mirrors the backend's actual policy) sits in its own row after Confirm password,
  right-aligned, wrapping as needed. It replaces the single evolving "N more characters" hint text
  implied elsewhere, because that copy only tracks length and would under-report what the backend
  actually requires. **MUST NOT** interleave this list between the Password and Confirm password
  fields — it reads as a validation error when it's still neutral, and it was also where an
  earlier implementation wedged it in error.

### 6.3 Cards

| Type         | Background | Border    | Radius  |
| ------------ | ---------- | --------- | ------- |
| Surface card | `#F9F9F7`  | `#EAEAEA` | 20–24px |
| Green card   | `#EEF8F0`  | `#CDE8D2` | 22px    |

**Clickable cards (MUST)**

- Surface card hover: bg `#F9F9F7 → #F3F3F1`, border → `#353535`.
- Green card hover: bg `#EEF8F0 → #DDF7E7`, border → `#353535`.
- Transition: `background .2s, border-color .2s`.
- Add `role="button"`, `tabindex="0"`, an `aria-label`, and Enter/Space key handling.
- Disabled card: `opacity: 0.5`, `pointer-events: none`, and no hover change. Buttons inside a disabled card carry `data-dim-parent` so they are not dimmed twice.

### 6.4 Chips & badges

- `radius-pill`, padding `4px 10px`, 11px / 600, no border. Colors follow §2.3.
- Micro badges: `2px 8px`, 10px / 600–700.

### 6.5 Dialogs

- Scrim `rgba(53,53,53,0.32)` at z-index 50, centered, padding 24px.
- Panel: `max-width: 400px`, bg `#F9F9F7`, border `#EAEAEA`, radius 24px, padding 28px.
- **MUST** set `role="dialog"`, `aria-modal="true"`, `aria-labelledby` and `aria-describedby`. Escape and a scrim click close it. Focus goes into the dialog when it opens.
- Destructive confirmation: the safe action is primary green, the destructive action is danger.

### 6.6 Popovers

- Desktop: anchored to the trigger, `shadow-pop`, radius 20px, border `#EAEAEA`.
- Below 640px: switch to a bottom panel over a scrim.
- **SHOULD** stay open after a selection when the user is likely to choose again (e.g. the calendar).

### 6.7 Toasts

Bottom center, z-index 70, `shadow-pop`, enter animation `pbtoast`.

### 6.8 Primary action (MUST)

- Each screen has **one** ink-filled primary action. Everything else is outlined, grey or a link.
  - Dashboard: "Up next". Library: each section row's "Practice" (one ink button per row of the same kind, see §6.16). Practice setup: "Start practice". Review: Start Zen Mode. Progress: the Biggest gain play button.
- Exception: selected options in a **setup form** (Practice setup chips and grid cells, §6.17) use the ink fill, because they are choices the user commits to.
- Active tabs, toggles, selected page numbers and repeated labels (e.g. "Mock Exam" chips) **MUST NOT** use ink fills.
- Allowed small ink elements: hover states of outlined buttons, modal confirm buttons, the guided-tour "Next", and the single "You're here" / latest-value marker on a chart.

### 6.9 Tabs and toggles (MUST)

Pick by what the control does:

| Pattern              | Use when                                                                                                                                          | Spec                                                                                                                                                                                                                                                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **File tabs**        | Switching what a card shows (Week/Month, Weak areas/Study radar, Activity/Knowledge Map/Study Radar, By domain/Mock Exam scores, Library domains) | Tabs sit on the card's top edge with `margin-bottom:-1px`, radius `16px 16px 0 0`, gap 4px. Active: 44px tall, bg `surface`, bottom border = `surface`, 13px / 700. Inactive: 38px, bg `surface-2`, full border, 13px / 600, hover `surface-3`. The card's top-left radius is 0 (`0 22px 22px 22px`). Hide the tabs and restore full radius for new users. |
| **Underline tabs**   | Top-level page views (no longer used in the Library; it now uses Search + domain file tabs)                                                       | Full-width row, gap 32px, bottom border `border`. Label 15px / 700 with a 12px muted subline. Active: ink text + `2.5px` ink underline. Inactive: muted, hover underline `border-strong`. Count badge: 11px / 700 on `surface-3`.                                                                                                                          |
| **Segmented toggle** | Re-ordering or filtering the same list (Newest first / Oldest first)                                                                              | Bordered pill track (`1px border`, padding 3px, gap 2px). Active option: `surface-3` fill, ink text. Never ink-filled. Resets pagination to page 1.                                                                                                                                                                                                        |

- All tab lists use `role="tablist"` / `role="tab"` + `aria-selected`; segmented toggles use `role="group"` + `aria-pressed`.

### 6.10 Pagination (MUST)

- Below the list, separated by a `divider` top border with 16px padding.
- Left: range text "1–5 of 14" (12px, muted). Right: prev arrow · page numbers · next arrow, gap 6px.
- Arrows: 32px round, `1.5px border-strong`, hover border ink; disabled at the ends via the global disabled rule.
- Page numbers: 32px min-width pills. Current: `1.5px` ink outline, no fill, `aria-current="page"`. Others: transparent, hover `surface-3`.
- Hidden when there is only one page. Page size: 5 for session lists, 3 for short histories (Mock exam scores).

### 6.11 Timeline list (Recent sessions, Mock exam scores)

- Three-column grid: `84px` date column (right-aligned, 12px / 700, time underneath in muted) · `24px` rail · card.
- Rail: `1.5px border-strong` line; it starts at the first dot and ends at the last dot of the visible page. Dot: 14px, `border-strong` outline; the newest entry's dot is `green-500`.
- Card: surface card (§6.3, `radius-md`, padding `12px 14px`) with title 13px / 700, mode chip, meta line 11px muted, result on the right, chevron. Clickable: opens that session's results; the back button returns to the screen it came from ("Back to Progress" / "Back to Review").
- Naming: "Mock Session #N", "Zen Session #N", or the subsection name for targeted sessions.

### 6.12 Section rows

Used for study-plan lessons, Biggest gain and the Knowledge Map selection.

- Grid: `48px` number tile · title block · status chip · play button; gap 14px; padding `12px 14px`; `radius-md`.
- Number tile: 48px, radius 12px, `border`, domain code 10px / 700 in `green-700` above the section number 15px / 700.
- Title 14px / 700; subline 12px muted, single line with ellipsis ("M3 Systems & Security · up to +30 pts").
- Status chip: `surface-3` with ink text ("Not started", "20% mastery").
- The whole row is the click target (clickable-card rule). The play circle inside is decorative (`aria-hidden`) so it doesn't trigger twice. Lessons are marked done **only** by finishing the session — never by a manual check.

### 6.13 Chart pop-ups (MUST)

- Triggered by hover **and** keyboard focus; never by color alone.
- Panel: `surface` bg, `1px border-strong`, radius 12px, padding `10px 12px`, `width:max-content; white-space:nowrap`, shadow `0 6px 18px rgba(var(--pb-shade),0.08)`, `pointer-events:none`.
- Content order: label 12px / 700 → value 13–16px / 700 → change line 11px / 700 (`green-700` up, `red-700` down, muted for "First attempt") → optional hint 10px muted ("Click to view results").
- Flip to the inner side near chart edges (x < 30% or > 70%) so it never clips.
- Comparison pop-ups on a point (e.g. Study radar) use the same panel with a coloured border matching the direction of change.
- The highlighted point grows (14 → 18px) and gains a 2px ink ring; a dashed guide line drops to the axis.

### 6.14 Level meter

- 0–1000 bar split into five 200-pt levels with `green-50` dividers; fill `green-500`; the likely score range is a `green-700` band at 35% opacity.
- One "You're here · Level N" marker above the bar (ink pill + pointer).
- Each level segment is focusable and shows a pop-up (§6.13): "Level N", "lo–hi pts", and status: "Reached" / "You're here · N pts into this level" / "N pts to go".

### 6.15 Streak and completion marks

- Fire icon (orange/yellow flame) sits **left** of the streak number at the number's height; shown only when the streak > 0. Used for streaks only.
- Green check circle (22px, `green-500`, surface check) sits right of "x / x lessons done today" once all of today's lessons are done.
- Heatmap shading = share of that day's plan completed: 0% `surface-3` · 25% `green-200` · 50% `green-300` · 75% `green-500` · 100% `green-700`. Legend reads "0% … 100%".

---

### 6.16 Library — search, domain tabs & syllabus tree (MUST)

**Order:** header → search row → domain file tabs → panel. The Library has no Sections/Questions page tabs.

**Search row** (flex, gap 10px, wraps)

- Search input: follows §6.2, with a 46px left inset for an 18px search icon. A 32px clear (×) button appears only when there's text, and Esc also clears.
- Placeholder: "Search questions, sections or a number like 1.1.1-03".
- Type select on the right: a 48px pill, padding `0 42px 0 20px`, 13px / 600, with a custom 12px chevron.
- What search matches: question text, section names, subtopic names and question numbers. It isn't case-sensitive. A name match includes all the questions under it.
- Matched text is highlighted with `green-100` background, `green-700` text and a 3px radius.

**Auto-switching tabs**

- If the current domain has no matches, switch to the first domain that does and show the 12px muted status line "No matches in M1 · showing M4".
- If the current domain has matches, stay on it.
- If the user clicks a tab, clear the note.
- When the keyword is cleared, return to the domain the user was on before.

**Domain tabs** (file-tab construction, §6.9)

- Grid: 4 equal columns, gap 4px. Top radius 16px.
- Active tab: 104px tall, `surface` background, with its bottom border in the surface colour so it merges with the panel.
- Inactive tab: 96px tall, `surface-2` background → `surface-3` on hover.
- Contents:
  - Code with an 18px mastery ring and %.
  - Full domain name (13px, 2-line clamp).
  - One status line: "N sections", or while searching "N matches" (`green-100` pill, `green-700` text) or "No matches". A tab with no matches drops to 0.55 opacity and stays clickable.
- Switching tabs fades the content out for 150ms (opacity 0, translateY 4px) before swapping.

**Section row**

- Toggle grid: `36px | 1fr | 16px`. Number, then name (15px / 700) with "N questions · N subtopics", a 4px mastery bar (max 320px), and a rotating chevron.
- On the right, the **Practice** button: ink, 40px pill, play icon. It reads "Practice N" while a filter is on, and is disabled when the count is 0.

**Subtopic card**

- Inside the open section, indented 48px. Radius 16px, 1px border.
- Shows the number, name (14px / 700) and a 1-line description.
- On the right:
  - **Questions:** text button, 36px, with "N questions" and a chevron.
  - **Practice:** outlined pill, 36px, 1.5px ink border, play icon.

**Inline question list** (below the subtopic row, with a `divider` top border)

- Each row is a grid of `72px | 1fr | auto`: number, a 2-line preview, a type badge (§6.4) and the last result.
- The last result is a 7px dot: Correct `green-500`, Wrong `red-300`, Not tried `border-strong`.
- Clicking a row starts a session on that question.

**What's open**

- Without a keyword, only one section and one question list are open per domain, and this is remembered separately for each domain.
- With a keyword, every matching section and list opens automatically. The user can still collapse them, and the collapses reset when the keyword changes.
- The type filter alone only changes counts; it doesn't open anything automatically.

**Empty state**

- Title: "No questions match “q”" or "No questions of this type".
- Hint: "Try a different keyword, question number or question type."
- Outlined "Clear search" button, which resets both the keyword and the type.

**Hit areas:** the 36px Questions and Practice buttons in subtopic cards are a documented density exception to §9. They must keep at least 6px between targets.

### 6.17 Practice setup (MUST)

- Reached from any Practice button in §6.16.
  - From a section: all of its subtopics are pre-selected.
  - From a subtopic: only that subtopic is pre-selected; the section's other subtopics are listed unselected.
  - The Library's type filter becomes the starting type.
- Full page, max width 880px.
- **Header:** a 36px round back button (returns to the Library with its state intact), H1 "Practice setup", and the breadcrumb "M1 Software Development · 1.1 Software Fundamentals".
- **Settings card:** radius 22px, padding 26px. Groups are 30px apart; each has a 15px / 700 heading and its controls 12px below.

| Group               | Control                                                                                 | Rules                                                                                                                                                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Subtopics           | 44px pill chips with a check icon when selected, "1.1.1 Name · N"                       | Toggling a chip adds it to or removes it from the queue. At least one must stay selected; trying to remove the last shows "Keep at least one subtopic in the queue." (12px, `red-600`). Summary on the right: "N subtopics · N questions". |
| Question type       | 44px pill chips: All types · Multiple choice · Short answer · Descriptive · Performance | Several can be selected. Selecting any type turns off All, and selecting all four (or none) goes back to All. A type is disabled when the selected subtopics have none of it.                                                              |
| Number of questions | 5-column grid, 48px cells, radius 12px: 5 · 10 · 20 · 50 · All (N)                      | Options above the pool are disabled. Default is 10; if that's above the pool, "All (N)" is selected.                                                                                                                                       |
| Time limit          | `auto-fit minmax(88px,1fr)` grid: No limit · 5 · 10 · 20 · 30 · 60 min                  | Default is No limit. A time limit shows the Mock-style timer bar.                                                                                                                                                                          |
| Check answers       | 2 radio cards (radius 16px)                                                             | **After each question** (default): "See the answer and explanation right away, like Zen Mode." **At the end**: "Answer everything first, then review your results, like a Mock Exam." Selected card: ink border, `surface-2` background.   |

- **Option states**
  - Unselected: `surface` background, 1px `border` → `surface-2` with an ink border on hover.
  - Selected: ink fill with `surface` text → `ink-hover`.
  - Disabled: `faint` text, `not-allowed` cursor, no hover change.
- **Footer**
  - Sticky bar, 16px from the bottom: a pill with a 1px border, `surface` background and `shadow-pop`.
  - Left: the summary "N questions · No limit · Check after each".
  - Right: the ink **Start practice** button, disabled when the pool is 0.
- **Session payload:** `{ domain, subtopicIds[], types[], count, timeLimitMin, check }`.

### 6.18 Session results (MUST)

The same page is shown after finishing a Zen, targeted or Mock session, and when opening a **Recent sessions** card in Review. All three use one layout.

- **Background:** the dotted grid used on login and onboarding: `radial-gradient(rgba(var(--pb-shade),0.1) 1.2px, transparent 1.7px)`, 26px tile, offset 13px. The panel behind the content is transparent so the grid shows.
- **Header:** no progress tracker bar and no text zoom control.

**Hero card** (radius 24px, padding 28px, no wrapping)

- **Layout:** the score ring on the left, then a column on the right holding the title, chips and actions.
- **Score ring:** 112px, `green-500` conic fill showing got/max points.
- **Title:** "{Mode} Session #N complete", 22px / 700.
- **Chips:** "N correct" in `green-100` / `green-700`, and "N missed" in `red-50` / `red-700`.
- **Actions** (row, gap 16px):
  - One ink primary button:
    - "Review answers" if anything was missed. It opens the read-only view at the first missed question.
    - Otherwise "Next lesson".
    - Otherwise "Back to dashboard".
  - The underlined text link "Back to dashboard", hidden when the primary button already does that.
  - There is **no Retry**.

**This session card**

- One row per domain (M1–M4). Each row has a 36px code tile, the domain name, "Mastery a% → b%", and a change value: ↑ in `green-700`, ↓ in `red-700`.
- Domains with no questions in the session sit at the bottom in muted text (`surface-2` tile, muted name) with "Not in this session".
- Mock sessions add the estimated-score block (score, range, level meter, §6.14) above the rows.
- The card has no By domain bars, Today's plan, or study streak.

**Questions card**

- **Header:** H2 "Questions", plus on the right:
  - A segmented filter (§6.9): All · Correct · Wrong · Self-check, each with a count. A filter with 0 questions is disabled.
  - A sort select: Question order · Question type.
- **Rows:**
  - Each row is a clickable card (radius 14px) with a 36px number tile, question text with the domain and type underneath, and points.
  - Tile colours: correct `green-100`, wrong `red-50`, self-check `surface-3`.
  - Points read "x / y pts" for scored questions and "Self-check" for Descriptive and Performance.
  - Wrong rows expand underneath (48px indent, `divider` top border) into a 96px label column with three lines: **Your answer** (`red-700`), **Correct** (`green-700`) and **Why** (the first sentence of the explanation).
- **Pagination:** 5 per page, following §6.10. Changing the filter or sort goes back to page 1.
- There's no total row and no All/Missed file tabs.

**Read-only question view**

- Clicking a row (or Review answers) opens that question in the interface it came from: Zen, or the full Mock layout.
- Answers are shown checked and can't be edited: options, blanks and textareas are read-only, and Flag does nothing.
- Hidden: Check answer, tools, annotation, the Mock footer tools (Calculator, Compiler, UML), and Exit.
- The header chip reads "Read-only · Qn of N".
- Previous and Next follow the Questions list's current filter and sort order.
- **Back to results:**
  - Zen: a floating button at the bottom right.
  - Mock: the footer's finish button, relabelled.

**Opening past sessions**

- Recent sessions cards open this results page, not the old past-session page.
- In the prototype, answers are generated to match the session's recorded score. Real builds load the stored answers.

---

## 6A. Content structure & naming (MUST)

- Hierarchy: **Domain** (M1–M4) → **Section** (e.g. 1.1 Software Fundamentals; M1 has 7) → **Subtopic** (e.g. 1.1.1 Intro to Software Engineering; 2 per section) → **Question**.
- Numbering: section `1.1`, subtopic `1.1.1`, question `1.1.1-03` (two-digit, zero-padded).
- Question types (exact labels): Multiple choice · Short answer · Descriptive · Performance. The filter default is "All question types" (dropdown) / "All types" (chips).
- A **lesson** is a planned session in the study plan; a **Mock Exam** is the full test; a **session** is any completed run.
- Question types are only: Multiple choice, Short answer, Descriptive, Critical thinking.
- Session time is not tracked: **MUST NOT** show minutes, durations or time estimates.
- Exam UI: the flag button reads "Flag" / "Flagged".

## 7. Icons & imagery

- Product icons are 48×48 inline SVG. Stroke `#353535` with an accent fill of `#CDE8D2`, rendered with the rough-stroke filter.
- Icon tiles: 56×56, radius 18px, bg `#EEEEEC`, holding a 36px icon.
- UI glyphs (chevrons, close, eye) are 14–20px, 2px stroke, round caps and joins, `currentColor`.
  - Show/hide password: "shown" state is an open eye (lid outline + pupil circle). "Hidden" state
    is a closed eyelid curve with three short lash marks underneath — not a crossed-out eye.
- Theme toggle (sun/moon, auth screen and Settings): the icon shown is the mode a click switches
  **to**, not the current mode — a moon in light mode (click to go dark), a sun in dark mode
  (click to go light).
- Illustrations come from `assets/` (`studying-bro.svg`, `welcome.svg`). **MUST NOT** draw new illustrations in SVG; add proper assets instead.
- Decorative images use `alt=""`. The logo uses `alt="Pebble"`.

---

## 8. Interaction & motion

- Standard transition: `.2s` on `background` and `border-color` (MUST). Write it as `background .2s, border-color .2s`.
- Transforms (chevrons, toggles): `transform .2s ease`.
- Hover moves one step deeper (surface → surface-2 → surface-3, or a color to its `-hover`/`-700`/`-800` step). **MUST NOT** introduce new hover colors.
- Links: `#353535`, hover `#137A3C`, no underline.

---

## 9. Accessibility (MUST)

- Text contrast is at least 4.5:1. See the measured tables in §2.3 (light) and §2.6 (dark). `#A3A3A3` and `#BDBDBD` fail, so they are decorative only.
- Hit areas are at least 44×44px.
- Every interactive element is reachable by keyboard and shows a visible focus state.
- Every icon-only control has `aria-label`.
- Errors use `role="alert"` together with `aria-invalid`.
- State is never shown by color alone. Pair it with a label ("Weak", "Done", "Exam").
- Charts **MUST** expose a text summary: `role="img"` + `aria-label` on the SVG (e.g. the radar lists each domain's score and last attempt), and every interactive point/segment/cell has its own `aria-label`.
- Non-button click targets use `role="button"` + `tabindex="0"`. A global key handler turns Enter/Space into a click for any `[role=button]` that doesn't handle keys itself.
- `prefers-reduced-motion: reduce` disables all transitions and animations globally.

---

## 10. Inconsistency log

Resolved in `Pebble v4.dc.html`:

1. Red tints `#FBE9EB` and `#FBEDEF` merged into `#FDF0F2`.
2. Text on red tints is now `#B03A4D` everywhere.
3. Stray reds `#B91F36`, `#F3B9C2` and `#FF8A9B` mapped to `red-700` / `red-300`.
4. Shadows switched from `rgba(0,0,0,…)` to `rgba(53,53,53,…)`.
5. `h1` sizes reduced to 38 / 30px; the in-exam heading uses `stat` 22px.
6. `h2` sizes unified at 17px; the auth hero heading uses 30px.
7. Off-scale font sizes snapped: 9→10, 16→15/17, 19→18, 46/52→48px.
8. JetBrains Mono (never loaded) removed; one monospace stack remains.
9. Inter 800 removed from the font load and from the code.
10. Hero panel radius 28px → 24px.
11. Off-scale gaps (24 places) and paddings (16 places) snapped to the spacing scale.
12. Button heights 38→36px and 40→42px (17 buttons).
13. Outline button hovers unified to `#EEEEEC` (5 buttons).
14. Transition syntax unified to `background .2s, border-color .2s` (26 places).
15. Added a global `:focus-visible` ring and `cursor: not-allowed` for disabled buttons.
16. Toggles now have `role="switch"`, `aria-checked` and `aria-label`. Every other icon-only button already had a label.
17. Weak / Building / Strong in the Library and knowledge graph now follow `weakThreshold`; the legend updates with it.

18. Domain colors: `sec` → `#E3B36A` and `biz` → `#8EA3DF`, so they no longer look like text grays.
19. Disabled states unified: one global rule (`opacity .4`, `pointer-events: none`). Gray "not ready" fills on the Zen, Check answer and diagnostic primary buttons were removed, and per-button opacity and cursor values on the exam and calendar arrows were dropped.
20. Divider grays confirmed as intentional: `#F0F0F0` for rows inside tables and lists, `#EAEAEA` for everything else.

21. Muted text darkened #737373 → #696969 so it passes 4.5:1 on every neutral surface; dark faint #787877 → #8A8A88.
22. Focus ring extended to tabs, selects, inputs and textareas; reduced-motion rule added.
23. Ink fills limited to one primary action per screen (§6.8); active tabs/toggles/pages moved to grey or outline.
24. Mock data unified: Mock Sessions #1–#5 (Sep 20 – Oct 18) are the same on Review and Progress.

Open items: real session data and per-section sessions (every play currently starts the same targeted session); the Topic level is not yet shown in the UI. 19. Library: removed the Sections / Questions page tabs and replaced them with a search bar and type filter above the domain tabs. Search switches to the domain that has matches. 20. Library: the hierarchy is now Section → Subtopic → Question. Every section and subtopic has Practice, and subtopics have an inline question list. 21. Added the Practice setup page (§6.17). Selected setup options use the ink fill as a documented exception to §6.8. 22. Session results unified (§6.18): - Removed the Retry button, the By domain bars, Today's plan, the study streak, the total row and the All/Missed tabs. - Added Review answers, the why-it-was-wrong detail, filters with sorting, pagination and the read-only question view. - Recent sessions cards now open this same page.

Resolved in the Student app's auth screen implementation (`PebbleAuthScreen`, `PbInput`, `PbPasswordField`, `EyeIcon`/`EyeOffIcon`), found during a visual-fidelity pass against `screenshots/01-login.jpg`/`02-register.jpg` and `Pebble v4.dc.html`:

25. Theme toggle icon was inverted — light mode showed a sun (should show a moon, the mode a click switches to) and dark mode showed a moon. Fixed; rule added above.
26. Show/hide password icon used a crossed-out eye for both icons' states, mismatched which state paired with which icon, and used 1.5px stroke instead of the documented 2px (§7). Redrawn to the closed-eyelid-with-lashes glyph in `Pebble v4.dc.html`, corrected the open/closed pairing, and fixed the stroke weight.
27. A field's red error border never reverted on focus/click — once a field failed validation, the border stayed red even while actively being retyped into. Fixed: focus now always shows the ink focus border, error re-asserts only after blur if still invalid. Rule added to §6.2.
28. Register's password-requirements feedback was a 4-row checklist wedged between the Password and Confirm password fields, reading as a persistent validation error. Moved to its own row after Confirm password (right-aligned, wraps), compacted, and documented in §6.2 as the intentional alternative to the single-line hint implied elsewhere — the backend's policy needs more than a length check.
29. The register `Create account` button's top margin was inconsistent with the form's field gap (24px vs. the surrounding 20px), then separately tuned to 20px field gap / 28px to the button after compacting (#30) — see the auth-column exception in §4.1.
30. Register's six fields (plus brand-panel padding) pushed the form past common laptop viewport heights. Compacted the auth column's internal spacing (headings, dividers, footer links, field gap) without changing the 48px input/button height; documented as an exception in §4.1.
31. Brand panel's outer green container used `min-height: 440px` (the inner illustration's own height) instead of the prototype's `580px` on the panel itself.
