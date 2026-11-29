
// assets/js/admin/shell.js
// Auth guard + sidebar layout for every admin page

import { supabase, isConfigured } from '/config/supabase.js';

import {
  $,
  $$,
  esc,
  icon,
  initTheme,
  wireThemeButtons,
  applyAccent,
  toast
} from '/assets/js/shared/ui.js';

const NAV = [
  ['dashboard', 'Dashboard', 'grid'],
  ['projects', 'Projects', 'folder'],
  ['certificates', 'Certificates', 'award'],
  ['skills', 'Skills', 'code'],
  ['messages', 'Messages', 'inbox'],
  ['profile', 'Profile', 'user'],
  ['settings', 'Settings', 'sliders'],
];

const never = () => new Promise(() => {});

/**
 * Check if the user is logged in and is an authorized admin.
 */
export async function requireAdmin() {
  if (!isConfigured) {
    location.replace('/admin/login.html?config=1');
    return never();
  }

  const {
    data: { session },
    error: sessionError
  } = await supabase.auth.getSession();

  if (sessionError || !session) {
    location.replace('/admin/login.html');
    return never();
  }

  const { data, error } = await supabase
    .from('admins')
    .select('user_id')
    .eq('user_id', session.user.id)
    .maybeSingle();

  if (error) {
    console.error('Admin verification error:', error);
    toast('Unable to verify admin access. Check your database permissions.', 'error');
    return never();
  }

  if (!data) {
    await supabase.auth.signOut();
    location.replace('/admin/login.html?denied=1');
    return never();
  }

  return session;
}

/**
 * Load accent color from Supabase.
 */
async function loadAdminAccent() {
  const { data, error } = await supabase
    .from('site_settings')
    .select('accent_color')
    .eq('id', 1)
    .maybeSingle();

  if (error) {
    console.error('Accent color loading error:', error);
    return;
  }

  if (data?.accent_color && /^#[0-9a-f]{6}$/i.test(data.accent_color)) {
    applyAccent(data.accent_color);
  }
}

/**
 * Get unread messages count.
 */
async function getUnreadCount() {
  const { count, error } = await supabase
    .from('messages')
    .select('*', { count: 'exact', head: true })
    .eq('is_read', false);

  if (error) {
    console.error('Unread messages error:', error);
    return 0;
  }

  return count || 0;
}

/**
 * Render admin layout and return the content element.
 */
export async function mountShell(active, title) {
  initTheme();

  const session = await requireAdmin();

  await loadAdminAccent();

  document.title = `${title} | Admin`;

  const unread = await getUnreadCount();

  const root = $('#root');

  if (!root) {
    throw new Error('Admin root element (#root) was not found.');
  }

  root.innerHTML = `
    <div class="admin" id="admin">

      <aside class="sidebar" id="sidebar" aria-label="Admin navigation">

        <a class="logo" href="/admin/dashboard.html">
          <span class="logo-mark">rx</span>
          <span>Admin</span>
        </a>

        <nav class="side-nav">
          ${NAV.map(([key, label, ic]) => `
            <a
              href="/admin/${key}.html"
              class="${key === active ? 'active' : ''}"
              ${key === active ? 'aria-current="page"' : ''}
            >
              ${icon(ic)}
              <span>${label}</span>

              ${key === 'messages' && unread
                ? `<span class="count" id="unread-count">${unread}</span>`
                : ''
              }
            </a>
          `).join('')}
        </nav>

      </aside>

      <div class="scrim" id="scrim"></div>

      <div class="main">

        <header class="topbar">

          <button
            class="btn btn-ghost btn-icon burger"
            id="burger"
            type="button"
            aria-label="Open menu"
          >
            ${icon('menu')}
          </button>

          <h1>${esc(title)}</h1>

          <span class="spacer"></span>

          <span class="who">${esc(session.user.email || 'Admin')}</span>

          <a
            class="btn btn-sm"
            href="/"
            target="_blank"
            rel="noopener"
          >
            ${icon('external', 15)} View site
          </a>

          <button
            class="btn btn-ghost btn-icon"
            type="button"
            data-theme-toggle
          ></button>

          <button
            class="btn btn-sm"
            id="logout"
            type="button"
          >
            ${icon('logout', 15)} Log out
          </button>

        </header>

        <main class="content" id="content"></main>

      </div>
    </div>
  `;

  wireThemeButtons();

  const admin = $('#admin');
  const burger = $('#burger');
  const scrim = $('#scrim');
  const logout = $('#logout');

  burger?.addEventListener('click', () => {
    admin?.classList.toggle('nav-open');
  });

  scrim?.addEventListener('click', () => {
    admin?.classList.remove('nav-open');
  });

  // Close mobile sidebar after selecting a page.
  $$('.side-nav a').forEach(link => {
    link.addEventListener('click', () => {
      admin?.classList.remove('nav-open');
    });
  });

  logout?.addEventListener('click', async () => {
    await supabase.auth.signOut();
    location.replace('/admin/login.html');
  });

  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') {
      location.replace('/admin/login.html');
    }
  });

  return $('#content');
}

/**
 * Update unread message badge.
 */
export async function refreshUnread() {
  const { count, error } = await supabase
    .from('messages')
    .select('*', { count: 'exact', head: true })
    .eq('is_read', false);

  if (error) {
    console.error('Refresh unread error:', error);
    return;
  }

  let badge = $('#unread-count');

  const link = document.querySelector(
    '.side-nav a[href$="messages.html"]'
  );

  if (!count) {
    badge?.remove();
    return;
  }

  if (!badge && link) {
    badge = document.createElement('span');
    badge.className = 'count';
    badge.id = 'unread-count';
    link.appendChild(badge);
  }

  if (badge) {
    badge.textContent = count;
  }
}

/**
 * Shared helper: run a promise and show error toast.
 */
export async function guard(
  promise,
  failMessage = 'Something went wrong.'
) {
  try {
    return await promise;
  } catch (e) {
    console.error(e);
    toast(e?.message || failMessage, 'error');
    return null;
  }
}
