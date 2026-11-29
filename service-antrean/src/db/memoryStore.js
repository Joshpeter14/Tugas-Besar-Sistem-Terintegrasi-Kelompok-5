import { HttpError } from '../errors.js';

// Penyimpanan di memori dengan perilaku yang meniru skema Supabase
// (unique constraint, foreign key, join). Dipakai untuk development & tes otomatis.

const UNIQUE = {
  poli: [['kode']],
  pasien: [['no_rm'], ['nik']],
  antrean: [['poli_id', 'tanggal', 'nomor_urut']],
};

const SEED_POLI = [
  { kode: 'A', nama: 'Poli Umum' },
  { kode: 'B', nama: 'Poli Gigi' },
  { kode: 'C', nama: 'Poli KIA (Kesehatan Ibu & Anak)' },
];

export function createMemoryStore() {
  const tables = { poli: [], pasien: [], antrean: [] };
  const seq = { poli: 0, pasien: 0, antrean: 0 };
  const now = () => new Date().toISOString();
  const copy = (row) => (row ? structuredClone(row) : null);

  function checkUnique(table, row, ignoreId) {
    for (const cols of UNIQUE[table] || []) {
      if (cols.some((c) => row[c] === undefined || row[c] === null)) continue;
      const clash = tables[table].find((r) => r.id !== ignoreId && cols.every((c) => r[c] === row[c]));
      if (clash) throw new HttpError(409, 'Data duplikat', `Nilai ${cols.join(', ')} sudah dipakai`);
    }
  }

  const matches = (row, filters) =>
    Object.entries(filters).every(([k, v]) => v === undefined || String(row[k]) === String(v));

  function joinAntrean(a) {
    const pasien = tables.pasien.find((p) => p.id === a.pasien_id);
    const poli = tables.poli.find((p) => p.id === a.poli_id);
    return {
      ...copy(a),
      pasien: pasien
        ? {
            id: pasien.id,
            no_rm: pasien.no_rm,
            nama: pasien.nama,
            jenis_kelamin: pasien.jenis_kelamin,
            tanggal_lahir: pasien.tanggal_lahir,
          }
        : null,
      poli: poli ? { id: poli.id, kode: poli.kode, nama: poli.nama } : null,
    };
  }

  const store = {
    name: 'memory',

    async list(table, filters = {}) {
      return tables[table].filter((r) => matches(r, filters)).map(copy);
    },

    async get(table, id) {
      return copy(tables[table].find((r) => r.id === id));
    },

    async insert(table, data) {
      const row = { ...data };
      checkUnique(table, row);
      row.id = ++seq[table];
      row.created_at = now();
      row.updated_at = row.created_at;
      tables[table].push(row);
      return copy(row);
    },

    async update(table, id, data) {
      const idx = tables[table].findIndex((r) => r.id === id);
      if (idx < 0) return null;
      const merged = { ...tables[table][idx], ...data, id, updated_at: now() };
      checkUnique(table, merged, id);
      tables[table][idx] = merged;
      return copy(merged);
    },

    async remove(table, id) {
      if (table === 'poli' && tables.antrean.some((a) => a.poli_id === id)) {
        throw new HttpError(409, 'Data masih dipakai oleh data lain atau referensi tidak valid', 'Poli masih dipakai data antrean');
      }
      const idx = tables[table].findIndex((r) => r.id === id);
      if (idx < 0) return false;
      tables[table].splice(idx, 1);
      // ON DELETE CASCADE: antrean milik pasien ikut terhapus
      if (table === 'pasien') tables.antrean = tables.antrean.filter((a) => a.pasien_id !== id);
      return true;
    },

    async listAntrean(filters = {}) {
      return tables.antrean
        .filter((a) => matches(a, filters))
        .sort(
          (x, y) =>
            x.tanggal.localeCompare(y.tanggal) || x.poli_id - y.poli_id || x.nomor_urut - y.nomor_urut,
        )
        .map(joinAntrean);
    },

    async getAntrean(id) {
      const a = tables.antrean.find((r) => r.id === id);
      return a ? joinAntrean(a) : null;
    },
  };

  for (const p of SEED_POLI) store.insert('poli', p);
  return store;
}
