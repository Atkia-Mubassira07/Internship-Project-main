import { Check, Pencil, Eye, Lock, Menu, Utensils } from 'lucide-react';

export default function SlideIllustrations({ type, primaryColor }) {
  switch (type) {
    case 'table':
      return (
        <div className="relative flex h-[340px] w-[340px] sm:h-[400px] sm:w-[400px] items-center justify-center select-none">
          {[
            '-top-3 left-14 -rotate-35',
            'top-12 -right-4 rotate-55',
            '-bottom-3 right-14 rotate-145',
            'bottom-12 -left-4 -rotate-125',
          ].map((pos, idx) => (
            <div
              key={idx}
              className={`absolute ${pos} h-20 w-24 rounded-t-3xl border-4 border-[#78350F] bg-[#92400E] shadow-md`}
            >
              <div className="mx-auto mt-3 h-12 w-16 rounded-xl bg-[#F5F5F4]" />
            </div>
          ))}

          <div className="relative h-[285px] w-[285px] sm:h-[330px] sm:w-[330px] rounded-full border-8 border-[#92400E] bg-gradient-to-br from-[#D97706] via-[#B45309] to-[#78350F] p-5 shadow-2xl">
            <div className="absolute inset-3 rounded-full border border-amber-950/20" />
            <div className="absolute inset-10 rounded-full border border-amber-950/15" />

            <div className="absolute top-3 left-1/2 -translate-x-1/2 h-9 w-6 rounded-xs bg-[#E7E5E4] shadow-xs" />
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 h-9 w-6 rounded-xs bg-[#E7E5E4] shadow-xs" />
            <div className="absolute left-3 top-1/2 -translate-y-1/2 h-6 w-9 rounded-xs bg-[#E7E5E4] shadow-xs" />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 h-6 w-9 rounded-xs bg-[#E7E5E4] shadow-xs" />

            <div className="absolute top-5 left-1/3 -translate-x-1/2 flex h-14 w-14 items-center justify-center rounded-full border-2 border-stone-200 bg-[#FAFAF9] shadow-md">
              <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-amber-600 via-yellow-400 to-emerald-600" />
            </div>

            <div className="absolute top-12 right-5 flex h-16 w-16 items-center justify-center rounded-full border-2 border-stone-200 bg-[#FAFAF9] shadow-md">
              <div className="grid grid-cols-2 gap-1">
                <span className="h-3.5 w-3.5 rounded-full bg-amber-700" />
                <span className="h-3.5 w-3.5 rounded-full bg-emerald-600" />
                <span className="h-3.5 w-3.5 rounded-full bg-amber-500" />
                <span className="h-3.5 w-3.5 rounded-full bg-red-500" />
              </div>
            </div>

            <div className="animate-float absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex h-24 w-24 items-center justify-center rounded-full border-4 border-stone-100 bg-white shadow-xl">
              <div className="flex flex-col gap-1.5 -rotate-25">
                <span className="h-2.5 w-14 rounded-full bg-amber-800" />
                <span className="h-2.5 w-16 rounded-full bg-orange-600" />
                <span className="h-2.5 w-14 rounded-full bg-amber-700" />
                <span className="h-2.5 w-12 rounded-full bg-emerald-600" />
              </div>
            </div>

            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex h-16 w-16 items-center justify-center rounded-full border-4 border-amber-300 bg-amber-200 shadow-md">
              <div className="relative h-12 w-12 rounded-full bg-red-500/80">
                <span className="absolute top-2 left-2 h-2.5 w-2.5 rounded-full bg-red-700" />
                <span className="absolute bottom-2 right-2 h-2.5 w-2.5 rounded-full bg-red-700" />
                <span className="absolute top-3 right-3 h-2 w-2 rounded-full bg-emerald-600" />
                <span className="absolute bottom-3 left-3 h-2 w-2 rounded-full bg-yellow-300" />
              </div>
            </div>

            <div className="absolute top-14 left-4 flex h-15 w-15 items-center justify-center rounded-full border-2 border-stone-200 bg-white shadow-md">
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-emerald-500 via-orange-400 to-red-500" />
            </div>

            <div className="absolute bottom-10 left-7 flex h-14 w-14 items-center justify-center rounded-full border-2 border-stone-200 bg-white shadow-md">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100">
                <div className="h-3 w-3 rounded-full bg-orange-500" />
              </div>
            </div>

            <div className="absolute bottom-10 right-6 flex h-15 w-15 items-center justify-center rounded-full border-2 border-stone-200 bg-white shadow-md">
              <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-red-700 via-orange-500 to-amber-300" />
            </div>

            <div className="absolute top-1/3 left-1/2 -translate-x-5 h-5 w-5 rounded-full bg-orange-400 ring-2 ring-white/80 shadow-xs" />
            <div className="absolute top-1/3 left-1/2 translate-x-3 h-5 w-5 rounded-full bg-lime-400 ring-2 ring-white/80 shadow-xs" />
            <div className="absolute top-1/2 left-1/3 -translate-x-2 h-5 w-5 rounded-full bg-rose-500 ring-2 ring-white/80 shadow-xs" />
          </div>
        </div>
      );

    case 'dashboard':
      return (
        <div className="animate-float relative mx-auto w-[280px] sm:w-[310px]">
          <div className="overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-xl">
            <div
              className="flex items-center gap-1.5 px-3.5 py-2.5 transition-colors duration-300"
              style={{ backgroundColor: primaryColor }}
            >
              <span className="h-2 w-2 rounded-full bg-white/90" />
              <span className="h-2 w-2 rounded-full bg-white/90" />
              <span className="h-2 w-2 rounded-full bg-white/90" />
            </div>

            <div className="p-4 space-y-3.5">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="h-11 rounded-md bg-stone-200/80" />
                <div
                  className="h-11 rounded-md transition-colors duration-300"
                  style={{ backgroundColor: primaryColor }}
                />
                <div className="h-11 rounded-md bg-stone-200/80" />
              </div>

              <div className="grid grid-cols-5 gap-3 items-center pt-1">
                <div className="col-span-3 space-y-2">
                  <div className="h-2 w-full rounded-full bg-stone-200" />
                  <div className="h-2 w-5/6 rounded-full bg-stone-200" />
                  <div className="h-2 w-4/6 rounded-full bg-stone-200" />
                  <div className="h-2 w-3/4 rounded-full bg-stone-200" />
                </div>
                <div
                  className="col-span-2 h-16 rounded-md transition-colors duration-300"
                  style={{ backgroundColor: primaryColor }}
                />
              </div>
            </div>
          </div>

          {['-top-4 right-5', 'bottom-7 -left-4', '-bottom-4 right-10'].map(
            (position, i) => (
              <div
                key={i}
                className={`absolute ${position} flex h-9 w-9 items-center justify-center rounded-full border border-stone-100 bg-white shadow-md`}
              >
                <Menu className="h-4 w-4" style={{ color: primaryColor }} />
              </div>
            )
          )}
        </div>
      );

    case 'stacked-cards':
      return (
        <div className="animate-float relative mx-auto h-[195px] w-[285px] sm:w-[310px]">
          <div className="absolute top-0 left-5 w-44 rounded-lg border border-stone-200/80 bg-white p-3.5 shadow-md">
            <div className="space-y-2">
              <div className="h-2 w-24 rounded-full bg-stone-200" />
              <div className="h-2 w-32 rounded-full bg-stone-200" />
              <div className="h-2 w-20 rounded-full bg-stone-200" />
            </div>
            <span
              className="absolute -top-2.5 -right-2.5 flex h-6 w-6 items-center justify-center rounded-full text-white shadow-sm"
              style={{ backgroundColor: primaryColor }}
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </span>
          </div>

          <div className="absolute top-9 left-2 w-48 rounded-lg border border-stone-200/80 bg-white p-4 shadow-lg">
            <div className="space-y-2">
              <div className="h-2 w-28 rounded-full bg-stone-200" />
              <div className="h-2 w-36 rounded-full bg-stone-200" />
              <div className="h-2 w-24 rounded-full bg-stone-200" />
            </div>
            <span
              className="absolute -top-2.5 -right-2.5 flex h-6 w-6 items-center justify-center rounded-full text-white shadow-sm"
              style={{ backgroundColor: primaryColor }}
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </span>
          </div>

          <div className="absolute top-20 right-2 w-56 rounded-lg border border-stone-200/80 bg-white p-4 shadow-xl">
            <div className="space-y-2.5">
              <div className="h-2 w-32 rounded-full bg-stone-200" />
              <div className="h-2 w-44 rounded-full bg-stone-200" />
              <div className="h-2 w-36 rounded-full bg-stone-200" />
            </div>
            <span
              className="absolute -top-3 -left-3 flex h-7 w-7 items-center justify-center rounded-full text-white shadow-md"
              style={{ backgroundColor: primaryColor }}
            >
              <Check className="h-4 w-4 stroke-[3]" />
            </span>
          </div>
        </div>
      );

    case 'task-validated':
      return (
        <div className="animate-float relative mx-auto w-[210px] sm:w-[230px]">
          <div className="rounded-xl border border-stone-200/80 bg-white p-6 shadow-xl">
            <div
              className="mb-4 h-2 w-14 rounded-full transition-colors duration-300"
              style={{ backgroundColor: primaryColor }}
            />
            <div className="space-y-3">
              <div className="h-2 w-full rounded-full bg-stone-200" />
              <div className="h-2 w-11/12 rounded-full bg-stone-200" />
              <div className="h-2 w-4/5 rounded-full bg-stone-200" />
              <div className="h-2 w-full rounded-full bg-stone-200" />
            </div>
          </div>

          <div
            className="absolute top-9 -left-6 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg transition-colors duration-300"
            style={{ backgroundColor: primaryColor }}
          >
            <Check className="h-7 w-7 stroke-[3]" />
          </div>
        </div>
      );

    case 'access-control':
      return (
        <div className="animate-float mx-auto w-[290px] sm:w-[320px] overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-xl">
          <div className="flex items-center gap-1.5 border-b border-stone-100 bg-stone-100/80 px-3.5 py-2">
            <span className="h-2 w-2 rounded-full bg-stone-400" />
            <span className="h-2 w-2 rounded-full bg-stone-400" />
            <span className="h-2 w-2 rounded-full bg-stone-400" />
          </div>

          <div className="divide-y divide-stone-100 px-4 py-2">
            <div className="flex items-center justify-between py-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  <div className="h-3 w-3 rounded-full bg-white" />
                </div>
                <div className="space-y-1.5">
                  <div className="h-2 w-16 rounded-full bg-stone-300" />
                  <div className="h-1.5 w-24 rounded-full bg-stone-200" />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {[Pencil, Eye, Lock].map((Icon, idx) => (
                  <span
                    key={idx}
                    className="flex h-6 w-6 items-center justify-center rounded text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                ))}
              </div>
            </div>

            {[1, 2].map((row) => (
              <div key={row} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-200">
                    <div className="h-3 w-3 rounded-full bg-white" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-2 w-16 rounded-full bg-stone-200" />
                    <div className="h-1.5 w-24 rounded-full bg-stone-200" />
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {[Pencil, Eye, Lock].map((Icon, idx) => (
                    <span
                      key={idx}
                      className="flex h-6 w-6 items-center justify-center rounded bg-stone-200 text-stone-500"
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case 'analytics':
      return (
        <div className="animate-float mx-auto w-[290px] sm:w-[320px] rounded-xl border border-stone-200/80 bg-white p-5 shadow-xl">
          <div className="grid grid-cols-12 gap-4 items-center">
            <div className="col-span-5 space-y-4 border-r border-stone-200 pr-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 rounded-xs"
                      style={{ backgroundColor: primaryColor }}
                    />
                    <span className="h-2 w-12 rounded-full bg-amber-300" />
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-stone-200" />
                </div>
              ))}
            </div>

            <div className="col-span-7 relative pt-2">
              <svg viewBox="0 0 140 40" className="w-full h-9 overflow-visible">
                <polyline
                  fill="none"
                  stroke="#57534E"
                  strokeWidth="1.8"
                  points="12,28 36,12 64,22 92,6 122,14"
                />
                {[
                  [12, 28],
                  [36, 12],
                  [64, 22],
                  [92, 6],
                  [122, 14],
                ].map(([cx, cy], idx) => (
                  <circle key={idx} cx={cx} cy={cy} r="3" fill="#44403C" />
                ))}
              </svg>

              <div className="mt-2 flex h-20 items-end justify-between gap-2 border-b border-l border-stone-300 px-2 pt-2">
                {[42, 72, 36, 85, 52].map((height, idx) => (
                  <div
                    key={idx}
                    className="w-3.5 rounded-t-xs transition-all duration-500"
                    style={{
                      height: `${height}%`,
                      backgroundColor: primaryColor,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      );

    default:
      return (
        <div className="animate-float mx-auto w-[280px] sm:w-[305px] rounded-xl border border-stone-200/80 bg-white p-5 shadow-xl">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white"
                style={{ backgroundColor: primaryColor }}
              >
                <Utensils className="h-4 w-4" />
              </span>
              <div>
                <div className="h-2.5 w-24 rounded-full bg-stone-700" />
                <div className="mt-1.5 h-2 w-16 rounded-full bg-stone-300" />
              </div>
            </div>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
              style={{ backgroundColor: primaryColor }}
            >
              LIVE
            </span>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {[
              'Table 04 • Preparing',
              'Table 09 • Ready',
              'Table 12 • Served',
            ].map((label, i) => (
              <div
                key={label}
                className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-xs font-medium text-stone-600"
              >
                <span>{label}</span>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: i === 1 ? '#10B981' : primaryColor,
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      );
  }
}