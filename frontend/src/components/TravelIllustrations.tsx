/** Bespoke 2D flat-vector travel illustrations for Saarthi. */

export function EmptyTripsIllustration({ className = "mx-auto h-36 w-52" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Sky soft circle */}
      <circle cx="120" cy="82" r="64" fill="#EFF6FF" className="dark:fill-slate-800" />
      {/* Sun */}
      <circle cx="168" cy="46" r="14" fill="#FDE68A" />
      <circle cx="168" cy="46" r="9" fill="#FBBF24" />
      {/* Drifting clouds */}
      <g className="animate-drift-slow">
        <rect x="46" y="40" width="38" height="12" rx="6" fill="#FFFFFF" className="dark:fill-slate-700" />
        <circle cx="62" cy="40" r="9" fill="#FFFFFF" className="dark:fill-slate-700" />
      </g>
      <g className="animate-drift-slow" style={{ animationDelay: "1.5s" }}>
        <rect x="148" y="64" width="30" height="9" rx="4.5" fill="#FFFFFF" fillOpacity="0.9" className="dark:fill-slate-700" />
      </g>
      {/* Rolling hills */}
      <path d="M24 128 C58 84, 92 88, 126 112 C156 132, 186 96, 216 128 Z" fill="#BFDBFE" className="dark:fill-slate-700" />
      <path d="M18 134 C66 96, 122 104, 166 122 C192 132, 206 118, 224 134 Z" fill="#93C5FD" className="dark:fill-slate-600" />
      {/* Winding road */}
      <path
        d="M52 134 C76 112, 114 118, 134 100 C150 86, 168 92, 180 78"
        stroke="#FFFFFF"
        strokeWidth="7"
        strokeLinecap="round"
        className="dark:stroke-slate-300"
      />
      <path
        d="M52 134 C76 112, 114 118, 134 100 C150 86, 168 92, 180 78"
        stroke="#1D6BF3"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="animate-route-dash"
      />
      {/* Folded travel map */}
      <g className="animate-gentle-float">
        <path d="M74 96 L94 90 L94 124 L74 130 Z" fill="#22C55E" />
        <path d="M94 90 L114 96 L114 130 L94 124 Z" fill="#3B82F6" />
        <path d="M114 96 L134 90 L134 124 L114 130 Z" fill="#0EA5E9" />
        <path d="M82 118 C92 106, 108 112, 124 101" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      </g>
      {/* Floating destination pin */}
      <g className="animate-gentle-float" style={{ animationDelay: "0.8s" }}>
        <path
          d="M180 50 C172 50 166 56 166 64 C166 74 180 86 180 86 C180 86 194 74 194 64 C194 56 188 50 180 50 Z"
          fill="#E11D48"
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
        <circle cx="180" cy="64" r="4.5" fill="#FFFFFF" />
      </g>
      {/* Ground line */}
      <rect x="20" y="132" width="200" height="4" rx="2" fill="#CBD5E1" className="dark:fill-slate-700" />
    </svg>
  );
}

export function PlannerScenicStrip({ className = "h-16 w-44" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 76"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="186" cy="20" r="10" fill="#FDE68A" />
      <g className="animate-drift-slow">
        <rect x="118" y="12" width="32" height="9" rx="4.5" fill="#DBEAFE" className="dark:fill-slate-700" />
      </g>
      <path d="M8 68 C42 30, 82 36, 112 56 C140 72, 178 36, 212 68 Z" fill="#DBEAFE" className="dark:fill-slate-800" />
      <path d="M4 70 C50 42, 110 48, 162 62 C188 68, 204 56, 218 70 Z" fill="#93C5FD" fillOpacity="0.65" className="dark:fill-slate-700" />
      <path
        d="M20 62 C68 24, 128 66, 184 34"
        stroke="#1D6BF3"
        strokeWidth="2.6"
        strokeLinecap="round"
        className="animate-route-dash"
      />
      <circle cx="20" cy="62" r="5" fill="#059669" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="184" cy="34" r="5.5" fill="#E11D48" stroke="#FFFFFF" strokeWidth="2" />
    </svg>
  );
}

export function CompassBadgeIllustration({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} animate-gentle-float`}
      aria-hidden="true"
    >
      <path d="M6 19L17 14V35L6 40V19Z" fill="#22C55E" />
      <path d="M17 14L31 19V40L17 35V14Z" fill="#3B82F6" />
      <path d="M31 19L42 14V35L31 40V19Z" fill="#0EA5E9" />
      <path
        d="M12 34C17 26 24 31 30 24C34 20 37 19 39 18"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        className="animate-route-dash"
      />
      <path
        d="M24 5C19 5 15 9 15 14C15 21 24 29 24 29C24 29 33 21 33 14C33 9 29 5 24 5Z"
        fill="#EF4444"
        stroke="#FFFFFF"
        strokeWidth="1.8"
      />
      <circle cx="24" cy="14" r="3.4" fill="#FFFFFF" />
    </svg>
  );
}
