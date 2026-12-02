
type DogMascotProps = {
  state?: 'idle' | 'listening' | 'dancing' | 'found' | string;
  small?: boolean;
};

export default function DogMascot({
  state = 'idle',
  small = false
}: DogMascotProps) {
  return (
    <div
      className={`dog dog-${state} ${small ? 'dog-small' : ''}`}
      role="img"
      aria-label={`TunePup mascot: ${state}`}
    >
      <svg viewBox="0 0 180 170" aria-hidden="true">
        <defs>
          <linearGradient id="pupFur" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#ffc16f" />
            <stop offset="1" stopColor="#e98b3d" />
          </linearGradient>
          <linearGradient id="pupPhones" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#44315f" />
            <stop offset="1" stopColor="#211b35" />
          </linearGradient>
        </defs>

        {/* Wagging tail */}
        <path
          className="mascot-tail"
          d="M42 124 Q13 142 27 157 Q45 166 59 143"
          fill="#f5c99d"
          stroke="#75483f"
          strokeWidth="5"
          strokeLinecap="round"
        />

        {/* Body */}
        <ellipse cx="91" cy="137" rx="43" ry="31"
          fill="url(#pupFur)" stroke="#75483f" strokeWidth="4" />
        <ellipse cx="92" cy="141" rx="23" ry="25" fill="#fff0d9" />

        {/* Paws */}
        <path className="mascot-paw"
          d="M59 143 Q45 139 42 151 Q42 162 57 161 L75 157"
          fill="#fff0d9" stroke="#75483f" strokeWidth="4"
          strokeLinecap="round" />

        <path className="mascot-paw mascot-paw-raised"
          d="M119 125 Q137 111 146 121 Q151 131 137 141 L119 145"
          fill="#fff0d9" stroke="#75483f" strokeWidth="4"
          strokeLinecap="round" />

        <path d="M133 126 l5 3 m-9 4 l5 3"
          stroke="#e98b91" strokeWidth="3" strokeLinecap="round" />

        {/* Ears */}
        <path className="mascot-ear mascot-ear-left"
          d="M49 61 Q17 17 28 13 Q59 9 70 56 Z"
          fill="url(#pupFur)" stroke="#75483f" strokeWidth="5" />

        <path d="M43 48 Q30 25 35 24 Q49 25 58 52"
          fill="#f5a1a5" />

        <path className="mascot-ear mascot-ear-right"
          d="M111 55 Q119 10 147 15 Q158 22 130 66 Z"
          fill="url(#pupFur)" stroke="#75483f" strokeWidth="5" />

        <path d="M125 49 Q133 28 145 27 Q146 37 132 55"
          fill="#f5a1a5" />

        {/* Face */}
        <g className="mascot-head">
          <path
            d="M42 70 Q43 35 90 34 Q139 34 140 78 Q143 121 91 127 Q39 122 42 70Z"
            fill="url(#pupFur)"
            stroke="#75483f"
            strokeWidth="5"
          />

          <path d="M79 43 Q90 35 101 43 Q107 58 99 74 Q91 84 82 74 Q74 59 79 43Z"
            fill="#fff0d9" />

          <ellipse cx="91" cy="91" rx="42" ry="30" fill="#fff0d9" />

          <ellipse cx="58" cy="94" rx="7" ry="5" fill="#f39da5" />
          <ellipse cx="124" cy="94" rx="7" ry="5" fill="#f39da5" />

          {state === 'found' ? (
            <>
              <path d="M62 75 Q69 67 76 75" fill="none"
                stroke="#38283d" strokeWidth="4" strokeLinecap="round" />
              <path d="M106 75 Q113 67 120 75" fill="none"
                stroke="#38283d" strokeWidth="4" strokeLinecap="round" />
            </>
          ) : state === 'dancing' ? (
            <>
              <path d="M62 76 Q69 69 76 76" fill="none"
                stroke="#38283d" strokeWidth="4" strokeLinecap="round" />
              <ellipse cx="112" cy="75" rx="4" ry="6" fill="#38283d" />
            </>
          ) : (
            <>
              <ellipse cx="69" cy="75" rx="4.5" ry="6" fill="#38283d" />
              <ellipse cx="113" cy="75" rx="4.5" ry="6" fill="#38283d" />
            </>
          )}

          <ellipse cx="91" cy="89" rx="8" ry="6" fill="#51363a" />

          {state === 'listening' || state === 'dancing' || state === 'found' ? (
            <>
              <path
                d="M91 95 Q79 109 69 97 Q75 117 91 112 Q108 117 114 97 Q103 109 91 95Z"
                fill="#5a303c"
              />
              <ellipse cx="92" cy="108" rx="8" ry="7" fill="#f27691" />
            </>
          ) : (
            <path
              d="M91 95 Q82 106 73 98 M91 95 Q100 106 109 98"
              fill="none"
              stroke="#75483f"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}
        </g>

        {/* Headphones */}
        <path d="M42 72 Q36 5 91 8 Q145 5 140 72"
          fill="none" stroke="#211b35" strokeWidth="11"
          strokeLinecap="round" />

        <path d="M43 65 Q42 12 91 14 Q138 12 139 65"
          fill="none" stroke="#7753a5" strokeWidth="3"
          strokeLinecap="round" />

        <g className="mascot-headphones">
          <rect x="29" y="61" width="24" height="45" rx="11"
            fill="url(#pupPhones)" stroke="#211b35" strokeWidth="4" />
          <rect x="127" y="61" width="24" height="45" rx="11"
            fill="url(#pupPhones)" stroke="#211b35" strokeWidth="4" />
          <rect x="33" y="69" width="16" height="29" rx="8" fill="#d96fa8" />
          <rect x="131" y="69" width="16" height="29" rx="8" fill="#d96fa8" />
          <path d="M38 86 q4 -8 8 0 q-4 8 -8 0 M136 86 q4 -8 8 0 q-4 8 -8 0"
            fill="none" stroke="#fff0ff" strokeWidth="2"
            strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
}
