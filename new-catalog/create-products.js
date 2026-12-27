// Creates the new "Grade A UK Used" iPhone price list as live products.
// Uploads one placeholder image (shared by all new products) so each record
// can be created now; you'll replace each product's photo yourself later
// from the admin panel.
//
// Run from inside tronixxware-backend:
//   $env:ADMIN_EMAIL="tronixxware01@gmail.com"; $env:ADMIN_PASSWORD="1234567"; node new-catalog\create-products.js

const fs = require('fs');
const path = require('path');

const API_URL = 'https://tronixxware-backend.onrender.com';
const DIR = path.join(__dirname); // new-catalog/
const PRODUCTS_FILE = path.join(DIR, 'final_products.json');
const PLACEHOLDER_FILE = path.join(DIR, 'placeholder.png');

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

async function uploadPlaceholder(token) {
  const buf = fs.readFileSync(PLACEHOLDER_FILE);
  const blob = new Blob([buf], { type: 'image/png' });
  const fd = new FormData();
  fd.append('image', blob, 'placeholder.png');
  const res = await fetch(`${API_URL}/api/products/upload-image`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token },
    body: fd,
  });
  const data = await res.json();
  if (!res.ok) throw new Error('Placeholder upload failed: ' + (data.error || res.status));
  return data.url;
}

async function createProduct(token, payload) {
  const res = await fetch(`${API_URL}/api/products`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error('Create failed: ' + (data.error || res.status));
  return data;
}

async function main() {
  console.log('Logging in...');
  const token = await login();

  console.log('Uploading shared placeholder image...');
  const placeholderUrl = await uploadPlaceholder(token);
  console.log('Placeholder URL:', placeholderUrl);

  const items = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf8'));

  let created = 0, failed = 0;
  const failures = [];

  for (const item of items) {
    const nameParts = [item.model, item.storage];
    if (item.variant) nameParts.push(`(${item.variant})`);
    const name = nameParts.join(' ');

    const payload = {
      name,
      brand: 'Apple',
      image: placeholderUrl,
      price: item.final_price,
      unitStock: 50,
      category: 'phones',
      storage: item.storage,
      condition: 'Grade A UK Used',
    };

    try {
      const product = await createProduct(token, payload);
      created++;
      console.log(`[${created}] ${name} -> ${product.price} (id: ${product.id})`);
    } catch (e) {
      failed++;
      failures.push({ name, error: String(e) });
      console.error(`FAILED: ${name}: ${e}`);
    }
  }

  console.log(`\nDone. Created: ${created}, Failed: ${failed}`);
  if (failures.length) {
    fs.writeFileSync(path.join(DIR, 'create_failures.json'), JSON.stringify(failures, null, 2));
    console.log('Failure details written to new-catalog/create_failures.json');
  }
}

main().catch((e) => {
  console.error('Fatal error:', e);
  process.exit(1);
});
