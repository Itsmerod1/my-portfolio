
// assets/js/admin/messages.js

import { supabase } from '/config/supabase.js';
import {
  $,
  esc,
  icon,
  formatDate,
  toast,
  openModal,
  confirmDialog
} from '/assets/js/shared/ui.js';

import {
  mountShell,
  refreshUnread
} from '/assets/js/admin/shell.js';

const PAGE = 15;

const state = {
  page: 1,
  filter: 'all'
};

const content = await mountShell('messages', 'Messages');

content.innerHTML = `
  <div class="page-actions">
    <label class="sr-only" for="flt">Filter messages</label>

    <select class="input" id="flt" style="max-width:180px">
      <option value="all">All messages</option>
      <option value="unread">Unread only</option>
      <option value="read">Read only</option>
    </select>
  </div>

  <div id="list"></div>
  <div class="pagination" id="pager"></div>
`;

$('#flt').addEventListener('change', (e) => {
  state.filter = e.target.value;
  state.page = 1;
  load();
});

let rows = [];

// =====================================================
// LOAD MESSAGES
// =====================================================

async function load() {
  const list = $('#list');

  list.innerHTML = `
    <div class="skeleton" style="height:200px"></div>
  `;

  const from = (state.page - 1) * PAGE;

  let q = supabase
    .from('messages')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, from + PAGE - 1);

  if (state.filter === 'unread') {
    q = q.eq('is_read', false);
  }

  if (state.filter === 'read') {
    q = q.eq('is_read', true);
  }

  const { data, count, error } = await q;

  if (error) {
    list.innerHTML = `
      <div class="empty">
        <strong>Couldn't load messages</strong>
        ${esc(error.message)}
      </div>
    `;
    return;
  }

  rows = data || [];

  if (!rows.length) {
    list.innerHTML = `
      <div class="empty">
        ${icon('inbox', 28)}
        <strong>
          ${state.filter === 'all' ? 'No messages yet' : 'Nothing here'}
        </strong>
        ${
          state.filter === 'all'
            ? 'Messages from your contact form will appear here.'
            : 'No messages match this filter.'
        }
      </div>
    `;

    $('#pager').innerHTML = '';
    return;
  }

  list.innerHTML = `
    <div class="table-wrap">
      <table class="table">

        <thead>
          <tr>
            <th>From</th>
            <th>Subject</th>
            <th>Received</th>
            <th>
              <span class="sr-only">Actions</span>
            </th>
          </tr>
        </thead>

        <tbody>
          ${rows.map((m) => `
            <tr
              data-id="${esc(String(m.id))}"
              class="${m.is_read ? '' : 'unread'}"
            >

              <td>
                ${esc(m.full_name)}
                <div class="cell-sub">
                  ${esc(m.email)}
                </div>
              </td>

              <td>${esc(m.subject)}</td>

              <td>
                ${esc(formatDate(m.created_at, true))}
              </td>

              <td>
                <div class="actions">

                  <button
                    class="btn btn-sm"
                    data-act="open"
                    type="button"
                  >
                    ${icon('eye', 15)} Read
                  </button>

                  <button
                    class="btn btn-sm"
                    data-act="toggle"
                    type="button"
                  >
                    ${m.is_read ? 'Mark unread' : 'Mark read'}
                  </button>

                  <button
                    class="btn btn-sm btn-danger"
                    data-act="delete"
                    type="button"
                    aria-label="Delete message from ${esc(m.full_name)}"
                  >
                    ${icon('trash', 15)}
                  </button>

                </div>
              </td>

            </tr>
          `).join('')}
        </tbody>

      </table>
    </div>
  `;

  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));

  $('#pager').innerHTML = `
    <span>
      ${count} message${count === 1 ? '' : 's'}
      · page ${state.page} of ${pages}
    </span>

    <div class="pager">

      <button
        class="btn btn-sm"
        id="prev"
        type="button"
        ${state.page <= 1 ? 'disabled' : ''}
      >
        Previous
      </button>

      <button
        class="btn btn-sm"
        id="next"
        type="button"
        ${state.page >= pages ? 'disabled' : ''}
      >
        Next
      </button>

    </div>
  `;

  $('#prev')?.addEventListener('click', () => {
    state.page--;
    load();
  });

  $('#next')?.addEventListener('click', () => {
    state.page++;
    load();
  });
}

// =====================================================
// MARK MESSAGE AS READ / UNREAD
// =====================================================

async function setRead(msg, value) {
  const { error } = await supabase
    .from('messages')
    .update({ is_read: value })
    .eq('id', msg.id);

  if (error) {
    toast(error.message, 'error');
    return false;
  }

  msg.is_read = value;

  refreshUnread();

  return true;
}

// =====================================================
// OPEN GMAIL COMPOSE
// =====================================================

function openGmailReply(msg) {
  const email = encodeURIComponent(msg.email || '');

  const subject = encodeURIComponent(
    'Re: ' + (msg.subject || '')
  );

  const body = encodeURIComponent(
    `Hi ${msg.full_name || ''},\n\n\n\nBest regards`
  );

  const gmailURL =
    `https://mail.google.com/mail/?view=cm&fs=1` +
    `&to=${email}` +
    `&su=${subject}` +
    `&body=${body}`;

  window.open(
    gmailURL,
    '_blank',
    'noopener,noreferrer'
  );
}

// =====================================================
// MESSAGE ACTIONS
// =====================================================

$('#list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');

  if (!b) return;

  const row = b.closest('tr');

  if (!row) return;

  const msg = rows.find(
    (r) => String(r.id) === row.dataset.id
  );

  if (!msg) return;

  // MARK READ / UNREAD
  if (b.dataset.act === 'toggle') {
    if (await setRead(msg, !msg.is_read)) {
      load();
    }
  }

  // DELETE MESSAGE
  if (b.dataset.act === 'delete') {
    const confirmed = await confirmDialog(
      `Delete the message from ${msg.full_name}? This can't be undone.`,
      {
        confirmText: 'Delete message',
        danger: true,
        title: 'Delete message'
      }
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from('messages')
      .delete()
      .eq('id', msg.id);

    if (error) {
      return toast(error.message, 'error');
    }

    toast('Message deleted');

    refreshUnread();

    load();
  }

  // OPEN MESSAGE
  if (b.dataset.act === 'open') {
    const m = openModal(
      msg.subject,
      `
        <p class="msg-meta">
          <b>${esc(msg.full_name)}</b>
          &lt;${esc(msg.email)}&gt;
          <br>
          ${esc(formatDate(msg.created_at, true))}
        </p>

        <div class="msg-body">
          ${esc(msg.message)}
        </div>

        <div class="form-actions">

          <button
            class="btn btn-primary"
            type="button"
            data-reply-email
          >
            ${icon('mail', 15)}
            Reply by email
          </button>

          <button
            class="btn"
            type="button"
            data-close2
          >
            Close
          </button>

        </div>
      `,
      { wide: true }
    );

    // REPLY BY EMAIL
    $('[data-reply-email]', m.el).addEventListener(
      'click',
      () => {
        openGmailReply(msg);
      }
    );

    // CLOSE MODAL
    $('[data-close2]', m.el).addEventListener(
      'click',
      m.close
    );

    // AUTOMATICALLY MARK AS READ
    if (!msg.is_read && await setRead(msg, true)) {
      load();
    }
  }
});

// =====================================================
// INITIAL LOAD
// =====================================================

load();
