# Development

> **Earlier version.** Since December 2026 the home page is the self-contained
> file `src/release/portfolio.html`. The sections from "Source layout" through
> "Feature boundaries" describe the earlier Astro version of the site, which is
> no longer rendered. The other sections still apply.

Local development for the Engineering Portfolio.

## Prerequisites

| Tool    | Version     | Notes                                                 |
| ------- | ----------- | ----------------------------------------------------- |
| Node.js | `>=22.12.0` | LTS. The Astro engine requires Node 22.12.0 or newer. |
| pnpm    | `12.3.4`    | Pinned via the `packageManager` field.                |
| Git     | `>=2.40`    | Trivial; nothing exotic.                              |

> The engines field in `package.json` declares the supported Node range.
> Use Node 22 LTS; `package.json` pins `volta.node = "22.20.2"`.

## Local toolchain shim

If your system Node is older than 22 and you have Homebrew:

```sh
# Node 22 from Homebrew lives at /opt/homebrew/opt/node@22/bin
# scripts/pnpm22.sh wraps pnpm under that Node.
bash scripts/pnpm22.sh --version
# → 12.3.4
```

This wrapper is not required for local development. `scripts/publish-pages.sh`
uses it for every pnpm step; there is no CI workflow.

## Commands

All commands match `package.json` exactly.

```sh
pnpm install               # Install dependencies
pnpm dev                   # Local dev server (Vite + Astro HMR)
pnpm preview               # Serve the built bundle on :4321 (run pnpm build first)
pnpm build                 # Production build (static output to dist/)
pnpm check                 # Quality gate: lint + format:check + typecheck + tests
pnpm lint                  # ESLint only
pnpm lint:fix              # ESLint with --fix
pnpm format                # Prettier with --write
pnpm format:check          # Prettier with --check
pnpm typecheck             # Astro check (TypeScript strict)
pnpm test                  # Vitest run
pnpm test:watch            # Vitest watch mode
pnpm test:e2e              # Playwright end-to-end tests (needs a running pnpm preview)
pnpm test:e2e:install      # Installs Playwright browsers
pnpm verify:docs           # Validates documentation freshness
pnpm verify:public-release # Audits the public-release-safety invariants
```

## Source layout

```
src/
├── components/                 # Astro components (SiteHeader, Hero, etc.)
├── data/                       # Typed content modules (projects.ts, etc.)
├── layouts/
│   └── BaseLayout.astro        # Single layout shell
├── pages/
│   └── index.astro             # The single-page portfolio
├── scripts/                    # (reserved) tiny page-init scripts
├── styles/
│   ├── tokens.css              # Design tokens
│   ├── global.css              # Reset + global rules + mode visibility
│   └── print.css               # Print stylesheet
└── types/
    └── content.ts              # Portfolio domain types

tests/
├── unit/                       # Vitest tests (pure modules only)
└── e2e/                        # Playwright tests (built site)

scripts/                         # Repo-root maintenance scripts
docs/                            # Engineering documentation
public/                          # Static assets served as-is
```

## Styling conventions

- CSS custom properties live in `src/styles/tokens.css` and only there.
- Component-local CSS goes in the `<style>` block of each `.astro` file.
- Astro automatically scopes these styles per component.
- No CSS-in-JS, no Tailwind, no utility libraries.

## Typed content model

All structured content is centralized in `src/data/`. The shared types live
in `src/types/content.ts`. Each content file imports these types and exposes
a single named export — typed `DualCopy` fields are guaranteed to carry both
HR and Engineering variants.

## Mode rendering

The portfolio ships both modes in the static HTML. CSS in
`src/styles/global.css` enforces:

```css
[data-view="hr"] {
  display: none;
}
[data-view="engineering"] {
  display: none;
}
html[data-mode="hr"] [data-view="hr"] {
  display: revert;
}
html[data-mode="engineering"] [data-view="engineering"] {
  display: revert;
}
```

The default mode is set in `src/pages/index.astro`. A `?mode=` deep link
is applied to `<html>` by an inline script in the document `<head>`
(`src/layouts/BaseLayout.astro`), i.e. before first paint, so the
Engineering view never flashes the HR view first. `body[data-mode]` is
mirrored for the test contract. The mode toggle is a pair of
`aria-pressed` buttons with `data-set-mode="hr|engineering"`, handled in
`src/components/SiteHeader.astro`; the handler also keeps the section the
reader is in at the same screen position across the switch.

## Navigation shell

`SiteHeader.astro` publishes its rendered height as the `--header-h`
custom property. The page sections use it as `scroll-margin-top` so anchor
navigation never hides a section kicker under the sticky bar, and a
scroll listener sets `aria-current="true"` on the nav link of the section
currently in view. Both behaviours degrade gracefully without JavaScript.

## Scroll experience

`src/scripts/scroll-experience.ts` is the only place that touches GSAP /
ScrollTrigger (`initializeScrollExperience()` → `setupHero`,
`setupSectionReveals`, `setupProjectReveals`, `setupWorkingApproach`,
`setupScrollProgress`; it returns a cleanup). Do not add ScrollTrigger
setup inside components. Motion profiles differ for `≤ 620px` (shorter
distances and durations, no scrubbed cues) and respond to
`prefers-reduced-motion` at runtime via `gsap.matchMedia()`.

The `html[data-motion]` attribute is the state machine: `pending`
(head script, hero held by CSS) → `ready` (module staged everything) or
`off` (reduced motion, data saver, load failure, 2.5 s fallback). Base
CSS hides nothing, so the page is complete without JavaScript.

## Feature boundaries

There is **no dedicated BODI flagship section** on the page. BODI /
agent-garden is documented as a regular Selected Work project entry
alongside the other projects. No file knows about a BODI
visualization, runtime island, or case-study layout.

For the historical record of why the BODI runtime visualization was
retired entirely, see ADR 0003.

## Visit counter

The released page (`src/release/portfolio.html`) requests one image per
page load: `https://riezler-digital.de/brand/p/portfolio.gif?t=<timestamp>`.
A single line of the page script does this, and only when all four
conditions hold:

- the page is served over `https:`,
- the hostname is `benriez.github.io`,
- `navigator.doNotTrack` is not `'1'` (`null`, `'0'` and `'unspecified'`
  still count),
- `navigator.webdriver` is not truthy (`false` and an unset value both count).

`http:`, `127.0.0.1`, other hostnames, Do Not Track `'1'` and automated
browsers send no request.

Navigation inside the page (opening a project story, going back, switching
the language, hash changes) does not run the script again and counts
nothing. A reload runs it again and counts as a new visit. This reload rule
is provisional and not yet confirmed.

The counter sets no cookie. The page stores the chosen language in
`localStorage`, which is not used for counting.

Tests:

- `tests/unit/visit-beacon.test.ts` runs the counter line from
  `portfolio.html` with stubbed `location`, `navigator`, `Image` and `Date`.
  It checks each condition above and, for each one, a control case that
  must not fire.
- The `visit counter` block in `tests/e2e/portfolio.spec.ts` serves the
  released page under the public address and intercepts every request.
  Only the counter address is answered and recorded; `data:` and `blob:`
  pass, everything else is aborted. It checks one call per visit across
  in-page navigation, no call with Do Not Track or in an automated browser,
  and a second call after a reload.

Open point: the tests show that the call is made under the stated
conditions. They do not show that it arrives in the Control Center. Only a
real visit shows that.
