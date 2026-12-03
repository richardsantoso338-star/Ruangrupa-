import type { NextFunction, Request, Response } from 'express';
import { createApiApp } from './app.ts';

const app = createApiApp();

app.use('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[vercel api error]', err.message);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Terjadi kesalahan internal pada server.' });
  }
});

export default function handler(req: Request, res: Response) {
  const rawUrl = req.url || '/';
  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const apiPath = parsed.searchParams.get('__api_path');
    if (apiPath !== null) {
      parsed.searchParams.delete('__api_path');
      const cleanPath = `/api/${apiPath.replace(/^\/+/, '')}`;
      const qs = parsed.searchParams.toString();
      req.url = qs ? `${cleanPath}?${qs}` : cleanPath;
    }
  } catch {
    // keep original req.url if URL parsing fails
  }
  return app(req, res);
}
