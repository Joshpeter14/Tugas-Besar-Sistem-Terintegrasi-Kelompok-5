import { createMemoryStore } from './memoryStore.js';
import { createSupabaseStore } from './supabaseStore.js';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;

// Pakai Supabase bila kredensial tersedia. Tanpa kredensial, pakai memori
// supaya service tetap bisa dijalankan & dites di laptop tanpa akun Supabase.
export const store =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createSupabaseStore(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    : createMemoryStore();

if (store.name === 'memory') {
  console.warn(
    '[service-antrean] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY tidak di-set: memakai penyimpanan memori (data hilang saat restart).',
  );
}
