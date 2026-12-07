import { useTheme } from "../contexts/ThemeContext";

function ThemeToggle({ className = "", showLabel = true }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={`inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white/80 hover:bg-slate-100 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:hover:bg-white/20 dark:text-white px-3 py-2 text-xs font-medium transition cursor-pointer ${className}`}
    >
      {isDark ? (
        <>
          <svg
            className="h-3.5 w-3.5 text-amber-300"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </svg>
          {showLabel && <span>Light</span>}
        </>
      ) : (
        <>
          <svg
            className="h-3.5 w-3.5 text-indigo-600"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
          </svg>
          {showLabel && <span>Dark</span>}
        </>
      )}
    </button>
  );
}

export default ThemeToggle;
