---
name: Quiral
description: Phone-first, explainable feedback on surgical hand technique. Surgical-drape green, Vicryl violet for "you", one hyperlegible typeface, flat surfaces.
colors:
  page: "#F1F5F4"
  surface: "#FFFFFF"
  ink: "#15302D"
  ink-muted: "#4C625E"
  line: "#C8D5D2"
  line-strong: "#6F8783"
  drape: "#1D5C57"
  drape-strong: "#154743"
  drape-tint: "#D5E8E4"
  vicryl: "#6A3BA6"
  vicryl-tint: "#EEE7F7"
  amber: "#8A4F00"
  amber-tint: "#FBEFD8"
  brick: "#A1301C"
  brick-tint: "#FBE9E5"
typography:
  display:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
  value:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 1.05
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  full: 9999px
spacing:
  "1": 4px
  "2": 8px
  "3": 12px
  "4": 16px
  "5": 20px
  "6": 24px
  "8": 32px
  "12": 48px
components:
  button-primary:
    backgroundColor: "{colors.drape}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: 52px
    padding: 0 20px
  button-primary-pressed:
    backgroundColor: "{colors.drape-strong}"
    textColor: "{colors.surface}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.drape}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: 52px
    padding: 0 20px
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: 16px
  notice-info:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px 14px
  notice-caution:
    backgroundColor: "{colors.amber-tint}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px 14px
  notice-system-error:
    backgroundColor: "{colors.brick-tint}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px 14px
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: 52px
    padding: 0 14px
  tag:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.full}"
    padding: 2px 10px
---

# Design System: Quiral

## Overview

**North Star: "A measuring instrument on the operating field."** The screen is a calm, flat surface the color of a surgical drape, and on it a precise reading: your value, the preceptors' band, and what to adjust. Nothing competes with that reading.

Quiral is used at a bench, on a phone propped or held over a synthetic skin pad, by students whose hands are busy and often gloved. The interface is read in glances, at arm's length, between attempts. So it is quiet, large and literal: one typeface chosen for legibility, one main action per screen, numbers big enough to read without picking the phone up.

The palette comes from the subject. Surgical drapes and scrubs are blue-green so the eye rests from the red of the field; that green is the base and the primary action color. The student is always drawn in **Vicryl violet**, the dye of the absorbable suture students handle in these practices: wherever "you" appear on a scale, it is violet. Deviation is shown in amber, a direction to adjust, never in red. Red-brown is reserved for system failures (network, file), so it is never confused with technique.

**Key Characteristics**

- The signature element is the **band gauge** (régua da faixa): the preceptors' P10–P90 band in drape tint on a labeled scale, the student's value as a violet mark. It makes every result explainable at a glance.
- Flat, tonal surfaces: page tint, white cards, hairline borders. No shadows, no gradients.
- One family, Atkinson Hyperlegible Next, from body to display. Hierarchy comes from size and weight, not from a second typeface.
- Status = icon + text + color, in that order of importance.
- A privacy line wherever a video is chosen or analyzed.
- Light theme only in Phase 1 (see Do's and Don'ts).

## Colors

The palette is cool and clinical, but warm enough in ink to avoid a hospital-form feel. Large areas are page tint and white; drape green carries actions and the reference; violet marks the student; amber marks deviation and caution.

### Primary

- **Drape** `#1D5C57`: primary buttons, links, the reference band's edges, "within" status, selected states. White text on it: 7.7:1.
- **Drape strong** `#154743`: pressed/hover state of primary.
- **Drape tint** `#D5E8E4`: the reference band fill, selected option background. Drape on tint: 6.1:1.

### Secondary

- **Vicryl** `#6A3BA6`: the student's value marker on every gauge, the focus ring. 7.5:1 on white.
- **Vicryl tint** `#EEE7F7`: background of the "Você" label on the gauge.

### Tertiary

- **Amber** `#8A4F00` on **Amber tint** `#FBEFD8` (5.8:1): "below/above the band" status, caution notices (preliminary reference, no reference, quality gate).
- **Brick** `#A1301C` on **Brick tint** `#FBE9E5` (6.1:1): system errors only (submit failed, file could not be read, save failed).

### Neutral

- **Page** `#F1F5F4`: app background.
- **Surface** `#FFFFFF`: cards, inputs, sticky action bar.
- **Ink** `#15302D`: text (14.1:1 on white, 12.8:1 on page).
- **Ink muted** `#4C625E`: secondary text, meta (6.5:1 on white).
- **Line** `#C8D5D2`: decorative borders between surfaces.
- **Line strong** `#6F8783`: borders that define a control (inputs, secondary button, gauge axis), 3.8:1 on white.

### Named Rules

- **Violet means you.** Vicryl is used only for the student's own value (and the focus ring). Never for decoration, links or headings.
- **No red for technique.** A value outside the band is amber with a direction (▼ below / ▲ above). Brick is only for things that broke.
- **Green is the reference, not praise.** "Within the band" uses drape because the band is drape; no celebratory green, no confetti.

## Typography

