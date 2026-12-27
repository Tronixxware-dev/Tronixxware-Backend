// Uploads the background-removed photos in ./temp-processed-images back into the
// live Tronixxware catalog, matching each file to its product by the product's
// CURRENT (original) image URL, then uploading the new transparent PNG and
// patching the product record to point at it.
//
// Run from inside the tronixxware-backend folder:
//   Windows (PowerShell):
//     $env:ADMIN_EMAIL="tronixxware01@gmail.com"; $env:ADMIN_PASSWORD="1234567"; node upload-processed-images.js
//
// Requires Node 18+ (built-in fetch/FormData/Blob — you have Node 24, so you're set).

const fs = require('fs');
const path = require('path');

const API_URL = 'https://tronixxware-backend.onrender.com';
const IMAGES_DIR = path.join(__dirname, 'temp-processed-images');
const MAPPING_FILE = path.join(IMAGES_DIR, 'unique_images.json'); // array of original URLs, index-ordered

const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;

if (!EMAIL || !PASSWORD) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables first.');
  process.exit(1);
}

async function login() {
  const res = await fetch(`${API_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error('Login failed: ' + (data.error || res.status));
  return data.token;
}

async function uploadImage(token, filePath) {
  const buf = fs.readFileSync(filePath);
  const blob = new Blob([buf], { type: 'image/png' });
  const fd = new FormData();
  fd.append('image', blob, path.basename(filePath));
  const res = await fetch(`${API_URL}/api/products/upload-image`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token },
    body: fd,
  });
  const data = await res.json();
  if (!res.ok) throw new Error('Upload failed: ' + (data.error || res.status));
  return data.url;
}

async function patchProduct(token, id, newUrl) {
  const res = await fetch(`${API_URL}/api/products/${id}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: newUrl }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error('Patch failed: ' + (data.error || res.status));
  return data;
}

async function main() {
  console.log('Logging in...');
  const token = await login();

  console.log('Fetching live catalog...');
  const res = await fetch(`${API_URL}/api/products`);
  const catalogRaw = await res.json();
  const products = Array.isArray(catalogRaw) ? catalogRaw : catalogRaw.products || [];

  const uniqueUrls = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf8'));
  const urlToIndex = new Map(uniqueUrls.map((u, i) => [u, i]));

  let done = 0, skipped = 0, failed = 0;
  const failures = [];

  for (const product of products) {
    const idx = urlToIndex.get(product.image);
    if (idx === undefined) { skipped++; continue; }

    const fname = `${String(idx).padStart(4, '0')}.png`;
    const filePath = path.join(IMAGES_DIR, fname);
    if (!fs.existsSync(filePath)) { skipped++; continue; }

    try {
      const newUrl = await uploadImage(token, filePath);
      await patchProduct(token, product.id, newUrl);
      done++;
      console.log(`[${done}] ${product.name} (${product.condition}) -> updated`);
    } catch (e) {
      failed++;
      failures.push({ id: product._id || product.id, name: product.name, error: String(e) });
      console.error(`FAILED: ${product.name}: ${e}`);
    }
  }

  console.log(`\nDone. Updated: ${done}, Skipped (no match/file): ${skipped}, Failed: ${failed}`);
  if (failures.length) {
    fs.writeFileSync(path.join(IMAGES_DIR, 'upload_failures.json'), JSON.stringify(failures, null, 2));
    console.log('Failure details written to temp-processed-images/upload_failures.json');
  }
}

main().catch((e) => {
  console.error('Fatal error:', e);
  process.exit(1);
});
