/**
 * Creator Invoice → Google Drive + Google Sheet.
 *
 * Receives a submission from the invoice generator, saves the invoice PDF,
 * PAN card, cancelled cheque, GST certificate and signature into a Drive folder per
 * invoice, and appends one row with every detail + file links to the sheet.
 *
 * Setup: see README.md ("Finance sync setup").
 * Where things go. The IDs below point at "Creator Invoices - Finance" and the
 * "Creator Invoices" Drive folder. To use other ones, set script properties
 * SHEET_ID / ROOT_FOLDER_ID (Project Settings > Script properties); those win.
 */

const SHEET_TAB = 'Invoices';
const DEFAULT_SHEET_ID = '1eEzZbY7aS65Riu1pFHYtdKZxFItdu_d5K3vXk66TcqQ';
const DEFAULT_ROOT_FOLDER_ID = '1r8fGusd7RMdOeiz0ehbqLt5KX3QCO8sa';

function config_() {
  const props = PropertiesService.getScriptProperties();
  return {
    sheetId: props.getProperty('SHEET_ID') || DEFAULT_SHEET_ID,
    rootFolderId: props.getProperty('ROOT_FOLDER_ID') || DEFAULT_ROOT_FOLDER_ID,
  };
}

// [column header, key in payload.record or link name, kind]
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

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const payload = JSON.parse(e.postData.contents);
    const record = payload.record || {};
    if (!record.invoiceNumber || !record.name) throw new Error('Missing invoice details');

    const cfg = config_();
    const root = DriveApp.getFolderById(cfg.rootFolderId);
    const brandFolder = getOrCreateFolder_(root, record.company || 'Other');
    const folder = brandFolder.createFolder(record.invoiceNumber + ' - ' + record.name);

    const links = { folder: folder.getUrl() };
    Object.keys(payload.files || {}).forEach(function (key) {
      const f = payload.files[key];
      if (!f || !f.base64) return;
      const blob = Utilities.newBlob(Utilities.base64Decode(f.base64), f.mimeType, f.fileName);
      links[key] = folder.createFile(blob).getUrl();
    });

    const sheet = getSheet_(cfg.sheetId);
    record.submittedAt = new Date();
    const row = COLUMNS.map(function (col) {
      const key = col[1];
      const kind = col[2];
      if (kind === 'link') return links[key] || '';
      const v = record[key];
      if (kind === 'value') return v === undefined || v === null ? '' : v;
      return asText_(v);
    });
    sheet.appendRow(row);

    return json_({ ok: true, links: links });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

/** Force text so Sheets keeps leading zeros / long account numbers and never runs a formula. */
function asText_(v) {
  if (v === undefined || v === null || v === '') return '';
  return "'" + String(v);
}

function getSheet_(sheetId) {
  const ss = SpreadsheetApp.openById(sheetId);
  let sheet = ss.getSheetByName(SHEET_TAB);
  if (!sheet) sheet = ss.insertSheet(SHEET_TAB);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(COLUMNS.map(function (c) { return c[0]; }));
    sheet.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold').setBackground('#e2e8f0');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getOrCreateFolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Run once from the editor to authorise Drive/Sheets access and check the properties. */
function testSetup() {
  const cfg = config_();
  getSheet_(cfg.sheetId);
  DriveApp.getFolderById(cfg.rootFolderId).getName();
  console.log('Setup OK');
}
