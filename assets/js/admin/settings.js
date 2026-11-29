
// assets/js/admin/settings.js
// Website settings + social links + Supabase persistent accent color

import { supabase } from '/config/supabase.js';

import {
  $,
  esc,
  toast,
  setBusy,
  applyAccent,
  isHttpUrl
} from '/assets/js/shared/ui.js';

import { mountShell } from '/assets/js/admin/shell.js';

/* =========================================================
   INITIALIZE ADMIN SETTINGS PAGE
========================================================= */

const content = await mountShell('settings', 'Website settings');

if (!content) {
  throw new Error('Unable to initialize settings page.');
}

/* =========================================================
   SOCIAL LINKS
========================================================= */

const SOCIALS = [
  ['github_url', 'GitHub URL'],
  ['linkedin_url', 'LinkedIn URL'],
  ['facebook_url', 'Facebook URL'],
  ['twitter_url', 'X / Twitter URL'],
  ['instagram_url', 'Instagram URL']
];

/* =========================================================
   WEBSITE SECTIONS
========================================================= */

const SECTIONS = [
  ['show_about', 'About'],
  ['show_skills', 'Skills'],
  ['show_projects', 'Projects'],
  ['show_certificates', 'Certificates'],
  ['show_contact', 'Contact']
];

/* =========================================================
   VALIDATION HELPERS
========================================================= */

const isValidAccent = (color) => {
  return /^#[0-9a-fA-F]{6}$/.test(color || '');
};

/* =========================================================
   LOAD SETTINGS FROM SUPABASE
========================================================= */

