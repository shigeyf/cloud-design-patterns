# Cloud Design Patterns Lab

[日本語](README.ja.md)

Cloud Design Patterns Lab is a learning application for exploring cloud design-pattern behavior and example Azure architectures. The catalog controls and the six resilience demos below are available in Japanese and English; other demos are currently in Japanese. Everything runs in the browser without an Azure account or backend.

The home page shows only the **six resilience patterns** in one collapsible group, alphabetized by English name in both languages. Search by English or Japanese name to open the group and filter its cards. The other patterns remain available through their existing direct links; the app still includes 45 patterns.

Patterns use either stepped playback or interactive load, failure, and configuration controls. Each detail page includes an explanation, interactive results, an Azure service architecture, design considerations, and official references.

Choose a resilience demo from the home page or open one of these routes directly:

| Route | What to compare |
| --- | --- |
| `/#/patterns/retry` | A direct call versus a retry proxy that honors 429 Retry-After, caps retries for 503, and does not retry 400 |
| `/#/patterns/circuit-breaker` | Follow caller retries and the cooldown countdown; see how the first probe checks whether the API has recovered |
| `/#/patterns/bulkhead` | Follow the same report burst and, one second later, order confirmations into shared and dedicated pools to compare wait times |
| `/#/patterns/throttling` | Add requests each simulated second; compare accumulated unfinished work with server-side rejection, then stop sending to drain the backlog |
| `/#/patterns/rate-limiting` | Deliver the same batch by retrying 429s in bursts or pacing calls; compare total API calls, 429s, and time to acceptance |
| `/#/patterns/queue-based-load-leveling` | Track generated requests per step and in total; compare worker timeouts with buffering, queue waits, and rejection at intake |

