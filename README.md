# Engineering Portfolio

> Calm, editorial, content-first personal site.

Personal portfolio of **Benjamin Riezler** — built with **Astro 7** and
**TypeScript** strict. Hosted as a static site on GitHub Pages under
[`/portfolio`](https://benriez.github.io/portfolio/).

The portfolio intentionally avoids any UI framework. The home page is one
self-contained HTML file in German and English.

## Stack

- **Astro 7** (static output)
- **TypeScript 5.9** (strict)
- **pnpm 12** workspace
- **ESLint 9** flat config + **Prettier 3**
- **GSAP 3 + ScrollTrigger** (only used by the earlier Astro version of the
  site)
- **Vitest 5** (unit) and **Playwright 1.63** (E2E + axe-core)
- **Node 22 LTS** runtime (declared in `engines`)
- **GitHub Pages** (`/portfolio` base path) from the `gh-pages` branch,
  published by `scripts/publish-pages.sh` (no CI workflow)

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

## Local setup

```sh
# Requires Node >= 22.12 (declared in package.json engines).
pnpm install
pnpm dev          # http://localhost:4321/portfolio (no trailing slash in dev)
```

If your system Node is older, `bash scripts/pnpm22.sh` runs the npm-installed
pnpm 12 binary and puts the Homebrew Node 22 first on the PATH only if that
Node is installed.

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
  knot (WebGL, software fallback, drag and keyboard, touch, no controls below
  it).

## Accessibility

- Skip link to the main content, labelled navigation, focus-visible rings.
- `prefers-reduced-motion` keeps the sky and the knot still.
- The axe-core E2E tests scan the page in German and English and with a
  project page open.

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

- [Agent Garden](https://github.com/Benriez/agent-garden) — the BODI
  runtime.
- [UScreen](https://github.com/Benriez/uscreen) — the macOS extended-display
  project described in Selected Work.
- OpenDesign — the design reference used for editorial layout decisions.
