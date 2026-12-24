export function FeelHeardWriting() {
  return (
    <span className="writing">
      <span className="sr-only"> feel heard.</span>
      <span className="writing-stage" aria-hidden="true">
        <picture>
          <source media="(max-width: 760px)" srcSet="/home/heard-brush-phone.webp" />
          <img
            className="heard-img heard-final"
            src="/home/heard-brush.webp"
            width={1350}
            height={450}
            alt=""
            decoding="sync"
            fetchPriority="high"
          />
        </picture>
      </span>
    </span>
  );
}
