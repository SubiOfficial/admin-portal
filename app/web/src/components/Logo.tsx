export function Logo({ size = 32 }: { size?: number; withWord?: boolean }) {
  const h = Math.round((size * 560) / 770);
  return (
    <span style={{ display: "inline-flex", alignItems: "center" }}>
      <svg width={size} height={h} viewBox="120 60 770 500" aria-hidden="true">
        <polygon points="347,13 135,135 135,383 347,505 347,381 242,321 242,197 347,137" fill="#5BB517" />
        <polygon points="365,58 572,178 572,425 365,545 365,421 466,363 466,239 365,181" fill="#00D4D4" />
        <polygon points="585,330 665,376 665,467 585,421" fill="#00D4D4" />
        <circle cx="350" cy="243" r="15" fill="#0c1a1d" />
        <path d="M332 268h31v47q0 6 7 7v5h-44v-5q7-1 7-7v-37q0-4-5-5z" fill="#0c1a1d" />
        <text x="597" y="320" fontFamily="Montserrat,'Segoe UI',sans-serif" fontWeight="300" fontSize="74" fill="#00D4D4">M</text>
        <text x="683" y="320" fontFamily="Montserrat,'Segoe UI',sans-serif" fontWeight="300" fontSize="74" fill="#00D4D4">A</text>
        <text x="748" y="320" fontFamily="Montserrat,'Segoe UI',sans-serif" fontWeight="300" fontSize="74" fill="#00D4D4">T</text>
        <text x="815" y="320" fontFamily="Montserrat,'Segoe UI',sans-serif" fontWeight="300" fontSize="74" fill="#00D4D4">E</text>
      </svg>
    </span>
  );
}
