export default function Section({ step, title, description, badge, children }) {
  return (
    <section className="section">
      <header className="section-head">
        <span className="step">{step}</span>
        <div>
          <h2>
            {title}
            {badge && <span className="optional">{badge}</span>}
          </h2>
          {description && <p>{description}</p>}
        </div>
      </header>
      <div className="section-body">{children}</div>
    </section>
  );
}