All six resilience demos include a bilingual Azure architecture diagram with unmodified Azure service icons from the [MS Icons source snapshot](https://github.com/DanielBradley1/msicons/tree/3d57443ed4445be9465ee2fee6a6ce6fd02cf90c/msicons/public/icons). These assets remain subject to [Microsoft's Azure icon terms](https://learn.microsoft.com/en-us/azure/architecture/icons/#icon-terms), not the app license.

Applying settings stops playback and returns the simulation to step 0. Reset preserves applied settings, while Restore Defaults returns the parameters to their default values.

## Run locally

Node.js 20.19 or later in the Node 20 line, or 22.12 or later, plus npm is required.

```sh
cd app
npm ci
npm run dev
```

Open the URL printed in the terminal. Pattern pages can also be opened directly at paths such as `/#/patterns/queue-based-load-leveling` and `/#/patterns/circuit-breaker`.

On load, the app uses the first browser language preference it supports (Japanese or English), defaulting to Japanese if neither matches. The globe menu shows the selected language with a check mark and lets you switch until the next reload. The neighboring theme icon cycles through System → Light → Dark → System and remembers your selection.

The GitHub icon beside the header controls opens this repository in a new tab. It uses the GitHub mark from [Simple Icons](https://simpleicons.org/) under [CC0](https://creativecommons.org/publicdomain/zero/1.0/); no version, star, or fork information is shown.

The header and browser tab use [A: flask inside a cloud](app/public/app-icon-cloud-flask.svg). PNG and ICO favicon fallbacks support browsers that do not use SVG favicons. [B: cloud rising from a flask](app/public/app-icon-rising-cloud.svg) is kept as an alternate asset.

The catalog and all 45 demos use [shadcn/ui](https://ui.shadcn.com/) and Tailwind CSS for common controls and card surfaces. Native form semantics are retained, and simulation diagrams and animations still use their pattern-specific styles. The copied components and their license are in [`app/src/components/ui`](app/src/components/ui) and [`app/SHADCN-LICENSE.md`](app/SHADCN-LICENSE.md). In Retry, comparable diagram nodes and result cards share dimensions; at narrow widths the flow turns vertical to keep labels readable.

```sh
npm test
npm run build
npm run preview
```

Running `npm run build` in `app/` type-checks the project and creates `app/dist/`. `npm run preview` serves that production build locally. In `/#/patterns/retry`, select **Send one request** once: only the proxy retries 429 or 503 while its caller waits for a single response. The proxy lane's clock `t` advances during backoff and reaches the scheduled time as the retry leaves the proxy. **Reset** keeps the selected scenario and retry limit. When the request-flow diagrams do not both fit on screen, playback brings the lane that demonstrates the pattern into view. Demos respect the device’s reduced-motion preference without changing simulation results.

In the resilience demos with moving request dots, playback controls bring the flow diagram into view if needed. If your device is set to reduce motion, the demo explains why the dots do not animate.

In Rate Limiting, the send queue count follows the request animation. With 10 initial requests, a send limit of 4, and the initial 429 scenario enabled, 6 requests wait while 4 are in flight; the queue grows to 10 when the 4 rejected requests return. The Azure example combines durable buffering in Service Bus with pacing and downstream HTTP 429 handling implemented in the Functions worker. Service Bus does not apply a downstream API's Retry-After automatically.

## Deploy to Azure Static Web Apps

The application lives in `app/`, Bicep templates are in `infra/`, and the Azure Developer CLI definition is in the root `azure.yaml`. Azure Developer CLI and an authenticated Azure session are required.

```sh
azd auth login
azd env new
azd up
```

`azd` deploys `infra/main.bicep` at subscription scope using the environment name and region selected by `azd env new`. By default, it creates a resource group and a Free SKU Azure Static Web App, then builds `app/` and deploys `app/dist/`.

The resource group region (`AZURE_LOCATION`) and the Static Web App's supported region can be set independently. For example, to use Japan East for the resource group and East Asia for the Static Web App, set these before `azd up`:

```sh
azd env set AZURE_LOCATION japaneast
azd env set AZURE_STATIC_WEB_APP_LOCATION eastasia
```

For local use, an omitted or empty `AZURE_STATIC_WEB_APP_LOCATION` retains the previous behavior of using `AZURE_LOCATION`, which must then support Static Web Apps. An unsupported region is never automatically replaced with another region.

To use the Standard SKU for organizational use, set this before `azd up`:

```sh
azd env set AZURE_STATIC_WEB_APP_SKU Standard
```

Use `azd provision` to update infrastructure only, or `azd deploy web` to redeploy the application only. Pattern URLs use hash routing (`/#/patterns/<id>`), so Static Web Apps does not need a fallback rewrite.

To choose explicit resource names, set these before `azd up`. Local deployments that omit them retain the generated resource names.

```sh
azd env set AZURE_RESOURCE_GROUP "<resource-group-name>"
azd env set AZURE_STATIC_WEB_APP_NAME "<static-web-app-name>"
```

### Deploy production with GitHub Actions

CI runs on pushes to `dev` and pull requests targeting `dev` or `main`. Without Azure credentials, it checks application tests, types and builds, deployment pre/post checks, Bicep, and workflow syntax.

`.github/scripts/deployment-checks.mjs` validates settings before deployment, waits until the provisioned Static Web App is discoverable by its `azd-service-name` tag, and checks the served build afterward. AZD performs the actual resource and application deployment.

The resource lookup explicitly requests JSON output from `azd auth token --output json` and uses the returned `token` field. AZD's default output is the token text, not JSON. Invalid or missing token output stops deployment without including the returned contents in parsing or validation errors.

While the repository is private, test CD by manually dispatching it against `main` (`workflow_dispatch`). Pushes to private `main` still validate the commit but skip deployment. Once public, pushes to `main` can deploy too; manual dispatch remains available. Manual dispatch against any other branch skips both validation and deployment.

CD validates the actual deployment commit using the reusable CI workflow, passes any configured Environment protection rules, authenticates with OIDC, then runs `azd provision`, waits up to 5 minutes for the tagged Static Web App to become visible to Azure resource lookups, and runs `azd deploy web`. Deployments to production are serialized without canceling an in-progress deployment when another push arrives. The Job Summary reports the URL, and a smoke check verifies that the expected build's HTML, JavaScript, and CSS are served. There is no PR preview deployment.

**Complete the following setup before manually dispatching CD or using automatic deployment after publication.** Workflow YAML does not create Environment approval rules.

### 1. Protect the GitHub Environment

Continue using the existing `azure-prod-cd` Environment under Settings → Environments while private. There is no need to move its configured Secrets or Variables to repository scope. The workflow does not prohibit their use based only on visibility or plan name.

| Setting | Private testing | After publication |
| --- | --- | --- |
| Required reviewers | Configure yourself if available; otherwise leave unset and dispatch manually | Configure your own GitHub account as the single reviewer |
| Prevent self-review | Disabled when using approval | Disabled, allowing you to approve deployments you triggered |
| Allow administrators to bypass configured protection rules | Disabled where configurable | Disabled |
| Deployment branches and tags | Where available, Selected branches and tags: Branch `main` only | Selected branches and tags: Branch `main` only |

Manual dispatch is an initiation decision, not a separate reviewer approval, and does not bypass configured protection rules. Publishing enables push-based deployment, so configure approval protection before publication where possible, or before pushing to `main` or dispatching CD after publication.

Both the GitHub Environment and AZD environment are named `azure-prod-cd`. The default branch can remain `dev`. To require merges through PRs, separately protect `main` and require CI checks.

### 2. Create a deployment user-assigned managed identity

Choose the Tenant ID, Subscription ID, and the identity's resource group, location, and name. The identity can use a separate resource group and a different region from the application. Keeping it separate from the application's deletion lifecycle is recommended.

The person performing setup needs permission to create the identity and federated credential, plus permission to assign roles at subscription scope. Examples are Owner, or Contributor combined with Role Based Access Control Administrator / User Access Administrator. Contributor alone cannot grant roles.

The following creates a new identity from the owner's authenticated terminal. Replace the placeholders. Before reusing an existing identity, inspect its existing credentials and role assignments.

```sh
AZURE_TENANT_ID="<tenant-id>"
AZURE_SUBSCRIPTION_ID="<subscription-id>"
IDENTITY_RESOURCE_GROUP="<identity-resource-group>"
IDENTITY_LOCATION="<identity-region>"
IDENTITY_NAME="<managed-identity-name>"

az login --tenant "$AZURE_TENANT_ID"
az account set --subscription "$AZURE_SUBSCRIPTION_ID"
az provider register --namespace Microsoft.ManagedIdentity --wait
az provider register --namespace Microsoft.Web --wait
az group create --name "$IDENTITY_RESOURCE_GROUP" --location "$IDENTITY_LOCATION"
az identity create --name "$IDENTITY_NAME" \
  --resource-group "$IDENTITY_RESOURCE_GROUP" --location "$IDENTITY_LOCATION"

PRINCIPAL_ID="$(az identity show --name "$IDENTITY_NAME" \
  --resource-group "$IDENTITY_RESOURCE_GROUP" --query principalId -o tsv)"

az role assignment create --assignee-object-id "$PRINCIPAL_ID" \
  --assignee-principal-type ServicePrincipal --role Contributor \
  --scope "/subscriptions/$AZURE_SUBSCRIPTION_ID"

az identity federated-credential create \
  --name github-azure-prod-cd \
  --identity-name "$IDENTITY_NAME" \
  --resource-group "$IDENTITY_RESOURCE_GROUP" \
  --issuer "https://token.actions.githubusercontent.com" \
  --subject "repo:shigeyf@6917167/cloud-design-patterns@1482413397:environment:azure-prod-cd" \
  --audiences "api://AzureADTokenExchange"

az identity show --name "$IDENTITY_NAME" \
  --resource-group "$IDENTITY_RESOURCE_GROUP" \
  --query '{clientId:clientId,tenantId:tenantId,principalId:principalId,id:id}'
```

The deployment identity receives **Contributor over the entire subscription**, matching the existing subscription-scope Bicep. This is a powerful role that can also modify resources in other resource groups. The deployment identity itself does not need Owner or permission to assign roles.

This repository uses an **immutable OIDC subject**. Do not copy a legacy name-only subject generated by the portal; use the subject above. Inspect the current configuration with the following command. Recheck the subject when copying to another repository, renaming or transferring the repository, or changing OIDC settings.

```sh
gh api repos/shigeyf/cloud-design-patterns/actions/oidc/customization/sub
```

With the default subject configuration, append `:environment:azure-prod-cd` to the returned `sub_claim_prefix`. The issuer is `https://token.actions.githubusercontent.com` and the audience is `api://AzureADTokenExchange`. The subject identifies the Environment, not a branch, so the Environment's `main` restriction is also required.

### 3. Register Environment Secrets and Variables

Under Settings → Environments → `azure-prod-cd`, configure **three Secrets and six Variables**. Existing entries already using these scopes do not need moving or re-registering. All are required except the optional custom domain; missing values, whitespace, and invalid names fail CD. The workflow reads Secrets from `secrets.*` and Variables from `vars.*` without printing their values.

| Name | Scope | Value |
| --- | --- | --- |
| `AZURE_TENANT_ID` | Environment secrets | Target Entra tenant ID |
| `AZURE_SUBSCRIPTION_ID` | Environment secrets | Target Azure subscription ID |
| `AZURE_CLIENT_ID` | Environment secrets | The identity's `clientId`, not its `principalId` |
| `AZURE_ENV_NAME` | Environment variables | `azure-prod-cd` |
| `AZURE_LOCATION` | Environment variables | Resource group / AZD region identifier, for example `japaneast` |
| `AZURE_STATIC_WEB_APP_LOCATION` | Environment variables | A Static Web Apps region identifier, for example `eastasia` |
| `AZURE_RESOURCE_GROUP` | Environment variables | Your explicit application resource group name, 1–90 characters |
| `AZURE_STATIC_WEB_APP_NAME` | Environment variables | Your explicit Azure application name, 1–40 letters, digits, hyphens, or underscores |
| `AZURE_STATIC_WEB_APP_SKU` | Environment variables | `Free` for personal hosting, or paid `Standard` when an SLA is needed |
| `AZURE_STATIC_WEB_APP_CUSTOM_DOMAIN` | Environment variables (optional) | A lowercase custom subdomain with at least three labels, for example `patterns.labs.azurecloud.dev`. Leave unset to skip |

The custom domain is the only optional setting. When set, `azd provision` adds it to the Static Web App with CNAME validation, so a public CNAME for the domain must already point to the app's default `*.azurestaticapps.net` hostname. Recreating the Static Web App changes that hostname, so update the CNAME first. Apex domains and DNS record management are out of scope. Locally, use `azd env set AZURE_STATIC_WEB_APP_CUSTOM_DOMAIN "<domain>"`.

The application name is the Azure resource name, not `azure.yaml.name` or the displayed application title. Resource group names allow letters, digits, `_`, `-`, `.`, `(`, and `)`, and cannot end in a period.

`AZURE_LOCATION` and `AZURE_STATIC_WEB_APP_LOCATION` may differ. Production CD requires both explicitly and does not fall back to the resource group region when the SWA region is missing. Pre-deployment checks validate region identifier syntax only, not service availability. Choose a SWA-supported region and check subscription policy and quota restrictions.

```sh
az provider show --namespace Microsoft.Web \
  --query "resourceTypes[?resourceType=='staticSites'].locations | [0]" --output table
```

Static content is distributed globally; choosing a region does not guarantee delivery or storage only within Japan. Free has no SLA.

Bicep creates or updates the named resource group. An existing resource group is not referenced read-only; its location and tags are managed too, so a dedicated group is recommended. Keep environment name, resource group name, application name, and region unchanged for routine reruns. Changing them can create different resources or change resource associations.

Changing `AZURE_STATIC_WEB_APP_LOCATION` does not automatically migrate an existing app. Review migration steps, such as redeploying to a new resource, before changing a deployed app's region. The resolved SWA region is also saved to the AZD environment through the Bicep output with the same name.

No client secret, `AZURE_CREDENTIALS`, PAT, or pre-registered Static Web Apps Deployment Token is needed. AZD authenticates using OIDC and obtains the deployment token at runtime. The current static application also needs no runtime identity, database, ACR, Key Vault, or custom domain. Do not commit or publish `.azure/` or tokens as artifacts.

### 4. First deployment and troubleshooting

Manual dispatch requires a workflow definition containing `workflow_dispatch` on the default branch (`dev`), and the workflow and application changes on the target branch (`main`). Have the owner promote the reviewed changes after setup. These instructions do not automatically merge or deploy anything.

Under Actions → Azure production CD → Run workflow, select Branch **`main`**, verify the intended commit, and start the run. Azure authentication and deployment begin after reusable CI succeeds and any configured Environment protection rules pass. Alternatively:

```sh
gh workflow run azure-prod-cd.yml --repo shigeyf/cloud-design-patterns --ref main
```

After publication, pushes to `main` also deploy through the same CI and Environment protection rules. If reviewer approval is configured, Azure authentication and infrastructure changes do not occur before approval.

On failure, inspect the relevant Validate deployment commit, Validate production settings, Sign in, Provision, Deploy, or smoke-check log. For authentication failures, check subject, audience, Client ID versus Principal ID, RBAC scope, and credential/role propagation delays. Never print raw OIDC or deployment tokens. After fixing the cause, rerun failed jobs with the same settings or merge a corrective commit.

CI/CD uses Node.js `24.23.0`, AZD `1.40.1`, Bicep `0.49.2`, and actionlint `1.7.12`; GitHub Actions are pinned to commit SHAs. AZD `1.40.1` includes the SWA production-environment selection fix. However, that AZD version internally invokes SWA CLI with `@latest`: **SWA CLI and its internal dependencies are not fully pinned**. Verify the production slot and served build when upgrading.

See GitHub's [Environment protection reference](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments) and [OIDC reference](https://docs.github.com/en/actions/reference/security/oidc), and Microsoft Learn's [managed identity federation guide](https://learn.microsoft.com/en-us/entra/workload-id/workload-identity-federation-create-trust-user-assigned-managed-identity) for details.

## Add a pattern

The Circuit Breaker folder at `app/src/patterns/circuit-breaker/` is a representative example. Shared pages, routing, and theme code do not need pattern-specific changes.

1. Create `app/src/patterns/<id>/`. IDs must be unique, lowercase kebab-case values. Keep the demo, pattern-specific explanation, and architecture in this folder.
2. Keep the model used by the demo in `model.ts` and verify behavior and boundaries in `model.test.ts`. For stepped playback, implement `StepModel<Config, State>.initial` and `advance`. Include `step` in state and keep updates immutable and independent of wall-clock time, the DOM, and rendering.
3. Use `useSimulation` and `PlaybackControls` for stepped playback and `SettingsForm` for integer settings. In bilingual demos, use the `language` prop for labels and pass it to the shared controls. Keep the model independent of language.
4. Export a `Pattern` definition from `index.ts`, including the demo, title, objectives, Azure architecture, caveats, and references. Put English content in `english` and register the pattern once in `app/src/patterns/index.ts`.

When adding a new catalog entry, update the expected catalog in `catalog.test.ts`. That test verifies stable IDs, English/Japanese names, references, Azure architecture, and per-wave counts.

Azure diagrams are example compositions. When the learning model differs from real Azure behavior, document the difference in the design notes.
