// upsert-profiles-rest.js
// Finds user IDs by email via admin.listUsers and upserts id+role into /rest/v1/profiles using service role key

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
    console.error('Missing env vars');
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // users list (same as seed script)
  const users = [
    { username: 'kyla', role: 'teacher' },
    { username: 'caryll', role: 'teacher' },
    { username: 'studentdemo', role: 'student' },
  ];

  function usernameToEmail(username) {
    return `${username.trim().toLowerCase()}@fluentia.local`;
  }

  // find user ids
  const userRows = [];
  try {
    const listRes = await supabase.auth.admin.listUsers();
    if (listRes.error) {
      console.error('listUsers error:', listRes.error);
      process.exit(1);
    }
    const allUsers = listRes.data.users || [];
    for (const u of users) {
      const email = usernameToEmail(u.username);
      const found = allUsers.find((x) => x.email === email);
      if (!found) {
        console.warn('User not found for', email);
        continue;
      }
      const id = found.id || found.user?.id || found.uid || null;
      if (!id) {
        console.warn('Could not determine id for', email);
        continue;
      }
      userRows.push({ id, role: u.role });
    }
  } catch (err) {
    console.error('Error listing users:', err);
    process.exit(1);
  }

  if (userRows.length === 0) {
    console.error('No users found to upsert');
    process.exit(1);
  }

  const url = `${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/profiles`;
  console.log('Upserting to', url, 'rows:', JSON.stringify(userRows));

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify(userRows),
  });

  const text = await res.text();
  console.log('Status', res.status);
  try {
    console.log('Response:', JSON.parse(text));
  } catch (e) {
    console.log('Response text:', text);
  }
}

main().catch((err) => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
