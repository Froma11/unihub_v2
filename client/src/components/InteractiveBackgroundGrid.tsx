import React, { useEffect, useRef } from 'react';

interface InteractiveBackgroundGridProps {
  darkMode: boolean;
}

export const InteractiveBackgroundGrid: React.FC<InteractiveBackgroundGridProps> = ({ darkMode }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);
  
  // Track pointer coordinates with refs to avoid ANY React re-renders during mouse moves
  const coords = useRef({
    currentX: typeof window !== 'undefined' ? window.innerWidth / 2 : 500,
    currentY: typeof window !== 'undefined' ? 250 : 250,
    targetX: typeof window !== 'undefined' ? window.innerWidth / 2 : 500,
    targetY: typeof window !== 'undefined' ? 250 : 250,
    isHovering: false,
    isRafRunning: false,
  });

  const rafId = useRef<number | null>(null);

  useEffect(() => {
    if (!darkMode) {
      if (rafId.current) {
        cancelAnimationFrame(rafId.current);
        rafId.current = null;
        coords.current.isRafRunning = false;
      }
      return;
    }

    const container = containerRef.current;
    const spotlight = spotlightRef.current;
    if (!container || !spotlight) return;

    // Check if user prefers reduced motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const updatePosition = () => {
      const state = coords.current;
      const lerpFactor = prefersReducedMotion ? 1 : 0.12;

      const dx = state.targetX - state.currentX;
      const dy = state.targetY - state.currentY;

      state.currentX += dx * lerpFactor;
      state.currentY += dy * lerpFactor;

      // Hardware accelerated GPU translate for the spotlight orb
      if (spotlight) {
        spotlight.style.transform = `translate3d(${state.currentX}px, ${state.currentY}px, 0)`;
        if (!state.isHovering) {
          spotlight.style.opacity = '0.35';
        } else {
          spotlight.style.opacity = '0.85';
        }
      }

      // Update CSS variables for the interactive grid mask
      if (container) {
        container.style.setProperty('--spotlight-x', `${Math.round(state.currentX)}px`);
        container.style.setProperty('--spotlight-y', `${Math.round(state.currentY)}px`);
      }

      // If close enough and not hovering, pause the RAF loop to preserve 0% idle CPU
      if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15 && !state.isHovering) {
        state.isRafRunning = false;
        rafId.current = null;
        return;
      }

      rafId.current = requestAnimationFrame(updatePosition);
    };

    const startRaf = () => {
      if (!coords.current.isRafRunning && !document.hidden) {
        coords.current.isRafRunning = true;
        rafId.current = requestAnimationFrame(updatePosition);
      }
    };

    // Initial position
    coords.current.targetX = window.innerWidth / 2;
    coords.current.targetY = Math.min(window.innerHeight * 0.35, 300);
    coords.current.currentX = coords.current.targetX;
    coords.current.currentY = coords.current.targetY;
    if (spotlight) {
      spotlight.style.transform = `translate3d(${coords.current.currentX}px, ${coords.current.currentY}px, 0)`;
    }
    if (container) {
      container.style.setProperty('--spotlight-x', `${Math.round(coords.current.currentX)}px`);
      container.style.setProperty('--spotlight-y', `${Math.round(coords.current.currentY)}px`);
    }

    const handlePointerMove = (e: PointerEvent) => {
      coords.current.targetX = e.clientX;
      coords.current.targetY = e.clientY;
      coords.current.isHovering = true;
      startRaf();
    };

    const handlePointerLeave = () => {
      coords.current.isHovering = false;
      // Drift gently back to the center top
      coords.current.targetX = window.innerWidth / 2;
      coords.current.targetY = Math.min(window.innerHeight * 0.35, 300);
      startRaf();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId.current) {
          cancelAnimationFrame(rafId.current);
          rafId.current = null;
          coords.current.isRafRunning = false;
        }
      } else {
        startRaf();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Initial kickstart
    startRaf();

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (rafId.current) {
        cancelAnimationFrame(rafId.current);
        rafId.current = null;
        coords.current.isRafRunning = false;
      }
    };
  }, [darkMode]);

  if (!darkMode) return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 pointer-events-none z-0 hidden dark:block overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* 1. Base Layer: Calm, slow-drifting Graphite Grid */}
      <div className="absolute -inset-[80px] bg-graphite-grid animate-grid-drift opacity-60 transform-gpu will-change-transform" />

      {/* 2. Interactive Layer: Illuminated Emerald Cyber Grid revealed ONLY around the pointer */}
      <div className="absolute -inset-[80px] bg-graphite-grid-active interactive-grid-mask animate-grid-drift transform-gpu will-change-transform" />

      {/* 3. Interactive Cursor Spotlight Aura (Physical inert blur glow) */}
      <div
        ref={spotlightRef}
        className="absolute -top-[300px] -left-[300px] w-[600px] h-[600px] rounded-full bg-gradient-radial from-emerald-500/18 via-teal-500/8 to-transparent blur-3xl pointer-events-none transform-gpu will-change-transform transition-opacity duration-300"
      />

      {/* 4. Edge Vignette: Gently fades grid into pure dark graphite at borders & bottom */}
      <div className="absolute inset-0 bg-radial-graphite-vignette pointer-events-none" />
    </div>
  );
};
