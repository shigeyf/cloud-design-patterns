import assert from "node:assert/strict";
import test from "node:test";
import {
  getAzureManagementToken,
  validateDeploymentEnvironment,
  verifyDeployment,
  waitForServiceResource,
} from "./deployment-checks.mjs";

const environment = {
  AZURE_TENANT_ID: "11111111-1111-1111-1111-111111111111",
  AZURE_SUBSCRIPTION_ID: "22222222-2222-2222-2222-222222222222",
  AZURE_CLIENT_ID: "33333333-3333-3333-3333-333333333333",
  AZURE_ENV_NAME: "azure-prod-cd",
  AZURE_LOCATION: "japaneast",
  AZURE_STATIC_WEB_APP_LOCATION: "eastasia",
  AZURE_RESOURCE_GROUP: "rg-explicit-production",
  AZURE_STATIC_WEB_APP_NAME: "cloud-pattern-lab",
  AZURE_STATIC_WEB_APP_SKU: "Free",
};

test("accepts independent resource group and Static Web App regions and Azure naming length limits", () => {
  assert.doesNotThrow(() => validateDeploymentEnvironment(environment));
  assert.doesNotThrow(() =>
    validateDeploymentEnvironment({
      ...environment,
      AZURE_RESOURCE_GROUP: "a".repeat(90),
      AZURE_STATIC_WEB_APP_NAME: "a".repeat(40),
      AZURE_STATIC_WEB_APP_LOCATION: environment.AZURE_LOCATION,
      AZURE_STATIC_WEB_APP_SKU: "Standard",
    }),
  );
});

test("rejects missing deployment variables rather than using implicit resource names", () => {
  for (const name of Object.keys(environment)) {
    for (const value of [undefined, "", " "]) {
      assert.throws(
        () => validateDeploymentEnvironment({ ...environment, [name]: value }),
        new RegExp(name),
      );
    }
  }
});

test("rejects incorrect environment, identifiers, SKU, and resource names", () => {
  for (const [name, value] of [
    ["AZURE_ENV_NAME", "dev"],
    ["AZURE_TENANT_ID", "not-a-guid"],
    ["AZURE_LOCATION", "East Asia"],
    ["AZURE_STATIC_WEB_APP_LOCATION", "East Asia"],
    ["AZURE_STATIC_WEB_APP_SKU", "free"],
    ["AZURE_RESOURCE_GROUP", "a".repeat(91)],
    ["AZURE_RESOURCE_GROUP", "rg-invalid."],
    ["AZURE_STATIC_WEB_APP_NAME", "a".repeat(41)],
    ["AZURE_STATIC_WEB_APP_NAME", " invalid "],
  ]) {
    assert.throws(
      () => validateDeploymentEnvironment({ ...environment, [name]: value }),
      new RegExp(name),
    );
  }
});

test("treats the custom domain as optional and accepts only lowercase subdomains", () => {
  for (const value of [undefined, "", "patterns.labs.azurecloud.dev"]) {
    assert.doesNotThrow(() =>
      validateDeploymentEnvironment({ ...environment, AZURE_STATIC_WEB_APP_CUSTOM_DOMAIN: value }),
    );
  }
  for (const value of [
    " patterns.labs.azurecloud.dev",
    "azurecloud.dev",
    "Patterns.labs.azurecloud.dev",
    "https://patterns.labs.azurecloud.dev",
    "patterns..azurecloud.dev",
    "-patterns.labs.azurecloud.dev",
    "icy-cliff-01e0f5900.6.azurestaticapps.net",
  ]) {
    assert.throws(
      () => validateDeploymentEnvironment({ ...environment, AZURE_STATIC_WEB_APP_CUSTOM_DOMAIN: value }),
      /AZURE_STATIC_WEB_APP_CUSTOM_DOMAIN/,
      value,
    );
  }
});

const site = "https://example.azurestaticapps.net/";
const html = '<div id="root"></div><script src="./assets/app-123.js"></script><link href="./assets/app-123.css">';

function mockFetch(overrides = {}) {
  const responses = {
    "/": [html, { status: 200, headers: { "content-type": "text/html" } }],
    "/assets/app-123.js": ["console.log('app')", { headers: { "content-type": "text/javascript" } }],
    "/assets/app-123.css": ["body{}", { headers: { "content-type": "text/css" } }],
    ...overrides,
  };
  return async (url) => {
    const result = responses[new URL(url).pathname];
    assert.ok(result, `Unexpected request: ${url}`);
    return new Response(...result);
  };
}

