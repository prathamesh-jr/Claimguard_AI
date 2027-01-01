import React, { useEffect, useRef, useState } from "react";

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], input, select, textarea, label, [data-interactive="true"]';

/**
 * Lightweight desktop-only cursor microinteraction layer:
 * - Soft trailing ring + crisp focal dot (disabled on touch devices & reduced-motion)
 * - Expands gently on interactive elements and compresses on mouse press
 * - Updates CSS variables (--mx, --my) on hovered .neu-spotlight surfaces for sheen effect
 */
export default function CursorMicrointeractions() {
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updateEnabled = () => {
      setEnabled(finePointer.matches && !reduceMotion.matches);
    };
    updateEnabled();

    finePointer.addEventListener?.("change", updateEnabled);
    reduceMotion.addEventListener?.("change", updateEnabled);
    return () => {
      finePointer.removeEventListener?.("change", updateEnabled);
      reduceMotion.removeEventListener?.("change", updateEnabled);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let rafId = 0;
    let isVisible = false;

    const setHidden = (hidden) => {
      dot.classList.toggle("is-hidden", hidden);
      ring.classList.toggle("is-hidden", hidden);
    };
    setHidden(true);

    const onMove = (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!isVisible) {
        isVisible = true;
        ringX = targetX;
        ringY = targetY;
        setHidden(false);
      }

      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;

      const targetEl = e.target;
      const isInteractive =
        targetEl instanceof Element && Boolean(targetEl.closest(INTERACTIVE_SELECTOR));
      ring.classList.toggle("is-hover", isInteractive);

      // Update radial sheen position on hovered neumorphic spotlight cards
      const spotlightEl =
        targetEl instanceof Element ? targetEl.closest(".neu-spotlight") : null;
      if (spotlightEl) {
        const rect = spotlightEl.getBoundingClientRect();
        spotlightEl.style.setProperty("--mx", `${e.clientX - rect.left}px`);
        spotlightEl.style.setProperty("--my", `${e.clientY - rect.top}px`);
      }
    };

    const onDown = () => ring.classList.add("is-pressed");
    const onUp = () => ring.classList.remove("is-pressed");
    const onLeave = () => {
      isVisible = false;
      setHidden(true);
    };

    const animate = () => {
      ringX += (targetX - ringX) * 0.16;
      ringY += (targetY - ringY) * 0.16;
      ring.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(1)}px, 0) translate(-50%, -50%)`;
      rafId = requestAnimationFrame(animate);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div aria-hidden="true">
      <div ref={ringRef} className="cg-cursor-ring is-hidden" />
      <div ref={dotRef} className="cg-cursor-dot is-hidden" />
    </div>
  );
}
