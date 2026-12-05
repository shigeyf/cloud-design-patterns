import { execFileSync } from "node:child_process";

export function validateDeploymentEnvironment(env) {
  const required = [
    "AZURE_TENANT_ID",
    "AZURE_SUBSCRIPTION_ID",
    "AZURE_CLIENT_ID",
    "AZURE_ENV_NAME",
    "AZURE_LOCATION",
    "AZURE_STATIC_WEB_APP_LOCATION",
    "AZURE_RESOURCE_GROUP",
    "AZURE_STATIC_WEB_APP_NAME",
    "AZURE_STATIC_WEB_APP_SKU",
  ];
  for (const name of required) {
    if (!env[name]?.trim()) {
      throw new Error(`Missing required deployment setting (Environment Secret or Variable): ${name}`);
    }
    if (env[name] !== env[name].trim()) {
      throw new Error(`Remove surrounding whitespace from ${name}`);
    }
  }

  const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  for (const name of ["AZURE_TENANT_ID", "AZURE_SUBSCRIPTION_ID", "AZURE_CLIENT_ID"]) {
    if (!guid.test(env[name])) {
      throw new Error(`${name} must be a GUID`);
    }
  }
  if (env.AZURE_ENV_NAME !== "azure-prod-cd") {
    throw new Error("AZURE_ENV_NAME must be azure-prod-cd");
  }
  for (const name of ["AZURE_LOCATION", "AZURE_STATIC_WEB_APP_LOCATION"]) {
    if (!/^[a-z][a-z0-9]+$/.test(env[name])) {
      throw new Error(`${name} must be an Azure region identifier, such as eastasia`);
    }
  }
  if (
    env.AZURE_RESOURCE_GROUP.length > 90 ||
    !/^[\p{L}\p{N}_.()-]+$/u.test(env.AZURE_RESOURCE_GROUP) ||
    env.AZURE_RESOURCE_GROUP.endsWith(".")
  ) {
    throw new Error("AZURE_RESOURCE_GROUP must be a valid resource group name of 1-90 characters");
  }
  if (!/^[a-z0-9_-]{1,40}$/i.test(env.AZURE_STATIC_WEB_APP_NAME)) {
    throw new Error("AZURE_STATIC_WEB_APP_NAME must contain 1-40 letters, digits, hyphens or underscores");
  }
  if (!["Free", "Standard"].includes(env.AZURE_STATIC_WEB_APP_SKU)) {
    throw new Error("AZURE_STATIC_WEB_APP_SKU must be Free or Standard");
  }

  const customDomain = env.AZURE_STATIC_WEB_APP_CUSTOM_DOMAIN ?? "";
  if (customDomain !== customDomain.trim()) {
    throw new Error("Remove surrounding whitespace from AZURE_STATIC_WEB_APP_CUSTOM_DOMAIN");
  }
  if (
    customDomain &&
    (customDomain.length > 253 ||
      !/^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-)){2,}$/.test(customDomain) ||
      customDomain.endsWith(".azurestaticapps.net"))
  ) {
    throw new Error(
      "AZURE_STATIC_WEB_APP_CUSTOM_DOMAIN must be a lowercase subdomain with at least three labels, such as app.example.com",
    );
  }
}

function assets(html) {
  return [...html.matchAll(/\b(?:src|href)=["']([^"']+\.(?:js|css))["']/g)].map(
    (match) => match[1],
  );
}

export async function verifyDeployment(siteUrl, expectedHtml, fetchPage = fetch) {
  const base = new URL(siteUrl);
  if (base.protocol !== "https:") {
    throw new Error("The deployment URL must use HTTPS");
  }
  const expectedAssets = assets(expectedHtml);
  if (!expectedAssets.some((asset) => asset.endsWith(".js"))) {
    throw new Error("The local build must reference a JavaScript bundle");
  }

  const page = await fetchPage(base, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!page.ok || !page.headers.get("content-type")?.includes("text/html")) {
    throw new Error(`Production HTML request failed: HTTP ${page.status}`);
  }
  const html = await page.text();
  const deployedAssets = new Set(assets(html).map((asset) => new URL(asset, base).href));
  if (!/<div\b[^>]*\bid=["']root["']/.test(html)) {
    throw new Error("Production did not serve the application root");
  }

  for (const asset of expectedAssets) {
    const url = new URL(asset, base);
    if (url.origin !== base.origin || !deployedAssets.has(url.href)) {
      throw new Error("Production HTML does not reference the expected build assets");
    }
    const response = await fetchPage(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const contentType = response.headers.get("content-type") ?? "";
    const validType = url.pathname.endsWith(".css")
      ? contentType.includes("text/css")
      : /(?:text|application)\/(?:javascript|ecmascript)/.test(contentType);
    if (!response.ok || !validType || (await response.arrayBuffer()).byteLength === 0) {
      throw new Error(`Production asset request failed: ${url.pathname} (HTTP ${response.status})`);
    }
  }
}

export function getAzureManagementToken(run = execFileSync) {
  const output = run(
    "azd",
    ["auth", "token", "--scope", "https://management.azure.com/.default", "--output", "json"],
    { encoding: "utf8" },
  );
  let result;
  try {
    result = JSON.parse(output);
  } catch {
    // JSON parse errors can expose token contents.
    throw new Error("AZD returned invalid JSON for the Azure management access token");
  }
  if (typeof result?.token !== "string" || !result.token.trim()) {
    throw new Error("AZD did not return a non-empty Azure management access token");
  }
  return result.token;
}

export async function waitForServiceResource(
  { subscriptionId, resourceGroup, serviceName, getToken },
  { fetchResources = fetch, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), timeoutMs = 300000, intervalMs = 10000 } = {},
) {
  const filter = `tagName eq 'azd-service-name' and tagValue eq '${serviceName}'`;
  const url = new URL(
    `https://management.azure.com/subscriptions/${subscriptionId}/resourceGroups/${resourceGroup}/resources` +
      `?api-version=2021-04-01&$filter=${encodeURIComponent(filter)}`,
  );

  const deadline = Date.now() + timeoutMs;
  for (let attempt = 1; ; attempt++) {
    const response = await fetchResources(url, {
      headers: { authorization: `Bearer ${await getToken()}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      throw new Error(`Azure resource lookup failed: HTTP ${response.status}`);
    }
    const hosts = ((await response.json()).value ?? []).filter(
      (resource) => resource.type?.toLowerCase() === "microsoft.web/staticsites",
    );
    if (hosts.length > 1) {
      throw new Error(`Expected one resource tagged azd-service-name: ${serviceName}, found ${hosts.length}`);
    }
    if (hosts.length === 1) {
      return { name: hosts[0].name, attempts: attempt };
    }
    if (Date.now() + intervalMs > deadline) {
      throw new Error(
        `Resource tagged azd-service-name: ${serviceName} was not visible within ${timeoutMs / 1000} seconds`,
      );
    }
    await sleep(intervalMs);
  }
}
