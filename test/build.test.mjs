// Builds a real Astro site with the loaders; only the Automatio API is replaced.
import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { after, before, beforeEach, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { build } from "astro";

let calls = [];
let down = false;
let root;
const realFetch = globalThis.fetch;

globalThis.fetch = async (input, init) => {
  const url = String(input);
  if (!url.startsWith("https://automatio.ai/")) return realFetch(input, init);
  const body = JSON.parse(init.body);
  calls.push({ url: url.split("/").at(-1), body, key: new Headers(init.headers).get("authorization") });
  if (down) return Response.json({ error: "No credits left." }, { status: 402 });
  return Response.json({
    success: true,
    data: url.endsWith("web_search")
      ? { results: [{ title: "First", url: "https://a.example" }, { title: "Second", url: "https://b.example" }] }
      : { url: body.url, title: "Docs", content: "# Hello\n\nSome **text**." },
  });
};

const html = () => readFile(`${root}/dist/index.html`, "utf8");
const buildSite = (cache = ".cache") => build({ root, cacheDir: `${root}/${cache}`, logLevel: "error" });

before(async () => {
  // Inside this package, so that the site finds `astro`.
  root = await mkdtemp(fileURLToPath(new URL("./tmp-", import.meta.url)));
  await cp(new URL("./site", import.meta.url), root, { recursive: true });
});
beforeEach(() => { calls = []; });
after(async () => {
  await sleep(1000); // Astro saves its cache a moment after a build ends, also after a failed one.
  await rm(root, { recursive: true, force: true });
});

test("a build fills the collections", async () => {
  await buildSite();
  const page = await html();
  assert.match(page, /href="https:\/\/a\.example">1 First.*2 Second/s);
  assert.match(page, /Docs: # Hello/);
  assert.match(page, /<h1[^>]*>Hello<\/h1>/);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls.find(({ url }) => url === "web_search").body, { query: "astro news" });
  assert.ok(calls.every(({ key }) => key === "Bearer test-key"));
});

test("the next build uses the saved entries", async () => {
  await buildSite();
  assert.equal(calls.length, 0);
  assert.match(await html(), /1 First/);
});

test("old entries stay when the API refuses", async () => {
  process.env.REFRESH_HOURS = "0";
  down = true;
  await buildSite();
  assert.ok(calls.length >= 3);
  assert.match(await html(), /1 First/);
});

test("the build fails when there is nothing saved", async () => {
  await assert.rejects(buildSite(".empty-cache"), /No credits left/);
});
