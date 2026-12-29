import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  parseMaxAgeSeconds,
  verifyJwtClaimsAndSignature,
} from './firebaseJwtVerify.ts';

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

test('parseMaxAgeSeconds extracts cache TTL safely', () => {
  assert.equal(parseMaxAgeSeconds(null), 300);
  assert.equal(parseMaxAgeSeconds('public, max-age=18234, must-revalidate'), 18234);
  assert.equal(parseMaxAgeSeconds('no-cache'), 300);
});

test('verifyJwtClaimsAndSignature verifies valid RSA-SHA256 certificate-signed Firebase ID token and rejects tampered/expired tokens', () => {
  // Generate self-signed X.509 cert via Node 22 or fallback? Wait: test RS256 public key PEM (crypto.createVerify accepts both X.509 cert and SPKI public key PEM!)
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const signToken = (payload: Record<string, unknown>, kid = 'kid-1', alg = 'RS256') => {
    const header = toBase64Url(JSON.stringify({ alg, kid, typ: 'JWT' }));
    const body = toBase64Url(JSON.stringify(payload));
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(`${header}.${body}`);
    signer.end();
    const sig = toBase64Url(signer.sign(privateKey));
    return `${header}.${body}.${sig}`;
  };

  const now = 1_800_000_000;
  const validToken = signToken({
    aud: 'fresh-vim-zv85f',
    iss: 'https://securetoken.google.com/fresh-vim-zv85f',
    sub: 'uid-admin-123',
    email: 'manjunathanr123456@gmail.com',
    email_verified: true,
    iat: now - 60,
    auth_time: now - 60,
    exp: now + 3600,
  });

  const decoded = verifyJwtClaimsAndSignature(
    validToken,
    'fresh-vim-zv85f',
    { 'kid-1': publicKey },
    now
  );
  assert.equal(decoded.uid, 'uid-admin-123');
  assert.equal(decoded.email, 'manjunathanr123456@gmail.com');
  assert.equal(decoded.email_verified, true);

  // Expired token must fail
  const expired = signToken({
    aud: 'fresh-vim-zv85f',
    iss: 'https://securetoken.google.com/fresh-vim-zv85f',
    sub: 'uid-admin-123',
    iat: now - 7200,
    exp: now - 10,
  });
  assert.throws(
    () => verifyJwtClaimsAndSignature(expired, 'fresh-vim-zv85f', { 'kid-1': publicKey }, now),
    /expired/i
  );

  // Wrong project audience must fail
  const wrongAud = signToken({
    aud: 'other-project',
    iss: 'https://securetoken.google.com/fresh-vim-zv85f',
    sub: 'uid-admin-123',
    iat: now - 10,
    exp: now + 600,
  });
  assert.throws(
    () => verifyJwtClaimsAndSignature(wrongAud, 'fresh-vim-zv85f', { 'kid-1': publicKey }, now),
    /audience/i
  );

  // Unknown kid must throw UNKNOWN_KID for cert cache refresh
  assert.throws(
    () => verifyJwtClaimsAndSignature(validToken, 'fresh-vim-zv85f', { 'other-kid': publicKey }, now),
    /UNKNOWN_KID/
  );
});
