export function FeelHeardWriting() {
  return (
    <span className="writing">
      <span className="sr-only"> feel heard.</span>
      <span className="writing-stage" aria-hidden="true">
        <img
          className="heard-img heard-final"
          src="/home/heard-brush.webp"
          width={1350}
          height={450}
          alt=""
          decoding="sync"
          fetchPriority="high"
        />
      </span>
    </span>
  );
}
