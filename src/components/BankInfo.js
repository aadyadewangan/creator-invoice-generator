import Field from './Field';
import Section from './Section';

export default function BankInfo({ step, form, errors, handleChange }) {
  const existing = form.creatorType === 'existing';
  return (
    <Section
      step={step}
      title="Bank details"
      badge={existing ? 'Optional' : undefined}
      description={existing ? 'We already have these. Fill them in only if they have changed.' : 'Where the payment will be sent.'}
    >
      <div className="note">
        <strong>Important:</strong> the PAN card and the bank account / cancelled cheque must belong to the
        same person. Payments to someone else's account can't be processed.
      </div>
      <Field label="Account holder name" error={errors.bankname}>
        <input name="bankname" value={form.bankname} onChange={handleChange} />
      </Field>
      <div className="input-row">
        <Field label="Bank name" error={errors.bank}>
          <input name="bank" value={form.bank} onChange={handleChange} />
        </Field>
        <Field label="Branch" error={errors.branch}>
          <input name="branch" value={form.branch} onChange={handleChange} />
        </Field>
      </div>
      <div className="input-row">
        <Field label="Account number" error={errors.accountNumber}>
          <input name="accountNumber" inputMode="numeric" value={form.accountNumber} onChange={handleChange} />
        </Field>
        <Field label="IFSC code" error={errors.ifsc}>
          <input name="ifsc" maxLength={11} value={form.ifsc} onChange={handleChange} placeholder="SBIN0001234" />
        </Field>
      </div>
    </Section>
  );
}
