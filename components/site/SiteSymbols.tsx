export function SiteSymbols() {
  return (
    <svg
      className="symbols"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <symbol id="calendar" viewBox="0 0 24 24">
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M8 3v4m8-4v4M3 10h18m-13 5 2.7 2.5L16 13" />
      </symbol>
      <symbol id="chat" viewBox="0 0 24 24">
        <path d="M21 11.4c0 5-4.1 9-9.2 9-1.5 0-2.8-.3-4.1-.9L3 21l1.4-4.6A9.2 9.2 0 1 1 21 11.4Z" />
        <path d="M8 11.8h.1m3.9 0h.1m3.9 0h.1" strokeWidth="2.4" />
      </symbol>
      <symbol id="cross" viewBox="0 0 24 24">
        <path d="m6 6 12 12M6 18 18 6" />
      </symbol>
      <filter
        id="pencil"
        x="-10%"
        y="-10%"
        width="120%"
        height="120%"
        colorInterpolationFilters="sRGB"
      >
        <feTurbulence
          type="fractalNoise"
          baseFrequency=".42"
          numOctaves="3"
          seed="34"
          result="speck"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="speck"
          scale="3.5"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
      <symbol id="tangle" viewBox="0 0 100 100">
        <path d="M4 67C16 58 27 83 53 68S82 34 65 28S23 41 24 60S68 90 70 57S55 4 38 29S8 74 40 67S92 31 68 23S13 47 28 66S92 52 76 42S31 12 31 40S46 89 60 64S68 10 39 34S21 83 51 68S84 30 57 37S30 58 39 61S62 60 61 44S30 51 46 51C62 51 74 71 96 52" />
      </symbol>
      <symbol id="rain" viewBox="0 0 100 100">
        <path
          d="M25 51C9 50 9 31 27 29C31 13 56 11 62 28Q78 21 79 37C94 40 88 54 77 54Q46 50 25 51Z"
          fill="currentColor"
        />
        <path
          strokeWidth="4.7"
          d="m29 60-5 7m20-7-9 14m22-13-4 7m17-6-10 16M48 76l-4 6m35-18-4 6"
        />
      </symbol>
      <symbol id="song" viewBox="0 0 100 100">
        <path
          fill="currentColor"
          d="M8 69L15 59Q17 23 34 28Q42 29 43 37L48 40L42 42Q43 69 19 65Z M54 40L60 36Q63 23 76 29Q85 32 86 56L94 67L82 64Q60 71 60 42Z"
        />
        <path d="M26 65L25 73M32 64V72M72 64V72M78 63L79 72M8 76Q43 70 92 73" />
        <g stroke="#ffa374">
          <path d="M20 52Q28 54 34 44M69 43Q70 51 80 52M36 35v.6M68 35v.6" />
        </g>
      </symbol>
      <symbol id="boat" viewBox="0 0 100 100">
        <path fill="currentColor" d="M9 51L41 56L87 48L74 65L25 67Z" />
        <path d="M46 48L48 11L23 48ZM54 23L55 47L78 43Z" strokeWidth="3.8" />
        <path d="M13 77Q20 81 29 75Q40 82 49 75Q59 81 68 74Q79 80 86 73M32 86Q39 90 48 84Q57 90 67 84" />
      </symbol>
    </svg>
  );
}
