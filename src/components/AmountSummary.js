import { formatINR } from '../lib/format';

export default function AmountSummary({ form, tax, uploading }) {
  if (uploading) {
    const amount = Number(form.ownAmount) || 0;
    return (
      <div className="summary">
        <h3>Invoice summary</h3>
        <div className="summary-meta">
          <span>Billed to</span>
          <strong>{form.company || '—'}</strong>
        </div>
        <p className="summary-empty">
          {form.ownInvoice ? `Your invoice: ${form.ownInvoice.name}` : 'Upload your invoice to submit it.'}
        </p>
        <div className="summary-total">
          <span>Invoice total</span>
          <strong>Rs. {formatINR(amount)}</strong>
        </div>
      </div>
    );
  }
  const lines = form.items.filter((it) => Number(it.qty) > 0 && Number(it.rate) > 0);
  return (
    <div className="summary">
      <h3>Invoice summary</h3>
      <div className="summary-meta">
        <span>Billed to</span>
        <strong>{form.company || '—'}</strong>
      </div>

      {lines.length > 0 ? (
        <ul className="summary-lines">
          {lines.map((it, i) => (
            <li key={i}>
              <span>{it.service} × {it.qty}</span>
              <span>{formatINR(it.qty * it.rate)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="summary-empty">Add your services to see the total.</p>
      )}

      <div className="summary-row"><span>Subtotal</span><span>{formatINR(tax.taxable)}</span></div>
      {tax.gstApplied && tax.intraState && (
        <>
          <div className="summary-row"><span>CGST @ 9%</span><span>{formatINR(tax.cgst)}</span></div>
          <div className="summary-row"><span>SGST @ 9%</span><span>{formatINR(tax.sgst)}</span></div>
        </>
      )}
      {tax.gstApplied && !tax.intraState && (
        <div className="summary-row"><span>IGST @ 18%</span><span>{formatINR(tax.igst)}</span></div>
      )}
      <div className="summary-total">
        <span>Total payable</span>
        <strong>Rs. {formatINR(tax.total)}</strong>
      </div>
    </div>
  );
}
