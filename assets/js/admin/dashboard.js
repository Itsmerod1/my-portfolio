// assets/js/admin/dashboard.js
import { supabase } from '/config/supabase.js';
import { esc, icon, formatDate, toast } from '/assets/js/shared/ui.js';
import { mountShell } from '/assets/js/admin/shell.js';

const content = await mountShell('dashboard', 'Dashboard');
content.innerHTML = `
  <div class="stat-grid" id="stats">${'<div class="skeleton" style="height:84px"></div>'.repeat(5)}</div>
  <div class="panel-grid">
    <section class="card panel"><h2>Recent messages</h2><div id="recent-msgs"><div class="skeleton" style="height:100px"></div></div></section>
    <section class="card panel"><h2>Recent projects</h2><div id="recent-projects"><div class="skeleton" style="height:100px"></div></div></section>
  </div>`;

async function count(table, filter) {
  let q = supabase.from(table).select('*', { count: 'exact', head: true });
  if (filter) q = filter(q);
  const { count: n, error } = await q;
  if (error) throw error;
  return n ?? 0;
}

try {
  const [projects, featured, certs, skills, msgs, unread] = await Promise.all([
    count('projects'), count('projects', (q) => q.eq('is_featured', true)), count('certificates'), count('skills'),
    count('messages'), count('messages', (q) => q.eq('is_read', false)),
  ]);
  const cards = [
    ['folder', projects, 'Total projects'], ['star', featured, 'Featured projects'], ['award', certs, 'Total certificates'],
    ['code', skills, 'Total skills'], ['inbox', msgs, `Total messages (${unread} unread)`],
  ];
  document.getElementById('stats').innerHTML = cards.map(([ic, n, label]) =>
    `<div class="card stat"><div class="ico">${icon(ic, 22)}</div><div><b>${n}</b><span>${esc(label)}</span></div></div>`).join('');
} catch (e) {
  console.error(e); toast('Could not load the summary.', 'error');
}

const [m, p] = await Promise.all([
  supabase.from('messages').select('id,full_name,subject,is_read,created_at').order('created_at', { ascending: false }).limit(5),
  supabase.from('projects').select('id,title,is_published,created_at').order('created_at', { ascending: false }).limit(5),
]);
document.getElementById('recent-msgs').innerHTML = m.error ? '<p class="muted">Could not load messages.</p>'
  : m.data.length ? `<ul class="list">${m.data.map((x) => `<li><span><b>${esc(x.full_name)}</b> ${x.is_read ? '' : '<span class="badge badge-accent">New</span>'}<br><span class="sub">${esc(x.subject)}</span></span><span class="sub">${esc(formatDate(x.created_at))}</span></li>`).join('')}</ul><p style="margin:.8rem 0 0"><a href="/admin/messages.html">Open inbox</a></p>`
  : '<div class="empty"><strong>No messages yet</strong>Messages from your contact form will appear here.</div>';
document.getElementById('recent-projects').innerHTML = p.error ? '<p class="muted">Could not load projects.</p>'
  : p.data.length ? `<ul class="list">${p.data.map((x) => `<li><span>${esc(x.title)}</span><span class="badge ${x.is_published ? 'badge-ok' : ''}">${x.is_published ? 'Published' : 'Draft'}</span></li>`).join('')}</ul><p style="margin:.8rem 0 0"><a href="/admin/projects.html">Manage projects</a></p>`
  : '<div class="empty"><strong>No projects yet</strong><a class="btn btn-primary" href="/admin/projects.html">Add your first project</a></div>';
