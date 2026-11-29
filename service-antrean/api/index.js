// Entry point Vercel Serverless Function.
// vercel.json me-rewrite semua request ke fungsi ini, lalu Express yang melakukan routing.
import app from '../src/app.js';

export default app;