test("checks the deployed HTML and both JavaScript and CSS assets", async () => {
  await verifyDeployment(site, html, mockFetch());
});

test("rejects a stale deployment even when the site returns HTTP 200", async () => {
  await assert.rejects(
    verifyDeployment(site, html, mockFetch({
      "/": [html.replaceAll("app-123", "app-old"), { headers: { "content-type": "text/html" } }],
    })),
    /expected build assets/,
  );
});

test("rejects failed HTML and assets, including an HTML fallback for a bundle", async () => {
  for (const responses of [
    { "/": ["unavailable", { status: 503 }] },
    { "/assets/app-123.js": ["not found", { status: 404 }] },
    { "/assets/app-123.js": [html, { headers: { "content-type": "text/html" } }] },
    { "/assets/app-123.css": ["", { headers: { "content-type": "text/css" } }] },
  ]) {
    await assert.rejects(verifyDeployment(site, html, mockFetch(responses)), /request failed/);
  }
});

const lookup = {
  subscriptionId: environment.AZURE_SUBSCRIPTION_ID,
  resourceGroup: environment.AZURE_RESOURCE_GROUP,
  serviceName: "web",
  getToken: async () => "test-token",
};
const staticSite = { name: "swa", type: "Microsoft.Web/staticSites" };
const resources = (value, status = 200) => async () => Response.json({ value }, { status });

test("requests JSON from AZD and uses the returned token for the resource lookup", async () => {
  const result = await waitForServiceResource({
    ...lookup,
    getToken: () => getAzureManagementToken((command, args) => {
      assert.equal(command, "azd");
      assert.deepEqual(args.slice(0, 2), ["auth", "token"]);
      assert.equal(args[args.indexOf("--scope") + 1], "https://management.azure.com/.default");
      return args[args.indexOf("--output") + 1] === "json"
        ? JSON.stringify({ token: "test-token" })
        : "test-token";
    }),
  }, {
    fetchResources: async (_url, options) => {
      assert.equal(options.headers.authorization, "Bearer test-token");
      return resources([staticSite])();
    },
  });
  assert.deepEqual(result, { name: "swa", attempts: 1 });
});

test("rejects invalid token output without exposing its contents in errors", () => {
  for (const output of [
    "sensitive-test-token",
    '{"token":"sensitive-test-token"',
    "null",
    "{}",
    '{"token":42}',
    '{"token":""}',
    '{"token":"   "}',
  ]) {
    assert.throws(() => getAzureManagementToken(() => output), (error) => {
      assert.match(error.message, /^AZD (?:returned invalid JSON|did not return a non-empty)/);
      assert.doesNotMatch(error.stack, /sensitive-test-token/);
      assert.equal(error.cause, undefined);
      return true;
    });
  }
});

test("propagates AZD command failures without attempting the resource lookup", async () => {
  const failure = new Error("AZD command failed");
  await assert.rejects(waitForServiceResource({
    ...lookup,
    getToken: () => getAzureManagementToken(() => { throw failure; }),
  }, {
    fetchResources: async () => assert.fail("Resource lookup must not run without a token"),
  }), (error) => error === failure);
});

test("waits until the AZD service tag is visible, then continues", async () => {
  const requests = [];
  const responses = [[], [{ name: "db", type: "Microsoft.Sql/servers" }], [staticSite]];
  const result = await waitForServiceResource(lookup, {
    fetchResources: async (url, options) => {
      requests.push({ url: String(url), authorization: options.headers.authorization });
      return resources(responses.shift())();
    },
    sleep: async () => {},
  });
  assert.deepEqual(result, { name: "swa", attempts: 3 });
  assert.match(
    requests[0].url,
    /resourceGroups\/rg-explicit-production\/resources\?api-version=2021-04-01&\$filter=tagName%20eq%20%27azd-service-name%27%20and%20tagValue%20eq%20%27web%27$/,
  );
  assert.equal(requests[0].authorization, "Bearer test-token");
});

test("fails when the tagged service is not visible in time, ambiguous, or the lookup fails", async () => {
  await assert.rejects(
    waitForServiceResource(lookup, { fetchResources: resources([]), sleep: async () => {}, timeoutMs: 0 }),
    /was not visible/,
  );
  await assert.rejects(
    waitForServiceResource(lookup, { fetchResources: resources([staticSite, staticSite]) }),
    /found 2/,
  );
  await assert.rejects(
    waitForServiceResource(lookup, { fetchResources: resources([], 403) }),
    /HTTP 403/,
  );
});
