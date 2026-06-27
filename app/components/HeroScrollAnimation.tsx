"use client";

import { useEffect, useRef, useState } from "react";

const TOTAL_FRAMES = 38;
const IMAGE_PATH = "/sequential-images/ezgif-frame-";

function getFrameSrc(index: number): string {
  const padded = String(index).padStart(3, "0");
  return `${IMAGE_PATH}${padded}.jpg`;
}

export default function HeroScrollAnimation() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const [loadedCount, setLoadedCount] = useState(0);
  const [allLoaded, setAllLoaded] = useState(false);
  const frameIndexRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  // Preload all images
  useEffect(() => {
    const images: HTMLImageElement[] = [];
    let loaded = 0;

    for (let i = 1; i <= TOTAL_FRAMES; i++) {
      const img = new Image();
      img.src = getFrameSrc(i);
      img.onload = () => {
        loaded++;
        setLoadedCount(loaded);
        if (loaded === TOTAL_FRAMES) {
          setAllLoaded(true);
        }
      };
      images.push(img);
    }

    imagesRef.current = images;
  }, []);

  // Draw frame on canvas
  useEffect(() => {
    if (!allLoaded) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const drawFrame = (index: number) => {
      const img = imagesRef.current[index];
      if (!img) return;

      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      ctx.drawImage(img, 0, 0);
    };

    // Draw first frame
    drawFrame(0);

    const handleScroll = () => {
      if (rafRef.current) return;

      rafRef.current = requestAnimationFrame(() => {
        const container = containerRef.current;
        if (!container) {
          rafRef.current = null;
          return;
        }

        const rect = container.getBoundingClientRect();
        const scrollableHeight = container.offsetHeight - window.innerHeight;
        const scrollProgress = Math.min(
          Math.max(-rect.top / scrollableHeight, 0),
          1
        );

        const frameIndex = Math.min(
          Math.floor(scrollProgress * TOTAL_FRAMES),
          TOTAL_FRAMES - 1
        );

        if (frameIndex !== frameIndexRef.current) {
          frameIndexRef.current = frameIndex;
          drawFrame(frameIndex);
        }

        rafRef.current = null;
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [allLoaded]);

  return (
    <section ref={containerRef} className="relative h-[500vh]">
      {/* Sticky canvas container */}
      <div className="sticky top-0 h-screen w-full flex items-center justify-center overflow-hidden">
        {/* Loading indicator */}
        {!allLoaded && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-stone-950">
            <div className="w-48 h-[2px] bg-stone-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-white/80 transition-all duration-300 ease-out"
                style={{ width: `${(loadedCount / TOTAL_FRAMES) * 100}%` }}
              />
            </div>
            <p className="mt-4 text-white/50 text-xs tracking-[0.3em] uppercase">
              Loading experience
            </p>
          </div>
        )}

        {/* Canvas for frame rendering */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full object-cover"
          style={{ objectFit: "cover" }}
        />

        {/* Dark overlay for text readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 z-10" />

        {/* Hero text overlay */}
        <div className="relative z-20 text-center text-white px-6 max-w-4xl mx-auto">
          <p className="text-xs md:text-sm tracking-[0.4em] uppercase text-white/70 mb-4 animate-fade-in-up">
            Welcome to
          </p>
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-light tracking-[0.1em] mb-6 animate-fade-in-up animation-delay-200">
            Nida&apos;s <span className="font-semibold">Salon</span>
          </h1>
          <p className="text-base md:text-lg font-light text-white/80 max-w-xl mx-auto mb-10 animate-fade-in-up animation-delay-400">
            Where elegance meets artistry. Discover a world of beauty crafted
            exclusively for you.
          </p>
          <a
            href="#services"
            className="inline-block text-xs tracking-[0.3em] uppercase px-8 py-4 border border-white/60 text-white hover:bg-white hover:text-stone-900 transition-all duration-500 animate-fade-in-up animation-delay-600"
          >
            Explore Our Services
          </a>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 animate-bounce-slow">
          <span className="text-white/50 text-[10px] tracking-[0.3em] uppercase">
            Scroll
          </span>
          <div className="w-[1px] h-8 bg-gradient-to-b from-white/50 to-transparent" />
        </div>
      </div>
    </section>
  );
}
