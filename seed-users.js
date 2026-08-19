// Seed Supabase users and profiles
// Usage: node seed-users.js

const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

function parseEnvFile(envPath) {
  const content = fs.readFileSync(envPath, 'utf8');
  const lines = content.split(/\r?\n/);
  const out = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    out[key] = value;
  }
  return out;
}

async function main() {
  const repoRoot = path.resolve(__dirname);
  const envPath = path.join(repoRoot, '.env.local');
  if (!fs.existsSync(envPath)) {
    console.error('.env.local not found at', envPath);
    process.exit(1);
  }

  const env = parseEnvFile(envPath);
  const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
  const SUPABASE_SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    // Use the service role key so admin methods are available
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Users to create
  const users = [
    { username: 'kyla', password: '050411', role: 'teacher' },
    { username: 'caryll', password: '0941', role: 'teacher' },
    { username: 'studentdemo', password: 'password', role: 'student' },
  ];

  function usernameToEmail(username) {
    return `${username.trim().toLowerCase()}@fluentia.local`;
  }

  for (const u of users) {
    const email = usernameToEmail(u.username);
    console.log(`\nProcessing ${u.username} <${email}> as role=${u.role}`);

    let userId = null;

    try {
      // Try to create the user via admin API
      const { data, error } = await supabase.auth.admin.createUser({
        email,
        password: u.password,
        email_confirm: true,
        user_metadata: { username: u.username },
      });

      if (error) {
        // If user already exists, we'll try to find it below
        console.warn('createUser returned error:', error.message || error);
      } else if (data && data.user) {
        userId = data.user.id;
        console.log('Created user with id', userId);
      }
    } catch (err) {
      console.warn('createUser threw:', err && err.message ? err.message : err);
    }

    if (!userId) {
      // Try to find existing user by listing users and matching email
      try {
        const listRes = await supabase.auth.admin.listUsers();
        if (listRes.error) {
          console.error('listUsers error:', listRes.error.message || listRes.error);
        } else if (listRes && listRes.data && Array.isArray(listRes.data.users)) {
          const found = listRes.data.users.find((x) => x.email === email);
          if (found) {
            userId = found.id || found.user?.id || found.uid || null;
            console.log('Found existing user id', userId);
          }
        } else if (listRes && Array.isArray(listRes)) {
          // fallback shape
          const found = listRes.find((x) => x.email === email);
          if (found) {
            userId = found.id || null;
            console.log('Found existing user id (fallback)', userId);
          }
        }
      } catch (err) {
        console.error('Failed to list users:', err && err.message ? err.message : err);
      }
    }

    if (!userId) {
      console.error('Could not create or find user for', email);
      continue;
    }

    // Upsert profile in profiles table (id and role only)
    try {
      const profileRow = { id: userId, role: u.role };
      const { data: pData, error: pError } = await supabase
        .from('profiles')
        .upsert([profileRow], { onConflict: 'id' })
        .select();

      if (pError) {
        console.error('profiles upsert error:', pError.message || pError);
      } else {
        console.log('profiles upserted:', pData ? JSON.stringify(pData) : '(no rows returned)');
      }
    } catch (err) {
      console.error('profiles upsert threw:', err && err.message ? err.message : err);
    }
  }

  console.log('\nSeeding complete.');
}

main().catch((err) => {
  console.error('Unexpected error:', err && err.message ? err.message : err);
  process.exit(1);
});
