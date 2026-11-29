
import { supabase, isConfigured } from '/config/supabase.js';

import {
  $,
  esc,
  icon,
  safeUrl,
  formatDate,
  initTheme,
  openLightbox
} from '/assets/js/shared/ui.js';

import {
  applySettings,
  applySeo,
  loadBasics,
  renderChrome,
  wireChrome
} from '/assets/js/public/common.js';

initTheme();
wireChrome();

const root = $('#detail-root');

/* =========================================
   GET PROJECT SLUG FROM URL
========================================= */

function getProjectSlug() {
  const params = new URLSearchParams(window.location.search);

  const querySlug =
    params.get('slug') ||
    params.get('project');

  if (querySlug) {
    return querySlug.trim();
  }

  const pathname = window.location.pathname
    .replace(/\/+$/, '');

  const segments = pathname.split('/').filter(Boolean);

  const lastSegment = segments[segments.length - 1];

  if (
    lastSegment &&
    lastSegment !== 'project-details' &&
    lastSegment !== 'project-details.html'
  ) {
    return lastSegment.replace(/\.html$/, '');
  }

  return null;
}

/* =========================================
   ERROR DISPLAY
========================================= */

function showMessage(
  title = 'Project not found',
  message = 'The project may have been unpublished or the link is incorrect.'
) {
  root.innerHTML = `
    <div class="empty">
      ${icon('folder', 28)}
      <strong>${esc(title)}</strong>
      <p>${esc(message)}</p>

      <p style="margin-top:1rem">
        <a class="btn" href="/#projects">
          ${icon('arrowLeft')} Back to projects
        </a>
      </p>
    </div>
  `;
}

/* =========================================
   LOAD PROJECT
========================================= */

async function loadProject(slug) {

  // If slug exists, find the matching published project.
  if (slug) {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();

    if (error) {
      console.error('Project loading error:', error);
      throw error;
    }

    return data;
  }

  /*
    FALLBACK:
    If the URL has no slug, check whether there is
    exactly one published project.

    This allows the details page to work even if
    the View Details link does not yet pass a slug.
  */

  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('is_published', true)
    .order('created_at', { ascending: false })
    .limit(2);

  if (error) {
    console.error('Published projects error:', error);
    throw error;
  }

  if (!data || data.length === 0) {
    return null;
  }

  if (data.length > 1) {
    showMessage(
      'Project slug is missing',
      'More than one published project exists. Please open this page using a project-specific link.'
    );

    return null;
  }

  return data[0];
}

/* =========================================
   LOAD PROJECT SCREENSHOTS
========================================= */

async function loadScreenshots(projectId) {

  const { data, error } = await supabase
    .from('project_images')
    .select('id, image_url, caption, sort_order')
    .eq('project_id', projectId)
    .order('sort_order', { ascending: true });

  if (error) {
    console.error('Screenshot loading error:', error);
    return [];
  }

  return data || [];
}

/* =========================================
   RENDER PROJECT DETAILS
========================================= */

