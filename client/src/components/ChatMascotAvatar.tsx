import { useEffect, useState } from 'react';
import DogMascot from './DogMascot';

type MascotType = 'dog' | 'cat';

function readSelectedMascot(): MascotType {
  try {
    const keys = ['tp-mascot', 'mascot', 'tunepup-mascot', 'tunetrace-mascot'];
    for (const key of keys) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const cleaned = raw.replace(/^"|"$/g, '').toLowerCase();
      if (cleaned === 'cat') return 'cat';
      if (cleaned === 'dog') return 'dog';
    }
  } catch {
    // Ignore storage access errors
  }
  return 'dog';
}

function CatMascotSvg({ listening }: { listening: boolean }) {
  return (
    <div
      className={`dog ${listening ? 'dog-listening' : 'dog-idle'} dog-small`}
      role="img"
      aria-label={`TuneTrace cat mascot${listening ? ': listening' : ''}`}
    >
      <svg viewBox="0 0 180 170" aria-hidden="true">
        <defs>
          <linearGradient id="ttCatFur" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#d8c4ff" />
            <stop offset="1" stopColor="#9c7de3" />
          </linearGradient>
          <linearGradient id="ttCatPhones" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#44315f" />
            <stop offset="1" stopColor="#211b35" />
          </linearGradient>
        </defs>

        {/* Curled cat tail */}
        <path
          className="mascot-tail"
          d="M44 134 Q16 128 22 108 Q29 94 42 106"
          fill="none"
          stroke="#4c356e"
          strokeWidth="10"
          strokeLinecap="round"
        />

        {/* Body */}
        <ellipse
          cx="91"
          cy="137"
          rx="40"
          ry="30"
          fill="url(#ttCatFur)"
          stroke="#4c356e"
          strokeWidth="4"
        />
        <ellipse cx="91" cy="141" rx="22" ry="23" fill="#f7f2ff" />

        {/* Cat pointed ears */}
        <path
          className="mascot-ear mascot-ear-left"
          d="M47 64 L36 16 L76 46 Z"
          fill="url(#ttCatFur)"
          stroke="#4c356e"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path d="M49 54 L43 27 L67 45 Z" fill="#f49ac1" />

        <path
          className="mascot-ear mascot-ear-right"
          d="M135 64 L146 16 L106 46 Z"
          fill="url(#ttCatFur)"
          stroke="#4c356e"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path d="M133 54 L139 27 L115 45 Z" fill="#f49ac1" />

        {/* Face */}
        <g className="mascot-head">
          <ellipse
            cx="91"
            cy="83"
            rx="47"
            ry="43"
            fill="url(#ttCatFur)"
            stroke="#4c356e"
            strokeWidth="5"
          />
          <ellipse cx="91" cy="94" rx="34" ry="25" fill="#f7f2ff" />

          {/* Cheek blush */}
          <ellipse cx="59" cy="92" rx="6.5" ry="4.5" fill="#f49ac1" />
          <ellipse cx="123" cy="92" rx="6.5" ry="4.5" fill="#f49ac1" />

          {/* Whiskers */}
          <path
            d="M42 86 L58 89 M40 96 L58 95 M140 86 L124 89 M142 96 L124 95"
            stroke="#4c356e"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Eyes */}
          <ellipse cx="70" cy="75" rx="4.8" ry="6.5" fill="#2c1d42" />
          <ellipse cx="112" cy="75" rx="4.8" ry="6.5" fill="#2c1d42" />
          <circle cx="68.5" cy="73" r="1.6" fill="#ffffff" />
          <circle cx="110.5" cy="73" r="1.6" fill="#ffffff" />

          {/* Nose & mouth */}
          <polygon points="86,87 96,87 91,93" fill="#f27691" />
          <path
            d="M91 93 Q83 103 76 96 M91 93 Q99 103 106 96"
            fill="none"
            stroke="#4c356e"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>

        {/* Headphones */}
        <path
          d="M42 74 Q36 8 91 10 Q145 8 140 74"
          fill="none"
          stroke="#211b35"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M43 67 Q42 15 91 16 Q138 15 139 67"
          fill="none"
          stroke="#7753a5"
          strokeWidth="3"
          strokeLinecap="round"
        />

        <g className="mascot-headphones">
          <rect
            x="28"
            y="62"
            width="23"
            height="43"
            rx="11"
            fill="url(#ttCatPhones)"
            stroke="#211b35"
            strokeWidth="4"
          />
          <rect
            x="129"
            y="62"
            width="23"
            height="43"
            rx="11"
            fill="url(#ttCatPhones)"
            stroke="#211b35"
            strokeWidth="4"
          />
          <rect x="32" y="70" width="15" height="27" rx="7.5" fill="#d96fa8" />
          <rect x="133" y="70" width="15" height="27" rx="7.5" fill="#d96fa8" />
        </g>
      </svg>
    </div>
  );
}

export default function ChatMascotAvatar({
  size = 36,
  listening = false
}: {
  size?: number;
  listening?: boolean;
}) {
  const [mascot, setMascot] = useState<MascotType>(() => readSelectedMascot());

  useEffect(() => {
    const sync = () => setMascot(readSelectedMascot());
    window.addEventListener('storage', sync);
    window.addEventListener('tunepup:mascot-change', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('tunepup:mascot-change', sync);
    };
  }, []);

  return (
    <span
      className={`tt-mascot-wrap ${listening ? 'tt-chat-mascot-listening' : ''}`}
      style={{ width: size, height: size }}
    >
      {mascot === 'cat' ? (
        <CatMascotSvg listening={listening} />
      ) : (
        <DogMascot small state={listening ? 'listening' : 'idle'} />
      )}
    </span>
  );
}
