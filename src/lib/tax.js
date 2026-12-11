import { GST_RATE } from './constants';
import { round2 } from './format';

/**
 * GST is charged only when the creator is GST registered.
 * Same state as the brand (matching GSTIN state code) → CGST 9% + SGST 9%; otherwise IGST 18%.
 */
export function calculateTax(amount, creatorGstin, companyGstin) {
  const taxable = round2(Number(amount) || 0);
  if (!creatorGstin) {
    return { taxable, gstApplied: false, intraState: false, cgst: 0, sgst: 0, igst: 0, gstTotal: 0, total: taxable };
  }
  const gstTotal = round2(taxable * GST_RATE);
  const intraState = creatorGstin.slice(0, 2) === companyGstin.slice(0, 2);
  const cgst = intraState ? round2(gstTotal / 2) : 0;
  const sgst = intraState ? round2(gstTotal - cgst) : 0;
  const igst = intraState ? 0 : gstTotal;
  return { taxable, gstApplied: true, intraState, cgst, sgst, igst, gstTotal, total: round2(taxable + gstTotal) };
}
