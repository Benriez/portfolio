import { defineMiddleware } from "astro:middleware";

/**
 * Dev server only: the home page is the endpoint `src/pages/index.html.ts`.
 * The build writes it to `dist/index.html` (served at `/portfolio/`), but
 * `astro dev` only knows it as `/portfolio/index.html`. Point the home URL
 * there so the dev preview shows the same page as production.
 */
export const onRequest = defineMiddleware((context, next) => {
  if (import.meta.env.DEV && /^\/portfolio\/?$/.test(context.url.pathname)) {
    return context.rewrite("/portfolio/index.html");
  }
  return next();
});
