import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_EMBED_IMAGE,
  SITE_ORIGIN,
  escapeHtml,
  jsonLdScript,
  renderBreadcrumb,
  slugify
} from './seo-shared.mjs';
import { TOOL_SEO_BY_SLUG, TOOL_SEO_CATALOG } from './tool-seo-catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function renderToolPage(tool) {
  const url = `${SITE_ORIGIN}/tool-pages/${tool.slug}/`;
  const appUrl = `../../?tools=${encodeURIComponent(tool.id)}`;
  const relatedTools = (tool.related || [])
    .map(slug => TOOL_SEO_BY_SLUG[slug])
    .filter(Boolean);

  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: tool.name,
      url,
      description: tool.metaDescription,
      applicationCategory: `${tool.category}Application`,
      operatingSystem: 'Any (Web Browser)',
      browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD'
      },
      featureList: tool.features,
      keywords: tool.keywords,
      author: {
        '@type': 'Person',
        name: 'Gabriel Yassin',
        alternateName: 'GabiBrawl',
        url: `${SITE_ORIGIN}/`
      }
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Portfolio', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: 'Tools', item: `${SITE_ORIGIN}/tool-pages/` },
        { '@type': 'ListItem', position: 3, name: tool.name, item: url }
      ]
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: tool.faqs.map(faq => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer
        }
      }))
    }
  ];

  const styleLinks = [
    '../../assets/css/base.css',
    '../../assets/css/components.css',
    '../../tools/tools.css',
    ...tool.styles.map(href => `../../${href}`),
    '../../assets/css/static-pages.css'
  ].map(href => `  <link rel="stylesheet" href="${escapeHtml(href)}">`).join('\n');

  const scriptTags = [
    '../../tools/registry.js',
    ...tool.scripts.map(src => `../../${src}`),
    '../../tools/static-tool.js'
  ].map(src => `  <script src="${escapeHtml(src)}" defer></script>`).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(tool.seoTitle)}</title>
  <meta name="description" content="${escapeHtml(tool.metaDescription)}">
  <meta name="keywords" content="${escapeHtml(tool.keywords)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${url}">
  <link rel="icon" href="../../favicon.png" type="image/png">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(tool.seoTitle)}">
  <meta property="og:description" content="${escapeHtml(tool.metaDescription)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${DEFAULT_EMBED_IMAGE}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(tool.seoTitle)}">
  <meta name="twitter:description" content="${escapeHtml(tool.metaDescription)}">
  <meta name="twitter:image" content="${DEFAULT_EMBED_IMAGE}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Special+Gothic+Condensed+One&family=Special+Gothic+Expanded+One&display=swap" rel="stylesheet">
${styleLinks}
  ${jsonLdScript(structuredData)}
${scriptTags}
</head>
<body class="static-seo-page">
  <main class="static-seo-container">
    <div class="static-topbar">
      ${renderBreadcrumb([
        { label: 'Portfolio', href: '../../' },
        { label: 'Tools', href: '../' },
        { label: tool.category, href: '../' },
        { label: tool.name }
      ])}
      <div class="static-topbar-actions">
        <a class="inverted-action-button" href="../">All Tools</a>
        <a class="inverted-action-button" href="${appUrl}">Open in Portfolio</a>
      </div>
    </div>

    <header class="static-tool-header">
      <div class="static-tool-heading">
        <span class="static-tool-eyebrow">${escapeHtml(tool.category)} · ${escapeHtml(tool.availability)}</span>
        <h1>${escapeHtml(tool.name)}</h1>
        <p class="static-tool-lead">${escapeHtml(tool.lead)}</p>
      </div>
      <div class="static-tool-share-wrap">
        <button type="button" class="tool-button inverted-action-button" data-share-tool hidden>Share tool</button>
      </div>
    </header>

    <section class="static-tool-stage" aria-label="Interactive ${escapeHtml(tool.name)}">
      <div data-static-tool-root data-tool-id="${escapeHtml(tool.id)}">
        <div class="static-tool-fallback">
          <p>${escapeHtml(tool.metaDescription)}</p>
          <noscript><p>Enable JavaScript to run this interactive tool directly in your browser, or open it in the main portfolio view.</p></noscript>
          <a class="inverted-action-button" href="${appUrl}">Open ${escapeHtml(tool.name)}</a>
        </div>
      </div>
    </section>

    <section class="static-info-grid" aria-label="${escapeHtml(tool.name)} documentation">
      <article class="static-info-card">
        <h2>About ${escapeHtml(tool.name)}</h2>
        ${tool.overview.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('')}
      </article>
      <article class="static-info-card">
        <h2>Key Features</h2>
        <ul class="static-info-list">
          ${tool.features.map(item => `<li>${escapeHtml(item)}</li>`).join('')}
        </ul>
      </article>
      <article class="static-info-card">
        <h2>How to Use</h2>
        <ol class="static-info-list">
          ${tool.howTo.map(step => `<li>${escapeHtml(step)}</li>`).join('')}
        </ol>
      </article>
      <article class="static-info-card">
        <h2>Privacy &amp; Processing</h2>
        <p>${escapeHtml(tool.privacy)}</p>
      </article>
    </section>

    <section class="static-faq-section" aria-labelledby="tool-faq-heading">
      <h2 id="tool-faq-heading">Frequently Asked Questions</h2>
      <dl class="static-faq-list">
        ${tool.faqs.map(faq => `
          <div class="static-faq-item">
            <dt>${escapeHtml(faq.question)}</dt>
            <dd>${escapeHtml(faq.answer)}</dd>
          </div>`).join('')}
      </dl>
    </section>

    <section class="static-related-section" aria-labelledby="related-tools-heading">
      <h2 id="related-tools-heading">Related Online Tools</h2>
      <div class="static-related-grid">
        ${relatedTools.map(item => `
          <a class="static-related-link" href="../${escapeHtml(item.slug)}/">
            <strong>${escapeHtml(item.name)}</strong>
            <span>${escapeHtml(item.lead)}</span>
          </a>`).join('')}
        <a class="static-related-link" href="../">
          <strong>Browse All ${TOOL_SEO_CATALOG.length} Tools</strong>
          <span>Networking, security, electronics, design, codes, and time utilities.</span>
        </a>
      </div>
    </section>

    <footer class="static-footer-links">
      <a href="../../">← Back to Gabriel Yassin's Portfolio</a>
      <a href="../">Tools Directory</a>
      <a href="${appUrl}">Interactive Portfolio View</a>
    </footer>
  </main>
