// assets/js/admin/profile.js - edit the public profile, picture and CV
import { supabase } from '/config/supabase.js';
import { $, esc, toast, setBusy, previewImage, parseList, isEmail } from '/assets/js/shared/ui.js';
import { uploadFile, removeFiles, validateFile, RULES } from '/assets/js/shared/storage.js';
import { mountShell } from '/assets/js/admin/shell.js';

const content = await mountShell('profile', 'Profile');
const { data: p, error } = await supabase.from('profiles').select('*').eq('id', 1).maybeSingle();
if (error || !p) {
  content.innerHTML = `<div class="empty"><strong>Profile row not found</strong>Run supabase/schema.sql so the profile row exists. ${esc(error?.message || '')}</div>`;
  throw new Error('profile missing');
}

const f = (id, label, name, val, extra = '') => `<div class="field"><label for="${id}">${label}</label><input class="input" id="${id}" name="${name}" value="${esc(val)}" ${extra}><div class="error" data-err="${name}"></div></div>`;
const ta = (id, label, name, val, rows = 3, hint = '') => `<div class="field"><label for="${id}">${label}</label><textarea class="input" id="${id}" name="${name}" rows="${rows}">${esc(val)}</textarea>${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;

content.innerHTML = `
<form class="card panel" id="pform" novalidate style="max-width:820px">
  <h2 class="section-title" style="margin-top:0">Basic information</h2>
  <div class="grid-2">${f('p-name', 'Full name', 'full_name', p.full_name, 'required maxlength="120"')}${f('p-nick', 'Nickname', 'nickname', p.nickname)}</div>
  ${f('p-title', 'Professional title', 'title', p.title)}
  ${f('p-roles', 'Typing animation roles', 'typing_roles', (p.typing_roles || []).join(', '), 'placeholder="BSIT Student, Database System Technology"')}
  <span class="hint" style="display:block;margin:-.5rem 0 1rem">Separate with commas. These rotate in the hero section.</span>
  ${ta('p-intro', 'Short introduction (hero)', 'intro', p.intro, 3)}
  ${ta('p-about', 'About me', 'about', p.about, 6)}
  <h2 class="section-title">Education and goals</h2>
  <div class="grid-2">${f('p-edu', 'Education', 'education', p.education)}${f('p-school', 'School', 'school', p.school)}</div>
  ${f('p-spec', 'Specialization', 'specialization', p.specialization)}
  ${ta('p-int', 'Technical interests', 'interests', p.interests, 3)}
  ${ta('p-goals', 'Personal goals', 'goals', p.goals, 3)}
  <h2 class="section-title">Contact details</h2>
  <div class="grid-2">${f('p-email', 'Email address', 'email', p.email, 'type="email"')}${f('p-phone', 'Phone (optional)', 'phone', p.phone)}</div>
  ${f('p-loc', 'Location (optional)', 'location', p.location)}
  <h2 class="section-title">Profile picture and CV</h2>
  <div class="field"><label for="p-img">Profile picture</label><input class="input" id="p-img" type="file" accept="image/jpeg,image/png,image/webp"><span class="hint">${RULES['profile-images'].label}</span>
    <img class="preview" id="img-prev" alt="Profile picture preview" ${p.profile_image_url ? `src="${esc(p.profile_image_url)}"` : 'hidden'}><div class="error" data-err="img"></div>
    ${p.profile_image_url ? '<label class="check" style="margin-top:.5rem"><input type="checkbox" id="rm-img"> Remove current picture</label>' : ''}</div>
  <div class="field"><label for="p-cv">CV / Resume (PDF)</label><input class="input" id="p-cv" type="file" accept="application/pdf"><span class="hint">${RULES.documents.label}</span>
    ${p.cv_url ? `<span class="hint">Current file: <a href="${esc(p.cv_url)}" target="_blank" rel="noopener">view CV</a></span><label class="check"><input type="checkbox" id="rm-cv"> Remove current CV</label>` : ''}<div class="error" data-err="cv"></div></div>
  <p class="muted" style="font-size:.88rem">Social links are managed in <a href="/admin/settings.html">Settings</a>.</p>
  <div class="form-actions"><button class="btn btn-primary btn-lg" id="save" type="submit">Save profile</button></div>
</form>`;

const form = $('#pform');
let imgFile = null, cvFile = null;
const err = (k, t) => { const el = $(`[data-err="${k}"]`, form); if (el) el.textContent = t || ''; };

$('#p-img').addEventListener('change', (e) => {
  err('img'); const file = e.target.files[0]; if (!file) { imgFile = null; return; }
  const bad = validateFile('profile-images', file); if (bad) { err('img', bad); e.target.value = ''; imgFile = null; return; }
  imgFile = file; previewImage(file, $('#img-prev'));
});
$('#p-cv').addEventListener('change', (e) => {
  err('cv'); const file = e.target.files[0]; if (!file) { cvFile = null; return; }
  const bad = validateFile('documents', file); if (bad) { err('cv', bad); e.target.value = ''; cvFile = null; return; }
  cvFile = file;
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  ['full_name', 'email'].forEach((k) => err(k));
  const g = (n) => form.elements[n].value.trim();
  const row = {
    full_name: g('full_name'), nickname: g('nickname') || null, title: g('title') || null, typing_roles: parseList(g('typing_roles')),
    intro: g('intro') || null, about: g('about') || null, education: g('education') || null, school: g('school') || null,
    specialization: g('specialization') || null, interests: g('interests') || null, goals: g('goals') || null,
    email: g('email') || null, phone: g('phone') || null, location: g('location') || null,
  };
  let bad = false;
  if (row.full_name.length < 2) { err('full_name', 'Enter your full name.'); bad = true; }
  if (row.email && !isEmail(row.email)) { err('email', 'Enter a valid email address.'); bad = true; }
  if (bad) return;

  const btn = $('#save'); setBusy(btn, true, 'Saving…');
  const newly = [];   // [bucket, path] uploaded in this save
  const toDelete = []; // [bucket, path] old files to remove after success
  try {
    if (imgFile) {
      const up = await uploadFile('profile-images', imgFile, 'avatar'); newly.push(['profile-images', up.path]);
      row.profile_image_url = up.url; row.profile_image_path = up.path; toDelete.push(['profile-images', p.profile_image_path]);
    } else if ($('#rm-img')?.checked) {
      row.profile_image_url = null; row.profile_image_path = null; toDelete.push(['profile-images', p.profile_image_path]);
    }
    if (cvFile) {
      const up = await uploadFile('documents', cvFile, 'cv'); newly.push(['documents', up.path]);
      row.cv_url = up.url; row.cv_path = up.path; toDelete.push(['documents', p.cv_path]);
    } else if ($('#rm-cv')?.checked) {
      row.cv_url = null; row.cv_path = null; toDelete.push(['documents', p.cv_path]);
    }
    const { error: e2 } = await supabase.from('profiles').update(row).eq('id', 1);
    if (e2) { for (const [b, path] of newly) await removeFiles(b, [path]); throw e2; }
    for (const [b, path] of toDelete) await removeFiles(b, [path]);
    toast('Profile saved');
    setTimeout(() => location.reload(), 600);
  } catch (ex) {
    console.error(ex); setBusy(btn, false); toast(ex.message || 'Could not save the profile.', 'error');
  }
});
