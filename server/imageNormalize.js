import convert from 'heic-convert';

const HEIC_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'mif1',
  'msf1',
  'heim',
  'heis',
  'hevm',
  'hevs',
]);

export function isHeicBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (buffer.subarray(4, 8).toString('ascii') !== 'ftyp') return false;
  const brand = buffer.subarray(8, 12).toString('ascii').toLowerCase();
  return HEIC_BRANDS.has(brand);
}

export async function normalizeImageUpload(buffer, mimeType = '') {
  if (!isHeicBuffer(buffer)) {
    return { buffer, ext: null, mimeType: mimeType || 'application/octet-stream', converted: false };
  }
  const out = await convert({
    buffer,
    format: 'JPEG',
    quality: 0.92,
  });
  return {
    buffer: Buffer.isBuffer(out) ? out : Buffer.from(out),
    ext: '.jpg',
    mimeType: 'image/jpeg',
    converted: true,
  };
}
