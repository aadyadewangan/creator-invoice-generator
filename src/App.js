import React, { useEffect, useState } from 'react';

import StartSection from './components/StartSection';
import PersonalInfo from './components/PersonalInfo';
import OwnInvoiceSection from './components/OwnInvoiceSection';
import ServicesSection from './components/ServicesSection';
import GstInfo from './components/GstInfo';
import BankInfo from './components/BankInfo';
import UploadSection from './components/UploadSection';
import AmountSummary from './components/AmountSummary';
import { COMPANIES, itemsSubtotal, newServiceItem } from './lib/constants';
import { calculateTax } from './lib/tax';
import { validate } from './lib/validate';
import { prepareAttachment, prepareImage } from './lib/files';
import { buildInvoicePdf } from './lib/pdf';
import { lookupPincode } from './lib/pincode';
import { buildFinancePayload, isFinanceSyncConfigured, sendToFinance } from './lib/finance';
import './App.css';

const INITIAL_FORM = {
  creatorType: 'new', // 'new' | 'existing' (existing: PAN + bank details optional)
  invoiceSource: 'generate', // 'generate' | 'upload' (creator uploads their own invoice)
  ownInvoice: null,
  ownInvoiceNumber: '',
  ownAmount: '',
  company: '',
  subject: '',
  name: '',
  addressLine: '',
  city: '',
  state: '',
  pincode: '',
  pan: '',
  product: '',
  items: [newServiceItem()],
  gstRegistered: false,
  gstin: '',
  gstCertificate: null,
  bankname: '',
  bank: '',
  branch: '',
  accountNumber: '',
  ifsc: '',
  signature: null,
  panCard: null,
  cheque: null,
};

const PINCODE_RE = /^[1-9][0-9]{5}$/;

const UPPERCASE_FIELDS = ['pan', 'ifsc', 'gstin'];

