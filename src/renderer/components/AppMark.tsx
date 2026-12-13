// ServiceFlow's mark: a gold music note beside lines of text (songs and verses) on a dark
// tile. This is the 24 px drawing of the app icon (scripts/build-icon.py, which also writes
// build/icon.ico), in pixel units so its 2 px strokes stay crisp at this size. Its colours
// are fixed rather than themed: it is the app's identity and matches the taskbar icon.
export default function AppMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      className="app-mark"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="1.5" y="1.5" width="21" height="21" rx="4.9" fill="#2c2823" stroke="#4d4439" strokeWidth="1" />
      <path d="M5 8 L11 8 M5 12 L11 12 M5 16 L9 16" stroke="#8d8272" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 5.5 L16 16" stroke="#d09650" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M16 5.5 C17.5 7 19.5 7.5 19.5 10.5"
        fill="none"
        stroke="#d09650"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <ellipse cx="13.9" cy="16.6" rx="3.2" ry="2.5" fill="#d09650" transform="rotate(-20 13.9 16.6)" />
    </svg>
  );
}
