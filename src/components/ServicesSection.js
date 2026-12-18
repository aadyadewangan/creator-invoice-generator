import { OTHER_SERVICE, SERVICE_OPTIONS } from '../lib/constants';
import { formatINR } from '../lib/format';
import Field from './Field';
import Section from './Section';

export default function ServicesSection({ step, form, errors, handleChange, updateItem, addItem, removeItem }) {
  return (
    <Section step={step} title="Services provided" description="Add each deliverable as a separate line.">
      <Field label="Product / campaign" error={errors.product}>
        <input name="product" value={form.product} onChange={handleChange} placeholder="e.g. Coffee Body Scrub" />
      </Field>

      {form.items.map((item, i) => {
        const err = (f) => errors[`items.${i}.${f}`];
        const lineTotal = (Number(item.qty) || 0) * (Number(item.rate) || 0);
        const set = (field) => (e) => updateItem(i, field, e.target.value);
        return (
          <div className="service-item" key={i}>
            <div className="service-item-head">
              <span>Item {i + 1}</span>
              <span className="service-item-total">Rs. {formatINR(lineTotal)}</span>
            </div>
            <div className="input-row service-grid">
              <Field label="Service" error={err('service')}>
                <select value={item.service} onChange={set('service')}>
                  {SERVICE_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="Qty" error={err('qty')} className="qty">
                <input inputMode="numeric" value={item.qty} onChange={set('qty')} />
              </Field>
              <Field label={form.gstRegistered ? 'Rate (Rs., excl. GST)' : 'Rate (Rs.)'} error={err('rate')} className="rate">
                <input inputMode="decimal" value={item.rate} onChange={set('rate')} placeholder="0" />
              </Field>
            </div>
            <Field
              label={item.service === OTHER_SERVICE ? 'Details' : <>Details <span className="optional">Optional</span></>}
              error={err('details')}
            >
              <input
                value={item.details}
                onChange={set('details')}
                placeholder={item.service === 'Ad / Usage Rights' ? 'e.g. 3 months, paid social' : 'e.g. posted on 5 Dec'}
              />
            </Field>
            {form.items.length > 1 && (
              <button type="button" className="link-btn" onClick={() => removeItem(i)}>Remove item</button>
            )}
          </div>
        );
      })}

      <button type="button" className="btn btn-ghost" onClick={addItem}>+ Add another service</button>
    </Section>
  );
}
