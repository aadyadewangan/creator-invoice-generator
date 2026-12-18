import { OTHER_SERVICE } from './constants';

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PINCODE_RE = /^[1-9][0-9]{5}$/;
const ACCOUNT_RE = /^[0-9]{9,18}$/;

const ALWAYS_REQUIRED = ['company', 'subject', 'name', 'addressLine', 'city', 'state', 'pincode', 'pan', 'product'];
// New creators must give these. Existing creators may skip them (we have them on file),
// but anything they do type in is still format-checked.
const NEW_CREATOR_REQUIRED = ['bankname', 'bank', 'branch', 'accountNumber', 'ifsc', 'panCard', 'cheque'];

const isEmpty = (v) => !v || (typeof v === 'string' && !v.trim());

/** Returns { fieldName: message }. Service rows use keys like "items.0.rate". */
export function validate(form) {
  const errors = {};
  const existing = form.creatorType === 'existing';
  const uploading = form.invoiceSource === 'upload';

  const required = existing ? ALWAYS_REQUIRED : [...ALWAYS_REQUIRED, ...NEW_CREATOR_REQUIRED];
  required.forEach((key) => {
    if (isEmpty(form[key])) errors[key] = 'Required';
  });

  const check = (key, re, message) => {
    if (!errors[key] && !isEmpty(form[key]) && !re.test(form[key])) errors[key] = message;
  };
  check('pan', PAN_RE, 'Invalid PAN (format: ABCDE1234F)');
  check('ifsc', IFSC_RE, 'Invalid IFSC (format: SBIN0001234)');
  check('pincode', PINCODE_RE, 'Must be 6 digits');
  check('accountNumber', ACCOUNT_RE, 'Must be 9–18 digits');

  if (uploading) {
    if (!form.ownInvoice) errors.ownInvoice = 'Upload your invoice';
    if (!(Number(form.ownAmount) > 0)) errors.ownAmount = 'Enter the invoice total';
    return errors;
  }

  form.items.forEach((item, i) => {
    if (isEmpty(item.service)) errors[`items.${i}.service`] = 'Required';
    if (!(Number.isInteger(Number(item.qty)) && Number(item.qty) >= 1)) errors[`items.${i}.qty`] = 'Min 1';
    if (!(Number(item.rate) > 0)) errors[`items.${i}.rate`] = 'Enter rate';
    if (item.service === OTHER_SERVICE && isEmpty(item.details)) errors[`items.${i}.details`] = 'Describe the service';
  });

  if (form.gstRegistered) {
    if (isEmpty(form.gstin)) errors.gstin = 'Required if GST registered';
    else if (!GSTIN_RE.test(form.gstin)) errors.gstin = 'Invalid GSTIN (15 characters, e.g. 27ABCDE1234F1Z5)';
    else if (form.pan && form.gstin.slice(2, 12) !== form.pan) errors.gstin = 'GSTIN does not match the PAN entered';
    if (!form.gstCertificate) errors.gstCertificate = 'Required if GST registered';
  }

  return errors;
}
