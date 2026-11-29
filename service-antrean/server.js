// Entry point untuk menjalankan service secara lokal (npm start).
// Di Vercel, entry point-nya adalah api/index.js.
import 'dotenv/config';
import app from './src/app.js';
import { store } from './src/db/index.js';

const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  console.log(`[service-antrean] jalan di http://localhost:${port} (storage: ${store.name})`);
  console.log(`[service-antrean] dokumentasi Swagger: http://localhost:${port}/docs`);
});
