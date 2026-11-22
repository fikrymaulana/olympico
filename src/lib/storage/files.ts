/**
 * Private file storage for question images (T-701; MinIO/S3 backend in T-702).
 *
 * Files are addressed by a storage key such as
 * "question-assets/jismo-spring-2026-math-p2/section-01_q001_p001_asset-01.png".
 * Nothing here is public: files are served only through routes that check
 * who is asking (T-702). Original PDFs are never stored here.
 */

import { access, constants, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface FileStore {
  put(key: string, data: Buffer): Promise<void>;
  get(key: string): Promise<Buffer | null>;
}

const SAFE_KEY = /^[a-z0-9][a-z0-9._\/-]*$/i;

export function assertSafeKey(key: string): void {
  if (!SAFE_KEY.test(key) || key.includes('..') || key.includes('//')) throw new Error(`Unsafe storage key: ${key}`);
}

/** Files on the local disk under one folder (default ./storage, not in git). */
export class LocalFileStore implements FileStore {
  constructor(private readonly root: string) {}

  private pathFor(key: string) {
    assertSafeKey(key);
    return path.join(this.root, key);
  }

  async put(key: string, data: Buffer): Promise<void> {
    const target = this.pathFor(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
  }

  async get(key: string): Promise<Buffer | null> {
    try {
      return await readFile(this.pathFor(key));
    } catch {
      return null;
    }
  }
}

export function createFileStoreFromEnv(env: Record<string, string | undefined> = process.env): FileStore {
  return new LocalFileStore(path.resolve(env.STORAGE_DIR || 'storage'));
}

/**
 * Health check (T-704): the storage folder exists and the app can read it.
 * In Docker it is the /data/storage volume; a missing volume means every
 * question picture would fail, so the app reports itself unhealthy.
 */
export async function isFileStoreReady(env: Record<string, string | undefined> = process.env): Promise<boolean> {
  try {
    await access(path.resolve(env.STORAGE_DIR || 'storage'), constants.R_OK);
    return true;
  } catch {
    return false;
  }
}
