import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { THEMES } from '../data/loginConfig';

export default function ThemeSelector({ currentTheme, onSelectTheme }) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={dropdownRef} className="relative z-40 inline-block text-left">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-[5px] border px-3.5 py-1.5 text-xs font-medium shadow-2xs transition-colors duration-200 cursor-pointer"
        style={{
          backgroundColor: isDark ? '#1E2538' : '#FFFFFF',
          borderColor: theme.primary,
          color: theme.primary,
        }}
      >
        <span>{theme.name}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-1.5 w-32 origin-top-right overflow-hidden rounded-lg border py-1 shadow-lg ${
            isDark
              ? 'border-[#333C56] bg-[#1E2538]'
              : 'border-stone-200 bg-white'
          }`}
        >
          {Object.keys(THEMES).map((themeKey) => {
            const item = THEMES[themeKey];
            const isSelected = themeKey === currentTheme;
            return (
              <button
                key={themeKey}
                type="button"
                onClick={() => {
                  onSelectTheme(themeKey);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                  isDark
                    ? 'text-slate-200 hover:bg-[#293046]'
                    : 'text-stone-700 hover:bg-stone-50'
                }`}
                style={
                  isSelected
                    ? {
                        color: item.primary,
                        backgroundColor: isDark ? '#293046' : item.panelBg,
                      }
                    : undefined
                }
              >
                <span>{item.name}</span>
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: item.primary }}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}