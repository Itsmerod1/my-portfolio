// assets/js/public/common.js - pieces shared by index.html and project-details.html
import { supabase } from '/config/supabase.js';
import { $, $$, esc, icon, safeUrl, wireThemeButtons, applyAccent, setMeta } from '/assets/js/shared/ui.js';

export const SOCIALS = [
  ['github_url', 'github', 'GitHub'],
  ['linkedin_url', 'linkedin', 'LinkedIn'],
  ['facebook_url', 'facebook', 'Facebook'],
  ['twitter_url', 'twitter', 'X / Twitter'],
  ['instagram_url', 'instagram', 'Instagram'],
];

export function socialLinks(profile, cls = 'btn btn-ghost btn-icon') {
  return SOCIALS.filter(([k]) => profile?.[k])
    .map(([k, ic, label]) => `<a class="${cls}" href="${esc(safeUrl(profile[k]))}" target="_blank" rel="noopener noreferrer" aria-label="${label}" title="${label}">${icon(ic)}</a>`)
    .join('');
}

export function initials(profile) {
  const src = (profile?.full_name || profile?.nickname || 'P').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** Fetch profile + settings (both are public-read). */
export async function loadBasics() {
  const [p, s] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', 1).maybeSingle(),
    supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
  ]);
  return { profile: p.data, settings: s.data, error: p.error || s.error };
}

export function applySettings(settings, profile) {
  if (settings) {
    applyAccent(settings.accent_color);
    $$('[data-section]').forEach((el) => {
      if (settings[`show_${el.dataset.section}`] === false) el.hidden = true;
    });
  }
}

export function applySeo({ title, description, image, url }) {
  if (title) {
    document.title = title;
    setMeta('og:title', title, 'property');
    setMeta('twitter:title', title);
  }
  if (description) {
    setMeta('description', description);
    setMeta('og:description', description, 'property');
    setMeta('twitter:description', description);
  }
  if (image) { setMeta('og:image', image, 'property'); setMeta('twitter:image', image); }
  setMeta('og:url', url || location.href, 'property');
}

export function renderChrome(profile, settings) {
  $$('[data-logo-mark]').forEach((el) => (el.textContent = initials(profile)));
  $$('[data-logo-name]').forEach((el) => (el.textContent = profile?.nickname || profile?.full_name || 'Portfolio'));
  const footer = $('#footer-content');
  if (footer) {
    const year = new Date().getFullYear();
    const copy = settings?.footer_text || `© ${year} ${profile?.full_name || ''}`.trim();
    const navLinks = [['about', 'About'], ['skills', 'Skills'], ['projects', 'Projects'], ['certificates', 'Certificates'], ['contact', 'Contact']]
      .filter(([k]) => settings?.[`show_${k}`] !== false)
      .map(([k, l]) => `<li><a href="/#${k}">${l}</a></li>`).join('');
    footer.innerHTML = `
      <div>
        <p class="copy">${esc(copy)}</p>
        <div class="social-row">${socialLinks(profile)}</div>
      </div>
      <ul class="footer-links">${navLinks}</ul>`;
  }
}

export function wireChrome() {
  wireThemeButtons();
  const burger = $('#burger'), links = $('#nav-links');
  if (burger && links) {
    burger.innerHTML = icon('menu');
    burger.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      burger.setAttribute('aria-expanded', String(open));
      burger.innerHTML = icon(open ? 'x' : 'menu');
    });
    links.addEventListener('click', (e) => {
      if (e.target.closest('a')) { links.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); burger.innerHTML = icon('menu'); }
    });
  }
  const top = $('#toTop');
  if (top) {
    top.innerHTML = icon('arrowUp');
    top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    addEventListener('scroll', () => top.classList.toggle('show', scrollY > 600), { passive: true });
  }
}
