const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const SITE_ORIGIN = 'https://www.gabibrawl.dev';
const RELAY_CHAT_REDIRECT = path.join('tool-pages', 'relay-chat', 'index.html');

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function collectHtmlFiles(dirRel) {
  const results = [];
  const walk = rel => {
    const abs = path.join(root, rel);
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
      const nextRel = path.join(rel, entry.name);
      if (entry.isDirectory()) walk(nextRel);
      else if (entry.name.endsWith('.html')) results.push(nextRel);
    }
  };
  walk(dirRel);
  return results.sort();
}

test('every registered portfolio tool has a static SEO page and app.js slug mapping', async () => {
  const { TOOL_SEO_CATALOG } = await import('./tool-seo-catalog.mjs');
  const toolFiles = fs.readdirSync(path.join(root, 'tools'), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(path.join(root, 'tools', entry.name, 'index.js')))
    .map(entry => entry.name)
    .sort();

  const catalogIds = TOOL_SEO_CATALOG.map(entry => entry.id).sort();
  assert.deepEqual(catalogIds, toolFiles);

  const appSource = read('assets/js/app.js');
  for (const tool of TOOL_SEO_CATALOG) {
    assert(appSource.includes(`${tool.id}: '${tool.slug}'`) || appSource.includes(`'${tool.id}': '${tool.slug}'`), `app.js missing TOOL_PAGE_SLUGS entry for ${tool.id}`);
    assert(fs.existsSync(path.join(root, 'tool-pages', tool.slug, 'index.html')), `Missing static page for ${tool.slug}`);
  }
  assert(fs.existsSync(path.join(root, 'tool-pages', 'index.html')), 'Missing tool-pages/index.html');
});

test('static project and tool pages have no redirects and pass canonical, asset, and JSON-LD checks', () => {
  const htmlFiles = [...collectHtmlFiles('project-pages'), ...collectHtmlFiles('tool-pages')]
    .filter(relPath => relPath !== RELAY_CHAT_REDIRECT);
  assert(htmlFiles.length >= 18);

  for (const relPath of htmlFiles) {
    const html = read(relPath);
    assert(!/window\.location\.(replace|assign|href)/i.test(html), `${relPath} must not contain a JS redirect`);
    assert(!/http-equiv=["']refresh["']/i.test(html), `${relPath} must not contain a meta refresh redirect`);

    const canonicalMatch = html.match(/<link rel="canonical" href="([^"]+)">/);
    assert(canonicalMatch, `${relPath} is missing canonical link`);
    const expectedPath = '/' + relPath.replace(/index\.html$/, '').replace(/\\/g, '/');
    assert.equal(canonicalMatch[1], `${SITE_ORIGIN}${expectedPath}`);

    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert(ldMatches.length >= 1, `${relPath} is missing JSON-LD structured data`);
    for (const match of ldMatches) {
      JSON.parse(match[1]);
    }

    const dir = path.dirname(path.join(root, relPath));
    for (const attrMatch of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const target = attrMatch[1];
      if (/^(?:https?:|mailto:|#|\?)/i.test(target)) continue;
      const cleanTarget = target.split(/[?#]/)[0];
      const resolved = path.resolve(dir, cleanTarget);
      const exists = fs.existsSync(resolved) || fs.existsSync(path.join(resolved, 'index.html'));
      assert(exists, `${relPath} references missing local path: ${target}`);
    }
  }
});

test('legacy Relay Chat routes preserve invite fragments at the new origin', () => {
  const relayChatUrl = 'https://chat.gabibrawl.dev/';
  const redirectPage = read(RELAY_CHAT_REDIRECT);
  assert(redirectPage.includes(`<link rel="canonical" href="${relayChatUrl}">`));
  assert(redirectPage.includes('<meta name="robots" content="noindex">'));
  const redirectScript = redirectPage.match(/<script>([\s\S]*?)<\/script>/)[1];

  for (const [source, search] of [[redirectScript, ''], [read('assets/js/app.js'), '?tools=relay-chat']]) {
    const hash = '#room=0123456789abcdef0123456789abcdef&protected=1';
    let destination;
    const location = { search, hash, replace: url => { destination = url; } };
    vm.runInNewContext(source, { window: { location }, URLSearchParams });
    assert.equal(destination, relayChatUrl + hash);
  }
});

test('sitemap.xml matches active pages on disk, respects robots.txt, and has no broken or non-canonical URLs', () => {
  const xml = read('sitemap.xml');
  const robots = read('robots.txt');
  const disallowed = [...robots.matchAll(/^Disallow:\s*(\S+)/gm)].map(match => match[1]);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);

  assert(locs.length >= 19);
  assert(!locs.some(loc => loc.includes('/discord/')), 'sitemap.xml must not contain /discord/');

  for (const loc of locs) {
    assert(loc.startsWith(`${SITE_ORIGIN}/`), `Expected canonical origin in sitemap: ${loc}`);
    const urlPath = loc.slice(SITE_ORIGIN.length);
    for (const rule of disallowed) {
      assert(!urlPath.startsWith(rule), `Sitemap URL ${urlPath} is blocked by robots.txt rule ${rule}`);
    }

    const fileRel = urlPath === '/' ? 'index.html' : path.join(urlPath.slice(1), 'index.html');
    assert(fs.existsSync(path.join(root, fileRel)), `Missing file for sitemap URL ${loc}`);

    if (fileRel !== 'index.html') {
      const html = read(fileRel);
      assert(!/<meta name="robots" content="[^"]*noindex/i.test(html), `Sitemap URL ${loc} has noindex`);
      assert(html.includes(`<link rel="canonical" href="${loc}">`), `Sitemap URL ${loc} lacks matching self-canonical`);
    }
  }
});

test('index.html and posts metadata point to www.gabibrawl.dev and SW MANAGED_URLS exist on disk', () => {
  const indexHtml = read('index.html');
  assert(indexHtml.includes('<title>'), 'index.html must include a fallback <title>');
  assert(!indexHtml.includes('<link rel="canonical"'), 'index.html must let app.js inject canonical per route');
  assert(!indexHtml.includes('gabibrawl.github.io/Portfolio'), 'index.html has stale github.io metadata');

  for (const file of fs.readdirSync(path.join(root, 'posts')).filter(name => /^post\d+\.json$/.test(name))) {
    const content = read(path.join('posts', file));
    assert(!content.includes('gabibrawl.github.io/Portfolio'), `posts/${file} has stale github.io metadata`);
  }

  const sw = read('sw.js');
  const managed = sw.match(/MANAGED_URLS\s*=\s*\[([\s\S]*?)\]/);
  assert(managed, 'sw.js must define MANAGED_URLS');
  const urls = [...managed[1].matchAll(/'([^']+)'/g)].map(([, url]) => url);
  for (const url of urls) {
    if (!url.startsWith('/')) continue;
    const file = url.slice(1) + (url.endsWith('/') ? 'index.html' : '');
    assert(fs.existsSync(path.join(root, file)), `sw.js MANAGED_URLS entry missing on disk: ${url}`);
  }
});
