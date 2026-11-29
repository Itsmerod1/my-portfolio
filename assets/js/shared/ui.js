
// assets/js/shared/ui.js
// Helpers used by the public site AND the admin dashboard.

/* ---------------- DOM Helpers ---------------- */

export const $ = (sel, root = document) => root.querySelector(sel);

export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];


/** Escape text before putting it in innerHTML. */
export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));


/** Only allow http(s) links/images coming from the database. */
export function safeUrl(u) {
  try {
    const x = new URL(u);
    return ['http:', 'https:'].includes(x.protocol) ? x.href : '#';
  } catch {
    return '#';
  }
}


export const debounce = (fn, ms = 250) => {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};


export const slugify = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);


export const parseList = (s) =>
  [...new Set(
    String(s || '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
  )];


export function formatDate(d, withTime = false) {
  if (!d) return '';

  const date = new Date(d);

  if (isNaN(date)) return '';

  const opts = withTime
    ? {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      }
    : {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: /^\d{4}-\d{2}-\d{2}$/.test(d) ? 'UTC' : undefined
      };

  return date.toLocaleString('en-PH', opts);
}


export const isEmail = (s) =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);


export const isHttpUrl = (s) => {
  try {
    return ['http:', 'https:'].includes(new URL(s).protocol);
  } catch {
    return false;
  }
};


/* ---------------- Icons (Feather-style, inline SVG) ---------------- */

const P = {
  sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>',

  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',

  menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',

  x: '<path d="M18 6L6 18M6 6l12 12"/>',

  mail: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M22 6l-10 7L2 6"/>',

  github: '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>',

  linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',

  facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',

  twitter: '<path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"/>',

  instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/>',

  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>',

  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',

  trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',

  plus: '<path d="M12 5v14M5 12h14"/>',

  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',

  arrowUp: '<path d="M12 19V5M5 12l7-7 7 7"/>',

  arrowLeft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',

  search: '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>',

  star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',

  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',

  award: '<circle cx="12" cy="8" r="7"/><path d="M8.21 13.89L7 23l5-3 5 3-1.21-9.12"/>',

  code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',

  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',

  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',

  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',

  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',

  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',

  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',

  check: '<path d="M20 6L9 17l-5-5"/>',

  mapPin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',

  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',

  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>'
};


export function icon(name, size = 18) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}


/* ---------------- Theme ---------------- */

// Theme mode is separate from accent color.
// Local storage is used ONLY for Light/Dark Mode.

const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },

  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      // Storage unavailable.
    }
  }
};


export function initTheme() {
  const saved = store.get('theme');

  const t = saved ||
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  document.documentElement.dataset.theme = t;
}


export function toggleTheme() {
  const next =
    document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';

  document.documentElement.dataset.theme = next;

  store.set('theme', next);

  $$('[data-theme-toggle]').forEach(syncThemeButton);
}


export function syncThemeButton(btn) {
  const dark = document.documentElement.dataset.theme === 'dark';

  btn.innerHTML = icon(dark ? 'sun' : 'moon');

  btn.setAttribute(
    'aria-label',
    dark ? 'Switch to light mode' : 'Switch to dark mode'
  );

  btn.title = btn.getAttribute('aria-label');
}


export function wireThemeButtons() {
  $$('[data-theme-toggle]').forEach((b) => {
    syncThemeButton(b);
    b.addEventListener('click', toggleTheme);
  });
}


/* ---------------- Accent Color ---------------- */

/**
 * Apply accent color received from Supabase.
 *
 * Single source of truth:
 * public.site_settings.accent_color
 *
 * No default accent color.
 * No localStorage accent color.
 * No hardcoded pink fallback.
 */
export function applyAccent(hex) {
  const root = document.documentElement;

  // Clear any previously applied accent.
  root.style.removeProperty('--accent');

  // Validate the Supabase value.
  if (
    typeof hex !== 'string' ||
    !/^#[0-9a-f]{6}$/i.test(hex.trim())
  ) {
    console.error(
      'Invalid or missing accent_color from Supabase:',
      hex
    );

    return false;
  }

  // Apply the saved Supabase accent color.
  root.style.setProperty('--accent', hex.trim());

  return true;
}


/* ---------------- Toasts ---------------- */

