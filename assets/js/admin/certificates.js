// assets/js/admin/certificates.js
import { supabase } from '/config/supabase.js';
import { $, esc, icon, formatDate, toast, openModal, confirmDialog, setBusy, previewImage } from '/assets/js/shared/ui.js';
import { uploadFile, removeFiles, validateFile, RULES } from '/assets/js/shared/storage.js';
import { mountShell } from '/assets/js/admin/shell.js';

const BUCKET = 'certificates';
const content = await mountShell('certificates', 'Certificates');
content.innerHTML = `
  <div class="page-actions"><span class="grow muted">Lower display order numbers appear first on the website.</span>
    <button class="btn btn-primary" id="add" type="button">${icon('plus')} Add certificate</button></div>
  <div id="list"></div>`;
$('#add').addEventListener('click', () => openForm());

let rows = [];
async function load() {
  const list = $('#list');
  list.innerHTML = '<div class="skeleton" style="height:180px"></div>';
  const { data, error } = await supabase.from('certificates').select('*').order('sort_order').order('date_issued', { ascending: false });
  if (error) { list.innerHTML = `<div class="empty"><strong>Couldn't load certificates</strong>${esc(error.message)}</div>`; return; }
  rows = data;
  if (!rows.length) { list.innerHTML = `<div class="empty">${icon('award', 28)}<strong>No certificates yet</strong>Click "Add certificate" to create one.</div>`; return; }
  list.innerHTML = `<div class="table-wrap"><table class="table"><thead><tr><th>Certificate</th><th>Organization</th><th>Issued</th><th>Order</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${rows.map((c) => `<tr data-id="${c.id}">
      <td><div style="display:flex;gap:.7rem;align-items:center">${c.image_url ? `<img class="cell-thumb" src="${esc(c.image_url)}" alt="" loading="lazy">` : '<div class="cell-thumb"></div>'}<span class="cell-title">${esc(c.title)}</span></div></td>
      <td>${esc(c.organization)}</td><td>${esc(formatDate(c.date_issued)) || '-'}</td><td>${c.sort_order}</td>
      <td><div class="actions"><button class="btn btn-sm" data-act="edit" type="button">${icon('edit', 15)} Edit</button><button class="btn btn-sm btn-danger" data-act="delete" type="button" aria-label="Delete ${esc(c.title)}">${icon('trash', 15)}</button></div></td></tr>`).join('')}
  </tbody></table></div>`;
}
$('#list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const c = rows.find((r) => r.id === b.closest('tr').dataset.id);
  if (b.dataset.act === 'edit') openForm(c);
  if (b.dataset.act === 'delete') {
    if (!(await confirmDialog(`Delete "${c.title}"? Its image will be deleted too.`, { confirmText: 'Delete certificate', danger: true, title: 'Delete certificate' }))) return;
    const { error } = await supabase.from('certificates').delete().eq('id', c.id);
    if (error) return toast(error.message, 'error');
    await removeFiles(BUCKET, [c.image_path]);
    toast('Certificate deleted'); load();
  }
});

function openForm(c) {
  let file = null, removeImage = false;
  const m = openModal(c ? 'Edit certificate' : 'Add certificate', `
    <form id="cform" novalidate>
      <div class="field"><label for="c-title">Title</label><input class="input" id="c-title" name="title" maxlength="150" required value="${esc(c?.title)}"><div class="error" data-err="title"></div></div>
      <div class="field"><label for="c-org">Issuing organization</label><input class="input" id="c-org" name="organization" required value="${esc(c?.organization)}"><div class="error" data-err="organization"></div></div>
      <div class="grid-2">
        <div class="field"><label for="c-date">Date issued</label><input class="input" id="c-date" name="date_issued" type="date" value="${esc(c?.date_issued)}"></div>
        <div class="field"><label for="c-order">Display order</label><input class="input" id="c-order" name="sort_order" type="number" min="0" step="1" value="${c?.sort_order ?? 0}"></div>
      </div>
      <div class="field"><label for="c-desc">Description</label><textarea class="input" id="c-desc" name="description" rows="3">${esc(c?.description)}</textarea></div>
      <div class="field"><label for="c-img">Certificate image</label><input class="input" id="c-img" type="file" accept="image/jpeg,image/png,image/webp"><span class="hint">${RULES[BUCKET].label}</span>
        <img class="preview" id="c-prev" alt="Certificate preview" ${c?.image_url ? `src="${esc(c.image_url)}"` : 'hidden'}><div class="error" data-err="img"></div>
        ${c?.image_url ? '<label class="check" style="margin-top:.5rem"><input type="checkbox" id="c-remove"> Remove current image</label>' : ''}</div>
      <div class="form-actions"><button class="btn" type="button" data-cancel>Cancel</button><button class="btn btn-primary" type="submit" id="save">${c ? 'Save changes' : 'Add certificate'}</button></div>
    </form>`);
  const form = $('#cform', m.el);
  const err = (k, t) => { $(`[data-err="${k}"]`, form).textContent = t || ''; };
  $('[data-cancel]', m.el).addEventListener('click', m.close);
  $('#c-img', m.el).addEventListener('change', (e) => {
    err('img'); const f = e.target.files[0]; if (!f) { file = null; return; }
    const p = validateFile(BUCKET, f); if (p) { err('img', p); e.target.value = ''; file = null; return; }
    file = f; previewImage(f, $('#c-prev', m.el));
  });
  $('#c-remove', m.el)?.addEventListener('change', (e) => { removeImage = e.target.checked; });

  form.addEventListener('submit', async (e) => {
    e.preventDefault(); err('title'); err('organization');
    const v = { title: form.elements.title.value.trim(), organization: form.organization.value.trim(), date_issued: form.date_issued.value || null,
      sort_order: parseInt(form.sort_order.value, 10) || 0, description: form.description.value.trim() || null };
    let bad = false;
    if (v.title.length < 2) { err('title', 'Enter a title (at least 2 characters).'); bad = true; }
    if (!v.organization) { err('organization', 'Enter the issuing organization.'); bad = true; }
    if (bad) return;
    const btn = $('#save', m.el); setBusy(btn, true, 'Saving…');
    let up = null, saved = false;
    try {
      const row = { ...v };
      let oldPath = null;
      if (file) { up = await uploadFile(BUCKET, file, 'cert'); row.image_url = up.url; row.image_path = up.path; oldPath = c?.image_path; }
      else if (removeImage) { row.image_url = null; row.image_path = null; oldPath = c?.image_path; }
      const res = c ? await supabase.from('certificates').update(row).eq('id', c.id) : await supabase.from('certificates').insert(row);
      if (res.error) throw res.error;
      saved = true;
      await removeFiles(BUCKET, [oldPath]);
      toast(c ? 'Certificate updated' : 'Certificate added'); m.close(); load();
    } catch (ex) {
      console.error(ex); if (up && !saved) await removeFiles(BUCKET, [up.path]);
      setBusy(btn, false); toast(ex.message || 'Could not save the certificate.', 'error');
    }
  });
}
load();