**Atkinson Hyperlegible Next** (Braille Institute, SIL OFL 1.1, Google Fonts, variable 200–800) for everything. It was designed so commonly confused characters stay distinct (I/l/1, 0/O, rn/m), which matters for decimal values read at arm's length. It sets wide, so large sizes are kept moderate: display tops out at 28 px. Numbers use tabular lining figures (`font-variant-numeric: tabular-nums`; verify the served subset keeps `tnum`).

No monospace, no second display face.

### Hierarchy

- **Display** 28/1.2, 700, −0.01em: screen title (one `h1` per screen).
- **Headline** 21/1.25, 700: section title (`h2`).
- **Title** 18/1.3, 600: card title (`h3`), criterion label.
- **Body** 16/1.5, 400: running text, instructions, explanations. Max ~65 characters per line (the 28rem column guarantees it).
- **Body small** 14/1.45, 400: meta, notices, captions, table values.
- **Label** 14/1.3, 600: buttons, field labels, status line. Sentence case.
- **Value** 34/1.05, 700, tabular: the student's measured value in a result card.

### Named Rules

- **Sentence case everywhere.** No all-caps labels, no tracked-out eyebrows above headings.
- **pt-BR numbers.** Decimal comma, unit attached as the formatter defines it (`38°`, `0,21`). Formatting lives in `lib/format.ts`, never inline.
- **Nothing under 14 px.**

## Layout

Single column, phone-first, left-aligned.

- **Column:** max width 28rem (`max-w-md`, as today), centered on wider screens, page padding 20 px.
- **Rhythm:** 4 px base. 8 between a label and its content, 12 between cards in a list, 32 between sections, 48 above the sticky bar's reserved space.
- **Top bar:** 56 px. Back control (chevron + destination name) on the left on every screen except home, login and onboarding. Replaces the bottom "Voltar ao início" link.
- **Sticky action bar:** on screens with one main action (criteria, analyze, quality gate, preceptor save), the action sits in a bar fixed to the bottom, white with a top hairline, padding `16px 20px max(16px, env(safe-area-inset-bottom))`. Content gets bottom padding equal to the bar's height so nothing hides behind it.
- **Density:** comfortable. Lists of 1–6 items; no pagination in M1.
- **Wide screens:** the column stays 28rem. The admin reference stays a stacked list, not a wide table.

## Elevation & Depth

Flat, tonal layering. Depth is expressed only by surface color: page tint (`#F1F5F4`) behind white surfaces with a 1 px `line` border. No shadows anywhere, including the sticky bar (it uses a top hairline). No blur, no glass.

### Named Rules

- **One level.** Surfaces never nest more than once (page → card). Inside a card, separate with spacing or a hairline, not another card.

## Shapes

- `rounded.lg` 16 px: cards, notices that contain an action, the video preview.
- `rounded.md` 12 px: buttons, inputs, simple notices, option tiles.
- `rounded.sm` 8 px: the gauge track and band.
- `rounded.full`: tags and the progress bar.
- Borders 1 px; focus ring 3 px Vicryl with 2 px offset.
- Icons: inline SVG, 20 px, 1.75 px stroke, round caps, `currentColor`. No emoji in the UI (replace the current ⚠️ ℹ️ ✓).

## Components

### Buttons

Calm, wide, unmistakable.

- **Primary:** drape fill, white label, 52 px tall, full width inside the column or the sticky bar. Pressed: drape strong. Disabled: page fill, 1 px line-strong border, ink-muted label (a borderless page fill vanishes on the white action bar), with a reason shown nearby when it is not obvious ("Escolha um vídeo para começar.").
- **Secondary:** white fill, 1 px line-strong border, drape label. Used for "Cancelar", "Tentar novamente", "Trocar vídeo".
- **Text link:** drape, underlined, min 48 px tall hit area. Used for back navigation alternatives and "Sair".
- Labels say what happens: "Analisar", "Salvar repetição na referência", "Fazer nova análise". No trailing arrows.
- Busy state: the label changes to the gerund string already in `lib/strings.ts` ("Salvando…"); the button keeps its width and is disabled.

### Chips

- **Tag:** page fill, ink-muted, 14 px, full radius. Used for "Texto provisório" and the hand ("Mão dominante" / "Mão não dominante") on criterion cards. Not interactive.

### Cards / Containers

- **Card:** white, 1 px line, 16 px radius, 16 px padding. Lists of cards stack with 12 px gaps.
- **Criterion card (criteria screen):** title (criterion label), hand tag, explanation in body. "Texto provisório" tag when `texts_reviewed` is false.
- **Notice:** icon + text, 12–14 px padding, 12 px radius. Three kinds: *info* (white, line border, drape icon) for the formative disclaimer and privacy; *caution* (amber tint, no border, amber icon) for preliminary reference, no reference and the quality gate; *system error* (brick tint, brick icon) for failures, always with a recovery action.
- **Privacy line:** a single body-small line with a phone icon: "O vídeo é analisado aqui e não sai do aparelho." Shown on the criteria screen and inside the analyzer.

### Inputs / Fields

