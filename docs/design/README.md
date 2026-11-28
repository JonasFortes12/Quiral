# Design docs

How the UI of Quiral is designed and where each decision lives.

| File | What it holds | Who reads it |
|---|---|---|
| `/PRODUCT.md` | Users, purpose, constraints, principles. Impeccable schema 1. | Impeccable (every command), people |
| `/DESIGN.md` | Visual system: tokens (frontmatter), colors, type, layout, components, do's and don'ts. Impeccable format. | Impeccable, people |
| `docs/design/live-analysis-concepts.html` | Live analysis view: Concept A (shipped) in three states, Concept B (rejected) for the record. | People (visual reference) |
| `docs/design/mock.html` | Static mock of every screen and state implemented in M1, drawn with the system. Open it in a browser. | People (visual reference) |
| `docs/design/README.md` | This file: screen inventory, implementation mapping, process for new features. | People |

`PRODUCT.md` and `DESIGN.md` are the source of truth. The mock illustrates them; if they disagree, fix the mock.

## Screen inventory (M1)

Every implemented route, the states it must design for, and the components it uses. A new state or screen gets a row here and a frame in the mock.

| Route | Screen | States | Components |
|---|---|---|---|
| `/login` | Sign in / create account | sign-in, sign-up, field hint, error (domain, credentials, exists, weak password, rate limit, generic), busy | text input, primary button, text link, system-error notice |
| `/profile` | Dominant hand (onboarding and edit) | empty, selected, saving, error, profile missing | option tiles, primary button (sticky), system-error notice |
| `/` | Home | student, preceptor, admin (role sections), loading | list rows, account block, text links |
| `/practices/[slug]` | Criteria | texts reviewed / provisional, not found | top bar, criterion card, tag, privacy line, primary button (sticky) |
| `/practices/[slug]/analyze` | Choose and analyze video | idle, loaded, preparing model, running (live skeleton + readings, hand not detected), cancelled, file error, quality gate, submitting, submit error | file picker, video preview, progress bar, caution notice, system-error notice, primary/secondary buttons (sticky) |
| `/analyses/[id]` | Results | within / low / high / no comparison per criterion, no value, preliminary reference, no reference, not found | info notice, caution notice, result card, band gauge, tag, primary button (sticky) |
| `/preceptor` | Preceptor mode | idle, analyzed (evaluable), quality gate, saving, saved, save error | same analyzer as students, primary button (sticky), info notice |
| `/admin` | Reference for current `pipeline_version` | with reference, criterion without reference, recomputing, error | stacked reference rows, primary button (sticky) |

`/dev/*` pages are exempt.

## Implementing the system

### 1. Tokens in `app/globals.css` (Tailwind 4)

Replace the template block (including the `prefers-color-scheme: dark` block and the `body { font-family: Arial … }` rule, which overrides any font) with:

```css
@import "tailwindcss";

@theme {
  --color-page: #F1F5F4;
  --color-surface: #FFFFFF;
  --color-ink: #15302D;
  --color-ink-muted: #4C625E;
  --color-line: #C8D5D2;
  --color-line-strong: #6F8783;
  --color-drape: #1D5C57;
  --color-drape-strong: #154743;
  --color-drape-tint: #D5E8E4;
  --color-vicryl: #6A3BA6;
  --color-vicryl-tint: #EEE7F7;
  --color-amber: #8A4F00;
  --color-amber-tint: #FBEFD8;
  --color-brick: #A1301C;
  --color-brick-tint: #FBE9E5;

  --text-display: 1.75rem;
  --text-display--line-height: 1.2;
  --text-display--letter-spacing: -0.01em;
  --text-headline: 1.3125rem;
  --text-headline--line-height: 1.25;
  --text-title: 1.125rem;
  --text-title--line-height: 1.3;
  --text-value: 2.125rem;
  --text-value--line-height: 1.05;

  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
}

@theme inline {
  --font-sans: var(--font-atkinson), system-ui, sans-serif;
}

body {
  background: var(--color-page);
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}
```

Body (16/1.5) and body small (14/1.45) map to Tailwind's `text-base` / `text-sm` with `leading-normal`; check that `text-sm`'s default line height is acceptable or set it explicitly.