const [settingsResult, profileResult] = await Promise.all([
  supabase
    .from('site_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle(),

  supabase
    .from('profiles')
    .select(
      'github_url,linkedin_url,facebook_url,twitter_url,instagram_url'
    )
    .eq('id', 1)
    .maybeSingle()
]);

/* =========================================================
   CHECK DATABASE RESULTS
========================================================= */

if (
  settingsResult.error ||
  profileResult.error ||
  !settingsResult.data ||
  !profileResult.data
) {

  const errorMessage =
    settingsResult.error?.message ||
    profileResult.error?.message ||
    'Missing settings or profile record.';

  content.innerHTML = `
    <div class="empty">

      <strong>Settings could not be loaded</strong>

      <p>
        Please check your Supabase database and make sure
        the required records exist.
      </p>

      <p>${esc(errorMessage)}</p>

    </div>
  `;

  throw new Error(errorMessage);
}

/* =========================================================
   DATABASE RECORDS
========================================================= */

let st = { ...settingsResult.data };

const pr = profileResult.data;

/* =========================================================
   VALIDATE SAVED ACCENT COLOR
========================================================= */

if (!isValidAccent(st.accent_color)) {

  content.innerHTML = `
    <div class="empty">

      <strong>Invalid accent color</strong>

      <p>
        The accent_color value in your Supabase
        site_settings table must use this format:
        #RRGGBB
      </p>

      <p>
        Example: #2563eb
      </p>

    </div>
  `;

  throw new Error(
    'Invalid accent_color in Supabase site_settings.'
  );
}

/* Apply the saved database color. */
applyAccent(st.accent_color);

/* =========================================================
   RENDER SETTINGS FORM
========================================================= */

content.innerHTML = `
<form
  class="card panel"
  id="sform"
  novalidate
  style="max-width:760px"
>

  <!-- GENERAL SETTINGS -->

  <h2 class="section-title" style="margin-top:0">
    General
  </h2>

  <div class="field">

    <label for="st-title">
      Website title
    </label>

    <input
      class="input"
      id="st-title"
      name="site_title"
      maxlength="120"
      required
      value="${esc(st.site_title)}"
    >

    <div
      class="error"
      data-err="site_title"
    ></div>

  </div>

  <div class="field">

    <label for="st-desc">
      Meta description (for search engines)
    </label>

    <textarea
      class="input"
      id="st-desc"
      name="meta_description"
      rows="2"
      maxlength="300"
    >${esc(st.meta_description)}</textarea>

  </div>

  <div class="field">

    <label for="st-og">
      Social preview image URL (optional)
    </label>

    <input
      class="input"
      id="st-og"
      name="og_image_url"
      type="url"
      placeholder="https://..."
      value="${esc(st.og_image_url)}"
    >

    <div
      class="error"
      data-err="og_image_url"
    ></div>

  </div>

  <!-- ACCENT COLOR -->

  <h2 class="section-title">
    Website Accent Color
  </h2>

  <div class="field">

    <label for="st-accent">
      Accent color
    </label>

    <div
      style="
        display:flex;
        gap:.75rem;
        align-items:center;
        flex-wrap:wrap;
      "
    >

      <input
        class="input"
        id="st-accent"
        name="accent_color"
        type="color"
        value="${esc(st.accent_color)}"
      >

      <code id="hex">
        ${esc(st.accent_color)}
      </code>

      <button
        class="btn btn-sm"
        type="button"
        id="reset-accent"
      >
        Revert to saved color
      </button>

    </div>

    <small class="muted">
      Choose your preferred accent color. The preview
      updates immediately. Click Save settings to
      permanently save it to Supabase.
    </small>

  </div>

  <!-- FOOTER -->

  <div class="field">

    <label for="st-footer">
      Footer text
    </label>

    <input
      class="input"
      id="st-footer"
      name="footer_text"
      value="${esc(st.footer_text)}"
    >

  </div>

  <!-- VISIBLE SECTIONS -->

  <h2 class="section-title">
    Visible sections
  </h2>

  ${SECTIONS.map(([key, label]) => `
    <label
      class="check"
      style="margin-bottom:.6rem"
    >

      <input
        type="checkbox"
        name="${key}"
        ${st[key] !== false ? 'checked' : ''}
      >

      Show ${label} on the website

    </label>
  `).join('')}

  <!-- SOCIAL LINKS -->

  <h2 class="section-title">
    Social links
  </h2>

  ${SOCIALS.map(([key, label]) => `
    <div class="field">

      <label for="so-${key}">
        ${label}
      </label>

      <input
        class="input"
        id="so-${key}"
        name="${key}"
        type="url"
        placeholder="https://..."
        value="${esc(pr[key])}"
      >

      <div
        class="error"
        data-err="${key}"
      ></div>

    </div>
  `).join('')}

  <!-- SAVE BUTTON -->

  <div class="form-actions">

    <button
      class="btn btn-primary btn-lg"
      id="save"
      type="submit"
    >
      Save settings
    </button>

  </div>

</form>
`;

/* =========================================================
   FORM ELEMENTS
========================================================= */

const form = $('#sform');

if (!form) {
  throw new Error('Settings form could not be created.');
}

const colorInput = form.elements.accent_color;
const hexLabel = $('#hex');
const resetButton = $('#reset-accent');
const saveButton = $('#save');

/* =========================================================
   LIVE ACCENT COLOR PREVIEW
========================================================= */

/*
  This only changes the current browser preview.
  It does not update the database until Save settings
  is clicked.
*/

colorInput.addEventListener('input', () => {

  const color = colorInput.value;

  if (!isValidAccent(color)) {
    return;
  }

  hexLabel.textContent = color;

  applyAccent(color);

});

/* =========================================================
   REVERT TO SAVED COLOR
========================================================= */

resetButton.addEventListener('click', () => {

  /* Use the saved Supabase value, not a hardcoded color. */
  const savedColor = st.accent_color;

  if (!isValidAccent(savedColor)) {
    toast(
      'The saved accent color is invalid.',
      'error'
    );

    return;
  }

  colorInput.value = savedColor;

  hexLabel.textContent = savedColor;

  applyAccent(savedColor);

  toast('Restored the saved accent color.');

});

/* =========================================================
   GET FORM VALUE
========================================================= */

function getValue(name) {

  const value = form.elements[name]?.value;

  return typeof value === 'string'
    ? value.trim()
    : '';

}

/* =========================================================
   CLEAR VALIDATION ERRORS
========================================================= */

function clearErrors() {

  form.querySelectorAll('.error').forEach((element) => {
    element.textContent = '';
  });

}

/* =========================================================
   SHOW VALIDATION ERROR
========================================================= */

function showError(key, message) {

  const element = $(
    `[data-err="${key}"]`,
    form
  );

  if (element) {
    element.textContent = message;
  }

}

/* =========================================================
   BUILD SETTINGS OBJECT
========================================================= */

function collectSettings() {

  const settings = {

    site_title: getValue('site_title'),

    meta_description:
      getValue('meta_description') || null,

    og_image_url:
      getValue('og_image_url') || null,

    accent_color:
      colorInput.value,

    footer_text:
      getValue('footer_text') || null

  };

  SECTIONS.forEach(([key]) => {

    settings[key] = form.elements[key].checked;

  });

  return settings;

}

/* =========================================================
   BUILD SOCIAL LINKS OBJECT
========================================================= */

function collectSocialLinks() {

  return Object.fromEntries(
    SOCIALS.map(([key]) => [
      key,
      getValue(key) || null
    ])
  );

}

/* =========================================================
   VALIDATE FORM
========================================================= */

function validateSettings(settings, social) {

  let hasError = false;

  if (!settings.site_title) {

    showError(
      'site_title',
      'Enter a website title.'
    );

    hasError = true;
  }

  if (
    settings.og_image_url &&
    !isHttpUrl(settings.og_image_url)
  ) {

    showError(
      'og_image_url',
      'Enter a valid URL starting with https://'
    );

    hasError = true;
  }

  if (!isValidAccent(settings.accent_color)) {

    toast(
      'Please select a valid accent color.',
      'error'
    );

    hasError = true;
  }

  for (const [key, value] of Object.entries(social)) {

    if (value && !isHttpUrl(value)) {

      showError(
        key,
        'Enter a valid URL starting with https://'
      );

      hasError = true;
    }

  }

  return !hasError;

}

/* =========================================================
   SAVE SETTINGS
========================================================= */

form.addEventListener('submit', async (event) => {

  event.preventDefault();

  clearErrors();

  const settings = collectSettings();
  const social = collectSocialLinks();

  if (!validateSettings(settings, social)) {
    return;
  }

  setBusy(saveButton, true, 'Saving...');

  try {

    /* =====================================================
       STEP 1: SAVE WEBSITE SETTINGS
    ===================================================== */

    const { data: savedSettings, error: settingsError } =
      await supabase
        .from('site_settings')
        .update(settings)
        .eq('id', 1)
        .select('*')
        .maybeSingle();

    if (settingsError) {
      throw settingsError;
    }

    if (!savedSettings) {

      throw new Error(
        'Website settings were not updated. Check your Supabase UPDATE policy and make sure the row with id = 1 exists.'
      );

    }

    /* Keep the confirmed database record. */
    st = {
      ...st,
      ...savedSettings
    };

    /* Apply the actual saved accent color. */
    if (!isValidAccent(savedSettings.accent_color)) {

      throw new Error(
        'The database returned an invalid accent color.'
      );

    }

    applyAccent(savedSettings.accent_color);

    colorInput.value = savedSettings.accent_color;

    hexLabel.textContent = savedSettings.accent_color;

    /* =====================================================
       STEP 2: SAVE SOCIAL LINKS
    ===================================================== */

    const { data: savedProfile, error: profileError } =
      await supabase
        .from('profiles')
        .update(social)
        .eq('id', 1)
        .select(
          'github_url,linkedin_url,facebook_url,twitter_url,instagram_url'
        )
        .maybeSingle();

    if (profileError) {
      throw profileError;
    }

    if (!savedProfile) {

      throw new Error(
        'Website settings were saved, but social links were not updated. Check your profiles UPDATE policy.'
      );

    }

    /* =====================================================
       STEP 3: SUCCESS
    ===================================================== */

    toast('Settings successfully saved!');

  } catch (error) {

    console.error(
      'Settings save error:',
      error
    );

    /*
      Restore the last confirmed saved accent color.
      This is not a fallback color. It comes from Supabase.
    */

    if (isValidAccent(st.accent_color)) {

      colorInput.value = st.accent_color;

      hexLabel.textContent = st.accent_color;

      applyAccent(st.accent_color);

    }

    toast(
      error?.message || 'Unable to save settings.',
      'error'
    );

  } finally {

    setBusy(saveButton, false);

  }

});
