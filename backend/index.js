/**
 * Creator Invoice Sync: Cloud Run function (Node.js).
 *
 * Receives a submission from the invoice generator, saves the invoice PDF and
 * documents to Google Drive (one folder per invoice under <root>/<Brand>/), and
 * appends one row with every detail + file links to the finance Google Sheet.
 *
 * It acts as a company Google user via an OAuth refresh token (see README), because
 * a service account can't own files in My Drive and would need outside sharing.
 *
 * Environment variables:
 *   OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET, OAUTH_REFRESH_TOKEN  (required; keep in Secret Manager)
 *   SHEET_ID, ROOT_FOLDER_ID   (optional; default to "Creator Invoices - Finance" / "Creator Invoices")
 *   ALLOWED_ORIGINS            (optional; comma-separated site URLs allowed to submit, default "*")
 */
const functions = require('@google-cloud/functions-framework');
const { drive: driveApi } = require('@googleapis/drive');
const { sheets: sheetsApi } = require('@googleapis/sheets');
const { OAuth2Client } = require('google-auth-library');
const { Readable } = require('stream');

const SHEET_ID = process.env.SHEET_ID || '1eEzZbY7aS65Riu1pFHYtdKZxFItdu_d5K3vXk66TcqQ';
const ROOT_FOLDER_ID = process.env.ROOT_FOLDER_ID || '1r8fGusd7RMdOeiz0ehbqLt5KX3QCO8sa';
const SHEET_TAB = 'Invoices';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean);

// [column header, key in record or link name, kind]. Same order as apps-script/Code.gs and the sheet.
const COLUMNS = [
  ['Submitted At', 'submittedAt', 'value'],
  ['Invoice No.', 'invoiceNumber', 'text'],
  ['Invoice Date', 'invoiceDate', 'text'],
  ['Brand', 'company', 'text'],
  ['Creator Name', 'name', 'text'],
  ['Address', 'addressLine', 'text'],
  ['City', 'city', 'text'],
  ['State', 'state', 'text'],
  ['Pincode', 'pincode', 'text'],
  ['PAN', 'pan', 'text'],
  ['GST Registered', 'gstRegistered', 'text'],
  ['GSTIN', 'gstin', 'text'],
  ['Product', 'product', 'text'],
  ['Services', 'services', 'text'],
  ['Amount (Taxable)', 'taxable', 'value'],
  ['CGST', 'cgst', 'value'],
  ['SGST', 'sgst', 'value'],
  ['IGST', 'igst', 'value'],
  ['Total GST', 'gstTotal', 'value'],
  ['Total Payable', 'total', 'value'],
  ['Account Holder', 'bankname', 'text'],
  ['Bank', 'bank', 'text'],
  ['Branch', 'branch', 'text'],
  ['Account No.', 'accountNumber', 'text'],
  ['IFSC', 'ifsc', 'text'],
  ['Invoice PDF', 'invoicePdf', 'link'],
  ['PAN Card', 'panCard', 'link'],
  ['Cancelled Cheque', 'cheque', 'link'],
  ['GST Certificate', 'gstCertificate', 'link'],
  ['Signature', 'signature', 'link'],
  ['Drive Folder', 'folder', 'link'],
  ['Creator Type', 'creatorType', 'text'],
  ['Invoice Source', 'invoiceSource', 'text'],
  ["Creator's Invoice No.", 'creatorInvoiceNumber', 'text'],
  ['Subject', 'subject', 'text'],
];

const FILE_KEYS = ['invoicePdf', 'panCard', 'cheque', 'gstCertificate', 'signature'];
const ALLOWED_MIME = ['application/pdf', 'image/jpeg', 'image/png'];

let clients;
function getClients() {
  if (!clients) {
    const env = (k) => (process.env[k] || '').trim();
    const [OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET, OAUTH_REFRESH_TOKEN] = ['OAUTH_CLIENT_ID', 'OAUTH_CLIENT_SECRET', 'OAUTH_REFRESH_TOKEN'].map(env);
    if (!OAUTH_CLIENT_ID || !OAUTH_CLIENT_SECRET || !OAUTH_REFRESH_TOKEN) {
      throw new Error('Server is missing its Google credentials (OAUTH_* settings)');
    }
    const auth = new OAuth2Client(OAUTH_CLIENT_ID, OAUTH_CLIENT_SECRET);
    auth.setCredentials({ refresh_token: OAUTH_REFRESH_TOKEN });
    clients = { drive: driveApi({ version: 'v3', auth }), sheets: sheetsApi({ version: 'v4', auth }) };
  }
  return clients;
}

