# Learnify project context

The React/Vite application and its Git repository are in `Learnify/`.
Run frontend commands from that directory. See `Learnify/README.md` for setup
and deployment instructions.

## Routing decisions

- Keep all page navigation on React Router `HashRouter` in `Learnify/src/App.jsx`.
  Do not add the deployment directory as a router `basename`.
- Current implemented routes: `/` (landing), `/home` (dashboard), `/test`
  (first test), and `/test2` (`src/pages/TestPage2.jsx`).
- Use React Router `Link` with route paths such as `to="/home"`; HashRouter
  generates browser URLs such as `/#/home`. Share page URLs including `#`.
- For future pages, add the component, its `<Route>`, and internal links.
  No per-page HTML files or Apache rewrite updates are required for hash routes.
- Sidebar selection follows React Router `useLocation().pathname`.
- Destinations such as Notes and Signup still need page components and routes;
  a navigation link alone does not implement a page.

## Assets and deployment

- Production/build/preview asset base: `/CSE442/2026-Fall/cse-442t/`.
  Development asset base: `/`.
- Use `import.meta.env.BASE_URL` for public image/icon paths; keep internal
  page destinations as route paths.
- Production dashboard:
  `https://aptitude.cse.buffalo.edu/CSE442/2026-Fall/cse-442t/#/home`.
  A URL ending in `/home` without `#` still depends on server fallback support.
- Rebuild with `npm run build` after frontend changes. A frontend deployment
  uses all contents of `Learnify/dist/`, including `index.html`, `assets/`, and
  `images/`, directly in `/data/web/CSE442/2026-Fall/cse-442t/`.
  Do not nest another `dist/` directory. `.htaccess` is optional for hash routing.
- Validate frontend code changes with `npm run lint` and `npm run build`.

## User preferences

- Reuse the existing shared Navbar component. Preserve its appearance and
  account controls unless the user requests a design change.
- FileZilla and aptitude access remain read-only unless the user explicitly
  authorizes remote changes. Local changes and builds do not authorize uploads.
