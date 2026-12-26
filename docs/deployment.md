# Deployment

The portfolio is published to GitHub Pages at
[`https://benriez.github.io/portfolio/`](https://benriez.github.io/portfolio/)
from [Benriez/portfolio](https://github.com/Benriez/portfolio). Since
December 2026 no GitHub Actions workflow is involved: everything is
checked and built locally, and Pages serves a build branch.

## What is published

The home page is the released portfolio in `src/release/portfolio.html`, a
self-contained HTML file (fonts, graphics, 3D code and both languages are
embedded). The static endpoint `src/pages/index.html.ts` writes it to
`dist/index.html` byte for byte; Astro neither processes nor minifies it.
`public/favicon.svg` and `public/robots.txt` are copied alongside.

To publish a new version of the page, replace `src/release/portfolio.html`,
commit it to `master` and run the publish script. `.prettierignore` keeps
Prettier away from that file so it stays byte-identical.

## GitHub Pages source

Pages is configured as **Deploy from a branch**: branch `gh-pages`, folder
`/` (`build_type: "legacy"`). `gh-pages` holds only the contents of
`dist/` plus an empty `.nojekyll`, one commit per publish, each naming the
`master` commit it was built from.

## Branches

- `master`: the source. Push it before publishing.
- `gh-pages`: the built site, written only by `scripts/publish-pages.sh`.

## Publishing

```sh
git push origin master
bash scripts/publish-pages.sh
```

The script stops at the first failure. It:

1. checks that `master` is clean and identical to `origin/master`;
2. runs `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm verify:docs`
   and `pnpm verify:public-release`;
3. builds `dist/` and compares `dist/index.html` byte for byte with
   `src/release/portfolio.html`;
4. runs the Playwright suite (four viewports, axe-core) against
   `node scripts/static-server.mjs 4321 /portfolio`
   (`SKIP_E2E=1` skips this step);
5. clones `gh-pages` into a temporary directory, replaces its content with
   `dist/`, commits and pushes (fast-forward only, never `--force`);
6. waits until the Pages build for that commit is `built`, waits for the
   CDN to serve the new bytes and runs
   `tests/e2e/production-smoke.spec.ts` against the live URL.

To run the live check on its own:

```sh
PLAYWRIGHT_PRODUCTION_URL=https://benriez.github.io/portfolio/ \
  pnpm exec playwright test tests/e2e/production-smoke.spec.ts --project desktop-1440
```

## Rolling back

Every publish is one commit on `gh-pages`. To return to the previous site,
revert the last commit on `gh-pages` and push it (or revert the source on
`master` and publish again). No history is rewritten.

## GitHub Pages base path

The site lives under `/portfolio`; `astro.config.mjs` declares
`base: "/portfolio"`. The released page uses only in-page anchors and
embedded assets, so it does not depend on the base path. No CNAME is
configured.

## What is hosted

- `index.html`: the released portfolio.
- `favicon.svg`, `robots.txt`.
- No server logic and no API routes. The one request to another host is the
  visit counter image on `riezler-digital.de` (see `docs/development.md`,
  "Visit counter"). It sets no cookie and is not sent with Do Not Track.
