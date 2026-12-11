export default function Field({ label, error, hint, className = '', children }) {
  return (
    <div className={`input-group ${className}${error ? ' has-error' : ''}`}>
      {label && <label>{label}</label>}
      {children}
      {error ? <span className="field-error">{error}</span> : hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}
