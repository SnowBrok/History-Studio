// Use Chromium's local favicon service; never request a remote favicon provider.
export function faviconURL(pageURL, getURL = path => chrome.runtime.getURL(path)) {
  let page;
  try { page = new URL(pageURL); } catch { return null; }
  if (!['http:', 'https:'].includes(page.protocol)) return null;
  const url = new URL(getURL('/_favicon/'));
  url.searchParams.set('pageUrl', page.href);
  url.searchParams.set('size', '32');
  return url.href;
}
export function siteIcon(pageURL, {lazy = false} = {}) {
  const img = document.createElement('img');
  img.className = 'site-favicon';
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  img.width = 20;
  img.height = 20;
  img.decoding = 'async';
  if (lazy) img.loading = 'lazy';
  const fallback = chrome.runtime.getURL('icons/globe.svg');
  const source = faviconURL(pageURL);
  if (source) img.addEventListener('error', () => { img.src = fallback; }, {once: true});
  img.src = source || fallback;
  return img;
}
export function populateSiteIcons(root) {
  for (const slot of root.querySelectorAll('[data-favicon-url]')) {
    slot.replaceChildren(siteIcon(slot.dataset.faviconUrl, {lazy: true}));
    slot.removeAttribute('data-favicon-url');
  }
}
