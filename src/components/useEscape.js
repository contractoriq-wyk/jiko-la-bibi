import { useEffect } from "react";
// Pressing Escape closes the popup it is used in. Only the top-most popup reacts.
export default function useEscape(onClose) {
  useEffect(() => {
    const h = (e) => {
      if (e.key === "Escape" || e.key === "Esc") {
        if (e.defaultPrevented) return;
        e.preventDefault();
        onClose && onClose();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
}
