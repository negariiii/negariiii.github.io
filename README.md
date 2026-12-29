# Quality Playground

Negar Tehrani's QA Engineering portfolio and free browser-based testing playground.

[QA Test Case Studio](STUDIO.md) turns requirements into editable test cases and exports Excel, CSV, JSON, Markdown, and Gherkin. Local templates work on GitHub Pages. AI is optional on a serverless deployment.

## Run locally

Use Node.js 20 or newer. The website has zero runtime dependencies.

```sh
npm start
npm run build
npm test
```

Open [the local preview](http://127.0.0.1:4173/). Run the build check and tests in a separate terminal. The build checks JavaScript syntax, page metadata, unique IDs, local assets, fragments, RSS links, and the lab entry points. The tests verify the preview server's public file boundary.

## Source layout

- `index.html` contains the portfolio and the directory. `cv.pdf` is the downloadable CV. `practice.html` contains the payment API exercise.
- `lab.html` provides the shared lab shell. `lab.js` loads the selected, allowlisted module from `labs/`.
- `style.css` contains the shared theme. `portfolio.css` styles the portfolio and `playground.css` styles the interactive labs. The fonts and their licenses are in `assets/`.
- `site.js` contains lab route metadata, local completion storage, and browser downloads.
- `labs/ai-engine.mjs` defines the scripted support scenarios, conversation state, and response criteria. `labs/ai.js` handles user input and presents the transcript and evaluation.
- `feed.xml` contains the RSS feed. `vendor/` contains the locally served QR encoder and its license.
- `starter/` contains the optional Playwright example. Keep the ZIP in `downloads/` in sync when changing the starter.
- `scripts/` contains the local preview, its regression test, and the static validation command.

## GitHub Pages

Publish the repository root as static files. The `.nojekyll` marker preserves the file layout. Lab URLs such as `lab.html?lab=api` work as direct links with static hosting.

1. Run the build check, preview server tests, and browser suite. Review the local homepage and lab routes.
2. Push the reviewed changes to the Pages source branch. In the repository's **Settings → Pages**, use `main` and `/(root)`.
3. Wait for the Pages deployment in **Actions**. Open the public homepage, reload an API lab link, and try a simulated request, a toolkit download, and the Playwright starter download.

## What is available

| Phase | Feature |
| --- | --- |
| 1–2 | Static GitHub Pages architecture, Negar's portfolio, payment API practice, consistent navigation |
| 3 | Fifteen local QA tools, including a bounded regex worker and an offline QR encoder |
| 4 | Two fictional apps, intentionally incorrect behavior, bug reports, and worked findings |
| 5 | Stateful in-browser shopping API with nine challenge fixtures |
| 6 | Deterministic support chat with ten scored scenarios and a corrected fixture |
| 7 | Automation targets, Cypress and Playwright examples, and a downloadable starter |
| 8 | Seven isolated accessibility examples, five performance scenarios, and separate browser metrics |
| 9 | Six graded exercises across three levels, local progress, and release checks |

## Browser checks

Run `npm install` and `npx playwright install chromium firefox webkit`, then `npm run test:browser`. Set `PLAYGROUND_BROWSER_ENGINE` to `firefox` or `webkit` to choose another supported engine, or set `PLAYGROUND_BROWSER_CHANNEL` to `chrome` or `msedge` to use an installed Chromium browser. For the starter, set `PLAYGROUND_URL` to the address of the published site or the localhost preview.

The mock APIs and chatbot run entirely in the browser. The applications use fictional fixtures, and typed inputs and reports stay in the current page. The learning area stores completion dates locally. Browser performance observations depend on browser support and the device; configured simulation timings are shown separately. The site uses no analytics or AI services.
