import { useState } from 'react';

export function AkrmnaLogo({ size = 36 }: { size?: number }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center shrink-0"
        aria-label="Akrmna Crest"
      >
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <circle cx="32" cy="32" r="28" fill="none" stroke="#b8924a" strokeWidth="2.5" />
          <path d="M32 10 L48 50 L32 41 L16 50 Z" fill="#b8924a" />
          <circle cx="32" cy="27" r="3.5" fill="#ffffff" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src="https://i.imgur.com/6qNhvbO.png"
      alt="Akrmna Emblem"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={{ width: size, height: size }}
      className="object-contain shrink-0 select-none"
    />
  );
}
