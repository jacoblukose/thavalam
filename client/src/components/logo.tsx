export function Logo({ className = "size-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Graceful arched garage door frame */}
      <path
        d="M5 23V12.5C5 7.80558 8.80558 4 13.5 4H14.5C19.1944 4 23 7.80558 23 12.5V23"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Clean baseline */}
      <path
        d="M3.5 23H24.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Playful arched tachometer / bay inside */}
      <path
        d="M9.5 18.5C9.5 15.7386 11.5147 13.5 14 13.5C16.4853 13.5 18.5 15.7386 18.5 18.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Needle accent pointing up-right */}
      <path
        d="M14 18.5L16.8 14.8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="14" cy="18.5" r="1.4" fill="currentColor" />
    </svg>
  );
}
