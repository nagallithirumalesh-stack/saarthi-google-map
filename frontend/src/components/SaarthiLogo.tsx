import Link from "next/link";

interface SaarthiLogoProps {
  size?: "sm" | "md" | "lg";
  href?: string;
}

export function SaarthiLogo({ size = "md", href = "/" }: SaarthiLogoProps) {
  const iconSize = size === "sm" ? 28 : size === "lg" ? 40 : 34;
  const textSize =
    size === "sm" ? "text-lg" : size === "lg" ? "text-2xl" : "text-xl";

  const content = (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-sm"
      >
        {/* Folded Map */}
        <path d="M4 16L13.5 12V31L4 35V16Z" fill="#22C55E" />
        <path d="M13.5 12L26.5 16V35L13.5 31V12Z" fill="#3B82F6" />
        <path d="M26.5 16L36 12V31L26.5 35V16Z" fill="#0EA5E9" />
        {/* Road curve across map */}
        <path
          d="M9 30C12 24 19 27 24 22C27 19 31 18 33 17"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Red Map Pin */}
        <path
          d="M20 3C15.58 3 12 6.58 12 11C12 17 20 25 20 25C20 25 28 17 28 11C28 6.58 24.42 3 20 3Z"
          fill="#EF4444"
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
        <circle cx="20" cy="11" r="3.4" fill="#FFFFFF" />
      </svg>
      <span className={`${textSize} font-extrabold tracking-tight leading-none`}>
        <span className="text-slate-900 dark:text-white">Saar</span>
        <span className="text-brand-600">thi</span>
      </span>
    </span>
  );

  if (!href) return content;
  return <Link href={href}>{content}</Link>;
}
