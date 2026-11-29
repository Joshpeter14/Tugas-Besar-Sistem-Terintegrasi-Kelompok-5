import { Router } from 'express';
import { store } from '../db/index.js';
import { HttpError } from '../errors.js';
import { parseId, pick, requireFields } from '../validate.js';

const router = Router();

function normalize(body) {
  const data = pick(body, ['kode', 'nama']);
  if (data.kode !== undefined) {
    data.kode = String(data.kode).trim().toUpperCase();
    if (!/^[A-Z]{1,3}$/.test(data.kode)) throw new HttpError(400, 'kode poli harus 1-3 huruf (contoh: A)');
  }
  return data;
}

router.get('/', async (req, res) => {
  res.json(await store.list('poli'));
});

router.get('/:id', async (req, res) => {
  const poli = await store.get('poli', parseId(req.params.id));
  if (!poli) throw new HttpError(404, 'Poli tidak ditemukan');
  res.json(poli);
});

router.post('/', async (req, res) => {
  requireFields(req.body, ['kode', 'nama']);
  res.status(201).json(await store.insert('poli', normalize(req.body)));
});

router.put('/:id', async (req, res) => {
  const data = normalize(req.body);
  if (!Object.keys(data).length) throw new HttpError(400, 'Tidak ada field yang diubah (kode, nama)');
  const poli = await store.update('poli', parseId(req.params.id), data);
  if (!poli) throw new HttpError(404, 'Poli tidak ditemukan');
  res.json(poli);
});

router.delete('/:id', async (req, res) => {
  const ok = await store.remove('poli', parseId(req.params.id));
  if (!ok) throw new HttpError(404, 'Poli tidak ditemukan');
  res.json({ message: 'Poli berhasil dihapus' });
});

export default router;
