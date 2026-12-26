/* The photo credits page. It reads the shop's own CREDITS.md, so there is one list to keep up to date. */
import { html, useState, useEffect, useTitle } from './ui.js';

/* Table rows look like: | `file.webp` | [Name](profile) | page |   The people with the most photos come first. */
export function readCredits(text) {
  const people = new Map();
  for (const line of text.split('\n')) {
    const [, files, name, page] = line.split('|').map(x => x.trim()), file = files?.match(/`([\w-]+)\.webp`/)?.[1];
    if (!file || !/^https:/.test(page || '')) continue;
    const [, label, url] = name.match(/^\[(.+)\]\((https:.+)\)$/) || [, name, ''];
    if (!people.has(label)) people.set(label, { name: label, url, photos: [] });
    people.get(label).photos.push({ file, page });
  }
  return [...people.values()].sort((a, b) => b.photos.length - a.photos.length || a.name.replace('@', '').localeCompare(b.name.replace('@', '')));
}

const Out = ({ href, children, ...rest }) => html`<a href=${href} target="_blank" rel="noopener" ...${rest}>${children}</a>`;

export function CreditsPage({ shop }) {
  const [list, setList] = useState([]); useTitle(`Photo credits, ${shop.cfg.name}`);
  useEffect(() => { fetch('CREDITS.md').then(r => r.ok ? r.text() : '').then(t => setList(readCredits(t)), () => {}); }, []);
  return html`<main id="main" class="cred"><h1>Photo credits</h1>
    <p>Every picture here is a real stock photo from Pexels or Unsplash, free to use. Thank you to the people who took them.</p>
    <ul>${list.map(x => html`<li key=${x.name}><h2>${x.url ? html`<${Out} href=${x.url}>${x.name}<//>` : x.name}</h2><div>${x.photos.map(p => html`<${Out} key=${p.file} href=${p.page} aria-label=${`${p.file.replace(/-/g, ' ')}, photo by ${x.name}`}><img src=${`assets/${p.file}@s.webp`} alt="" height="84" loading="lazy" decoding="async"/><//>`)}</div></li>`)}</ul>
    <p class="cred-f">The licences, and the credits for the lettering, icons and code, are in <${Out} href="CREDITS.md">the full list<//>.</p></main>`;
}
