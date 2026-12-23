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

      {/* Homepage topic stamps — organic hand-drawn paths without runtime SVG noise filters for smooth Safari rendering */}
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

      {/* Hand-drawn clinic & label icons — consistent stroke weight and organic line curves */}
      <symbol id="rupee" viewBox="0 0 100 100">
        <path
          strokeWidth="6"
          d="M27 22Q50 19 74 22M27 38Q50 36 74 39M38 22Q61 23 61 38Q61 55 34 56L67 82"
        />
      </symbol>
      <symbol id="clock" viewBox="0 0 100 100">
        <path
          strokeWidth="5.6"
          d="M50 17C70 16 84 30 83 50C82 70 69 83 49 83C29 82 16 69 17 49C18 29 31 18 50 17Z"
        />
        <path strokeWidth="5.6" d="M50 31V51L64 60" />
      </symbol>
      <symbol id="cup" viewBox="0 0 100 100">
        <path fill="currentColor" d="M23 43Q22 73 45 73Q68 73 67 43Z" />
        <path
          strokeWidth="5.6"
          d="M66 47Q81 44 80 56Q79 67 64 65M17 79Q46 84 74 79"
        />
        <path strokeWidth="4.8" d="M35 33Q31 24 38 16M50 32Q46 22 53 14" />
      </symbol>
      <symbol id="window" viewBox="0 0 100 100">
        <path
          strokeWidth="5.6"
          d="M24 81V43Q24 17 50 17Q76 17 76 43V81ZM50 18V81M24 52H76M16 82Q50 85 84 82"
        />
        <path strokeWidth="4.2" d="M34 38L41 31M59 64L67 57" />
      </symbol>
      <symbol id="lamp" viewBox="0 0 100 100">
        <path fill="currentColor" d="M30 22H70L79 52Q50 56 21 52Z" />
        <path strokeWidth="5.6" d="M50 53V80M34 81Q50 76 66 81" />
        <path strokeWidth="4.6" d="M36 60L33 67M64 60L67 67M50 13V17" />
      </symbol>
      <symbol id="plant" viewBox="0 0 100 100">
        <path fill="currentColor" d="M32 62H68L63 85Q50 88 37 85Z" />
        <path strokeWidth="5.6" d="M50 61V34" />
        <path
          fill="currentColor"
          d="M49 48Q27 49 23 32Q41 28 49 48ZM51 42Q72 41 77 24Q59 21 51 42ZM50 32Q39 18 51 11Q62 18 50 32Z"
        />
      </symbol>
      <symbol id="chair" viewBox="0 0 100 100">
        <path
          fill="currentColor"
          d="M27 25Q29 19 50 19Q71 19 73 25L71 49H29Z"
        />
        <path
          strokeWidth="5.6"
          d="M22 47V61Q22 66 28 66H72Q78 66 78 61V47M28 56H72M31 66L28 85M69 66L72 85"
        />
        <path strokeWidth="4.6" d="M22 47H30M70 47H78" />
      </symbol>
      <symbol id="notebook" viewBox="0 0 100 100">
        <path
          strokeWidth="5.4"
          d="M17 24Q34 19 50 28Q66 19 83 24V74Q66 69 50 78Q34 69 17 74ZM50 28V78"
        />
        <path
          strokeWidth="4.2"
          d="M26 39Q34 37 42 40M26 51Q34 49 41 52M26 62Q33 61 39 63M58 40Q66 38 74 40M58 52Q65 50 73 52"
        />
        <path strokeWidth="4.8" d="M62 64L85 41" />
      </symbol>
      <symbol id="moon" viewBox="0 0 100 100">
        <path
          fill="currentColor"
          d="M62 19A33 33 0 1 0 80 73A26 26 0 1 1 62 19Z"
        />
        <path strokeWidth="4.8" d="M72 28V38M67 33H77M82 47V53M79 50H85" />
      </symbol>
      <symbol id="door" viewBox="0 0 100 100">
        <path
          strokeWidth="5.6"
          d="M29 84V21Q29 17 34 17H66Q71 17 71 21V84M19 85H81"
        />
        <path
          strokeWidth="4.6"
          d="M38 28H62V47H38ZM38 56H62V75H38Z"
        />
        <circle cx="62" cy="52" r="3.4" fill="currentColor" />
      </symbol>
      <symbol id="pin" viewBox="0 0 100 100">
        <path
          strokeWidth="5.6"
          d="M50 85Q27 59 27 40C27 25 37 16 50 16C63 16 73 25 73 40Q73 59 50 85Z"
        />
        <circle cx="50" cy="40" r="10" strokeWidth="5.2" />
      </symbol>
      <symbol id="calendar-sketch" viewBox="0 0 100 100">
        <path
          strokeWidth="5.6"
          d="M21 29Q50 26 79 29Q83 55 79 81Q50 84 21 81Q17 55 21 29ZM20 44Q50 42 80 44"
        />
        <path strokeWidth="5.6" d="M35 18V33M65 18V33" />
        <path strokeWidth="5.2" d="M36 62L46 70L65 54" />
      </symbol>
    </svg>
  );
}
