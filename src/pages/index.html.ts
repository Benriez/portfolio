/**
 * The home page: the released portfolio, served byte for byte.
 *
 * `src/release/portfolio.html` is the version Benny approved for
 * publication (self-contained: fonts, graphics, 3D code and both
 * languages are embedded). This static endpoint writes it unchanged to
 * `dist/index.html`; Astro does not process or minify it. To publish a
 * new version, replace that file and run `pnpm build`.
 */
import type { APIRoute } from "astro";
import page from "../release/portfolio.html?raw";

export const prerender = true;

export const GET: APIRoute = () =>
  new Response(page, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
