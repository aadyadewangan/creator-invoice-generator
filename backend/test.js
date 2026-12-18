/* Offline tests: fake Drive/Sheets clients, no Google account needed. Run: npm test */
const assert = require('assert');
const { saveInvoice, submit, COLUMNS } = require('./index');

function fakeClients() {
  const calls = { folders: [], files: [], rows: [] };
  let n = 0;
  const drive = {
    files: {
      list: async () => ({ data: { files: [] } }),
      create: async ({ requestBody, media }) => {
        const id = `id${++n}`;
        if (requestBody.mimeType === 'application/vnd.google-apps.folder') calls.folders.push(requestBody.name);
        else {
          let size = 0;
          for await (const chunk of media.body) size += chunk.length;
          calls.files.push({ name: requestBody.name, mimeType: media.mimeType, size });
        }
        return { data: { id, webViewLink: `https://drive.google.com/file/d/${id}/view` } };
      },
    },
  };
  const sheets = { spreadsheets: { values: { append: async ({ requestBody }) => calls.rows.push(...requestBody.values) } } };
  return { drive, sheets, calls };
}

const pdf = Buffer.from('%PDF-1.4 test').toString('base64');
const payload = {
  record: {
    invoiceNumber: 'INV-261211-TEST', invoiceDate: '2026-12-11', company: 'Drip and Dip', name: 'Test Creator',
    addressLine: '12 Hill Road', city: 'Mumbai', state: 'Maharashtra', pincode: '400050', pan: 'ABCDE1234F',
    gstRegistered: 'No', gstin: '', product: 'Body Wash', services: 'Instagram Reel x1 @ Rs.20000',
    taxable: 20000, cgst: 0, sgst: 0, igst: 0, gstTotal: 0, total: 20000,
    bankname: 'Test Creator', bank: 'HDFC Bank', branch: 'Bandra', accountNumber: '00012345678901', ifsc: 'HDFC0000123',
    creatorType: 'Existing', invoiceSource: 'Generated here', creatorInvoiceNumber: '', subject: 'Reel for Body Wash',
  },
  files: {
    invoicePdf: { fileName: 'Invoice.pdf', mimeType: 'application/pdf', base64: pdf },
    panCard: { fileName: 'PAN.jpg', mimeType: 'image/jpeg', base64: pdf },
    cheque: { fileName: 'Cheque.jpg', mimeType: 'image/jpeg', base64: pdf },
    gstCertificate: null,
    signature: null,
  },
};

(async () => {
  // 1. Save logic
  const c = fakeClients();
  await saveInvoice(payload, c);
  assert.deepStrictEqual(c.calls.folders, ['Drip and Dip', 'INV-261211-TEST - Test Creator']);
  assert.strictEqual(c.calls.files.length, 3, 'PDF, PAN card and cheque uploaded; empty ones skipped');
  assert.ok(c.calls.files.every((f) => f.size > 0));
  const row = c.calls.rows[0];
  assert.strictEqual(row.length, COLUMNS.length);
  const col = (h) => row[COLUMNS.findIndex(([x]) => x === h)];
  assert.strictEqual(col('Account No.'), "'00012345678901", 'leading zeros kept as text');
  assert.strictEqual(col('Total Payable'), 20000);
  assert.ok(col('Invoice PDF').startsWith('=HYPERLINK("https://drive.google.com/'));
  assert.strictEqual(col('GST Certificate'), '');
  assert.match(col('Submitted At'), /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
  assert.strictEqual(col('Creator Type'), "'Existing");
  assert.strictEqual(col('Subject'), "'Reel for Body Wash");
  console.log(`ok  save: folders, 3 uploads, ${COLUMNS.length}-column row`);

  // 2. Rejects bad input
  await assert.rejects(saveInvoice({ record: { ...payload.record, invoiceNumber: '=EVIL()' }, files: payload.files }, c), /Invalid invoice number/);
  await assert.rejects(saveInvoice({ ...payload, files: { ...payload.files, panCard: { mimeType: 'text/html', base64: 'x' } } }, c), /Unsupported/);
  console.log('ok  validation rejects bad invoice no. and file types');

  // 3. HTTP handler: preflight, method check, missing credentials error is reported cleanly
  const res = () => {
    const r = { headers: {}, code: 0, body: null };
    r.set = (k, v) => { r.headers[k] = v; return r; };
    r.status = (s) => { r.code = s; return r; };
    r.send = (b) => { r.body = b; return r; };
    r.json = (b) => { r.body = b; return r; };
    return r;
  };
  const req = (method, body) => ({ method, get: () => 'http://localhost:3000', rawBody: body && Buffer.from(body) });
  let r = res(); await submit(req('OPTIONS'), r);
  assert.strictEqual(r.code, 204); assert.strictEqual(r.headers['Access-Control-Allow-Origin'], '*');
  r = res(); await submit(req('GET'), r); assert.strictEqual(r.code, 405);
  r = res(); await submit(req('POST', JSON.stringify(payload)), r);
  assert.strictEqual(r.code, 500); assert.match(r.body.error, /missing its Google credentials/);
  console.log('ok  http: CORS preflight, 405 on GET, clear error without credentials');
  console.log('\nall backend tests passed');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
