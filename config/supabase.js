

// config/supabase.js
// Supabase client configuration

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

// Supabase Project URL
export const SUPABASE_URL =
  'https://emrvpnqywrppbybjsofw.supabase.co';

// IMPORTANT:
// Replace this with your COMPLETE Supabase publishable key.
export const SUPABASE_ANON_KEY =
  'sb_publishable_NxdGGZYtlRWbLd-kNXDlGw_dHGU00DH';

// Check configuration
export const isConfigured =
  SUPABASE_URL.startsWith('https://') &&
  SUPABASE_URL.endsWith('.supabase.co') &&
  (
    SUPABASE_ANON_KEY.startsWith('sb_publishable_') &&
    SUPABASE_ANON_KEY.length > 30
    ||
    SUPABASE_ANON_KEY.startsWith('eyJ') &&
    SUPABASE_ANON_KEY.length > 30
  );

// Create Supabase client
export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false
    }
  }
);
