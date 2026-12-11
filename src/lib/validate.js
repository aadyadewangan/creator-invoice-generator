import { OTHER_SERVICE } from './constants';

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PINCODE_RE = /^[1-9][0-9]{5}$/;
const ACCOUNT_RE = /^[0-9]{9,18}$/;

const REQUIRED = [
  'company', 'name', 'addressLine', 'city', 'state', 'pincode', 'pan', 'product',
  'bankname', 'bank', 'branch', 'accountNumber', 'ifsc', 'panCard', 'cheque',
];

const isEmpty = (v) => !v || (typeof v === 'string' && !v.trim());

/** Returns { fieldName: message }. Service rows use keys like "items.0.rate". */
export function validate(form) {
  const errors = {};
  REQUIRED.forEach((key) => {
    if (isEmpty(form[key])) errors[key] = 'Required';
  });

  if (!errors.pan && !PAN_RE.test(form.pan)) errors.pan = 'Invalid PAN (format: ABCDE1234F)';
  if (!errors.ifsc && !IFSC_RE.test(form.ifsc)) errors.ifsc = 'Invalid IFSC (format: SBIN0001234)';
  if (!errors.pincode && !PINCODE_RE.test(form.pincode)) errors.pincode = 'Must be 6 digits';
  if (!errors.accountNumber && !ACCOUNT_RE.test(form.accountNumber)) errors.accountNumber = 'Must be 9–18 digits';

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
