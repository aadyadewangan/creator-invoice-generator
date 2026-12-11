export default function FileInput({ name, accept, file, hint, onChange }) {
  return (
    <label className={`file-drop${file ? ' has-file' : ''}`}>
      <input type="file" name={name} accept={accept} onChange={onChange} />
      <span className="file-icon" aria-hidden="true">{file ? '✓' : '↑'}</span>
      <span className="file-text">
        <strong>{file ? file.name : 'Choose a file'}</strong>
        <small>{file ? 'Click to replace' : hint}</small>
      </span>
    </label>
  );
}
