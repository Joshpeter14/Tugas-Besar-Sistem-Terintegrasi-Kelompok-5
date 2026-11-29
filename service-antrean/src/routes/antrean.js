import { Router } from 'express';
import { store } from '../db/index.js';
import { HttpError } from '../errors.js';
import { isDate, parseId, requireFields, todayWIB } from '../validate.js';

const router = Router();

export const STATUS = ['menunggu', 'dipanggil', 'selesai', 'batal'];

// Transisi status yang diizinkan.
// selesai -> dipanggil dipakai Service Rekam Kunjungan saat rekam medis dihapus (antrean dibuka lagi).
const TRANSISI = {
  menunggu: ['dipanggil', 'batal'],
  dipanggil: ['selesai', 'menunggu', 'batal'],
  selesai: ['dipanggil'],
  batal: [],
};

async function getOr404(id) {
  const antrean = await store.getAntrean(id);
  if (!antrean) throw new HttpError(404, 'Antrean tidak ditemukan');
  return antrean;
}

async function ubahStatus(antrean, status) {
  if (!STATUS.includes(status)) throw new HttpError(400, `status harus salah satu dari: ${STATUS.join(', ')}`);
  if (!TRANSISI[antrean.status].includes(status)) {
    throw new HttpError(409, `Status tidak bisa diubah dari '${antrean.status}' ke '${status}'`);
  }
  const now = new Date().toISOString();
  const data = { status };
  if (status === 'dipanggil') {
    data.dipanggil_at = now;
    data.selesai_at = null;
  }
  if (status === 'selesai') data.selesai_at = now;
  await store.update('antrean', antrean.id, data);
  return store.getAntrean(antrean.id);
}

// GET /api/antrean?tanggal=2026-11-24&poli_id=1&status=menunggu&pasien_id=1
router.get('/', async (req, res) => {
  const { tanggal, poli_id, status, pasien_id } = req.query;
  if (status && !STATUS.includes(status)) throw new HttpError(400, `status harus salah satu dari: ${STATUS.join(', ')}`);
  if (tanggal && !isDate(tanggal)) throw new HttpError(400, 'tanggal harus format YYYY-MM-DD');
  res.json(
    await store.listAntrean({
      tanggal,
      status,
      poli_id: poli_id ? parseId(poli_id, 'poli_id') : undefined,
      pasien_id: pasien_id ? parseId(pasien_id, 'pasien_id') : undefined,
    }),
  );
});

router.get('/:id', async (req, res) => {
  res.json(await getOr404(parseId(req.params.id)));
});

// Daftar antrean baru. Nomor antrean dibuat otomatis per poli per hari: A-001, A-002, ...
router.post('/', async (req, res) => {
  requireFields(req.body, ['pasien_id', 'poli_id']);
  const pasienId = parseId(req.body.pasien_id, 'pasien_id');
  const poliId = parseId(req.body.poli_id, 'poli_id');
  const tanggal = req.body.tanggal || todayWIB();
  if (!isDate(tanggal)) throw new HttpError(400, 'tanggal harus format YYYY-MM-DD');

  const [pasien, poli] = await Promise.all([store.get('pasien', pasienId), store.get('poli', poliId)]);
  if (!pasien) throw new HttpError(422, 'Pasien tidak ditemukan');
  if (!poli) throw new HttpError(422, 'Poli tidak ditemukan');

  const aktif = await store.list('antrean', { pasien_id: pasienId, poli_id: poliId, tanggal });
  if (aktif.some((a) => a.status === 'menunggu' || a.status === 'dipanggil')) {
    throw new HttpError(409, 'Pasien sudah punya antrean aktif di poli ini pada tanggal tersebut');
  }

  // Coba ulang bila dua pendaftaran bersamaan mendapat nomor yang sama (unique constraint).
  for (let attempt = 0; attempt < 3; attempt++) {
    const hariIni = await store.list('antrean', { poli_id: poliId, tanggal });
    const nomorUrut = hariIni.reduce((max, a) => Math.max(max, a.nomor_urut), 0) + 1;
    try {
      const created = await store.insert('antrean', {
        pasien_id: pasienId,
        poli_id: poliId,
        tanggal,
        nomor_urut: nomorUrut,
        nomor: `${poli.kode}-${String(nomorUrut).padStart(3, '0')}`,
        keluhan: req.body.keluhan ?? null,
        status: 'menunggu',
        dipanggil_at: null,
        selesai_at: null,
      });
      return res.status(201).json(await store.getAntrean(created.id));
    } catch (err) {
      if (err.status !== 409 || attempt === 2) throw err;
    }
  }
});

// Ubah keluhan (hanya selama antrean masih menunggu)
router.put('/:id', async (req, res) => {
  const antrean = await getOr404(parseId(req.params.id));
  if (req.body?.keluhan === undefined) throw new HttpError(400, 'Field yang bisa diubah: keluhan');
  if (antrean.status !== 'menunggu') throw new HttpError(409, 'Keluhan hanya bisa diubah saat status menunggu');
  await store.update('antrean', antrean.id, { keluhan: req.body.keluhan });
  res.json(await store.getAntrean(antrean.id));
});

// Ubah status antrean. Dipakai oleh Service Rekam Kunjungan.
router.put('/:id/status', async (req, res) => {
  requireFields(req.body, ['status']);
  const antrean = await getOr404(parseId(req.params.id));
  res.json(await ubahStatus(antrean, req.body.status));
});

// Panggil antrean "menunggu" dengan nomor terkecil di poli tertentu.
router.post('/panggil-berikutnya', async (req, res) => {
  requireFields(req.body, ['poli_id']);
  const poliId = parseId(req.body.poli_id, 'poli_id');
  const tanggal = req.body.tanggal || todayWIB();
  const menunggu = await store.listAntrean({ poli_id: poliId, tanggal, status: 'menunggu' });
  if (!menunggu.length) throw new HttpError(404, 'Tidak ada antrean yang menunggu di poli ini');
  res.json(await ubahStatus(menunggu[0], 'dipanggil'));
});

// Batalkan antrean (soft delete: status menjadi 'batal', data tetap tersimpan untuk audit).
router.delete('/:id', async (req, res) => {
  const antrean = await getOr404(parseId(req.params.id));
  res.json(await ubahStatus(antrean, 'batal'));
});

export default router;
