import { useEffect, useRef, type ReactNode } from "react";

type LoginSignInCardProps = {
  children: ReactNode;
};

/** CSS-first cursor glow: only sets --glow-x / --glow-y on the card (no React re-renders). */
export function LoginSignInCard({ children }: LoginSignInCardProps) {
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;

    const card = shell.querySelector(
      ".login-card-surface",
    ) as HTMLElement | null;
    if (!card) return;

    let frame = 0;

    const applyGlowPosition = (clientX: number, clientY: number) => {
      const rect = card.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = ((clientX - rect.left) / rect.width) * 100;
      const y = ((clientY - rect.top) / rect.height) * 100;
      card.style.setProperty("--glow-x", `${x}%`);
      card.style.setProperty("--glow-y", `${y}%`);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        applyGlowPosition(e.clientX, e.clientY);
      });
    };

    const onPointerEnter = (e: PointerEvent) => {
      card.classList.add("is-glow-active");
      applyGlowPosition(e.clientX, e.clientY);
    };

    const onPointerLeave = () => {
      card.classList.remove("is-glow-active");
    };

    shell.addEventListener("pointerenter", onPointerEnter);
    shell.addEventListener("pointerleave", onPointerLeave);
    shell.addEventListener("pointermove", onPointerMove);

    return () => {
      shell.removeEventListener("pointerenter", onPointerEnter);
      shell.removeEventListener("pointerleave", onPointerLeave);
      shell.removeEventListener("pointermove", onPointerMove);
      if (frame) cancelAnimationFrame(frame);
      card.classList.remove("is-glow-active");
    };
  }, []);

  return (
    <div
      ref={shellRef}
      className="login-card-shell z-10 w-full max-w-md mx-4"
    >
      {children}
    </div>
  );
}
