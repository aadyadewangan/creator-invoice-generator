import { render, screen } from '@testing-library/react';
import App from './App';
import { amountInWords } from './lib/format';
import { calculateTax } from './lib/tax';
import { validate } from './lib/validate';

test('renders the generator form', () => {
  render(<App />);
  expect(screen.getByText(/Brand & personal details/i)).toBeInTheDocument();
  expect(screen.getByText('Drip and Dip')).toBeInTheDocument();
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
    company: 'mCaffeine', name: 'A', addressLine: 'x', city: 'y', state: 'Goa', pincode: '12', pan: 'ABCDE1234F',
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
