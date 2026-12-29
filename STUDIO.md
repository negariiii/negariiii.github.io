# QA Test Case Studio

Open **Quality Playground → QA Test Case Studio**, or `/lab.html?lab=studio`. The basic Test Case Generator remains in Free QA Tools.

## Workflow

1. Enter a feature name and describe the behavior. Add acceptance criteria one per line to get explicit references such as AC-1 and BR-1.
2. Select Step-by-Step, BDD/Gherkin, Exploratory, High-Level, and/or API.
3. Choose English, Persian, German, French, Spanish, Arabic, or Turkish.
4. Choose coverage and priority, then generate with local templates or the configured AI server.
5. Review the source references and QA Review. A draft result needs a product decision before it can serve as a pass/fail assertion.
6. Open any row to edit, copy, or delete it. Use the row buttons to duplicate and reorder cases. Bulk selection persists across filters. Use the export scope to download selected rows or all rows.
7. For Gherkin, open its preview to edit, validate, copy, and optionally use Scenario Outline and Examples. Changing the export scope recalculates the preview for that scope.
8. Save a project only if you want to keep its data in that browser. Restore replaces the current workspace after confirmation. Clear the browser's site data to remove a saved project. Reset only clears the active workspace. Export history contains generation metadata, and the saved project can include requirement text.

## Implementation and files

| Area | Source |
| --- | --- |
| Lab navigation and entry point | `index.html`, `lab.html`, `practice.html`, `lab.js`, `site.js` |
| Wizard, table, case editor, and persistence | `labs/studio.js`, `studio.css` |
| Requirement references, validation, local coverage, and 7 language packs | `labs/studio-engine.mjs`, `labs/studio-language.mjs` |
| XLSX, CSV, JSON, Markdown, and Gherkin | `labs/studio-export.mjs`, `vendor/fflate.mjs`, `vendor/gherkin.mjs`, corresponding vendor notices |
| AI API and preview | `api/studio-generate.js`, `server/studio-provider.mjs`, `scripts/serve.mjs` |
| Vercel release and server-side configuration | `vercel.json`, `scripts/build-vercel.mjs`, `.env.example`, `.gitignore` |
| Tests | `scripts/studio.test.mjs`, `scripts/studio-browser.cjs` |

This feature builds on the portfolio's HTML, CSS, and vanilla JavaScript module architecture. Local generation and all exports run in-browser. The workbook is genuine OOXML with wrapped columns, frozen headers, filter buttons, priority styles and RTL sheet orientation. The Gherkin validator uses the official Cucumber grammar. XLSX ZIP packaging uses fflate.

## Local development

Use Node.js 20.19 or newer. Run `npm start` from the portfolio root and open http://127.0.0.1:4173/lab.html?lab=studio. Local templates require no configuration, external account, or network access during generation.

For optional AI on the local preview, copy `.env.example` to `.env` and set values privately. Start the server with `node --env-file=.env scripts/serve.mjs`. Environment files are ignored by Git. Using the same URL scheme and host for the page and API preserves the origin check.

## AI provider configuration

For a product task tied to a public page, enter its **Public website URL** on step 1. Studio selects AI mode and asks for consent before sending the task. Website research requires OpenAI Responses with a model that supports both web search and Structured Outputs. Searches are filtered to the supplied hostname and its subdomains. **QA Review → Website evidence** shows observations with links returned by the search tool. Public site observations inform proposed tests. Business requirements and pass/fail expectations still need evidence from the task. Private pages, sign-in, and live test execution are outside this flow. If the URL is present and the user selects local templates, Studio analyzes only the task text.

The server accepts same-origin consented requests, builds a JSON Schema request, and validates both structure and requirement references before returning rows. Provider errors and refusals become explicit UI errors. Retry uses the same generation operation. Existing cases remain available if a request fails.

| Variable | Purpose |
| --- | --- |
| `STUDIO_AI_PROVIDER` | `openai` (default) or `compatible` |
| `STUDIO_AI_MODEL` | Required model ID supporting strict JSON Schema. Select a model available to the configured key. |
| `STUDIO_AI_KEY` | Provider key, set only on the server. For OpenAI, `OPENAI_API_KEY` is an alternative. |
| `STUDIO_AI_BASE_URL` | Required only for `compatible`. Use the provider's HTTPS API base with its version path, without `/chat/completions`. |
| `STUDIO_PROVIDER_LABEL` | Optional name disclosed to the user for a compatible provider. |
| `STUDIO_ACCESS_CODE` | Optional access code for AI requests. Use it if you want the public portfolio to remain open while keeping paid API usage private. |
| `STUDIO_PUBLIC_ORIGIN` | Optional exact site origin override if the hosting environment forwards a different request host. |

The OpenAI adapter uses Responses, sends `store: false`, and does not include tools. The compatible adapter requires server support for Chat Completions with strict `response_format.json_schema`. An access code is held in the current page and excluded from project saves. The function does not persist requests or results. The configured provider processes the submitted text under its own data controls. First review its terms before sending real requirements. AI can incur separate provider usage charges even on a free hosting plan.

[OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs)

## Deployment

- **GitHub Pages:** Continue serving the root of the repo. Studio works in local template mode. GitHub Pages does not execute the serverless function.
- **Vercel:** Import the same repository as a Vercel project. Keep the included build command and output directory. The build stages the public site into `dist/`; Vercel packages the `api/` function separately. Set the server environment variables before deploying if you want AI. Configure Deployment Protection or a Studio access code for restricted AI usage. If AI is public, apply provider budget controls and an edge rate limit suitable for the deployment. Validate Studio with a synthetic requirement after deploying.

## Verification

- `npm run build` validates static routes and source files.
- `npm test` exercises all five methods and seven output languages, Gherkin syntax, OOXML structure, requirement checks, and AI request/validation/error cases with a controlled HTTP substitute.
- `npm run test:studio-browser` exercises the wizard, RTL, table operations, search, filters, editing, downloads, syntax validation, persistence, mobile layout, and AI consent and retry. Use `PLAYGROUND_BROWSER_CHANNEL=chrome` for installed Chrome, or `PLAYGROUND_BROWSER_ENGINE=webkit` to run with Playwright's WebKit.
- Browser tests intercept the external provider contract, so they do not consume API quota. Make one synthetic-request check on a configured deployment to verify the selected model and credential.

## Limits

Local generation identifies patterns conservatively. It preserves pasted requirements and localizes the generated instructions. It cannot infer an undocumented expected outcome, translate quoted source text, or guarantee that it detected every conflict. AI results also need human review. Gherkin exports provide valid scenario definitions and do not provide executable step bindings for the user's applications.

A project accepts up to 16,000 input characters and 160 local rows for reviewability. AI returns up to 30 cases per request and supports regenerating up to 12 selected cases at a time. The server has an in-memory request limiter. It is not a distributed spending cap across Vercel instances.
