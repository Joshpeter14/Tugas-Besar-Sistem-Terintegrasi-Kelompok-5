import { createClient } from '@supabase/supabase-js';
import { HttpError } from '../errors.js';

const ANTREAN_SELECT = '*, pasien(id, no_rm, nama, jenis_kelamin, tanggal_lahir), poli(id, kode, nama)';

function fail(error) {
  // Kode error PostgreSQL: 23505 = unique violation, 23503 = foreign key violation
  if (error.code === '23505') throw new HttpError(409, 'Data duplikat', error.details || error.message);
  if (error.code === '23503') {
    throw new HttpError(409, 'Data masih dipakai oleh data lain atau referensi tidak valid', error.details || error.message);
  }
  throw new HttpError(500, `Database error: ${error.message}`);
}

function applyFilters(query, filters) {
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined) query = query.eq(key, value);
  }
  return query;
}

export function createSupabaseStore(url, serviceRoleKey) {
  const sb = createClient(url, serviceRoleKey, { auth: { persistSession: false } });

  return {
    name: 'supabase',

    async list(table, filters = {}) {
      const { data, error } = await applyFilters(sb.from(table).select('*'), filters).order('id');
      if (error) fail(error);
      return data;
    },

    async get(table, id) {
      const { data, error } = await sb.from(table).select('*').eq('id', id).maybeSingle();
      if (error) fail(error);
      return data;
    },

    async insert(table, row) {
      const { data, error } = await sb.from(table).insert(row).select().single();
      if (error) fail(error);
      return data;
    },

    async update(table, id, row) {
      const { data, error } = await sb
        .from(table)
        .update({ ...row, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .maybeSingle();
      if (error) fail(error);
      return data;
    },

    async remove(table, id) {
      const { data, error } = await sb.from(table).delete().eq('id', id).select('id');
      if (error) fail(error);
      return data.length > 0;
    },

    async listAntrean(filters = {}) {
      const { data, error } = await applyFilters(sb.from('antrean').select(ANTREAN_SELECT), filters)
        .order('tanggal')
        .order('poli_id')
        .order('nomor_urut');
      if (error) fail(error);
      return data;
    },

    async getAntrean(id) {
      const { data, error } = await sb.from('antrean').select(ANTREAN_SELECT).eq('id', id).maybeSingle();
      if (error) fail(error);
      return data;
    },
  };
}
