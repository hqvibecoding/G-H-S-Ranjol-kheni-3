import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  computeCloudinarySignature,
  createSignedDestroyParams,
  createSignedUploadParams,
  extractCloudinaryAsset,
  getMissingCloudinaryEnvKeys,
  parseResourceType,
  readCloudinaryEnv,
  resolveUploadFolder,
} from './cloudinarySign.ts';

test('readCloudinaryEnv returns null when any required variable is missing', () => {
  assert.equal(readCloudinaryEnv({}), null);
  assert.equal(
    readCloudinaryEnv({ CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: '123' }),
    null
  );
  assert.deepEqual(getMissingCloudinaryEnvKeys({ CLOUDINARY_CLOUD_NAME: 'demo' }), [
    'CLOUDINARY_API_KEY',
    'CLOUDINARY_API_SECRET',
  ]);
  assert.deepEqual(
    readCloudinaryEnv({
      CLOUDINARY_CLOUD_NAME: ' demo ',
      CLOUDINARY_API_KEY: ' 123 ',
      CLOUDINARY_API_SECRET: ' secret-val ',
    }),
    { cloudName: 'demo', apiKey: '123', apiSecret: 'secret-val' }
  );
  assert.deepEqual(
    getMissingCloudinaryEnvKeys({
      CLOUDINARY_CLOUD_NAME: 'demo',
      CLOUDINARY_API_KEY: '123',
      CLOUDINARY_API_SECRET: 'secret-val',
    }),
    []
  );
});

test('parseResourceType and resolveUploadFolder enforce strict allowlists', () => {
  assert.equal(parseResourceType('image'), 'image');
  assert.equal(parseResourceType('video'), 'video');
  assert.equal(parseResourceType('raw'), null);
  assert.equal(parseResourceType('../evil'), null);

  assert.equal(resolveUploadFolder('image'), 'ghs_school/images');
  assert.equal(resolveUploadFolder('video'), 'ghs_school/videos');
  assert.equal(resolveUploadFolder('image', 'ghs_school/videos'), 'ghs_school/videos');
  assert.equal(resolveUploadFolder('image', '../../etc'), 'ghs_school/images');
});

test('computeCloudinarySignature matches sorted SHA-1 Cloudinary specification without exposing secret', () => {
  const expected = crypto
    .createHash('sha1')
    .update('folder=ghs_school/images&timestamp=1700000000test_secret_value')
    .digest('hex');

  assert.equal(
    computeCloudinarySignature(
      { timestamp: 1700000000, folder: 'ghs_school/images' },
      'test_secret_value'
    ),
    expected
  );

  const signed = createSignedUploadParams(
    {
      cloudName: 'sample-cloud',
      apiKey: '999888',
      apiSecret: 'test_secret_value',
    },
    'image',
    'ghs_school/images',
    1700000000_000
  );
  assert.equal(signed.timestamp, 1700000000);
  assert.equal(signed.signature, expected);
  assert.equal('apiSecret' in signed, false);
});

test('extractCloudinaryAsset strictly validates cloudName, resourceType, and ghs_school folder', () => {
  assert.deepEqual(
    extractCloudinaryAsset(
      'https://res.cloudinary.com/sample-cloud/image/upload/v1735400000/ghs_school/images/hero_1.webp',
      'sample-cloud'
    ),
    { resourceType: 'image', publicId: 'ghs_school/images/hero_1' }
  );

  assert.deepEqual(
    extractCloudinaryAsset(
      'https://res.cloudinary.com/sample-cloud/video/upload/f_auto,q_auto/w_1280,c_limit/v1735400000/ghs_school/videos/annual_day.mp4',
      'sample-cloud'
    ),
    { resourceType: 'video', publicId: 'ghs_school/videos/annual_day' }
  );

  assert.deepEqual(
    extractCloudinaryAsset(
      'https://res.cloudinary.com/sample-cloud/image/upload/ghs_school/images/no_version.jpg',
      'sample-cloud'
    ),
    { resourceType: 'image', publicId: 'ghs_school/images/no_version' }
  );

  // Reject wrong cloud name, other folders, traversal, non-Cloudinary hosts
  assert.equal(
    extractCloudinaryAsset(
      'https://res.cloudinary.com/other-cloud/image/upload/v123/ghs_school/images/a.jpg',
      'sample-cloud'
    ),
    null
  );
  assert.equal(
    extractCloudinaryAsset(
      'https://res.cloudinary.com/sample-cloud/image/upload/v123/other_folder/a.jpg',
      'sample-cloud'
    ),
    null
  );
  assert.equal(
    extractCloudinaryAsset(
      'https://res.cloudinary.com/sample-cloud/image/upload/v123/ghs_school/images/%2e%2e/secret.jpg',
      'sample-cloud'
    ),
    null
  );
  assert.equal(
    extractCloudinaryAsset('https://example.com/ghs_school/images/a.jpg', 'sample-cloud'),
    null
  );
  assert.equal(extractCloudinaryAsset('', 'sample-cloud'), null);
});

test('createSignedDestroyParams matches Cloudinary destroy SHA-1 signature', () => {
  const expected = crypto
    .createHash('sha1')
    .update('invalidate=true&public_id=ghs_school/images/hero_1&timestamp=1700000000test_secret_value')
    .digest('hex');

  const signed = createSignedDestroyParams(
    {
      cloudName: 'sample-cloud',
      apiKey: '999888',
      apiSecret: 'test_secret_value',
    },
    'ghs_school/images/hero_1',
    'image',
    1700000000_000
  );
  assert.equal(signed.signature, expected);
  assert.equal(signed.invalidate, true);
  assert.equal(signed.resourceType, 'image');
  assert.equal(signed.publicId, 'ghs_school/images/hero_1');
  assert.equal('apiSecret' in signed, false);
});

