import { Text, makeStyles, tokens } from "@fluentui/react-components";

const useStyles = makeStyles({
  root: { display: "inline-flex", alignItems: "center", gap: tokens.spacingHorizontalS },
  mate: { color: tokens.colorBrandForeground1 },
});

export function Logo({ size = 32, withWord = true }: { size?: number; withWord?: boolean }) {
  const s = useStyles();
  const h = Math.round((size * 545) / 740);
  return (
    <span className={s.root}>
      <svg width={size} height={h} viewBox="185 77 740 545" aria-hidden="true">
        <polygon points="403,83 191,204 191,452 403,573 403,451 298,391 298,265 403,205" fill="#2D7A8E" />
        <polygon points="420,127 628,246 628,494 420,613 420,491 522,433 522,307 420,249" fill="#47C9B8" />
        <polygon points="641,398 721,444 721,536 641,490" fill="#47C9B8" />
        <text x="398" y="386" textAnchor="middle" fontFamily="Montserrat, sans-serif" fontWeight="700" fontSize="104" fill="#6B7280">AI</text>
        <text x="652" y="389" fontFamily="Montserrat, sans-serif" fontWeight="300" fontSize="72" fill="#47C9B8">M</text>
        <text x="738" y="389" fontFamily="Montserrat, sans-serif" fontWeight="300" fontSize="72" fill="#47C9B8">A</text>
        <text x="812" y="389" fontFamily="Montserrat, sans-serif" fontWeight="300" fontSize="72" fill="#47C9B8">T</text>
        <text x="876" y="389" fontFamily="Montserrat, sans-serif" fontWeight="300" fontSize="72" fill="#47C9B8">E</text>
      </svg>
      {withWord && (
        <Text weight="semibold" size={500}>
          AiQ<span className={s.mate}>Mate</span>
        </Text>
      )}
    </span>
  );
}
