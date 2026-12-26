# Frontend Problems and System Design

Practice repo for frontend problems and system design. React + Vite+, so you can run code in the browser and debug it with source maps.

Vite+ provides the dev server, Oxlint, and Oxfmt. ESLint and Prettier are not used.

## Folders

- `Problems/` — coding problems. Add `.ts`, `.tsx`, `.js`, or `.jsx` files here.
- `System Design/` — system design practice files.

## Run

```bash
vp install
vp dev
```

Open [http://localhost:5173](http://localhost:5173).

## Host on GitHub Pages

The practice app is published at [https://shovandhara.github.io/learn/](https://shovandhara.github.io/learn/).

```bash
npm run deploy:learn
```

That builds with `base: '/learn/'` and copies `dist/` into `../shovandhara.github.io/learn`. Commit and push the Pages repo to publish.

## Add a problem

1. Create one file per problem under `Problems/` or `System Design/`, for example `Problems/Debounce.ts`.
2. Put a short problem comment at the top and a tiny demo at the bottom.
3. Save. The file appears in the problem picker.
4. Select it in the browser to run and debug it.

React files that export a component render on the page. Plain `.ts` / `.js` files run as scripts, and their console output shows under the picker. Use **Run again** to execute a script from a fresh page load.

`vp check` formats and lints the repo. `npm run typecheck` typechecks the app in `src/`. Practice files under `Problems/` and `System Design/` can stay loosely typed while you work through a solution.

## Debug in the browser

1. Run `vp dev`.
2. Open the app in Chrome or Edge.
3. Open DevTools → Sources.
4. Open your file under `Problems/` or `System Design/`.
5. Set a breakpoint and interact with the page.

## Run a file in Node

```bash
vpx ./Problems/your-file.ts
```

Debug a Node file:

```bash
vp run debug:node -- ./Problems/your-file.ts
```

Then open `chrome://inspect` and attach the debugger.

## Lint and format

In Cursor, install the recommended Vite+ extension pack so format-on-save and lint results show in the editor.

```bash
vp check
vp lint
vp lint --fix
vp fmt
vp fmt --check
```
