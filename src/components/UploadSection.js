import Field from './Field';
import FileInput from './FileInput';
import Section from './Section';

export default function UploadSection({ step, form, errors, handleChange }) {
  const existing = form.creatorType === 'existing';
  const opt = (label) => (existing ? <>{label} <span className="optional">Optional</span></> : label);
  return (
    <Section
      step={step}
      title="Documents"
      description={
        existing
          ? 'Upload only if your PAN or bank account has changed. Both must be in the same name.'
          : "Attached to your invoice. The PAN card and cheque must be in the same person's name."
      }
    >
      <Field label={opt('PAN card')} error={errors.panCard}>
        <FileInput
          name="panCard"
          accept="image/jpeg,image/png"
          file={form.panCard}
          hint="JPG or PNG, a clear photo of the front"
          onChange={handleChange}
        />
      </Field>
      <Field label={opt('Cancelled cheque (preferred) or passbook')} error={errors.cheque}>
        <FileInput
          name="cheque"
          accept="image/jpeg,image/png"
          file={form.cheque}
          hint="JPG or PNG, in the same name as the PAN card"
          onChange={handleChange}
        />
      </Field>
      {form.invoiceSource === 'generate' && (
      <Field label={<>Signature <span className="optional">Optional</span></>}>
        <FileInput
          name="signature"
          accept="image/jpeg,image/png"
          file={form.signature}
          hint="JPG or PNG, signed on plain white paper"
          onChange={handleChange}
        />
      </Field>
      )}
    </Section>
  );
}
