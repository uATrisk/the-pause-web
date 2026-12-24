/** Safari's own words and signs, in the order they are needed. */
export function InstallSteps() {
  return (
    <ol className="install-steps">
      <li>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9.500H5.500V21h13V9.500H16M12 15V3m-4 4 4-4 4 4" /></svg>
        <span>Tap <strong>Share</strong> in Safari.</span>
      </li>
      <li>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.500" y="3.500" width="17" height="17" rx="4.500" /><path d="M12 8v8m-4-4h8" /></svg>
        <span>Choose <strong>Add to Home Screen</strong>.</span>
      </li>
    </ol>
  );
}
