import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTargetDimensions,
  formatBytes,
  replaceFileExtension,
  runWithConcurrency,
  shouldAbortRemainingUploads,
  shouldCompressImage,
  validateImageFile,
  validateVideoFile,
} from './mediaUpload';

test('computeTargetDimensions preserves aspect ratio and avoids upscaling', () => {
  assert.deepEqual(computeTargetDimensions(4000, 3000, 1600), {
    width: 1600,
    height: 1200,
    resized: true,
  });
  assert.deepEqual(computeTargetDimensions(3000, 4000, 1600), {
    width: 1200,
    height: 1600,
    resized: true,
  });
  assert.deepEqual(computeTargetDimensions(1200, 800, 1600), {
    width: 1200,
    height: 800,
    resized: false,
  });
});

test('shouldCompressImage skips GIFs, SVGs, and already-small files', () => {
  assert.equal(shouldCompressImage({ type: 'image/jpeg', size: 3_000_000 }), true);
  assert.equal(shouldCompressImage({ type: 'image/png', size: 900_000 }), true);
  assert.equal(shouldCompressImage({ type: 'image/gif', size: 2_000_000 }), false);
  assert.equal(shouldCompressImage({ type: 'image/svg+xml', size: 500_000 }), false);
  assert.equal(shouldCompressImage({ type: 'image/webp', size: 120_000 }), false);
});

test('file validators enforce type and safe size caps', () => {
  assert.equal(validateImageFile({ type: 'image/jpeg', size: 2_000_000 }), null);
  assert.ok(validateImageFile({ type: 'application/pdf', size: 500_000 }));
  assert.ok(validateImageFile({ type: 'image/jpeg', size: 30 * 1024 * 1024 }));
  assert.equal(validateVideoFile({ type: 'video/mp4', size: 20 * 1024 * 1024 }), null);
  assert.ok(validateVideoFile({ type: 'image/jpeg', size: 500_000 }));
  assert.ok(validateVideoFile({ type: 'video/mp4', size: 200 * 1024 * 1024 }));
});

test('runWithConcurrency respects max parallel limit and supports early abort', async () => {
  let active = 0;
  let maxActive = 0;
  const completed: number[] = [];

  await runWithConcurrency([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((r) => setTimeout(r, 15));
    completed.push(item);
    active -= 1;
  });

  assert.equal(completed.length, 7);
  assert.ok(maxActive <= 3, `Expected maxActive <= 3, got ${maxActive}`);

  let stopFlag = false;
  const visited: number[] = [];
  await runWithConcurrency(
    [1, 2, 3, 4, 5],
    1,
    async (item) => {
      visited.push(item);
      if (item === 2) stopFlag = true;
    },
    () => stopFlag
  );
  assert.deepEqual(visited, [1, 2]);
});

test('helpers format sizes, replace extensions, and detect fatal upload errors', () => {
  assert.equal(formatBytes(500), '500 B');
  assert.equal(formatBytes(150 * 1024), '150 KB');
  assert.equal(formatBytes(4.5 * 1024 * 1024), '4.5 MB');
  assert.equal(replaceFileExtension('IMG_2026.JPG', 'webp'), 'IMG_2026.webp');
  assert.equal(shouldAbortRemainingUploads('Tap "Connect Google Admin" above'), true);
  assert.equal(shouldAbortRemainingUploads('Firebase Storage permission denied'), true);
  assert.equal(shouldAbortRemainingUploads('Upload timed out with no progress'), true);
  assert.equal(shouldAbortRemainingUploads('Single file decode issue'), false);
});
