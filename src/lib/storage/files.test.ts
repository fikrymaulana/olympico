// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { isFileStoreReady, LocalFileStore } from './files';

describe('file store health (T-704)', () => {
  it('is ready when the storage folder exists, and not when it is missing', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'jismo-store-'));
    try {
      expect(await isFileStoreReady({ STORAGE_DIR: dir })).toBe(true);
      expect(await isFileStoreReady({ STORAGE_DIR: path.join(dir, 'missing') })).toBe(false);
      // A stored file can be read back from the same folder.
      await new LocalFileStore(dir).put('question-assets/t/a.png', Buffer.from('png'));
      expect((await new LocalFileStore(dir).get('question-assets/t/a.png'))?.toString()).toBe('png');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