</body>
</html>
`.replace(/[ \t]+$/gm, '');
}

function renderToolsHub(activeProjects) {
  const url = `${SITE_ORIGIN}/tool-pages/`;
  const title = "Free Online Developer, Security & Electronics Tools | Gabriel Yassin's Portfolio";
  const description = 'Browse 13 free browser-based utilities: subnet calculator, password & passphrase generator, TOTP 2FA generator, SHA hash generator, QR scanner & generator, Base64, resistor codes, audio frequency sweep, color palettes, Unicode text styles, invisible characters, and world clock.';
  const categories = [...new Set(TOOL_SEO_CATALOG.map(entry => entry.category))];

  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: "Gabriel Yassin's Online Tools",
      url,
      description,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: TOOL_SEO_CATALOG.map((tool, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: tool.name,
          url: `${SITE_ORIGIN}/tool-pages/${tool.slug}/`
        }))
      }
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Portfolio', item: `${SITE_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: 'Tools', item: url }
      ]
    }
  ];

  const categoriesHtml = categories.map(category => {
    const entries = TOOL_SEO_CATALOG.filter(entry => entry.category === category);
    return `
      <section class="static-hub-category" aria-labelledby="cat-${escapeHtml(slugify(category))}">
        <h2 id="cat-${escapeHtml(slugify(category))}">${escapeHtml(category)}</h2>
        <div class="static-hub-grid">
          ${entries.map(tool => `
            <a class="static-hub-card" href="./${escapeHtml(tool.slug)}/">
              <h3>${escapeHtml(tool.name)}</h3>
              <p>${escapeHtml(tool.lead)}</p>
              <div class="static-hub-tags">
                <span>${escapeHtml(tool.availability)}</span>
                <span>${escapeHtml(tool.category)}</span>
              </div>
            </a>`).join('')}
        </div>
      </section>`;
  }).join('');

  const projectsHtml = activeProjects.length ? `
    <section class="static-related-section" aria-labelledby="hub-projects-heading">
      <h2 id="hub-projects-heading">Featured Hardware &amp; Software Projects</h2>
      <div class="static-related-grid">
        ${activeProjects.map(project => `
          <a class="static-related-link" href="../project-pages/${escapeHtml(slugify(project.title))}/">
            <strong>${escapeHtml(project.title)}</strong>
            <span>${escapeHtml(project.description)}</span>
          </a>`).join('')}
      </div>
    </section>` : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${url}">
  <link rel="icon" href="../favicon.png" type="image/png">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${DEFAULT_EMBED_IMAGE}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${DEFAULT_EMBED_IMAGE}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Special+Gothic+Condensed+One&family=Special+Gothic+Expanded+One&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/css/base.css">
  <link rel="stylesheet" href="../assets/css/components.css">
  <link rel="stylesheet" href="../assets/css/static-pages.css">
  ${jsonLdScript(structuredData)}
</head>
<body class="static-seo-page">
  <main class="static-seo-container">
    <div class="static-topbar">
      ${renderBreadcrumb([
        { label: 'Portfolio', href: '../' },
        { label: 'Tools' }
      ])}
      <div class="static-topbar-actions">
        <a class="inverted-action-button" href="../">Portfolio Home</a>
        <a class="inverted-action-button" href="../?tools">Interactive Catalog</a>
      </div>
    </div>

    <header class="static-tool-header">
      <div class="static-tool-heading">
        <span class="static-tool-eyebrow">13 Browser Utilities · No Sign-up</span>
        <h1>Online Developer, Security &amp; Electronics Tools</h1>
        <p class="static-tool-lead">${escapeHtml(description)}</p>
      </div>
    </header>

    <div class="static-hub-categories">
      ${categoriesHtml}
    </div>

    ${projectsHtml}

    <footer class="static-footer-links">
      <a href="../">← Back to Gabriel Yassin's Portfolio</a>
      <a href="../?tools">Open Interactive Catalog</a>
    </footer>
  </main>
</body>
</html>
`.replace(/[ \t]+$/gm, '');
}

export async function generateToolPages() {
  const index = JSON.parse(await readFile(path.join(root, 'posts/index.json'), 'utf8'));
  const activeProjects = index.filter(entry => !(entry.flags || []).includes('disabled'));

  await mkdir(path.join(root, 'tool-pages'), { recursive: true });
  await writeFile(path.join(root, 'tool-pages', 'index.html'), renderToolsHub(activeProjects));

  for (const tool of TOOL_SEO_CATALOG) {
    const dir = path.join(root, 'tool-pages', tool.slug);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'index.html'), renderToolPage(tool));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateToolPages();
}