export function toast(message, type = 'success') {
  let box = $('#toasts');

  if (!box) {
    box = document.createElement('div');

    box.id = 'toasts';
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');

    document.body.appendChild(box);
  }

  const el = document.createElement('div');

  el.className = `toast toast-${type}`;

  el.innerHTML = `
    <span>${esc(message)}</span>
    <button type="button" aria-label="Dismiss">
      ${icon('x', 16)}
    </button>
  `;

  const close = () => el.remove();

  el.querySelector('button').addEventListener('click', close);

  box.appendChild(el);

  setTimeout(close, type === 'error' ? 6500 : 3800);
}


/* ---------------- Modal + Confirm ---------------- */

export function openModal(title, html, { wide = false, onClose } = {}) {
  const prevFocus = document.activeElement;

  const overlay = document.createElement('div');

  overlay.className = 'modal-overlay';

  overlay.innerHTML = `
    <div class="modal ${wide ? 'modal-wide' : ''}"
         role="dialog"
         aria-modal="true"
         aria-label="${esc(title)}">

      <div class="modal-head">
        <h2>${esc(title)}</h2>

        <button type="button"
                class="btn btn-ghost btn-icon"
                data-close
                aria-label="Close">
          ${icon('x')}
        </button>
      </div>

      <div class="modal-body">${html}</div>
    </div>
  `;

  document.body.appendChild(overlay);

  document.body.classList.add('no-scroll');

  const close = () => {
    overlay.remove();

    if (!$('.modal-overlay')) {
      document.body.classList.remove('no-scroll');
    }

    document.removeEventListener('keydown', onKey);

    prevFocus?.focus?.();

    onClose?.();
  };

  const onKey = (e) => {
    if (
      e.key === 'Escape' &&
      overlay === [...$$('.modal-overlay')].pop()
    ) {
      close();
    }
  };

  document.addEventListener('keydown', onKey);

  overlay.addEventListener('mousedown', (e) => {
    if (e.target === overlay) {
      close();
    }
  });

  overlay.querySelector('[data-close]').addEventListener('click', close);

  const first = overlay.querySelector(
    'input,select,textarea,button:not([data-close])'
  );

  (first || overlay.querySelector('[data-close]')).focus();

  return {
    el: overlay,
    body: overlay.querySelector('.modal-body'),
    close
  };
}


export function confirmDialog(
  message,
  {
    confirmText = 'Confirm',
    danger = false,
    title = 'Are you sure?'
  } = {}
) {
  return new Promise((resolve) => {
    let done = false;

    const m = openModal(
      title,
      `
        <p class="confirm-text">${esc(message)}</p>

        <div class="form-actions">
          <button type="button" class="btn" data-no>
            Cancel
          </button>

          <button type="button"
                  class="btn ${danger ? 'btn-danger' : 'btn-primary'}"
                  data-yes>
            ${esc(confirmText)}
          </button>
        </div>
      `,
      {
        onClose: () => {
          if (!done) resolve(false);
        }
      }
    );

    m.el.querySelector('[data-no]').addEventListener('click', () => {
      done = true;
      m.close();
      resolve(false);
    });

    m.el.querySelector('[data-yes]').addEventListener('click', () => {
      done = true;
      m.close();
      resolve(true);
    });
  });
}


/** Full-size image viewer. */
export function openLightbox(url, alt = '') {
  return openModal(
    alt || 'Image preview',
    `<img class="lightbox-img" src="${esc(safeUrl(url))}" alt="${esc(alt)}">`,
    { wide: true }
  );
}


/* ---------------- Button Loading ---------------- */

export function setBusy(button, busy, label) {
  if (!button) return;

  if (busy) {
    button.dataset.label = button.innerHTML;
    button.disabled = true;

    button.innerHTML = `
      <span class="spinner"></span>
      ${esc(label || 'Please wait…')}
    `;
  } else {
    button.disabled = false;

    if (button.dataset.label) {
      button.innerHTML = button.dataset.label;
    }
  }
}


/* ---------------- Image Preview ---------------- */

/** Show a local preview of a chosen image in <img>. */
export function previewImage(file, img) {
  if (!img) return;

  if (img._url) {
    URL.revokeObjectURL(img._url);
  }

  img._url = URL.createObjectURL(file);

  img.src = img._url;

  img.hidden = false;
}


/* ---------------- SEO Meta ---------------- */

export function setMeta(name, content, attr = 'name') {
  if (content == null || content === '') return;

  let el = document.head.querySelector(
    `meta[${attr}="${name}"]`
  );

  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, name);
    document.head.appendChild(el);
  }

  el.setAttribute('content', content);
}
