import { isoDate } from './format';

// The upload endpoint: the Cloud Run function (backend/) or the Apps Script web app.
const SCRIPT_URL = process.env.REACT_APP_FINANCE_SYNC_URL || process.env.REACT_APP_APPS_SCRIPT_URL;

export const isFinanceSyncConfigured = () => Boolean(SCRIPT_URL);

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

const toUpload = (baseName, prepared) => {
  if (!prepared) return null;
  const base64 = prepared.dataUrl.split(',')[1];
  return { fileName: `${baseName}.${EXT[prepared.mimeType] || 'bin'}`, mimeType: prepared.mimeType, base64 };
};

export function buildFinancePayload({ form, tax, invoiceNumber, invoiceDate, pdfDataUrl, signature, panCard, cheque, gstCertificate }) {
  const tag = `${invoiceNumber} - ${form.name}`;
  return {
    record: {
      invoiceNumber,
      invoiceDate: isoDate(invoiceDate),
      company: form.company,
      name: form.name,
      addressLine: form.addressLine,
      city: form.city,
      state: form.state,
      pincode: form.pincode,
      pan: form.pan,
      gstRegistered: form.gstRegistered ? 'Yes' : 'No',
      gstin: form.gstRegistered ? form.gstin : '',
      product: form.product,
      services: form.items
        .map((it) => `${it.service}${it.details ? ` (${it.details})` : ''} x${it.qty} @ Rs.${it.rate}`)
        .join('; '),
      taxable: tax.taxable,
      cgst: tax.cgst,
      sgst: tax.sgst,
      igst: tax.igst,
      gstTotal: tax.gstTotal,
      total: tax.total,
      bankname: form.bankname,
      bank: form.bank,
      branch: form.branch,
      accountNumber: form.accountNumber,
      ifsc: form.ifsc,
    },
    files: {
      invoicePdf: toUpload(`Invoice ${tag}`, { dataUrl: pdfDataUrl, mimeType: 'application/pdf' }),
      panCard: toUpload(`PAN Card ${tag}`, panCard),
      cheque: toUpload(`Cancelled Cheque ${tag}`, cheque),
      gstCertificate: toUpload(`GST Certificate ${tag}`, gstCertificate),
      signature: toUpload(`Signature ${tag}`, signature),
    },
  };
}

export async function sendToFinance(payload) {
  // text/plain keeps this a "simple" request, so the browser sends no CORS preflight.
  const res = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Upload failed (HTTP ${res.status})`);
  const out = await res.json();
  if (!out.ok) throw new Error(out.error || 'Upload failed');
  return out;
}