/** Keep as text in Sheets (leading zeros, long account numbers) and never run as a formula. */
const asText = (v) => (v === undefined || v === null || v === '' ? '' : `'${String(v)}`);
const asLink = (url, label) => (url ? `=HYPERLINK("${url}","${label}")` : '');
const escapeQuery = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/** Date-time in India time, in a format Sheets reads as a date. */
function istNow() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

async function getOrCreateFolder(drive, parentId, name) {
  const q = `'${parentId}' in parents and name = '${escapeQuery(name)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const { data } = await drive.files.list({
    q, fields: 'files(id)', pageSize: 1, supportsAllDrives: true, includeItemsFromAllDrives: true,
  });
  if (data.files && data.files.length) return data.files[0].id;
  const created = await drive.files.create({
    requestBody: { name, mimeType: 'application/vnd.google-apps.folder', parents: [parentId] },
    fields: 'id',
    supportsAllDrives: true,
  });
  return created.data.id;
}

function validate(payload) {
  const record = payload && payload.record;
  if (!record || !record.invoiceNumber || !record.name || !record.company) throw new Error('Missing invoice details');
  if (!/^INV-[0-9A-Z-]+$/.test(record.invoiceNumber)) throw new Error('Invalid invoice number');
  const files = payload.files || {};
  Object.keys(files).forEach((k) => {
    if (!FILE_KEYS.includes(k)) throw new Error(`Unexpected file: ${k}`);
    const f = files[k];
    if (f && !ALLOWED_MIME.includes(f.mimeType)) throw new Error(`Unsupported file type for ${k}`);
  });
  if (!files.invoicePdf) throw new Error('Missing invoice PDF');
  return { record, files };
}

/** Saves files + appends the sheet row. Exported (with injectable clients) for tests. */
async function saveInvoice(payload, { drive, sheets }) {
  const { record, files } = validate(payload);

  const brandFolderId = await getOrCreateFolder(drive, ROOT_FOLDER_ID, record.company);
  const folderName = `${record.invoiceNumber} - ${record.name}`;
  const folder = await drive.files.create({
    requestBody: { name: folderName, mimeType: 'application/vnd.google-apps.folder', parents: [brandFolderId] },
    fields: 'id',
    supportsAllDrives: true,
  });
  const folderId = folder.data.id;
  const links = { folder: `https://drive.google.com/drive/folders/${folderId}` };

  for (const key of FILE_KEYS) {
    const f = files[key];
    if (!f || !f.base64) continue;
    const { data } = await drive.files.create({
      requestBody: { name: f.fileName, parents: [folderId] },
      media: { mimeType: f.mimeType, body: Readable.from(Buffer.from(f.base64, 'base64')) },
      fields: 'id,webViewLink',
      supportsAllDrives: true,
    });
    links[key] = data.webViewLink;
  }

  const full = { ...record, submittedAt: istNow() };
  const row = COLUMNS.map(([header, key, kind]) => {
    if (kind === 'link') return asLink(links[key], key === 'folder' ? 'Open folder' : 'Open');
    const v = full[key];
    if (kind === 'value') return v === undefined || v === null ? '' : v;
    return asText(v);
  });

  await sheets.spreadsheets.values.append({
    spreadsheetId: SHEET_ID,
    range: `${SHEET_TAB}!A1`,
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'OVERWRITE', // fill the next empty row so it keeps the column formats
    requestBody: { values: [row] },
  });

  return { links, row };
}

function applyCors(req, res) {
  const origin = req.get('Origin') || '';
  if (ALLOWED_ORIGINS.includes('*')) {
    res.set('Access-Control-Allow-Origin', '*');
    return true;
  }
  res.set('Vary', 'Origin');
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    return true;
  }
  return false;
}

async function submit(req, res) {
  const originAllowed = applyCors(req, res);
  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Allow-Headers', 'Content-Type');
    res.set('Access-Control-Max-Age', '3600');
    return res.status(204).send('');
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  if (!originAllowed) return res.status(403).json({ ok: false, error: 'Origin not allowed' });

  try {
    const raw = req.rawBody ? req.rawBody.toString('utf8') : typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    const payload = JSON.parse(raw);
    const { links } = await saveInvoice(payload, getClients());
    return res.status(200).json({ ok: true, links });
  } catch (err) {
    // Log the message only: the payload holds bank and PAN details.
    console.error('submit failed:', err.message);
    const status = /Missing|Invalid|Unexpected|Unsupported/.test(err.message) ? 400 : 500;
    return res.status(status).json({ ok: false, error: err.message });
  }
}

functions.http('submit', submit);

module.exports = { submit, saveInvoice, COLUMNS };
