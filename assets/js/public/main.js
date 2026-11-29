
// assets/js/public/main.js
// Public Portfolio - Complete JavaScript

import { supabase, isConfigured } from '/config/supabase.js';

import {
  $,
  $$,
  esc,
  icon,
  safeUrl,
  debounce,
  formatDate,
  isEmail,
  setBusy,
  toast,
  openLightbox,
  initTheme,
} from '/assets/js/shared/ui.js';

import {
  applySettings,
  applySeo,
  renderChrome,
  wireChrome,
  socialLinks,
  initials,
} from '/assets/js/public/common.js';


/* =========================================================
   INITIALIZATION
========================================================= */

initTheme();
wireChrome();

$('[data-search-icon]').innerHTML = icon('search');

// Initialize navigation immediately.
setupSectionNavigation();


/* =========================================================
   CONSTANTS AND STATE
========================================================= */

const SKILL_ORDER = [
  'Programming Languages',
  'Frontend Development',
  'Backend Development',
  'Database Management',
  'Development Tools',
  'Other Technical Skills',
];

const CATEGORIES = [
  'Web Development',
  'Desktop Applications',
  'Mobile Applications',
  'Database Systems',
  'Academic Projects',
  'Other Projects',
];

const PAGE_SIZE = 6;

let profile = null;
let projects = [];

const state = {
  search: '',
  category: '',
  sort: 'newest',
  featured: false,
  shown: PAGE_SIZE,
};


/* =========================================================
   BOOT
========================================================= */

