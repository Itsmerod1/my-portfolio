// assets/js/admin/skills.js
import { supabase } from '/config/supabase.js';
import { $, esc, icon, toast, openModal, confirmDialog, setBusy } from '/assets/js/shared/ui.js';
import { mountShell } from '/assets/js/admin/shell.js';

const CATS = ['Programming Languages', 'Frontend Development', 'Backend Development', 'Database Management', 'Development Tools', 'Other Technical Skills'];
const content = await mountShell('skills', 'Skills');
content.innerHTML = `<div class="page-actions"><span class="grow muted">Skills are grouped by category on the website.</span><button class="btn btn-primary" id="add" type="button">${icon('plus')} Add skill</button></div><div id="list"></div>`;
$('#add').addEventListener('click', () => openForm());

let rows = [];
async function load() {
  const list = $('#list');
  list.innerHTML = '<div class="skeleton" style="height:180px"></div>';
  const { data, error } = await supabase.from('skills').select('*').order('sort_order').order('name');
  if (error) { list.innerHTML = `<div class="empty"><strong>Couldn't load skills</strong>${esc(error.message)}</div>`; return; }
  rows = data;
  if (!rows.length) { list.innerHTML = `<div class="empty">${icon('code', 28)}<strong>No skills yet</strong>Click "Add skill" to create one.</div>`; return; }
  list.innerHTML = CATS.map((cat) => [cat, rows.filter((s) => s.category === cat)]).filter(([, l]) => l.length).map(([cat, l]) => `
    <div class="skill-cat"><h3>${esc(cat)}</h3><div class="table-wrap"><table class="table"><thead><tr><th>Skill</th><th>Level</th><th>Order</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>
    ${l.map((s) => `<tr data-id="${s.id}"><td class="cell-title">${esc(s.name)}</td><td>${s.level}%</td><td>${s.sort_order}</td>
      <td><div class="actions"><button class="btn btn-sm" data-act="edit" type="button">${icon('edit', 15)} Edit</button><button class="btn btn-sm btn-danger" data-act="delete" type="button" aria-label="Delete ${esc(s.name)}">${icon('trash', 15)}</button></div></td></tr>`).join('')}
    </tbody></table></div></div>`).join('');
}
$('#list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const s = rows.find((r) => r.id === b.closest('tr').dataset.id);
  if (b.dataset.act === 'edit') openForm(s);
  if (b.dataset.act === 'delete') {
    if (!(await confirmDialog(`Delete the skill "${s.name}"?`, { confirmText: 'Delete skill', danger: true, title: 'Delete skill' }))) return;
    const { error } = await supabase.from('skills').delete().eq('id', s.id);
    if (error) return toast(error.message, 'error');
    toast('Skill deleted'); load();
  }
});

function openForm(s) {
  const m = openModal(s ? 'Edit skill' : 'Add skill', `
    <form id="sform" novalidate>
      <div class="field"><label for="s-name">Skill name</label><input class="input" id="s-name" name="name" maxlength="60" required value="${esc(s?.name)}"><div class="error" data-err="name"></div></div>
      <div class="field"><label for="s-cat">Category</label><select class="input" id="s-cat" name="category">${CATS.map((c) => `<option ${s?.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="grid-2">
        <div class="field"><label for="s-level">Proficiency (0 to 100)</label><input class="input" id="s-level" name="level" type="number" min="0" max="100" step="1" value="${s?.level ?? 50}"></div>
        <div class="field"><label for="s-order">Display order</label><input class="input" id="s-order" name="sort_order" type="number" min="0" step="1" value="${s?.sort_order ?? 0}"></div>
      </div>
      <div class="form-actions"><button class="btn" type="button" data-cancel>Cancel</button><button class="btn btn-primary" type="submit" id="save">${s ? 'Save changes' : 'Add skill'}</button></div>
    </form>`);
  const form = $('#sform', m.el);
  $('[data-cancel]', m.el).addEventListener('click', m.close);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('[data-err="name"]', form); err.textContent = '';
    const row = { name: form.elements.name.value.trim(), category: form.category.value,
      level: Math.min(100, Math.max(0, parseInt(form.level.value, 10) || 0)), sort_order: parseInt(form.sort_order.value, 10) || 0 };
    if (!row.name) { err.textContent = 'Enter a skill name.'; return; }
    const btn = $('#save', m.el); setBusy(btn, true, 'Saving…');
    const res = s ? await supabase.from('skills').update(row).eq('id', s.id) : await supabase.from('skills').insert(row);
    if (res.error) {
      setBusy(btn, false);
      return toast(res.error.code === '23505' ? `"${row.name}" already exists in ${row.category}.` : res.error.message, 'error');
    }
    toast(s ? 'Skill updated' : 'Skill added'); m.close(); load();
  });
}
load();
