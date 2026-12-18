import Field from './Field';
import Section from './Section';

const CREATOR_TYPES = [
  ['new', 'New creator', 'First time working with us'],
  ['existing', 'Existing creator', 'We already have your PAN and bank details'],
];

const INVOICE_SOURCES = [
  ['generate', 'Create my invoice here', "We'll make the PDF for you"],
  ['upload', 'Upload my own invoice', 'You already have an invoice file'],
];

function ChoicePicker({ name, value, options, onChange }) {
  return (
    <div className="choice-picker">
      {options.map(([key, title, sub]) => (
        <label key={key} className={`choice-option${value === key ? ' selected' : ''}`}>
          <input type="radio" name={name} value={key} checked={value === key} onChange={onChange} />
          <span className="choice-title">{title}</span>
          <span className="choice-sub">{sub}</span>
        </label>
      ))}
    </div>
  );
}

export default function StartSection({ step, form, handleChange }) {
  return (
    <Section step={step} title="Getting started">
      <Field label="Have you worked with us before?">
        <ChoicePicker name="creatorType" value={form.creatorType} options={CREATOR_TYPES} onChange={handleChange} />
      </Field>
      <Field label="Your invoice">
        <ChoicePicker name="invoiceSource" value={form.invoiceSource} options={INVOICE_SOURCES} onChange={handleChange} />
      </Field>
    </Section>
  );
}