function renderProject(project, screenshots) {

  const technologies = Array.isArray(project.tech_stack)
    ? project.tech_stack
    : [];

  const thumbnail = project.thumbnail_url
    ? safeUrl(project.thumbnail_url)
    : '';

  const githubUrl = project.github_url
    ? safeUrl(project.github_url)
    : '';

  const demoUrl = project.demo_url
    ? safeUrl(project.demo_url)
    : '';

  root.innerHTML = `

    <a class="back-link" href="/#projects">
      ${icon('arrowLeft')} All Projects
    </a>

    <div class="badges">

      ${
        project.category
          ? `<span class="badge badge-accent">${esc(project.category)}</span>`
          : ''
      }

      ${
        project.status
          ? `<span class="badge">${esc(project.status)}</span>`
          : ''
      }

      ${
        project.is_featured
          ? `<span class="badge badge-ok">
              ${icon('star', 12)} Featured
            </span>`
          : ''
      }

    </div>

    <h1>${esc(project.title || 'Untitled Project')}</h1>

    ${
      project.short_description
        ? `<p class="muted" style="max-width:70ch">
            ${esc(project.short_description)}
          </p>`
        : ''
    }

    ${
      thumbnail
        ? `
          <div class="detail-hero card">
            <img
              src="${esc(thumbnail)}"
              alt="Cover image of ${esc(project.title)}"
              width="1280"
              height="720"
              fetchpriority="high"
            >
          </div>
        `
        : ''
    }

    <div class="detail-layout">

      <div>

        <h2>About This Project</h2>

        <div class="detail-desc">
          ${
            project.description
              ? esc(project.description).replace(/\n/g, '<br>')
              : '<span class="muted">No detailed description yet.</span>'
          }
        </div>

        ${
          screenshots.length
            ? `
              <h2 style="margin-top:2rem">
                Screenshots
              </h2>

              <div class="gallery">

                ${screenshots.map((s, index) => `
                  <button
                    type="button"
                    data-screenshot-index="${index}"
                    aria-label="View screenshot ${index + 1}"
                  >
                    <img
                      src="${esc(safeUrl(s.image_url))}"
                      alt="${esc(
                        s.caption ||
                        `${project.title} screenshot ${index + 1}`
                      )}"
                      loading="lazy"
                      decoding="async"
                      width="480"
                      height="300"
                    >
                  </button>
                `).join('')}

              </div>
            `
            : ''
        }

      </div>

      <aside class="card detail-side" aria-label="Project information">

        <div>

          <h3>Technologies</h3>

          <div class="chips">

            ${
              technologies.length
                ? technologies.map(tech => `
                    <span class="chip">${esc(tech)}</span>
                  `).join('')
                : '<span class="muted">Not listed</span>'
            }

          </div>

        </div>

        <div>

          <h3>Added</h3>

          ${esc(
            project.created_at
              ? formatDate(project.created_at)
              : 'Not available'
          )}

        </div>

        ${
          githubUrl
            ? `
              <a
                class="btn"
                href="${esc(githubUrl)}"
                target="_blank"
                rel="noopener noreferrer"
              >
                ${icon('github')} GitHub Repository
              </a>
            `
            : ''
        }

        ${
          demoUrl
            ? `
              <a
                class="btn btn-primary"
                href="${esc(demoUrl)}"
                target="_blank"
                rel="noopener noreferrer"
              >
                ${icon('external')} Live Demo
              </a>
            `
            : ''
        }

      </aside>

    </div>
  `;

  /* =====================================
     SCREENSHOT LIGHTBOX
  ===================================== */

  root.addEventListener('click', event => {

    const button = event.target.closest(
      '[data-screenshot-index]'
    );

    if (!button) return;

    const index = Number(
      button.dataset.screenshotIndex
    );

    const screenshot = screenshots[index];

    if (!screenshot) return;

    openLightbox(
      screenshot.image_url,
      screenshot.caption || project.title
    );

  });

}

/* =========================================
   INITIALIZE PAGE
========================================= */

async function boot() {

  if (!root) {
    console.error('Project details container not found.');
    return;
  }

  if (!isConfigured) {
    showMessage(
      'Supabase is not configured',
      'Please check your Supabase configuration.'
    );

    return;
  }

  try {

    root.innerHTML = `
      <div class="skeleton"
           style="height:36px;width:50%;margin-bottom:1rem">
      </div>

      <div class="skeleton" style="height:360px"></div>
    `;

    const slug = getProjectSlug();

    const [{ profile, settings }, project] = await Promise.all([
      loadBasics(),
      loadProject(slug)
    ]);

    applySettings(settings, profile);
    renderChrome(profile, settings);

    if (!project) {

      if (!slug) {
        // A more specific message may already have been displayed.
        if (!root.querySelector('.empty')) {
          showMessage();
        }
      } else {
        showMessage();
      }

      return;
    }

    const screenshots = await loadScreenshots(project.id);

    applySeo({
      title: `${project.title} | ${
        profile?.nickname ||
        profile?.full_name ||
        'Portfolio'
      }`,

      description: project.short_description || '',

      image:
        project.thumbnail_url ||
        settings?.og_image_url ||
        ''
    });

    renderProject(project, screenshots);

  } catch (error) {

    console.error('Project details initialization error:', error);

    showMessage(
      'Something went wrong',
      'Unable to load this project. Please refresh the page and try again.'
    );

  }

}

boot();
