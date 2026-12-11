import './AppLoader.css';

export type AppLoaderTheme = 'light' | 'dark' | 'auto';

export interface AppLoaderProps {
  /** 'auto' follows the OS light/dark setting. Default: 'auto' */
  theme?: AppLoaderTheme;
  /** Status line under the logo. Pass '' to hide it. */
  message?: string;
  /** Cover the whole screen (boot screen). Default: true */
  fullScreen?: boolean;
  /** Logo width in px. Default: 420 */
  size?: number;
  className?: string;
}

// Logo geometry, traced from the AiQMate artwork (viewBox 185 77 740 545)
const BLUE = '403,83 191,204 191,452 403,573 403,451 298,391 298,265 403,205';
const CYAN = '420,127 628,246 628,494 420,613 420,491 522,433 522,307 420,249';
const TAIL = '641,398 721,444 721,536 641,490';

const LETTERS: Array<[string, number]> = [
  ['M', 652],
  ['A', 738],
  ['T', 812],
  ['E', 876],
];

export default function AppLoader({
  theme = 'auto',
  message = 'Loading AiQMate data…',
  fullScreen = true,
  size = 420,
  className = '',
}: AppLoaderProps) {
  const classes = ['aq-loader', `aq-${theme}`, fullScreen ? 'aq-full' : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} role="status" aria-live="polite" aria-label={message || 'Loading'}>
      <svg
        width={size}
        height={Math.round((size * 545) / 740)}
        viewBox="185 77 740 545"
        aria-hidden="true"
      >
        {/* 1. Outlines draw in */}
        <polygon className="aq-trace" points={BLUE} fill="none" stroke="var(--aq-blue-stroke)" strokeWidth={8} strokeLinejoin="round" />
        <polygon className="aq-trace" points={CYAN} fill="none" stroke="var(--aq-cyan)" strokeWidth={8} strokeLinejoin="round" />
        <polygon className="aq-trace" points={TAIL} fill="none" stroke="var(--aq-cyan)" strokeWidth={8} strokeLinejoin="round" />

        {/* 2. Shapes fill with colour */}
        <g className="aq-fill">
          <polygon points={BLUE} fill="var(--aq-blue)" />
          <polygon points={CYAN} fill="var(--aq-cyan)" />
          <polygon points={TAIL} fill="var(--aq-cyan)" />
        </g>

        {/* 3. AI scales in */}
        <text className="aq-ai" x={398} y={386} textAnchor="middle" fontFamily="Montserrat, sans-serif" fontWeight={700} fontSize={104}>
          AI
        </text>

        {/* 4. M A T E rise one by one */}
        <g fontFamily="Montserrat, sans-serif" fontWeight={300} fontSize={72}>
          {LETTERS.map(([letter, x], i) => (
            <text key={letter} className="aq-letter" x={x} y={389} style={{ animationDelay: `${i * 0.14}s` }}>
              {letter}
            </text>
          ))}
        </g>
      </svg>

      {message && <span className="aq-msg">{message}</span>}
    </div>
  );
}

/*
Usage

  // Boot screen, follows OS theme
  {isBooting && <AppLoader />}

  // Force a mode (e.g. from your app's theme context)
  <AppLoader theme={isDark ? 'dark' : 'light'} />

  // Inside a panel instead of full screen
  <AppLoader fullScreen={false} size={240} message="Loading procedures…" />
*/
