import { useEffect, useRef } from "react";

export function PixelCursor() {
  const cursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cursor = cursorRef.current;
    if (cursor === null) return;
    if (
      !window.matchMedia(
        "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
      ).matches
    ) {
      return;
    }
    const activeCursor: HTMLDivElement = cursor;

    let frame = 0;
    let scrollTimer = 0;
    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        activeCursor.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      });
    }
    function down(event: PointerEvent) {
      if (event.pointerType === "mouse") activeCursor.classList.add("is-clicking");
    }
    function up() {
      activeCursor.classList.remove("is-clicking");
    }
    function over(event: PointerEvent) {
      const target = event.target;
      const interactive =
        target instanceof Element &&
        target.closest("a, button, [role='button'], input, select, textarea");
      activeCursor.classList.toggle("is-interactive", Boolean(interactive));
      activeCursor.classList.toggle(
        "is-text",
        target instanceof Element &&
          Boolean(target.closest("input, textarea, [contenteditable='true']")),
      );
    }
    function scroll() {
      activeCursor.classList.add("is-scrolling");
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(
        () => activeCursor.classList.remove("is-scrolling"),
        180,
      );
    }

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("pointerover", over, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(scrollTimer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointerover", over);
      window.removeEventListener("scroll", scroll);
    };
  }, []);

  return (
    <div className="pixel-cursor" ref={cursorRef} aria-hidden="true">
      <svg viewBox="0 0 32 32" role="presentation">
        <path
          className="pixel-cursor-shadow"
          d="M9 31V22H6V19H4V16H8V5H9V3H13V5H14V15H15V9H16V8H19V9H20V15H21V11H24V12H25V15H26V13H29V14H30V24H28V28H26V31Z"
        />
        <path
          className="pixel-cursor-hand"
          d="M7 29V20H4V17H2V14H7V4H8V2H12V4H13V14H14V8H15V7H18V8H19V14H20V10H23V11H24V14H25V12H28V13H29V23H27V27H25V29Z"
        />
        <path
          className="pixel-cursor-detail"
          d="M9 5V13M16 10V14M21 12V15"
        />
      </svg>
      <span className="pixel-cursor-ripple" />
    </div>
  );
}
