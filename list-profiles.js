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
  if(!url || !key){console.error('Missing env');process.exit(1)}
  const supabase = createClient(url, key, {auth:{persistSession:false}});
  const { data, error } = await supabase.from('profiles').select('id, username, full_name, role');
  if(error) console.error('error', error);
  else console.log('profiles:', JSON.stringify(data, null, 2));
})();