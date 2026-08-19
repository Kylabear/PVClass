// Attempts to upsert profiles using SUPABASE_SERVICE_ROLE_KEY via supabase-js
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
    out[trimmed.slice(0, idx).trim()] = trimmed.slice(idx+1).trim();
  }
  return out;
}

(async function(){
  const env = parseEnvFile(path.join(__dirname,'.env.local'));
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url || !key){console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');process.exit(1)}

  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const rows = [
    { id: 'ce3c07a0-ab96-4366-b293-51ee907e7635', username: 'kyla', full_name: 'Kyla', role: 'teacher' },
    { id: 'e601cfd3-3feb-4758-ad26-8124a0b8633d', username: 'caryll', full_name: 'Caryll', role: 'teacher' },
    { id: '66f9d4fd-3f2a-43fb-91cc-9964863d1d57', username: 'studentdemo', full_name: 'Student Demo', role: 'student' },
  ];

  try{
    const { data, error } = await supabase.from('profiles').upsert(rows, { onConflict: 'id' }).select();
    if(error) {
      console.error('upsert error', error);
    } else {
      console.log('upsert succeeded', data);
    }
  } catch(err){
    console.error('exception', err && err.message ? err.message : err);
  }
})();