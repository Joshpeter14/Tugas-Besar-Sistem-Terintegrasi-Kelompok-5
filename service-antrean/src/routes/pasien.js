import { Router } from 'express';
import { store } from '../db/index.js';
import { HttpError } from '../errors.js';
import { isDate, parseId, pick, requireFields } from '../validate.js';

const router = Router();
const FIELDS = ['no_rm', 'nik', 'nama', 'tanggal_lahir', 'jenis_kelamin', 'no_hp', 'alamat'];

function validate(data) {
  if (data.nik !== undefined && data.nik !== null && !/^\d{16}$/.test(String(data.nik))) {
    throw new HttpError(400, 'nik harus 16 digit angka');
  }
  if (data.jenis_kelamin !== undefined && !['L', 'P'].includes(data.jenis_kelamin)) {
    throw new HttpError(400, "jenis_kelamin harus 'L' atau 'P'");
  }
  if (data.tanggal_lahir !== undefined && data.tanggal_lahir !== null && !isDate(data.tanggal_lahir)) {
    throw new HttpError(400, 'tanggal_lahir harus format YYYY-MM-DD');
  }
  if (data.nik !== undefined && data.nik !== null) data.nik = String(data.nik);
  return data;
}

function generateNoRM() {
  const ymd = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return `RM-${ymd}-${rand}`;
}

router.get('/', async (req, res) => {
  const { nik, no_rm } = req.query;
  res.json(await store.list('pasien', { nik, no_rm }));
});

router.get('/:id', async (req, res) => {
  const pasien = await store.get('pasien', parseId(req.params.id));
  if (!pasien) throw new HttpError(404, 'Pasien tidak ditemukan');
  res.json(pasien);
});

router.post('/', async (req, res) => {
  requireFields(req.body, ['nama', 'jenis_kelamin']);
  const data = validate(pick(req.body, FIELDS));
  data.no_rm = data.no_rm || generateNoRM();
  res.status(201).json(await store.insert('pasien', data));
});

router.put('/:id', async (req, res) => {
  const data = validate(pick(req.body, FIELDS));
  if (!Object.keys(data).length) throw new HttpError(400, `Tidak ada field yang diubah (${FIELDS.join(', ')})`);
  const pasien = await store.update('pasien', parseId(req.params.id), data);
  if (!pasien) throw new HttpError(404, 'Pasien tidak ditemukan');
  res.json(pasien);
});

router.delete('/:id', async (req, res) => {
  const ok = await store.remove('pasien', parseId(req.params.id));
  if (!ok) throw new HttpError(404, 'Pasien tidak ditemukan');
  res.json({ message: 'Pasien berhasil dihapus (beserta antreannya)' });
});

export default router;
