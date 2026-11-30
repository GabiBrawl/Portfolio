import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_ORIGIN, SITEMAP_DATE, escapeHtml, slugify } from './seo-shared.mjs';
import { TOOL_SEO_CATALOG } from './tool-seo-catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function generateSitemap() {
  const index = JSON.parse(await readFile(path.join(root, 'posts/index.json'), 'utf8'));
  const activeProjects = index.filter(entry => !(entry.flags || []).includes('disabled'));

  const urls = [
    { loc: `${SITE_ORIGIN}/`, lastmod: SITEMAP_DATE, priority: '1.0' },
    { loc: `${SITE_ORIGIN}/tool-pages/`, lastmod: SITEMAP_DATE, priority: '0.9' },
    ...TOOL_SEO_CATALOG.map(tool => ({
      loc: `${SITE_ORIGIN}/tool-pages/${tool.slug}/`,
      lastmod: SITEMAP_DATE,
      priority: '0.8'
    })),
    ...activeProjects.map(project => ({
      loc: `${SITE_ORIGIN}/project-pages/${slugify(project.title)}/`,
      lastmod: SITEMAP_DATE,
      priority: '0.7'
    }))
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(entry => `  <url>
    <loc>${escapeHtml(entry.loc)}</loc>
    <lastmod>${escapeHtml(entry.lastmod)}</lastmod>
    <priority>${escapeHtml(entry.priority)}</priority>
  </url>`).join('\n')}
</urlset>
`;

  await writeFile(path.join(root, 'sitemap.xml'), xml);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateSitemap();
}
