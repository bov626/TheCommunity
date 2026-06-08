import { useEffect } from "react";
import confetti from "canvas-confetti";

export function TourFireworks({ active }: { active: boolean }) {
  useEffect(() => {
    if (!active) return;
    const end = Date.now() + 1200;
    const frame = () => {
      confetti({
        particleCount: 4,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.7 },
        colors: ["#ef4444", "#fbbf24", "#ffffff"],
      });
      confetti({
        particleCount: 4,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.7 },
        colors: ["#ef4444", "#fbbf24", "#ffffff"],
      });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, [active]);

  return null;
}