(async function boot() {

  try {

    if (!isConfigured) {
      $('#config-banner').hidden = false;
      showEmptyEverything();
      return;
    }

    const [p, s, sk, pr, ce] = await Promise.all([

      supabase
        .from('profiles')
        .select('*')
        .eq('id', 1)
        .maybeSingle(),

      supabase
        .from('site_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle(),

      supabase
        .from('skills')
        .select('*')
        .order('sort_order')
        .order('name'),

      supabase
        .from('projects')
        .select(`
          id,
          title,
          slug,
          short_description,
          category,
          tech_stack,
          status,
          github_url,
          demo_url,
          thumbnail_url,
          is_featured,
          created_at
        `)
        .eq('is_published', true)
        .order('created_at', { ascending: false }),

      supabase
        .from('certificates')
        .select('*')
        .order('sort_order')
        .order('date_issued', { ascending: false }),

    ]);

    profile = p.data;

    // Settings and profile
    applySettings(s.data, profile);

    renderChrome(profile, s.data);

    // Main sections
    renderHero(profile);
    renderAbout(profile);
    renderContact(profile);

    // SEO
    applySeo({
      title: s.data?.site_title || profile?.full_name,

      description:
        s.data?.meta_description ||
        profile?.intro ||
        `${profile?.full_name || 'Portfolio'} - portfolio website.`,

      image:
        s.data?.og_image_url ||
        profile?.profile_image_url,
    });

    // Skills
    if (sk.error) {
      sectionError('#skills-body', 'skills');
    } else {
      renderSkills(sk.data || []);
    }

    // Projects
    if (pr.error) {
      sectionError('#projects-body', 'projects');
    } else {
      projects = pr.data || [];

      setupProjectControls();
      renderProjects();
    }

    // Certificates
    if (ce.error) {
      sectionError('#certs-body', 'certificates');
    } else {
      renderCerts(ce.data || []);
    }

  } catch (error) {

    console.error('Portfolio loading error:', error);

    toast(
      'Something went wrong while loading the site.',
      'error'
    );

  }

})();


/* =========================================================
   ERROR AND EMPTY STATES
========================================================= */

function sectionError(selector, what) {

  $(selector).innerHTML = `
    <div class="empty">
      <strong>Couldn't load ${esc(what)}</strong>
      Please refresh the page and try again.
    </div>
  `;

}


function showEmptyEverything() {

  [
    '#skills-body',
    '#projects-body',
    '#certs-body',

  ].forEach((selector) => {

    $(selector).innerHTML = `
      <div class="empty">
        <strong>Not connected yet</strong>
        Add your Supabase details in config/supabase.js.
      </div>
    `;

  });

  $('#hero-name').textContent = 'Portfolio';

}


/* =========================================================
   HERO SECTION
========================================================= */

function renderHero(p) {

  if (!p) return;

  $('#hero-name').textContent = p.full_name || 'Portfolio';

  $('#hero-handle').textContent =
    p.nickname ? `@${p.nickname}` : '';

  $('#hero-handle').hidden = !p.nickname;

  const fallbackLead = [

    p.education && `${p.education}`,

    p.school && `at ${p.school}`,

    p.specialization &&
      `Specializing in ${p.specialization}.`,

  ].filter(Boolean).join(' ');

  $('#hero-lead').textContent =
    p.intro || fallbackLead;

  // Profile image
  const wrap = $('#avatar-wrap');

  wrap.innerHTML = p.profile_image_url

    ? `
      <img
        class="avatar"
        src="${esc(safeUrl(p.profile_image_url))}"
        alt="Portrait of ${esc(p.full_name)}"
        width="340"
        height="340"
        fetchpriority="high">
    `

    : `
      <div class="avatar avatar-fallback" aria-hidden="true">
        ${esc(initials(p))}
      </div>
    `;

  // CV button
  const cv = $('#cv-btn');

  if (p.cv_url) {

    cv.href = safeUrl(p.cv_url);
    cv.hidden = false;

  } else {

    cv.hidden = true;

  }

  // Typing animation
  startTyping(

    $('#typed'),

    (
      p.typing_roles?.length
        ? p.typing_roles
        : [p.title]
    ).filter(Boolean)

  );

}


/* =========================================================
   TYPING ANIMATION
========================================================= */

function startTyping(el, roles) {

  if (!el || !roles.length) return;

  if (
    roles.length === 1 ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {

    el.textContent = roles[0];
    return;

  }

  let r = 0;
  let c = 0;
  let del = false;

  const tick = () => {

    const word = roles[r];

    el.textContent = word.slice(0, c);

    if (!del && c === word.length) {

      del = true;

      return setTimeout(tick, 1600);

    }

    if (del && c === 0) {

      del = false;

      r = (r + 1) % roles.length;

      return setTimeout(tick, 350);

    }

    c += del ? -1 : 1;

    setTimeout(tick, del ? 35 : 70);

  };

  tick();

}


/* =========================================================
   ABOUT SECTION
========================================================= */

function renderAbout(p) {

  if (!p) return;

  const text = p.about || '';

  $('#about-text').textContent = text;

  $('#about-text').hidden = !text;

  const cards = [

    [
      'Education',
      [p.education, p.school]
        .filter(Boolean)
        .join('\n'),
    ],

    [
      'Specialization',
      p.specialization,
    ],

    [
      'Technical interests',
      p.interests,
    ],

    [
      'Goals',
      p.goals,
    ],

  ].filter(([, value]) => value);

  $('#about-cards').innerHTML = cards.map(([title, value]) => `

    <div class="card info-card">

      <h3>${esc(title)}</h3>

      <p>${esc(value)}</p>

    </div>

  `).join('');

  if (!text && !cards.length) {

    $('#about-body').innerHTML = `
      <div class="empty">
        <strong>About section is empty</strong>
        Add your details in the admin dashboard.
      </div>
    `;

  }

}


/* =========================================================
   SKILLS SECTION
========================================================= */

function renderSkills(skills) {

  const body = $('#skills-body');

  if (!skills.length) {

    body.innerHTML = `
      <div class="empty">
        ${icon('code', 28)}
        <strong>No skills added yet</strong>
        Skills will appear here once they're added.
      </div>
    `;

    return;

  }

  const groups = SKILL_ORDER

    .map((category) => [

      category,

      skills.filter(
        (skill) => skill.category === category
      ),

    ])

    .filter(([, list]) => list.length);

  body.innerHTML = `

    <div class="skill-groups">

      ${groups.map(([category, list]) => `

        <div class="card skill-group">

          <h3>${esc(category)}</h3>

          ${list.map((skill) => `

            <div class="skill">

              <div class="skill-row">

                <span>${esc(skill.name)}</span>

                <span>${skill.level}%</span>

              </div>

              <div
                class="bar"
                role="progressbar"
                aria-valuenow="${skill.level}"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-label="${esc(skill.name)} proficiency">

                <i style="width:${skill.level}%"></i>

              </div>

            </div>

          `).join('')}

        </div>

      `).join('')}

    </div>

  `;

}


/* =========================================================
   PROJECT CONTROLS
========================================================= */

function setupProjectControls() {

  const cat = $('#filter-category');

  cat.innerHTML = `

    <option value="">All categories</option>

    ${CATEGORIES.map((category) => `
      <option value="${esc(category)}">
        ${esc(category)}
      </option>
    `).join('')}

  `;

  $('#search').addEventListener(

    'input',

    debounce((event) => {

      state.search = event.target.value
        .trim()
        .toLowerCase();

      state.shown = PAGE_SIZE;

      renderProjects();

    }, 200)

  );

  cat.addEventListener('change', (event) => {

    state.category = event.target.value;

    state.shown = PAGE_SIZE;

    renderProjects();

  });

  $('#sort').addEventListener('change', (event) => {

    state.sort = event.target.value;

    renderProjects();

  });

  $('#featured-only').addEventListener('change', (event) => {

    state.featured = event.target.checked;

    state.shown = PAGE_SIZE;

    renderProjects();

  });

  $('#load-more').addEventListener('click', () => {

    state.shown += PAGE_SIZE;

    renderProjects();

  });

}


/* =========================================================
   PROJECT FILTERING AND SORTING
========================================================= */

function visibleProjects() {

  let list = projects.filter((project) => {

    if (
      state.featured &&
      !project.is_featured
    ) return false;

    if (
      state.category &&
      project.category !== state.category
    ) return false;

    if (state.search) {

      const haystack = [

        project.title,

        project.short_description,

        project.category,

        ...(project.tech_stack || []),

      ].join(' ').toLowerCase();

      if (!haystack.includes(state.search)) {
        return false;
      }

    }

    return true;

  });

  const sortFunctions = {

    newest: (a, b) =>
      (b.created_at || '').localeCompare(a.created_at || ''),

    oldest: (a, b) =>
      (a.created_at || '').localeCompare(b.created_at || ''),

    title: (a, b) =>
      a.title.localeCompare(b.title),

  };

  return list.sort(
    sortFunctions[state.sort] || sortFunctions.newest
  );

}


/* =========================================================
   PROJECT CARD
========================================================= */

function projectCard(p) {

  const href =
    `/pages/project-details.html?slug=${encodeURIComponent(p.slug)}`;

  const tech = p.tech_stack || [];

  return `

    <article class="card project-card">

      <a
        class="thumb"
        href="${href}"
        tabindex="-1"
        aria-hidden="true">

        ${
          p.thumbnail_url

            ? `
              <img
                src="${esc(safeUrl(p.thumbnail_url))}"
                alt=""
                loading="lazy"
                decoding="async"
                width="640"
                height="360">
            `

            : `
              <div class="ph">
                ${icon('image', 36)}
              </div>
            `
        }

        ${
          p.is_featured

            ? `
              <span class="badge badge-feat">
                ${icon('star', 12)}
                Featured
              </span>
            `

            : ''
        }

      </a>

      <div class="project-body">

        <div class="badges">

          <span class="badge badge-accent">
            ${esc(p.category || 'Other Projects')}
          </span>

          <span class="badge">
            ${esc(p.status || '')}
          </span>

        </div>

        <h3>
          <a href="${href}" style="color:inherit">
            ${esc(p.title)}
          </a>
        </h3>

        <p>${esc(p.short_description || '')}</p>

        <div class="chips">

          ${tech.slice(0, 4).map((item) => `
            <span class="chip">${esc(item)}</span>
          `).join('')}

          ${
            tech.length > 4
              ? `<span class="chip">+${tech.length - 4}</span>`
              : ''
          }

        </div>

        <div class="project-foot">

          <div class="link-icons">

            ${
              p.github_url

                ? `
                  <a
                    class="btn btn-ghost btn-icon btn-sm"
                    href="${esc(safeUrl(p.github_url))}"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="GitHub repository of ${esc(p.title)}">

                    ${icon('github')}

                  </a>
                `

                : ''
            }

            ${
              p.demo_url

                ? `
                  <a
                    class="btn btn-ghost btn-icon btn-sm"
                    href="${esc(safeUrl(p.demo_url))}"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Live demo of ${esc(p.title)}">

                    ${icon('external')}

                  </a>
                `

                : ''
            }

          </div>

          <a class="btn btn-sm" href="${href}">
            View Details
          </a>

        </div>

      </div>

    </article>

  `;

}


/* =========================================================
   RENDER PROJECTS
========================================================= */

function renderProjects() {

  const body = $('#projects-body');

  const list = visibleProjects();

  const more = $('#load-more');

  if (!projects.length) {

    body.innerHTML = `
      <div class="empty">
        ${icon('folder', 28)}
        <strong>No projects published yet</strong>
        Check back soon.
      </div>
    `;

    more.parentElement.hidden = true;

    $('#project-count').textContent = '';

    return;

  }

  $('#project-count').textContent = `
    ${list.length} project${list.length === 1 ? '' : 's'}
  `;

  if (!list.length) {

    body.innerHTML = `
      <div class="empty">
        ${icon('search', 28)}
        <strong>No projects match your filters</strong>
        Try a different search or category.
      </div>
    `;

    more.parentElement.hidden = true;

    return;

  }

  body.innerHTML = `

    <div class="project-grid">

      ${list
        .slice(0, state.shown)
        .map(projectCard)
        .join('')}

    </div>

  `;

  more.parentElement.hidden =
    list.length <= state.shown;

}


/* =========================================================
   CERTIFICATES
========================================================= */

function renderCerts(list) {

  const body = $('#certs-body');

  if (!list.length) {

    body.innerHTML = `
      <div class="empty">
        ${icon('award', 28)}
        <strong>No certificates yet</strong>
        Certificates will appear here once they're added.
      </div>
    `;

    return;

  }

  body.innerHTML = `

    <div class="cert-grid">

      ${list.map((certificate) => `

        <article class="card cert-card">

          ${
            certificate.image_url

              ? `
                <button
                  class="thumb"
                  type="button"
                  data-img="${esc(safeUrl(certificate.image_url))}"
                  data-alt="${esc(certificate.title)}"
                  aria-label="View certificate: ${esc(certificate.title)}">

                  <img
                    src="${esc(safeUrl(certificate.image_url))}"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    width="640"
                    height="360">

                </button>
              `

              : ''
          }

          <div class="cert-body">

            <h3>${esc(certificate.title)}</h3>

            <div class="org">
              ${esc(certificate.organization || '')}
            </div>

            ${
              certificate.date_issued

                ? `
                  <div class="date">
                    ${esc(formatDate(certificate.date_issued))}
                  </div>
                `

                : ''
            }

            ${
              certificate.description

                ? `<p>${esc(certificate.description)}</p>`

                : ''
            }

          </div>

        </article>

      `).join('')}

    </div>

  `;

  body.addEventListener('click', (event) => {

    const button = event.target.closest('[data-img]');

    if (!button) return;

    openLightbox(
      button.dataset.img,
      button.dataset.alt
    );

  });

}


/* =========================================================
   CONTACT SECTION
========================================================= */

function renderContact(p) {

  if (!p) return;

  const items = [

    p.email && `
      <li>
        ${icon('mail')}
        <a href="mailto:${esc(p.email)}">
          ${esc(p.email)}
        </a>
      </li>
    `,

    p.phone && `
      <li>
        ${icon('phone')}
        <span>${esc(p.phone)}</span>
      </li>
    `,

    p.location && `
      <li>
        ${icon('mapPin')}
        <span>${esc(p.location)}</span>
      </li>
    `,

    p.github_url && `
      <li>
        ${icon('github')}
        <a
          href="${esc(safeUrl(p.github_url))}"
          target="_blank"
          rel="noopener noreferrer">

          ${esc(p.github_url.replace(/^https?:\/\//, ''))}

        </a>
      </li>
    `,

  ].filter(Boolean);

  $('#contact-list').innerHTML = items.join('');

  $('#contact-social').innerHTML =
    socialLinks(
      { ...p, github_url: null },
      'btn btn-icon'
    );

}


/* =========================================================
   CONTACT FORM
========================================================= */

const form = $('#contact-form');

form.addEventListener('submit', async (event) => {

  event.preventDefault();

  const status = $('#form-status');

  status.hidden = true;

  $$('.error', form).forEach((element) => {
    element.textContent = '';
  });

  $$('.input', form).forEach((element) => {
    element.removeAttribute('aria-invalid');
  });

  const values = Object.fromEntries(
    new FormData(form)
  );

  const errors = {};

  if ((values.full_name || '').trim().length < 2) {
    errors.full_name =
      'Enter your full name (at least 2 characters).';
  }

  if (!isEmail((values.email || '').trim())) {
    errors.email =
      'Enter a valid email address, like name@example.com.';
  }

  if ((values.subject || '').trim().length < 2) {
    errors.subject = 'Enter a subject.';
  }

  if ((values.message || '').trim().length < 5) {
    errors.message =
      'Write a message of at least 5 characters.';
  }

  if (Object.keys(errors).length) {

    for (const [key, message] of Object.entries(errors)) {

      $(`#err-${key}`).textContent = message;

      form.elements[key].setAttribute(
        'aria-invalid',
        'true'
      );

    }

    form.elements[
      Object.keys(errors)[0]
    ].focus();

    return;

  }

  // Honeypot
  if (values.website) {
    success();
    return;
  }

  let last = 0;

  try {
    last = Number(
      sessionStorage.getItem('lastMsg') || 0
    );
  } catch {
    last = 0;
  }

  if (Date.now() - last < 30000) {

    show(
      status,
      'bad',
      'Please wait a few seconds before sending another message.'
    );

    return;

  }

  const button = $('#send-btn');

  setBusy(button, true, 'Sending…');

  try {

    const { error } = await supabase
      .from('messages')
      .insert({

        full_name: values.full_name.trim(),

        email: values.email.trim(),

        subject: values.subject.trim(),

        message: values.message.trim(),

      });

    if (error) throw error;

    try {

      sessionStorage.setItem(
        'lastMsg',
        String(Date.now())
      );

    } catch {
      // Ignore unavailable session storage.
    }

    success();

  } catch (error) {

    console.error('Contact form error:', error);

    show(
      status,
      'bad',
      "Your message couldn't be sent. Please try again, or email me directly."
    );

  } finally {

    setBusy(button, false);

  }

});


function success() {

  form.reset();

  show(
    $('#form-status'),
    'ok',
    'Message sent. Thank you, I will get back to you soon.'
  );

  toast('Message sent');

}


function show(element, kind, message) {

  element.hidden = false;

  element.className = `form-status ${kind}`;

  element.textContent = message;

}


/* =========================================================
   SECTION NAVIGATION
========================================================= */

function setupSectionNavigation() {

  const header = $('.site-header');

  const sections = $$('main > section[id]');

  const navLinks = $$('#nav-links a[href^="#"]');

  if (!sections.length) return;


  // Get header height.
  function getHeaderHeight() {

    return header
      ? header.getBoundingClientRect().height
      : 0;

  }


  // Set active navigation link.
  function updateActiveLink(id) {

    navLinks.forEach((link) => {

      const active =
        link.getAttribute('href') === `#${id}`;

      link.classList.toggle('active', active);

      if (active) {

        link.setAttribute(
          'aria-current',
          'location'
        );

      } else {

        link.removeAttribute('aria-current');

      }

    });

  }


  // Update the scroll offset when the header changes.
  function updateScrollOffset() {

    const height = getHeaderHeight();

    document.documentElement.style.scrollPaddingTop =
      `${height + 12}px`;

    document.documentElement.style.setProperty(
      '--portfolio-header-height',
      `${height}px`
    );

  }

  updateScrollOffset();

  window.addEventListener(
    'resize',
    updateScrollOffset
  );


  // Scroll to the selected section.
  function scrollToSection(id, updateUrl = true) {

    const target = document.getElementById(id);

    if (!target) return;

    if (
      updateUrl &&
      window.location.hash !== `#${id}`
    ) {

      history.pushState(
        null,
        '',
        `#${id}`
      );

    }

    const top = id === 'home'

      ? 0

      : window.scrollY +
        target.getBoundingClientRect().top -
        getHeaderHeight();

    window.scrollTo({

      top: Math.max(0, top),

      behavior: 'smooth',

    });

    updateActiveLink(id);

  }


  // Handle internal navigation links.
  document.addEventListener('click', (event) => {

    const link = event.target.closest('a[href^="#"]');

    if (!link) return;

    const id = link.getAttribute('href').slice(1);

    if (!id) return;

    const target = document.getElementById(id);

    if (!target) return;

    event.preventDefault();

    scrollToSection(id);

  });


  // Browser back and forward.
  window.addEventListener('popstate', () => {

    const id =
      window.location.hash.slice(1) || 'home';

    scrollToSection(id, false);

  });


  // Active section detection.
  let scrollFrame = false;

  function detectActiveSection() {

    if (scrollFrame) return;

    scrollFrame = true;

    requestAnimationFrame(() => {

      const referencePosition =
        getHeaderHeight() + 30;

      let currentSection = sections[0];

      for (const section of sections) {

        const rect =
          section.getBoundingClientRect();

        if (
          rect.top <= referencePosition &&
          rect.bottom > referencePosition
        ) {

          currentSection = section;

          break;

        }

      }

      if (currentSection) {

        updateActiveLink(currentSection.id);

      }

      scrollFrame = false;

    });

  }

  window.addEventListener(
    'scroll',
    detectActiveSection,
    { passive: true }
  );


  // Direct URL navigation.
  const initialId =
    window.location.hash.slice(1);

  if (
    initialId &&
    document.getElementById(initialId)
  ) {

    window.addEventListener('load', () => {

      requestAnimationFrame(() => {

        scrollToSection(initialId, false);

      });

    }, { once: true });

  } else {

    updateActiveLink('home');

  }

}