const makeInvoiceNumber = (date) => {
  const pad = (x) => String(x).padStart(2, '0');
  const stamp = `${String(date.getFullYear()).slice(-2)}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `INV-${stamp}-${rand}`;
};

const safeFileName = (s) => s.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '');

const withoutKeys = (obj, test) => Object.fromEntries(Object.entries(obj).filter(([k]) => !test(k)));

const DONE_GENERATED = 'Done! Your invoice has been downloaded. Please share it with the team over email, since finance can only process it after internal approval.';
const DONE_UPLOADED = 'Done! Your invoice has been submitted. Please also share it with the team over email, since finance can only process it after internal approval.';

export default function InvoiceGenerator() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({}); // only filled after a submit attempt
  const [status, setStatus] = useState(null); // { type: 'info' | 'success' | 'warn' | 'error', message }
  const [busy, setBusy] = useState(false);
  const [pendingUpload, setPendingUpload] = useState(null);
  const [pinLookup, setPinLookup] = useState(null); // null | 'loading' | 'found' | 'notfound' | 'error'

  const company = COMPANIES[form.company];
  const uploading = form.invoiceSource === 'upload';
  const tax = calculateTax(
    itemsSubtotal(form.items),
    form.gstRegistered ? form.gstin : null,
    company ? company.gst : COMPANIES.mCaffeine.gst,
  );

  const clearError = (key) => setErrors((prev) => (prev[key] ? withoutKeys(prev, (k) => k === key) : prev));

  const handleChange = (e) => {
    const { name, value, type, checked, files } = e.target;
    let next;
    if (type === 'checkbox') next = checked;
    else if (type === 'file') next = files[0] || null;
    else if (UPPERCASE_FIELDS.includes(name)) next = value.toUpperCase().trim();
    else next = value;
    setForm((prev) => ({ ...prev, [name]: next }));
    // Switching flow changes which fields are required, so start the checks afresh.
    if (name === 'creatorType' || name === 'invoiceSource') {
      setErrors({});
      setStatus(null);
    } else {
      clearError(name);
    }
  };

  const updateItem = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === index ? { ...it, [field]: value } : it)),
    }));
    clearError(`items.${index}.${field}`);
    if (field === 'service') clearError(`items.${index}.details`);
  };

  const addItem = () => setForm((prev) => ({ ...prev, items: [...prev.items, newServiceItem()] }));

  const removeItem = (index) => {
    setForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }));
    // Row indexes shift after a removal, so drop all service-row errors; they reappear on the next submit.
    setErrors((prev) => withoutKeys(prev, (k) => k.startsWith('items.')));
  };

  const upload = async (payload) => {
    setBusy(true);
    setStatus({ type: 'info', message: 'Saving your invoice…' });
    try {
      await sendToFinance(payload);
      setPendingUpload(null);
      setStatus({ type: 'success', message: uploading ? DONE_UPLOADED : DONE_GENERATED });
    } catch (err) {
      console.error('Finance upload failed:', err);
      setPendingUpload(payload);
      setStatus({
        type: 'error',
        message: uploading
          ? `Sending your invoice failed (${err.message}). Please retry.`
          : `Your invoice was downloaded, but saving a copy for our records failed (${err.message}). Please retry.`,
      });
    } finally {
      setBusy(false);
    }
  };

  const generate = async () => {
    const found = validate(form);
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length) {
      requestAnimationFrame(() =>
        document.querySelector('.has-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      );
      return;
    }

    setBusy(true);
    try {
      const invoiceDate = new Date();
      const invoiceNumber = makeInvoiceNumber(invoiceDate);
      const [signature, panCard, cheque, gstCertificate] = await Promise.all([
        !uploading && form.signature ? prepareImage(form.signature, { maxDim: 600, type: 'image/png', trim: true }) : null,
        form.panCard ? prepareImage(form.panCard) : null,
        form.cheque ? prepareImage(form.cheque) : null,
        !uploading && form.gstRegistered && form.gstCertificate ? prepareAttachment(form.gstCertificate, 'GST certificate PDF') : null,
      ]);

      if (uploading) {
        if (!isFinanceSyncConfigured()) throw new Error('Invoice upload is not set up on this site');
        const invoiceFile = await prepareAttachment(form.ownInvoice, 'Invoice PDF');
        await upload(buildFinancePayload({ form, tax, invoiceNumber, invoiceDate, invoiceFile, panCard, cheque }));
        return;
      }

      const doc = buildInvoicePdf({ form, company, tax, invoiceNumber, invoiceDate, signature, panCard, cheque, gstCertificate });
      const fileName = `Invoice_${invoiceNumber}_${safeFileName(form.name)}.pdf`;

      if (!isFinanceSyncConfigured()) {
        doc.save(fileName);
        setStatus({ type: 'warn', message: DONE_GENERATED });
        setBusy(false);
        return;
      }
      const payload = buildFinancePayload({
        form, tax, invoiceNumber, invoiceDate,
        invoiceFile: { dataUrl: doc.output('datauristring'), mimeType: 'application/pdf' },
        signature, panCard, cheque, gstCertificate,
      });
      // Upload before downloading: on phones the download can open the PDF and leave
      // the page, which would cancel an upload still in progress.
      await upload(payload);
      doc.save(fileName);
    } catch (err) {
      console.error('Invoice submission failed:', err);
      setStatus({ type: 'error', message: `${uploading ? 'Failed to submit invoice' : 'Failed to generate invoice'}: ${err.message}` });
      setBusy(false);
    }
  };

  // Autofill city + state once a full pincode is typed. Creators can still edit both.
  useEffect(() => {
    if (!PINCODE_RE.test(form.pincode)) {
      setPinLookup(null);
      return undefined;
    }
    let cancelled = false;
    setPinLookup('loading');
    lookupPincode(form.pincode)
      .then((place) => {
        if (cancelled) return;
        if (!place) {
          setPinLookup('notfound');
          return;
        }
        setForm((prev) => ({ ...prev, city: place.city, state: place.state || prev.state }));
        setErrors((prev) => withoutKeys(prev, (k) => k === 'city' || (k === 'state' && place.state)));
        setPinLookup('found');
      })
      .catch(() => !cancelled && setPinLookup('error'));
    return () => {
      cancelled = true;
    };
  }, [form.pincode]);

  const errorCount = Object.keys(errors).length;
  const sectionProps = { form, errors, handleChange };

  return (
    <div className="app">
      <header className="page-header">
        <h1>Tax Invoice Generator</h1>
        <p>For creator collaborations with mCaffeine, Drip and Dip &amp; Hyphen</p>
      </header>
      <main className="layout">
        <div className="form-col">
          {(() => {
            let n = 0;
            const step = () => String(++n);
            return (
              <>
                <StartSection step={step()} form={form} handleChange={handleChange} />
                <PersonalInfo step={step()} {...sectionProps} pinLookup={pinLookup} />
                {uploading ? (
                  <OwnInvoiceSection step={step()} {...sectionProps} />
                ) : (
                  <>
                    <ServicesSection step={step()} {...sectionProps} updateItem={updateItem} addItem={addItem} removeItem={removeItem} />
                    <GstInfo step={step()} {...sectionProps} />
                  </>
                )}
                <BankInfo step={step()} {...sectionProps} />
                <UploadSection step={step()} {...sectionProps} />
              </>
            );
          })()}
        </div>

        <aside className="side-col">
          <div className="side-sticky">
            <AmountSummary form={form} tax={tax} uploading={uploading} />
            {errorCount > 0 && (
              <div className="status error">
                {errorCount === 1 ? '1 field needs' : `${errorCount} fields need`} attention. They're highlighted in red.
              </div>
            )}
            {status && <div className={`status ${status.type}`}>{status.message}</div>}
            {pendingUpload ? (
              <button className="btn btn-primary" onClick={() => upload(pendingUpload)} disabled={busy}>
                {busy ? 'Sending…' : 'Retry sending to finance'}
              </button>
            ) : (
              <button className="btn btn-primary" onClick={generate} disabled={busy}>
                {busy ? 'Working…' : uploading ? 'Submit invoice' : 'Generate invoice'}
              </button>
            )}
            <p className="side-note">
              {uploading
                ? 'Your invoice is sent to our finance records. Also email it to your point of contact at the brand for approval.'
                : 'Your PDF downloads right away. Email it to your point of contact at the brand for approval.'}
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
