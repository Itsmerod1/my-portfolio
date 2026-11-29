
// assets/js/admin/login.js

import { supabase, isConfigured } from '/config/supabase.js';
import {
  $,
  initTheme,
  setBusy,
  isEmail,
  wireThemeButtons
} from '/assets/js/shared/ui.js';

// Initialize theme
initTheme();
wireThemeButtons();

// Get login elements
const form = $('#login-form');
const status = $('#login-status');
const params = new URLSearchParams(location.search);

// Display status message
function say(kind, text) {
  status.hidden = false;
  status.className = `form-status ${kind}`;
  status.textContent = text;
}

// Check configuration
if (!isConfigured) {
  say(
    'bad',
    'Supabase is not configured. Add your URL and anon key in config/supabase.js.'
  );
}

// Check if redirected because access was denied
if (params.get('denied')) {
  say(
    'bad',
    'This account is not authorized to use the dashboard.'
  );
}

// Verify if the authenticated user is an admin
async function isAdmin(userId) {
  console.log('Checking admin authorization...');
  console.log('User ID:', userId);

  const { data, error } = await supabase
    .from('admins')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  console.log('Admin check result:', {
    userId,
    data,
    error
  });

  if (error) {
    console.error('Admin check error:', error.message);
    console.error('Error details:', error);
    return false;
  }

  if (!data) {
    console.warn('No matching admin record found.');
    return false;
  }

  console.log('Admin authorization successful.');
  return true;
}

// Check existing session
if (isConfigured && !params.get('denied')) {
  supabase.auth.getSession().then(async ({ data, error }) => {
    if (error) {
      console.error('Session error:', error);
      return;
    }

    const session = data.session;

    if (session) {
      console.log('Existing session found.');

      const authorized = await isAdmin(session.user.id);

      if (authorized) {
        location.replace('/admin/dashboard.html');
      }
    }
  });
}

// Login form submission
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  status.hidden = true;

  const email = form.email.value.trim();
  const password = form.password.value;

  // Validate inputs
  if (!isEmail(email) || !password) {
    say('bad', 'Enter your email and password.');
    return;
  }

  if (!isConfigured) {
    say('bad', 'Supabase is not configured.');
    return;
  }

  const btn = $('#login-btn');

  setBusy(btn, true, 'Signing in…');

  try {
    // Authenticate user
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      console.error('Login error:', error);
      say('bad', 'Invalid email or password.');
      setBusy(btn, false);
      return;
    }

    console.log('Login successful.');
    console.log('Authenticated user ID:', data.user.id);

    // Check admin authorization
    const authorized = await isAdmin(data.user.id);

    if (!authorized) {
      await supabase.auth.signOut();

      setBusy(btn, false);

      say(
        'bad',
        'This account is not authorized to use the dashboard. Check the browser console for details.'
      );

      return;
    }

    // Redirect to dashboard
    console.log('Redirecting to admin dashboard...');

    location.replace('/admin/dashboard.html');

  } catch (error) {
    console.error('Unexpected login error:', error);

    setBusy(btn, false);

    say(
      'bad',
      'An unexpected error occurred. Check the browser console.'
    );
  }
});