### 2. Font in `app/layout.tsx`

Swap Geist for Atkinson Hyperlegible Next through `next/font/google` (self-hosted at build time, no runtime request to Google). The export name should be `Atkinson_Hyperlegible_Next`; confirm it resolves in Next 16.4 before committing. Expose it as `--font-atkinson` and drop `Geist_Mono` (no monospace in the system). License: SIL OFL 1.1.

Check on a real phone that tabular figures (`tnum`) work with the served subset: digits in the results must not jitter in width.

### 3. Components

Keep them small and in `components/ui/` (or `components/` while there are few): `Button`, `Notice` (`info | caution | system-error`), `Card`, `Tag`, `TopBar`, `ActionBar`, `PrivacyLine`, `OptionTiles`, `BandGauge`, `ResultCard`. Strings stay in `lib/strings.ts`; components receive text as props.

`BandGauge` needs per-metric domain and end labels. Put them next to the formatter in `lib/format.ts`, keyed by `metric` (practice-agnostic, decision D1): orientation `0–180` with "0° palma para baixo" / "180° palma para cima"; thumb–index distance `0 … max(1.2, P90, value) × 1.1` with "dedos juntos" / "afastados". The gauge is `aria-hidden`: the same numbers are always written as text in the card.

### 4. Copy changes the mock proposes

These are not in `lib/strings.ts` yet. Accept or reject each when implementing:

- Remove emoji from the UI (⚠️ ℹ️ ✓); icons are inline SVG.
- Back navigation moves to the top bar ("Início", "Critérios"); `common.back` stays for "not found" screens.
- `quality.retakeHint`: drop "acima" (the action is now the "Escolher outro vídeo" button). New string: "Escolher outro vídeo".
- `student.title`: split into a fixed title "Enviar vídeo" and the practice as subtitle.
- New: home section title for role links ("Preceptores"); preceptor confirmation after analysis ("Análise concluída. As duas mãos foram acompanhadas."); value unit suffix for the distance metric ("em palmas"); gauge "Você" and end labels.
- Criterion labels without the hand ("Orientação da mão"), with the hand rendered as a tag from `criteria.hand`. Today's placeholder labels may already include the hand; adjust the seed when the texts are reviewed.

## Notes against the spec

- **Results order (FR-44).** The mock keeps `criteria.position` order, as implemented. Highlighting the top 3 deviations is specified but not designed yet; design it before implementing.
- **Frozen reference (FR-47).** Not visible in the mock (the screen looks the same). The "reference recomputed since this analysis" notice will be a caution notice above the cards.
- **Dark mode.** The template code has `dark:` classes and a dark color scheme. DESIGN.md makes Phase 1 light only; remove them when applying the tokens.
- **Admin curation (FR-75–79), catalog cards (FR-14–17), history (FR-46–48).** Out of this mock. They should reuse list rows, cards, tags and notices from DESIGN.md.

## Process for new features

1. Shape the UX first (with Impeccable, `/impeccable shape`), reading `PRODUCT.md` and `DESIGN.md`.
2. Reuse existing components; add a new one only when no existing one fits, and document it under `## Components` in `DESIGN.md`.
3. Add the screen and its states to the inventory above and a frame to `mock.html` when the screen is new or changes layout.
4. New strings go to `lib/strings.ts`; new number formats to `lib/format.ts`.
5. Before merging UI: keyboard focus visible, contrast checked, status = icon + text, tested on a real phone (Android Chrome and, when possible, iOS Safari).

### Suggested Impeccable sequence for the current pass

1. Commit `PRODUCT.md` and `DESIGN.md` first, so every Impeccable command starts from them. `/impeccable init` updates an existing `PRODUCT.md` in place instead of rewriting it.
2. `/impeccable critique` on the current screens to get the gap list against DESIGN.md.
3. Apply tokens, font and components (sections 1–3 above), screen by screen.
4. `/impeccable polish`, `/impeccable harden` (error, empty and edge states) and `/impeccable audit` (accessibility, performance).
5. When the code matches, `/impeccable document` can regenerate `DESIGN.md` from the implementation; it asks whether to refresh, overwrite or merge an existing file. Choose merge, so the named rules and do's/don'ts written here are kept.
