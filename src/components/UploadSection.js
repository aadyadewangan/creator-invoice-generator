import Field from './Field';
import FileInput from './FileInput';
import Section from './Section';

export default function UploadSection({ form, errors, handleChange }) {
  return (
    <Section
      step="5"
      title="Documents"
      description="Attached to your invoice. The PAN card and cheque must be in the same person's name."
    >
      <Field label="PAN card" error={errors.panCard}>
        <FileInput
          name="panCard"
          accept="image/jpeg,image/png"
          file={form.panCard}
          hint="JPG or PNG, a clear photo of the front"
          onChange={handleChange}
        />
      </Field>
      <Field label="Cancelled cheque (preferred) or passbook" error={errors.cheque}>
        <FileInput
          name="cheque"
          accept="image/jpeg,image/png"
          file={form.cheque}
          hint="JPG or PNG, in the same name as the PAN card"
          onChange={handleChange}
        />
      </Field>
      <Field label={<>Signature <span className="optional">Optional</span></>}>
        <FileInput
          name="signature"
          accept="image/jpeg,image/png"
          file={form.signature}
          hint="JPG or PNG, signed on plain white paper"
          onChange={handleChange}
        />
      </Field>
    </Section>
  );
}
