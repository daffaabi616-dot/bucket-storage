// Satu-satunya Vercel Function untuk REST API Bucket Storage.
// Semua request /api/* diarahkan ke fungsi ini melalui rewrites di vercel.json.
// Handler (Web Standard fetch) berada di src/vercel-handler.js.
import handler from '../src/vercel-handler.js';

export default handler;
