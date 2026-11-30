import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_EMBED_IMAGE,
  SITE_ORIGIN,
  escapeHtml,
  jsonLdScript,
  normalizeAssetUrl,
  parseMonthYearToIso,
  renderBreadcrumb,
  slugify
} from './seo-shared.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function processText(text) {
  let html = String(text ?? '').replace(/\n\n/g, '</p><p>');
  html = html.replace(/__(.*?)__/g, '<u>$1</u>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<!\*)\*(?!\*)([^*]+?)(?<!\*)\*(?!\*)/g, '<em>$1</em>')
    .replace(/(?<!_)_([^_]+?)_(?!_)/g, '<em>$1</em>')
    .replace(/~~(.*?)~~/g, '<del>$1</del>')
    .replace(/`([^`]+?)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\n/g, '<br>');
  return `<p>${html}</p>`;
}

function renderProject(project, id, activeProjects) {
  const slug = slugify(project.title);
  const url = `${SITE_ORIGIN}/project-pages/${slug}/`;
  const title = project.metaTitle || `${project.title} | Gabriel Yassin`;
  const description = project.description || project.subtitle || '';
  const image = project.cardImage
    ? `${SITE_ORIGIN}/${project.cardImage.replace(/^\//, '')}`
    : normalizeAssetUrl(project.metaImage) || DEFAULT_EMBED_IMAGE;
  const isDisabled = Array.isArray(project.flags) && project.flags.includes('disabled');
  const robots = isDisabled ? 'noindex, follow' : 'index, follow';

  const sections = (project.content || []).map(section => `
    <section class="project-section">
      <h2>${escapeHtml(section.heading)}</h2>
      ${section.text ? processText(section.text) : ''}
      ${section.list?.length ? `<ul>${section.list.map(item => `<li>${processText(item)}</li>`).join('')}</ul>` : ''}
      ${section.textAfter ? processText(section.textAfter) : ''}
    </section>`).join('');

  const gallery = project.gallery?.length ? `
    <div class="gallery-strip" aria-label="${escapeHtml(project.title)} project gallery">
      ${project.gallery.map(item => `<a class="gallery-strip-item" href="../../${escapeHtml(item.src)}"><img src="../../${escapeHtml(item.src)}" alt="${escapeHtml(item.alt || item.caption || project.title)}" loading="lazy"><span class="static-gallery-caption">${escapeHtml(item.caption || '')}</span></a>`).join('')}
    </div>` : '';

  const projectLinks = (project.links || [])
    .map(link => `<a class="inverted-action-button" href="${escapeHtml(link.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.text)}</a>`)
    .join('');

  const otherProjects = activeProjects.filter(entry => entry.id !== id);
  const relatedProjectsHtml = otherProjects.length ? `
    <section class="static-related-section" aria-labelledby="related-projects-heading">
      <h2 id="related-projects-heading">More Projects &amp; Tools</h2>
      <div class="static-related-grid">
        ${otherProjects.map(entry => `
          <a class="static-related-link" href="../${escapeHtml(slugify(entry.title))}/">
            <strong>${escapeHtml(entry.title)}</strong>
            <span>${escapeHtml(entry.description)}</span>
          </a>`).join('')}
        <a class="static-related-link" href="../../tool-pages/">
          <strong>Online Tools Directory</strong>
          <span>13 browser-based utilities for networking, security, electronics, design, and codes.</span>
        </a>
      </div>
    </section>` : '';

  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: project.title,
      headline: project.title,
      description,
      url,
      image,
      dateModified: parseMonthYearToIso(project.lastUpdated),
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
        { '@type': 'ListItem', position: 2, name: project.title, item: url }
      ]
    }
  ];

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="${robots}">
  <link rel="canonical" href="${url}">
  <link rel="icon" href="../../favicon.png" type="image/png">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${image}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Special+Gothic+Condensed+One&family=Special+Gothic+Expanded+One&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../../assets/css/base.css">
  <link rel="stylesheet" href="../../assets/css/components.css">
  <link rel="stylesheet" href="../../assets/css/project-detail.css">
  <link rel="stylesheet" href="../../assets/css/gallery.css">
  <link rel="stylesheet" href="../../assets/css/static-pages.css">
  ${jsonLdScript(structuredData)}
</head>
<body class="static-project-page">
  <main class="project-detail static-project-detail">
    <div class="static-topbar">
      ${renderBreadcrumb([
        { label: 'Portfolio', href: '../../' },
        { label: 'Projects', href: '../../' },
        { label: project.title }
      ])}
      <div class="static-topbar-actions">
        <a class="inverted-action-button" href="../../tool-pages/">All Tools</a>
        <a class="inverted-action-button" href="../../?post=${encodeURIComponent(id)}">Interactive View</a>
      </div>
    </div>
    <header class="project-header">
      <div class="title-block">
        <h1>${escapeHtml(project.title)}</h1>
        ${project.subtitle ? `<p class="project-subtitle">${escapeHtml(project.subtitle)}</p>` : ''}
        ${projectLinks ? `<div class="project-links">${projectLinks}</div>` : ''}
      </div>
    </header>
    ${gallery}
    <article class="project-content">${sections}</article>
    ${project.lastUpdated ? `<p class="project-last-updated">Last updated ${escapeHtml(project.lastUpdated)}</p>` : ''}
    ${relatedProjectsHtml}
    <nav class="static-project-navigation" aria-label="Project navigation">
      <a class="back-link" href="../../">← Back to Portfolio</a>
      <a class="static-project-open" href="../../?post=${encodeURIComponent(id)}">Open this project in the interactive portfolio</a>
    </nav>
  </main>
</body>
</html>
`.replace(/[ \t]+$/gm, '');
}

export async function generateProjectPages() {
  const index = JSON.parse(await readFile(path.join(root, 'posts/index.json'), 'utf8'));
  const activeProjects = index.filter(entry => !(entry.flags || []).includes('disabled'));

  for (const entry of index) {
    const project = JSON.parse(await readFile(path.join(root, 'posts', `post${entry.id}.json`), 'utf8'));
    const slug = slugify(project.title);
    const directory = path.join(root, 'project-pages', slug);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, 'index.html'), renderProject(project, entry.id, activeProjects));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateProjectPages();
}
