import { render, screen } from '@testing-library/react';
import App from './App';
import { amountInWords } from './lib/format';
import { calculateTax } from './lib/tax';
import { validate } from './lib/validate';

test('renders the generator form', () => {
  render(<App />);
  expect(screen.getByText(/Brand & personal details/i)).toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'Drip and Dip' })).toBeInTheDocument();
  expect(screen.getByText('Existing creator')).toBeInTheDocument();
  expect(screen.getByText('Upload my own invoice')).toBeInTheDocument();
});

test('adds 18% GST only when a GSTIN is given', () => {
  expect(calculateTax(10000, null, '27AAICP2804J2ZB').total).toBe(10000);
  const intra = calculateTax(10000, '27ABCDE1234F1Z5', '27AAICP2804J2ZB');
  expect([intra.cgst, intra.sgst, intra.igst, intra.total]).toEqual([900, 900, 0, 11800]);
  const inter = calculateTax(10000, '29ABCDE1234F1Z5', '27AAICP2804J2ZB');
  expect([inter.igst, inter.total]).toEqual([1800, 11800]);
});

test('writes amounts in Indian words', () => {
  expect(amountInWords(11800)).toBe('Rupees Eleven Thousand Eight Hundred Only');
  expect(amountInWords(12345678.5)).toBe('Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight and Fifty Paise Only');
});

test('validation reports per-field errors, including service rows', () => {
  const errs = validate({
    company: 'mCaffeine', subject: 's', name: 'A', addressLine: 'x', city: 'y', state: 'Goa', pincode: '12', pan: 'ABCDE1234F',
    product: 'p', bankname: 'A', bank: 'b', branch: 'c', accountNumber: '123456789', ifsc: 'HDFC0000123', panCard: {}, cheque: {},
    gstRegistered: false,
    items: [{ service: 'Instagram Reel', qty: '1', rate: '5000', details: '' }, { service: 'Other', qty: '0', rate: '', details: '' }],
  });
  expect(errs).toEqual({ pincode: 'Must be 6 digits', 'items.1.qty': 'Min 1', 'items.1.rate': 'Enter rate', 'items.1.details': 'Describe the service' });
});

test('pincode lookup maps India Post names onto the state list', async () => {
  const { lookupPincode } = require('./lib/pincode');
  const reply = (District, State) => ({ ok: true, json: async () => [{ Status: 'Success', PostOffice: [{ District, State }] }] });
  global.fetch = jest.fn()
    .mockResolvedValueOnce(reply('Daman', 'Daman & Diu'))
    .mockResolvedValueOnce(reply('Srinagar', 'Jammu & Kashmir'))
    .mockResolvedValueOnce({ ok: true, json: async () => [{ Status: 'Error', PostOffice: null }] });
  expect(await lookupPincode('396210')).toEqual({ city: 'Daman', state: 'Dadra and Nagar Haveli and Daman and Diu' });
  expect(await lookupPincode('190001')).toEqual({ city: 'Srinagar', state: 'Jammu and Kashmir' });
  expect(await lookupPincode('999999')).toBeNull();
});

const BASE = { company: 'Hyphen', subject: 'Reel for Sunscreen', pan: 'ABCDE1234F', name: 'A', addressLine: 'x', city: 'y', state: 'Goa', pincode: '403001', product: 'p', gstRegistered: false };

test('existing creators can skip bank details, but PAN and subject are always required', () => {
  const items = [{ service: 'Instagram Reel', qty: '1', rate: '5000', details: '' }];
  expect(validate({ ...BASE, creatorType: 'existing', invoiceSource: 'generate', items })).toEqual({});
  expect(validate({ ...BASE, creatorType: 'existing', invoiceSource: 'generate', items, pan: 'BAD', ifsc: 'X' }))
    .toEqual({ pan: 'Invalid PAN (format: ABCDE1234F)', ifsc: 'Invalid IFSC (format: SBIN0001234)' });
  expect(validate({ ...BASE, creatorType: 'existing', invoiceSource: 'upload', items, pan: '', subject: ' ', ownInvoice: {}, ownAmount: '1' }))
    .toEqual({ pan: 'Required', subject: 'Required' });
  const newErrs = validate({ ...BASE, creatorType: 'new', invoiceSource: 'generate', items });
  expect(Object.keys(newErrs).sort()).toEqual(['accountNumber', 'bank', 'bankname', 'branch', 'cheque', 'ifsc', 'panCard']);
});

test('uploading an own invoice needs the file and total, not service rows', () => {
  const items = [{ service: '', qty: '0', rate: '', details: '' }];
  expect(validate({ ...BASE, creatorType: 'existing', invoiceSource: 'upload', items }))
    .toEqual({ ownInvoice: 'Upload your invoice', ownAmount: 'Enter the invoice total' });
  expect(validate({ ...BASE, creatorType: 'existing', invoiceSource: 'upload', items, ownInvoice: {}, ownAmount: '12000' })).toEqual({});
});
