/**
 * Serves one question image to someone allowed to see it (T-702).
 * Not found for everyone else, so the address alone reveals nothing.
 */

import { getCurrentUser } from '@/lib/auth/session';
import { getDb } from '@/lib/db';
import { canViewQuestionImage } from '@/lib/content/images';
import { createFileStoreFromEnv } from '@/lib/storage/files';

export const dynamic = 'force-dynamic';

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export async function GET(_request: Request, { params }: { params: { assetId: string } }) {
  const notFound = () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  try {
    const file = await canViewQuestionImage(getDb(), await getCurrentUser(), params.assetId);
    if (!file || !ALLOWED_TYPES.has(file.mimeType)) return notFound();
    const data = await createFileStoreFromEnv().get(file.storageKey);
    if (!data) return notFound();
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        'Content-Type': file.mimeType,
        'Content-Length': String(data.length),
        // Never stored by the browser: on a shared family device a copy cached for one account
        // would otherwise be shown to the next person signed in. Every view rechecks access.
        'Cache-Control': 'private, no-store',
        Vary: 'Cookie',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline',
      },
    });
  } catch (error) {
    const e = (error ?? {}) as { name?: string; message?: string };
    console.error(`[images] serving failed: ${[e.name, e.message].filter(Boolean).join(' ') || 'unknown error'}`);
    return new Response('Something went wrong', { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
