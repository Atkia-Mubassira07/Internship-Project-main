export default function BrandLogo({ primaryColor = '#EA580C' }) {
  return (
    <div className="flex flex-col items-center select-none">
      <div className="flex items-center justify-center tracking-tight leading-none">
        <span
          className="text-[52px] font-black text-[#1F1917]"
          style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
        >
          B
        </span>

        <div
          className="relative mx-0.5 flex h-12 w-12 items-center justify-center rounded-full shadow-sm transition-colors duration-300"
          style={{ backgroundColor: primaryColor }}
        >
          <svg
            viewBox="0 0 48 48"
            className="h-9 w-9 text-white"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M31 15.5C31 12.8 28 11 24 11C19.8 11 17 13 17 16C17 19.2 20.2 20.6 24.4 21.8C28.8 23 32 24.6 32 28.5C32 32.2 28.6 34.5 23.8 34.5C19.2 34.5 16.5 32.3 16.5 29.2"
              stroke="white"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M14 14V21M12.5 14V17.5M15.5 14V17.5"
              stroke="white"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <ellipse cx="34" cy="29" rx="1.8" ry="2.6" fill="white" />
            <path
              d="M34 31.5V35"
              stroke="white"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <span
          className="text-[52px] font-black text-[#1F1917]"
          style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
        >
          S
        </span>
      </div>

      <span className="-mt-1 text-[19px] font-semibold tracking-wide text-[#1F1917]">
        Restaurant
      </span>
    </div>
  );
}