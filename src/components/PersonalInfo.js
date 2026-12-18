import { COMPANIES, INDIAN_STATES } from '../lib/constants';
import Field from './Field';
import Section from './Section';

const PIN_HINTS = {
  loading: 'Finding city and state…',
  found: 'City and state filled in',
  notfound: 'Pincode not found, please check it',
  error: "Couldn't look up, please fill city and state",
};

export default function PersonalInfo({ step, form, errors, handleChange, pinLookup }) {
  const brand = COMPANIES[form.company];
  return (
    <Section step={step} title="Brand & personal details" description="Who you're billing, and your details as they appear on your PAN card.">
      <Field label="Brand you worked with" error={errors.company} hint={brand ? `Billed to ${brand.name}` : undefined}>
        <select name="company" value={form.company} onChange={handleChange}>
          <option value="">Select a brand</option>
          {Object.keys(COMPANIES).map((key) => (
            <option key={key} value={key}>{key}</option>
          ))}
        </select>
      </Field>
      <Field label="Subject" error={errors.subject}>
        <input name="subject" value={form.subject} onChange={handleChange} placeholder="e.g. Instagram collaboration for Coffee Body Scrub, Dec 2026" />
      </Field>

      <Field label="Full name (as on PAN card)" error={errors.name}>
        <input name="name" value={form.name} onChange={handleChange} />
      </Field>
      <Field label="Address" error={errors.addressLine}>
        <input name="addressLine" value={form.addressLine} onChange={handleChange} placeholder="House / flat, street, area" />
      </Field>
      <div className="input-row three">
        <Field label="Pincode" error={errors.pincode} hint={PIN_HINTS[pinLookup]}>
          <input name="pincode" inputMode="numeric" maxLength={6} value={form.pincode} onChange={handleChange} />
        </Field>
        <Field label="City" error={errors.city}>
          <input name="city" value={form.city} onChange={handleChange} placeholder={pinLookup === 'loading' ? 'Looking up…' : ''} />
        </Field>
        <Field label="State" error={errors.state}>
          <select name="state" value={form.state} onChange={handleChange}>
            <option value="">Select</option>
            {INDIAN_STATES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="PAN number" error={errors.pan}>
        <input name="pan" maxLength={10} value={form.pan} onChange={handleChange} placeholder="ABCDE1234F" />
      </Field>
    </Section>
  );
}