- **Text input:** label above (label style), 52 px field, 1 px line-strong border, 12 px radius, hint below in body-small ink-muted, error below in brick with icon. Focus: Vicryl ring.
- **Option tiles (dominant hand):** two large tiles side by side (min 96 px tall), radio semantics, selected = drape-tint fill + 2 px drape border + check icon.
- **File picker (analyzer):** a dashed line-strong tile, 16 px radius, with a video icon, "Escolher vídeo" and the privacy line. After choosing, it becomes the video preview with a "Trocar vídeo" secondary button.

### Navigation

- Top bar with back control; no tab bar in M1 (few destinations). Home is the hub.
- Role areas (preceptor, admin) appear on home as plain list rows under their own section, only for those roles.
- Account block at the bottom of home: email, dominant hand, "Alterar mão dominante", "Sair".

### Band gauge (signature)

The visual proof of explainability. It never replaces the text values; it is `aria-hidden` and the same numbers appear as text beside it.

- **Track:** full card width, 12 px tall, page fill, 8 px radius, 1 px line-strong axis.
- **Band:** P10→P90, drape-tint fill with 2 px drape edges on both ends.
- **You:** a 3 px Vicryl vertical mark, 28 px tall, centered on the value, with a "Você" label (Vicryl text on Vicryl tint) above it. Clamped to the track; if the value is outside the domain, the mark sits at the edge with an outward chevron.
- **Scale ends:** labeled in body-small with meaning, not just numbers. Orientation: "0° palma para baixo" ↔ "180° palma para cima". Thumb–index distance: "0 dedos juntos" ↔ "afastados". Domain and end labels are per **metric** (practice-agnostic, decision D1), defined next to the formatter in `lib/format.ts`. Orientation domain is fixed 0–180; distance domain is `0 … max(1.2, P90, value) × 1.1`.
- **States:** no reference → track and "Você" only, no band. No value → band only, with the "Sem medição" text. Never animate the mark into place.

### Result card

Order, top to bottom:

1. Criterion label (title) with the hand ("Mão dominante" / "Mão não dominante") as a drape second line of the same `h3`.
2. Status line: icon + text, colored by status.
3. Value (value style) with the "seu valor" label.
4. Band gauge.
5. "Faixa dos preceptores (P10–P90): a – b" in body small.
6. Explanation (ink muted).
7. For low/high: feedback + "Dica:" tip in an amber-tint inset. For within: the within sentence.

### Analysis progress

Video preview on top (16:9 or the video's ratio, 16 px radius). Before the first frame: "Preparando a análise…" with an indeterminate bar (static under reduced motion).

While the analysis runs (live view, mock: `docs/design/live-analysis-concepts.html`, Concept A):

- **Stage:** the video grows to fill the space above the readings (min 180 px) and a canvas draws what the algorithm sees. Both hands in Vicryl: dominant solid lines and solid joints, non-dominant dashed lines (6/5) and hollow joints; every stroke has a white under-stroke so it reads on any video. The thumb tip–index tip segment is thicker. White, fully rounded pills (14 px bold Vicryl) show "D · 34°" / "ND · 131°" beside the wrist and the thumb–index distance above the segment. The last frame stays drawn after the run ends.
- **Readings card:** "Leitura do quadro. O resultado usa o vídeo inteiro." then a two-row table (D, ND): an empty orientation track (the band gauge track, no band) with the mark (dominant 3 px solid, non-dominant hollow), the angle, and the thumb–index distance. Anchors "0° baixo" / "180° cima" once under both tracks. A missing hand: dashed empty track and "não detectada", never a frozen value. Raw per-frame values; the mark jumps per frame, no transition. `aria-hidden`: the only announcement is the stable "Analisando o vídeo…".
- **Sticky bar:** 8 px determinate bar, "Quadro N de M" with the phone icon and "No aparelho" (the short privacy line, only while running), then "Cancelar".

## Do's and Don'ts

### Do:

- Show criterion, value, band and guidance together, every time.
- Use "mão dominante / não dominante" in every result and criterion label.
- Keep one primary action per screen, in the sticky bar when the screen scrolls.
- Put the privacy line next to every place a video is chosen or analyzed.
- Show "Referência preliminar" and "Referência indisponível" as caution notices above the results, not as footnotes.
- Pull every string from `lib/strings.ts` and every number through `lib/format.ts`.
- Keep the gauge and the text in sync: the gauge only visualizes values already written on screen.

### Don't:

- Don't show a score, percentage, ranking, stars or grade, and don't add up statuses.
- Don't use red, "erro", "incorreto" or "reprovado" for technique. Brick is for system failures only.
- Don't use Vicryl violet for anything other than the student's value and focus.
- Don't use emoji as icons, shadows, gradients, glassmorphism or decorative illustration.
- Don't use all-caps labels, eyebrows above headings, or monospace for numbers.
- Don't animate results in (counting numbers, sliding marks). Motion only answers an action (pressed button, expanding tip, progress).
- Don't keep the template dark mode: Phase 1 is light only. Remove the `prefers-color-scheme: dark` block and `dark:` classes until a dark theme is designed with its own contrast checks.
- Don't write feedback text in components. It comes from `criteria` templates.
