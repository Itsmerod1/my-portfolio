// assets/js/admin/projects.js - full CRUD for projects, thumbnail + multiple screenshots
import { supabase } from '/config/supabase.js';
import {
  $, $$, esc, icon, debounce, slugify, parseList, formatDate, isHttpUrl, toast, openModal, confirmDialog, setBusy, previewImage,
} from '/assets/js/shared/ui.js';
import { uploadFile, removeFiles, validateFile, RULES } from '/assets/js/shared/storage.js';
import { mountShell } from '/assets/js/admin/shell.js';

const BUCKET = 'project-images';
const CATEGORIES = ['Web Development', 'Desktop Applications', 'Mobile Applications', 'Database Systems', 'Academic Projects', 'Other Projects'];
const STATUSES = ['Completed', 'In Progress', 'Planned', 'On Hold'];
const PAGE = 10;
const state = { page: 1, search: '', category: '', total: 0 };

const content = await mountShell('projects', 'Projects');
content.innerHTML = `
  <div class="page-actions">
    <input class="input grow" id="q" type="search" placeholder="Search by title or description" aria-label="Search projects">
    <select class="input" id="cat" aria-label="Filter by category" style="max-width:210px"><option value="">All categories</option>${CATEGORIES.map((c) => `<option>${c}</option>`).join('')}</select>
    <button class="btn btn-primary" id="add" type="button">${icon('plus')} Add project</button>
  </div>
  <div id="list"></div>
  <div class="pagination" id="pager"></div>`;

$('#q').addEventListener('input', debounce((e) => { state.search = e.target.value.trim(); state.page = 1; load(); }, 250));
$('#cat').addEventListener('change', (e) => { state.category = e.target.value; state.page = 1; load(); });
$('#add').addEventListener('click', () => openForm());

async function load() {
  const list = $('#list');
  list.innerHTML = '<div class="skeleton" style="height:220px"></div>';
  const from = (state.page - 1) * PAGE;
  let q = supabase.from('projects')
    .select('id,title,slug,category,status,is_featured,is_published,thumbnail_url,created_at', { count: 'exact' })
    .order('created_at', { ascending: false }).range(from, from + PAGE - 1);
  if (state.category) q = q.eq('category', state.category);
  if (state.search) {
    const s = state.search.replace(/[,()%*\\]/g, ' ');
    q = q.or(`title.ilike.%${s}%,short_description.ilike.%${s}%`);
  }
  const { data, count, error } = await q;
  if (error) { list.innerHTML = `<div class="empty"><strong>Couldn't load projects</strong>${esc(error.message)}</div>`; return; }
  state.total = count ?? 0;
  if (!data.length) {
    list.innerHTML = `<div class="empty">${icon('folder', 28)}<strong>${state.search || state.category ? 'No projects match your filters' : 'No projects yet'}</strong>${state.search || state.category ? 'Try a different search.' : 'Click "Add project" to create your first one.'}</div>`;
    $('#pager').innerHTML = ''; return;
  }
  list.innerHTML = `<div class="table-wrap"><table class="table"><thead><tr><th>Project</th><th>Category</th><th>Status</th><th>Visibility</th><th>Created</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${data.map((p) => `<tr data-id="${p.id}">
      <td><div style="display:flex;gap:.7rem;align-items:center">${p.thumbnail_url ? `<img class="cell-thumb" src="${esc(p.thumbnail_url)}" alt="" loading="lazy">` : `<div class="cell-thumb"></div>`}<div><div class="cell-title">${esc(p.title)}</div><div class="cell-sub">/${esc(p.slug)}</div></div></div></td>
      <td>${esc(p.category)}</td><td>${esc(p.status)}</td>
      <td><span class="badge ${p.is_published ? 'badge-ok' : ''}">${p.is_published ? 'Published' : 'Draft'}</span> ${p.is_featured ? `<span class="badge badge-accent">${icon('star', 11)} Featured</span>` : ''}</td>
      <td>${esc(formatDate(p.created_at))}</td>
      <td><div class="actions">
        <button class="btn btn-sm" data-act="toggle" type="button">${p.is_published ? 'Unpublish' : 'Publish'}</button>
        <button class="btn btn-sm" data-act="edit" type="button" aria-label="Edit ${esc(p.title)}">${icon('edit', 15)} Edit</button>
        <button class="btn btn-sm btn-danger" data-act="delete" type="button" aria-label="Delete ${esc(p.title)}">${icon('trash', 15)}</button>
      </div></td></tr>`).join('')}
  </tbody></table></div>`;
  const pages = Math.max(1, Math.ceil(state.total / PAGE));
  $('#pager').innerHTML = `<span>${state.total} project${state.total === 1 ? '' : 's'} · page ${state.page} of ${pages}</span>
    <div class="pager"><button class="btn btn-sm" id="prev" type="button" ${state.page <= 1 ? 'disabled' : ''}>Previous</button><button class="btn btn-sm" id="next" type="button" ${state.page >= pages ? 'disabled' : ''}>Next</button></div>`;
  $('#prev')?.addEventListener('click', () => { state.page--; load(); });
  $('#next')?.addEventListener('click', () => { state.page++; load(); });

  const byId = Object.fromEntries(data.map((p) => [p.id, p]));
  $('#list').onclick = async (e) => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const p = byId[btn.closest('tr').dataset.id];
    if (btn.dataset.act === 'edit') openForm(p.id);
    if (btn.dataset.act === 'delete') removeProject(p);
    if (btn.dataset.act === 'toggle') {
      const { error: err } = await supabase.from('projects').update({ is_published: !p.is_published }).eq('id', p.id);
      if (err) return toast(err.message, 'error');
      toast(p.is_published ? 'Project unpublished' : 'Project published');
      load();
    }
  };
}

