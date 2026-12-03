# Cloud Pattern Lab

[日本語](README.ja.md)

Cloud Pattern Lab is a Japanese-language learning application for exploring cloud design-pattern behavior and example Azure architectures. The demos run entirely in the browser and do not require an Azure account or backend.

The catalog currently includes **45 patterns**: 44 Microsoft Learn Cloud Design Patterns plus Transactional Outbox. Search by English or Japanese name and filter patterns by category.

Patterns use either stepped playback or interactive load, failure, and configuration controls. Each detail page includes an explanation, interactive results, an Azure service architecture, design considerations, and official references.

Representative examples are Queue-Based Load Leveling and Circuit Breaker. The former supports arrival volume, processing capacity, and queue size controls; the latter supports failure thresholds, cooldown duration, and outage duration.

Applying settings stops playback and returns the simulation to step 0. Reset preserves applied settings, while Restore Defaults returns the parameters to their default values.

## Run locally

Node.js 20.19 or later in the Node 20 line, or 22.12 or later, plus npm is required.

```sh
cd app
npm ci
npm run dev
```

Open the URL printed in the terminal. Pattern pages can also be opened directly at paths such as `/#/patterns/queue-based-load-leveling` and `/#/patterns/circuit-breaker`.

```sh
npm test
npm run build
npm run preview
```

Running `npm run build` in `app/` type-checks the project and creates `app/dist/`. `npm run preview` serves that production build locally. To open the standalone prototype directly as a file, use the [standalone HTML demo](samples/queue-based-load-leveling/index.html). Run the React application with the commands above instead of double-clicking `index.html`.

## Deploy to Azure Static Web Apps

The application lives in `app/`, Bicep templates are in `infra/`, and the Azure Developer CLI definition is in the root `azure.yaml`. Azure Developer CLI and an authenticated Azure session are required.

```sh
azd auth login
azd env new
azd up
```

`azd` deploys `infra/main.bicep` at subscription scope using the environment name and region selected by `azd env new`. By default, it creates a resource group and a Free SKU Azure Static Web App, then builds `app/` and deploys `app/dist/`.

To use the Standard SKU for organizational use, set this before `azd up`:

```sh
azd env set AZURE_STATIC_WEB_APP_SKU Standard
```

Use `azd provision` to update infrastructure only, or `azd deploy web` to redeploy the application only. Pattern URLs use hash routing (`/#/patterns/<id>`), so Static Web Apps does not need a fallback rewrite.

## Add a pattern

The Circuit Breaker folder at `app/src/patterns/circuit-breaker/` is a representative example. Shared pages, routing, and theme code do not need pattern-specific changes.

1. Create `app/src/patterns/<id>/`. IDs must be unique, lowercase kebab-case values. Keep the demo, pattern-specific explanation, and architecture in this folder.
2. For stepped playback, implement `StepModel<Config, State>.initial` and `advance` in `model.ts`. Include `step` in state and keep updates immutable and independent of time, the DOM, and rendering. Verify behavior and boundaries in `model.test.ts`. For configuration comparisons, define a model in `Demo.tsx` that derives before/after results from input values.
3. Create `Demo.tsx`. Use `useSimulation` and `PlaybackControls` for stepped simulations, or shared `ConceptDemo` presentation with a pattern-owned model for configuration comparisons. Keep shared code limited to presentation components; keep calculations and observation labels in the pattern folder. Use `SettingsForm` for integer settings.
4. Export a `Pattern` definition from `index.ts`, including the demo, title, learning objectives, Azure architecture, service communication, caveats, and official references. Register it once in `app/src/patterns/index.ts`.

When adding a new catalog target, update the official-reference list and expected count in `catalog.test.ts`. That test verifies stable IDs, English/Japanese names, references, Azure architecture, and per-wave counts.

Azure diagrams are example compositions. When the learning model differs from real Azure behavior, document the difference in the design notes.
