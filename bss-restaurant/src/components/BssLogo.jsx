export default function BssLogo({ theme }) {
  const isDark = Boolean(theme?.isDark);
  const letterColor = isDark ? '#FFFFFF' : '#1E1916';

  return (
    <div className="flex flex-col items-center select-none">
      {/* Serif B + Theme-Colored Circle with White Serif S + Serif S */}
      <div className="flex items-center justify-center gap-0.5">
        <span
          className="font-serif text-[52px] font-bold leading-none tracking-tight transition-colors duration-300"
          style={{ color: letterColor }}
        >
          B
        </span>

        <span
          className="mx-0.5 flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-full shadow-xs transition-colors duration-300"
          style={{ backgroundColor: theme.primary }}
        >
          <span className="font-serif text-[50px] font-extrabold leading-none text-white">
            S
          </span>
        </span>

        <span
          className="font-serif text-[52px] font-bold leading-none tracking-tight transition-colors duration-300"
          style={{ color: letterColor }}
        >
          S
        </span>
      </div>

      {/* Restaurant Subtitle */}
      <span
        className="mt-1 font-sans text-[21px] font-normal leading-tight tracking-wide transition-colors duration-300"
        style={{ color: letterColor }}
      >
        Restaurant
      </span>
    </div>
  );
}