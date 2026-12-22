# Engineering Portfolio

> Calm, editorial, content-first personal site.

Personal portfolio of **Benjamin Riezler** — built with **Astro 7** and
**TypeScript** strict. Hosted as a static site on GitHub Pages under
[`/portfolio`](https://benriez.github.io/portfolio/).

The portfolio intentionally avoids any UI framework. Static HTML carries
both an HR view and an Engineering view (CSS-driven visibility).

## Stack

- **Astro 7** (static output)
- **TypeScript 7** (strict)
- **pnpm 12** workspace
- **ESLint 9** flat config + **Prettier 3**
- **GSAP 3 + ScrollTrigger** (staged scroll experience, page-local chunk,
  progressive enhancement)
- **Vitest 5** (unit) and **Playwright 1.63** (E2E + axe-core)
- **Node 22 LTS** runtime (declared in `engines` and CI)
- **GitHub Pages** (`/portfolio` base path)
- **GitHub Pages** from the `gh-pages` branch, published by
  `scripts/publish-pages.sh` (no CI workflow)

## Architecture summary

Since December 2026 the home page is the released, self-contained page in
`src/release/portfolio.html` (served unchanged by `src/pages/index.html.ts`).
The Astro components, layout and typed content below belong to the earlier
version of the site; they are no longer rendered, and the unit tests still
cover the typed content.

| Concern         | Where                                                                 |
| --------------- | --------------------------------------------------------------------- |
| Layout shell    | `src/layouts/BaseLayout.astro`                                        |
| Page            | `src/pages/index.html.ts` → `src/release/portfolio.html`              |
| Components      | `src/components/*.astro`                                              |
| Content         | `src/data/{projects,experience,capabilities,tech-stack,education}.ts` |
| Shared types    | `src/types/content.ts`                                                |
| Design tokens   | `src/styles/tokens.css`                                               |
| Reset & globals | `src/styles/global.css`                                               |
| Print           | `src/styles/print.css`                                                |

The portfolio is intentionally flat: no dedicated BODI flagship
section, no client-side runtime for the BODI diagram, no controller.
BODI / agent-garden is documented as a regular Selected Work entry
with its `active-development` status preserved. See ADR 0003 for the
historical move away from a runtime visualization; the runtime
visualization itself has been retired entirely.

## Local setup

```sh
# Requires Node >= 22.12 (declared in package.json engines).
pnpm install
pnpm dev          # http://localhost:4321/portfolio (no trailing slash in dev)
```

If your system Node is older, `bash scripts/pnpm22.sh` wraps pnpm under
the Node 22 LTS provided by Homebrew.

## Commands

| Command                             | Purpose                                                     |
| ----------------------------------- | ----------------------------------------------------------- |
| `pnpm install`                      | Install dependencies                                        |
| `pnpm dev`                          | Dev server with HMR                                         |
| `pnpm build`                        | Static build to `dist/`                                     |
| `pnpm preview`                      | Serve the production bundle on `:4321`                      |
| `pnpm check`                        | Quality gate (lint + format:check + typecheck + unit tests) |
| `pnpm lint` / `pnpm lint:fix`       | ESLint                                                      |
| `pnpm format` / `pnpm format:check` | Prettier                                                    |
| `pnpm typecheck`                    | Astro check (TypeScript strict)                             |
| `pnpm test`                         | Vitest unit tests                                           |
| `pnpm test:e2e`                     | Playwright E2E tests (needs `pnpm preview` running)         |
| `pnpm verify:docs`                  | Validates documentation freshness                           |
| `pnpm verify:public-release`        | Public-safety audit (secrets, paths, placeholders)          |

## Testing

- **Unit** — content and manifest tests under `tests/unit/`, plus `visit-beacon.test.ts`, which runs the visit counter line of the released page with stubbed browser globals.
- **E2E** — Playwright runs the released page in four viewports (390, 768,
  1440 and 3840 × 2160): content, German/English, project pages, menu,
  tiles/list, keyboard, contact, horizontal overflow and the visit counter (one call per page load; Do Not Track and automated browsers send none). Start the site
  first with `pnpm preview` or `node scripts/static-server.mjs 4321 /portfolio`.
- **Accessibility** — `@axe-core/playwright` full rule set on the page, in
  English and with a project page open.
- **Production** — `tests/e2e/production-smoke.spec.ts` compares the live
  page byte for byte with the release (set `PLAYWRIGHT_PRODUCTION_URL`).
- **Motion** — `tests/e2e/motion.spec.ts` covers the star field, the comet
  cycle and reduced motion; `tests/e2e/sculpture.spec.ts` covers the 3D
  knot (WebGL, software fallback, materials, pause, full screen, touch).

## Accessibility

- Skip link, labelled section landmarks, focus-visible rings.
- Contrast-checked text tokens (≥ 4.5:1), WCAG 2.2 target sizes (≥ 24px),
  `prefers-reduced-motion` respected (no motion chunk is even loaded),
  external links marked.
- Scroll-staged content is never hidden from keyboard users: focus reveals
  it immediately; with JavaScript off or failing, everything is visible.
- Sticky-header-aware anchor navigation with active-section indication.
- Dual rendering of HR / Engineering views in static HTML; the mode is
  applied before first paint for `?mode=` deep links.
- The axe-core E2E gate runs the full default rule set (contrast included).

## Deployment

`master` holds the source. The home page is the released, self-contained
page in `src/release/portfolio.html`, written byte for byte to
`dist/index.html` by `src/pages/index.html.ts`. Publishing runs locally,
without GitHub Actions:

```
install → check → verify → build → byte compare → e2e → gh-pages → live smoke
```

`bash scripts/publish-pages.sh` runs all of it and pushes `dist/` to the
`gh-pages` branch, which GitHub Pages serves under `/portfolio`.

See `docs/deployment.md` for details.

## Source tree

```
.
├── astro.config.mjs
├── eslint.config.js
├── package.json
├── playwright.config.ts
├── tsconfig.json
├── vitest.config.ts
├── .editorconfig
├── .gitignore
├── .prettierrc.json
├── public/
│   ├── favicon.svg
│   └── robots.txt
├── docs/
│   ├── architecture.md
│   ├── development.md
│   ├── deployment.md
│   └── adr/
│       ├── 0001-astro-static-architecture.md
│       ├── 0002-bodi-runtime-isolation.md
│       └── 0003-bodi-static-architecture.md
├── scripts/
│   ├── verify-docs.sh
│   ├── check-public-release.sh
│   ├── publish-pages.sh
│   ├── static-server.mjs
│   └── pnpm22.sh
├── src/
│   ├── components/
│   ├── data/
│   ├── layouts/BaseLayout.astro
│   ├── pages/index.html.ts       # serves the released page
│   ├── release/portfolio.html    # the released page (byte for byte)
│   ├── styles/
│   └── types/
└── tests/
    ├── unit/
    └── e2e/
```

## License

The portfolio source code is MIT. The authored content (the German +
English dual-view copy in `src/data/*.ts`) is dual-licensed under
MIT + CC BY 4.0 so it can be reused with attribution.

## Related projects

- [Agent Garden](https://github.com/Benriez/agent-garden) — the canonical
  BODI runtime this portfolio describes.
- [UScreen](https://github.com/Benriez/uscreen) — the macOS extended-display
  project described in Selected Work.
- OpenDesign — the design reference used for editorial layout decisions.
