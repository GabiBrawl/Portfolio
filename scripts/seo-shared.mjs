export const SITE_ORIGIN = 'https://www.gabibrawl.dev';
export const DEFAULT_EMBED_IMAGE = `${SITE_ORIGIN}/assets/images/embed.png`;
export const SITEMAP_DATE = '2026-11-30';

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[character]));

export function slugify(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function normalizeAssetUrl(rawUrl) {
  const value = String(rawUrl ?? '').trim();
  if (!value) return DEFAULT_EMBED_IMAGE;
  return value.replace(/^https:\/\/gabibrawl\.github\.io\/Portfolio\//i, `${SITE_ORIGIN}/`);
}

export function jsonLdScript(data) {
  const safeJson = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${safeJson}</script>`;
}

export function renderBreadcrumb(items) {
  return `<nav class="static-breadcrumb" aria-label="Breadcrumb">${items.map((item, index) => {
    const separator = index > 0 ? '<span class="static-breadcrumb-sep" aria-hidden="true">/</span>' : '';
    if (item.href) {
      return `${separator}<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`;
    }
    return `${separator}<span aria-current="page">${escapeHtml(item.label)}</span>`;
  }).join('')}</nav>`;
}

export function parseMonthYearToIso(label, fallback = SITEMAP_DATE) {
  const match = /^([A-Za-z]{3})\s+(\d{4})$/.exec(String(label ?? '').trim());
  if (!match) return fallback;
  const months = {
    Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
    Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12'
  };
  const month = months[match[1]];
  return month ? `${match[2]}-${month}-01` : fallback;
}
