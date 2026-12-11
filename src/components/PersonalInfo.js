import { COMPANIES, INDIAN_STATES } from '../lib/constants';
import Field from './Field';
import Section from './Section';

const PIN_HINTS = {
  loading: 'Finding city and state…',
  found: 'City and state filled in',
  notfound: 'Pincode not found, please check it',
  error: "Couldn't look up, please fill city and state",
};

export default function PersonalInfo({ form, errors, handleChange, pinLookup }) {
  return (
    <Section step="1" title="Brand & personal details" description="Who you're billing, and your details as they appear on your PAN card.">
      <Field label="Brand you worked with" error={errors.company}>
        <div className="brand-picker">
          {Object.keys(COMPANIES).map((key) => (
            <label key={key} className={`brand-option${form.company === key ? ' selected' : ''}`}>
              <input type="radio" name="company" value={key} checked={form.company === key} onChange={handleChange} />
              <span className="brand-name">{key}</span>
              <span className="brand-legal">{COMPANIES[key].name}</span>
            </label>
          ))}
        </div>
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
