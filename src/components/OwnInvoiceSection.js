import Field from './Field';
import FileInput from './FileInput';
import Section from './Section';

export default function OwnInvoiceSection({ step, form, errors, handleChange }) {
  return (
    <Section step={step} title="Your invoice" description="Upload the invoice you've made, addressed to the brand selected above.">
      <Field label="Invoice file" error={errors.ownInvoice}>
        <FileInput
          name="ownInvoice"
          accept="application/pdf,image/jpeg,image/png"
          file={form.ownInvoice}
          hint="PDF, JPG or PNG, up to 5 MB"
          onChange={handleChange}
        />
      </Field>
      <Field label="Product / campaign" error={errors.product}>
        <input name="product" value={form.product} onChange={handleChange} placeholder="e.g. Coffee Body Scrub" />
      </Field>
      <div className="input-row">
        <Field label={<>Your invoice number <span className="optional">Optional</span></>}>
          <input name="ownInvoiceNumber" value={form.ownInvoiceNumber} onChange={handleChange} />
        </Field>
        <Field label="Total amount (Rs., incl. GST if any)" error={errors.ownAmount}>
          <input name="ownAmount" inputMode="decimal" value={form.ownAmount} onChange={handleChange} placeholder="0" />
        </Field>
      </div>
    </Section>
  );
}