/* ---------------- Delete ---------------- */
async function removeProject(p) {
  const ok = await confirmDialog(`Delete "${p.title}"? Its thumbnail and screenshots will be deleted too. This can't be undone.`, { confirmText: 'Delete project', danger: true, title: 'Delete project' });
  if (!ok) return;
  const [{ data: proj }, { data: imgs }] = await Promise.all([
    supabase.from('projects').select('thumbnail_path').eq('id', p.id).maybeSingle(),
    supabase.from('project_images').select('image_path').eq('project_id', p.id),
  ]);
  const { error } = await supabase.from('projects').delete().eq('id', p.id);   // project_images rows cascade
  if (error) return toast(`Could not delete: ${error.message}`, 'error');
  await removeFiles(BUCKET, [proj?.thumbnail_path, ...(imgs || []).map((i) => i.image_path)]);
  toast('Project deleted');
  if (state.page > 1 && $$('#list tbody tr').length === 1) state.page--;
  load();
}

/* ---------------- Create / edit form ---------------- */
async function openForm(id) {
  let editing = null, existing = [];
  if (id) {
    const [pr, im] = await Promise.all([
      supabase.from('projects').select('*').eq('id', id).single(),
      supabase.from('project_images').select('*').eq('project_id', id).order('sort_order'),
    ]);
    if (pr.error) return toast(pr.error.message, 'error');
    editing = pr.data; existing = im.data || [];
  }
  const removed = [];          // existing screenshots marked for removal
  const added = [];            // new File objects
  let thumbFile = null;
  let slugTouched = !!editing;

  const m = openModal(editing ? 'Edit project' : 'Add project', `
    <form id="pform" novalidate>
      <div class="field"><label for="f-title">Title</label><input class="input" id="f-title" name="title" maxlength="150" required value="${esc(editing?.title)}"><div class="error" data-err="title"></div></div>
      <div class="field"><label for="f-slug">URL slug</label><input class="input" id="f-slug" name="slug" maxlength="80" required value="${esc(editing?.slug)}"><span class="hint">Used in the project link. Lowercase letters, numbers and hyphens.</span><div class="error" data-err="slug"></div></div>
      <div class="field"><label for="f-short">Short description</label><textarea class="input" id="f-short" name="short_description" rows="2" maxlength="300" required>${esc(editing?.short_description)}</textarea><span class="hint" id="short-count"></span><div class="error" data-err="short_description"></div></div>
      <div class="field"><label for="f-desc">Full description</label><textarea class="input" id="f-desc" name="description" rows="6">${esc(editing?.description)}</textarea></div>
      <div class="grid-2">
        <div class="field"><label for="f-cat">Category</label><select class="input" id="f-cat" name="category">${CATEGORIES.map((c) => `<option ${editing?.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        <div class="field"><label for="f-status">Status</label><select class="input" id="f-status" name="status">${STATUSES.map((c) => `<option ${editing?.status === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label for="f-tech">Technology stack</label><input class="input" id="f-tech" name="tech" placeholder="PHP, MySQL, JavaScript" value="${esc((editing?.tech_stack || []).join(', '))}"><span class="hint">Separate with commas.</span></div>
      <div class="grid-2">
        <div class="field"><label for="f-gh">GitHub repository URL</label><input class="input" id="f-gh" name="github_url" type="url" placeholder="https://github.com/…" value="${esc(editing?.github_url)}"><div class="error" data-err="github_url"></div></div>
        <div class="field"><label for="f-demo">Live demo URL</label><input class="input" id="f-demo" name="demo_url" type="url" placeholder="https://…" value="${esc(editing?.demo_url)}"><div class="error" data-err="demo_url"></div></div>
      </div>
      <div class="field"><label for="f-thumb">Thumbnail</label><input class="input" id="f-thumb" type="file" accept="image/jpeg,image/png,image/webp"><span class="hint">${RULES[BUCKET].label}. Choosing a new file replaces the current thumbnail.</span>
        <img class="preview" id="thumb-prev" alt="Thumbnail preview" ${editing?.thumbnail_url ? `src="${esc(editing.thumbnail_url)}"` : 'hidden'}><div class="error" data-err="thumb"></div></div>
      <div class="field"><label for="f-shots">Screenshots</label><input class="input" id="f-shots" type="file" accept="image/jpeg,image/png,image/webp" multiple><span class="hint">${RULES[BUCKET].label}. You can add several files.</span><div class="shots" id="shots"></div><div class="error" data-err="shots"></div></div>
      <label class="check"><input type="checkbox" name="is_featured" ${editing?.is_featured ? 'checked' : ''}> Featured project</label>
      <label class="check" style="margin-top:.6rem"><input type="checkbox" name="is_published" ${editing?.is_published ? 'checked' : ''}> Published (visible on the public website)</label>
      <div class="form-actions"><button class="btn" type="button" data-cancel>Cancel</button><button class="btn btn-primary" type="submit" id="save">${editing ? 'Save changes' : 'Create project'}</button></div>
    </form>`, { wide: true });

  const form = $('#pform', m.el);
  const err = (k, msg) => { const el = $(`[data-err="${k}"]`, form); if (el) el.textContent = msg || ''; };
  const countShort = () => ($('#short-count', m.el).textContent = `${form.short_description.value.length}/300`);
  countShort();
  form.short_description.addEventListener('input', countShort);
  form.elements.title.addEventListener('input', () => { if (!slugTouched) form.slug.value = slugify(form.elements.title.value); });
  form.slug.addEventListener('input', () => { slugTouched = true; });
  $('[data-cancel]', m.el).addEventListener('click', m.close);

  $('#f-thumb', m.el).addEventListener('change', (e) => {
    err('thumb'); const f = e.target.files[0]; if (!f) { thumbFile = null; return; }
    const problem = validateFile(BUCKET, f);
    if (problem) { err('thumb', problem); e.target.value = ''; thumbFile = null; return; }
    thumbFile = f; previewImage(f, $('#thumb-prev', m.el));
  });

  const renderShots = () => {
    const keep = existing.filter((s) => !removed.includes(s.id));
    $('#shots', m.el).innerHTML =
      keep.map((s) => `<div class="shot"><img src="${esc(s.image_url)}" alt="Existing screenshot"><button type="button" data-rm-existing="${s.id}" aria-label="Remove screenshot">${icon('x', 14)}</button></div>`).join('') +
      added.map((f, i) => `<div class="shot"><img src="${URL.createObjectURL(f)}" alt="New screenshot ${i + 1}"><button type="button" data-rm-new="${i}" aria-label="Remove new screenshot">${icon('x', 14)}</button></div>`).join('');
  };
  renderShots();
  $('#f-shots', m.el).addEventListener('change', (e) => {
    err('shots');
    for (const f of e.target.files) {
      const problem = validateFile(BUCKET, f);
      if (problem) { err('shots', problem); continue; }
      added.push(f);
    }
    e.target.value = ''; renderShots();
  });
  $('#shots', m.el).addEventListener('click', (e) => {
    const a = e.target.closest('[data-rm-existing]'), b = e.target.closest('[data-rm-new]');
    if (a) removed.push(a.dataset.rmExisting);
    if (b) added.splice(Number(b.dataset.rmNew), 1);
    if (a || b) renderShots();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    ['title', 'slug', 'short_description', 'github_url', 'demo_url'].forEach((k) => err(k));
    const v = {
      title: form.elements.title.value.trim(), slug: form.slug.value.trim().toLowerCase(),
      short_description: form.short_description.value.trim(), description: form.description.value.trim() || null,
      category: form.category.value, status: form.status.value, tech_stack: parseList(form.tech.value),
      github_url: form.github_url.value.trim() || null, demo_url: form.demo_url.value.trim() || null,
      is_featured: form.is_featured.checked, is_published: form.is_published.checked,
    };
    let bad = false;
    if (v.title.length < 2) { err('title', 'Enter a title (at least 2 characters).'); bad = true; }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v.slug)) { err('slug', 'Use lowercase letters, numbers and single hyphens only.'); bad = true; }
    if (!v.short_description) { err('short_description', 'Enter a short description.'); bad = true; }
    if (v.github_url && !isHttpUrl(v.github_url)) { err('github_url', 'Enter a link starting with https://'); bad = true; }
    if (v.demo_url && !isHttpUrl(v.demo_url)) { err('demo_url', 'Enter a link starting with https://'); bad = true; }
    if (bad) return;

    const btn = $('#save', m.el);
    setBusy(btn, true, 'Saving…');
    const projectId = editing?.id ?? crypto.randomUUID();
    const uploaded = [];         // files uploaded in this save (for rollback)
    let dbSaved = false;
    try {
      let thumb = { url: editing?.thumbnail_url ?? null, path: editing?.thumbnail_path ?? null };
      let oldThumb = null;
      if (thumbFile) {
        const up = await uploadFile(BUCKET, thumbFile, projectId);
        uploaded.push(up.path); oldThumb = editing?.thumbnail_path; thumb = up;
      }
      const row = { ...v, thumbnail_url: thumb.url, thumbnail_path: thumb.path };
      const res = editing
        ? await supabase.from('projects').update(row).eq('id', projectId)
        : await supabase.from('projects').insert({ id: projectId, ...row });
      if (res.error) {
        if (res.error.code === '23505') throw new Error('That URL slug is already used by another project. Please change it.');
        throw res.error;
      }
      dbSaved = true;

      // screenshots: remove
      if (removed.length) {
        const gone = existing.filter((s) => removed.includes(s.id));
        const { error } = await supabase.from('project_images').delete().in('id', removed);
        if (error) throw error;
        await removeFiles(BUCKET, gone.map((s) => s.image_path));
      }
      // screenshots: add
      if (added.length) {
        const base = existing.filter((s) => !removed.includes(s.id)).length;
        const rows = [];
        for (let i = 0; i < added.length; i++) {
          const up = await uploadFile(BUCKET, added[i], projectId);
          rows.push({ project_id: projectId, image_url: up.url, image_path: up.path, sort_order: base + i });
        }
        const { error } = await supabase.from('project_images').insert(rows);
        if (error) { await removeFiles(BUCKET, rows.map((r) => r.image_path)); throw error; }
      }
      if (oldThumb) await removeFiles(BUCKET, [oldThumb]);
      toast(editing ? 'Project updated' : 'Project created');
      m.close(); load();
    } catch (ex) {
      console.error(ex);
      if (!dbSaved) await removeFiles(BUCKET, uploaded);
      setBusy(btn, false);
      toast(ex.message || 'Could not save the project.', 'error');
    }
  });
}

load();
