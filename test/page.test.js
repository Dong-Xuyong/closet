import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import test from "node:test";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("the page is a static GitHub Pages shell wired to dong-ui", () => {
  assert.match(html, /href="dong-ui\/theme\.css\?v=9"/);
  assert.match(html, /src="dong-ui\/theme\.js\?v=8"/);
  assert.match(html, /src="dong-ui\/gh-sync\.js"/);
  assert.match(html, /src="js\/app\.js\?v=7"/);
  assert.match(html, /href="styles\.css\?v=7"/);
  assert.match(html, /href="https:\/\/dong-xuyong\.github\.io\/"/);
  assert.match(html, /<h1 class="dong-topbar__title"><a href="https:\/\/dong-xuyong\.github\.io\/" title="Back to Hub">Closet<\/a><\/h1>/);
  assert.match(html, /<html lang="en" data-dong-ui>/);
  assert.equal(html.includes("dong-home-link"), false);
  assert.equal(html.includes("data-dong-theme-toggle"), false);
  assert.match(html, /data-view="today"/);
  assert.match(html, /data-view="closet"/);
  assert.match(html, /data-view="history"/);
  assert.equal(html.includes("photo.thumb"), false);
  const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.match(app, /href="#review"/);
  assert.match(app, /Review \$\{count\} suggestions/);
  assert.match(app, /from "\.\/model\.js\?v=6"/);
  assert.equal(app.includes('from "./model.js"'), false);
  assert.match(app, /New suggestions will show up here/);
  assert.equal(app.includes("another writer"), false);
});

test("app modules parse", () => {
  for (const file of ["js/app.js", "js/engine.js", "js/merge.js", "js/model.js", "js/startup.js", "js/vocab.js", "js/weather.js", "dong-ui/gh-sync.js"]) {
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr || file);
  }
});
