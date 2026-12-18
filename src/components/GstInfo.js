import Field from './Field';
import FileInput from './FileInput';
import Section from './Section';

export default function GstInfo({ step, form, errors, handleChange }) {
  return (
    <Section step={step} title="GST details" badge="Optional" description="Only if you're registered under GST. 18% GST will be added on top.">
      <label className={`toggle-row${form.gstRegistered ? ' on' : ''}`}>
        <input type="checkbox" name="gstRegistered" checked={form.gstRegistered} onChange={handleChange} />
        <span className="toggle" aria-hidden="true" />
        <span>I am registered under GST</span>
      </label>

      {form.gstRegistered && (
        <div className="reveal">
          <Field label="GST number (GSTIN)" error={errors.gstin}>
            <input name="gstin" maxLength={15} value={form.gstin} onChange={handleChange} placeholder="27ABCDE1234F1Z5" />
          </Field>
          <Field label="GST registration certificate" error={errors.gstCertificate}>
            <FileInput
              name="gstCertificate"
              accept="image/jpeg,image/png,application/pdf"
              file={form.gstCertificate}
              hint="JPG, PNG or PDF, up to 5 MB"
              onChange={handleChange}
            />
          </Field>
        </div>
      )}
    </Section>
  );
}
