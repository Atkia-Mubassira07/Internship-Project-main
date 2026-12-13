import { useState, useEffect, useCallback } from 'react';
import { CAROUSEL_SLIDES, THEMES } from '../data/loginConfig';
import SlideIllustrations from './SlideIllustrations';

export default function FeatureCarousel({ currentTheme }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [touchStartX, setTouchStartX] = useState(null);

  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const currentSlide = CAROUSEL_SLIDES[activeIndex];

  const goToNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % CAROUSEL_SLIDES.length);
  }, []);

  const goToPrev = useCallback(() => {
    setActiveIndex(
      (prev) => (prev - 1 + CAROUSEL_SLIDES.length) % CAROUSEL_SLIDES.length
    );
  }, []);

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      goToNext();
    }, 3500);
    return () => clearInterval(timer);
  }, [activeIndex, isPaused, goToNext]);

  const handleTouchStart = (e) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e) => {
    if (touchStartX === null) return;
    const diff = touchStartX - e.changedTouches[0].clientX;
    if (diff > 45) goToNext();
    if (diff < -45) goToPrev();
    setTouchStartX(null);
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative flex min-h-[520px] lg:min-h-screen w-full flex-col justify-between px-6 py-6 sm:px-12 transition-colors duration-500"
      style={{ backgroundColor: theme.panelBg }}
    >
      {/* Top Spacer to Balance Bottom Pagination Bar */}
      <div className="h-9" />

      {/* Center Animated Slide Content */}
      <div
        key={`${currentSlide.id}-${currentTheme}`}
        className="animate-slide-fade my-auto flex flex-col items-center text-center max-w-[560px] mx-auto py-6"
      >
        {currentSlide.image ? (
          <img
            src={currentSlide.image}
            alt="Fried food with rice and vegetables served on a plate"
            className="animate-dish-rotate mb-8 max-h-[70vh] w-full max-w-[560px] object-contain"
          />
        ) : (
          <div className="mb-8 flex items-center justify-center">
            <SlideIllustrations
              type={currentSlide.type}
              primaryColor={theme.primary}
            />
          </div>
        )}

        {currentSlide.title && (
          <h2
            className="text-2xl sm:text-[28px] font-bold tracking-tight leading-snug transition-colors duration-300"
            style={{ color: theme.isDark ? '#F8FAFC' : theme.primary }}
          >
            {currentSlide.title}
          </h2>
        )}

        {currentSlide.subtitle && (
          <p
            className="mt-3 max-w-md text-sm sm:text-[15px] leading-relaxed transition-colors duration-300"
            style={{
              color: theme.isDark ? '#CBD5E1' : theme.primaryHover,
            }}
          >
            {currentSlide.subtitle}
          </p>
        )}
      </div>

      {/* Bottom Pill Pagination Bar */}
      <div className="flex justify-center pb-2">
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="inline-flex items-center gap-3 rounded-full px-4 py-2.5 shadow-xs backdrop-blur-xs"
          style={{ backgroundColor: theme.pillBg }}
        >
          <button
            type="button"
            onClick={goToPrev}
            aria-label="Previous slide"
            className="p-1 transition-transform hover:scale-125 active:scale-95 cursor-pointer"
          >
            <svg width="8" height="10" viewBox="0 0 8 10" fill="none">
              <path d="M7 1L1 5L7 9V1Z" fill={theme.primary} />
            </svg>
          </button>

          <div className="flex items-center gap-2">
            {CAROUSEL_SLIDES.map((slide, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  aria-label={`Go to slide ${index + 1}`}
                  className="h-1.5 rounded-full transition-all duration-300 cursor-pointer"
                  style={{
                    width: isActive ? '24px' : '8px',
                    backgroundColor: isActive ? theme.primary : '#A8A29E',
                  }}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={goToNext}
            aria-label="Next slide"
            className="p-1 transition-transform hover:scale-125 active:scale-95 cursor-pointer"
          >
            <svg width="8" height="10" viewBox="0 0 8 10" fill="none">
              <path d="M1 1L7 5L1 9V1Z" fill={theme.primary} />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}