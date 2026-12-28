import { useEffect, useRef, useState } from "react";
import { useAnimate, useInView, useReducedMotion } from "motion/react";

/**
 * Flipbook de 5 cuadros. Cortes secos (sin crossfade): cada cuadro reemplaza
 * al anterior de golpe, como un GIF. Lo "artesanal" viene de dos detalles:
 *  - cada cuadro cae con una desviación mínima y distinta (rotación/offset),
 *    como papel recortado que nunca queda exactamente en el mismo lugar;
 *  - un micro-asentamiento de 140ms al entrar cada cuadro (scale 1.035 → 1),
 *    el "golpe" de la página al pasar.
 * Todas las imágenes viven en el DOM desde el inicio: el corte nunca espera a la red.
 */

const FRAMES = [
  { src: "/gif-web/hoja-2.png", label: "hoja" },
  { src: "/gif-web/1-mano.png", label: "mano" },
  { src: "/gif-web/3-flama.png", label: "llama" },
  { src: "/gif-web/4-ojo.png", label: "ojo" },
  { src: "/gif-web/5-pizza.png", label: "pizza" },
  // Cierre: el logo firma la secuencia y se queda un poco más.
  { src: "/gif-web/logo-market-chico-negro.png", label: "logo", hold: 1.67 },
] as const;

// Desviación fija por cuadro (no aleatoria: el loop debe sentirse igual cada vuelta).
const JITTER = [
  { r: -1.6, x: 0, y: 1 },
  { r: 1.1, x: 1, y: -1 },
  { r: -0.6, x: -1, y: 0 },
  { r: 1.8, x: 0, y: 1 },
  { r: -1.2, x: 1, y: 0 },
  { r: 0, x: 0, y: 0 }, // el logo cae derecho
] as const;

const HOLD = 1140; // ms por cuadro
const HOLD_REDUCED = 1900;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export default function IconLoop({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  const [frame, setFrame] = useState(0);
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const inView = useInView(scope, { margin: "80px" });
  const first = useRef(true);

  // Reloj del flipbook: se detiene fuera de pantalla o con la pestaña oculta.
  // Cada cuadro agenda el siguiente según su propia duración.
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (!inView || hidden) return;
    const f = FRAMES[frame];
    const hold = (reduce ? HOLD_REDUCED : HOLD) * ("hold" in f ? f.hold : 1);
    const id = window.setTimeout(() => setFrame((n) => (n + 1) % FRAMES.length), hold);
    return () => window.clearTimeout(id);
  }, [frame, inView, hidden, reduce]);

  // Golpe de página en cada corte.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduce || !scope.current) return;
    const j = JITTER[frame];
    const base = `translate(${j.x}px, ${j.y}px) rotate(${j.r}deg)`;
    animate(
      scope.current,
      { transform: [`${base} scale(1.035)`, `${base} scale(1)`] },
      { duration: 0.14, ease: EASE_OUT },
    );
  }, [frame, reduce, animate, scope]);

  const j0 = JITTER[0];
  return (
    <div
      role="img"
      aria-label="Hoja, mano, llama, ojo, pizza y logo de Market420"
      className={`relative select-none ${className}`}
    >
      <div
        ref={scope}
        className="absolute inset-0 will-change-transform"
        style={reduce ? undefined : { transform: `translate(${j0.x}px, ${j0.y}px) rotate(${j0.r}deg)` }}
      >
        {FRAMES.map((f, i) => (
          <img
            key={f.src}
            src={f.src}
            alt=""
            width={320}
            height={320}
            draggable={false}
            fetchPriority={i === 0 ? "high" : "low"}
            className="absolute inset-0 h-full w-full mix-blend-multiply"
            style={{ visibility: i === frame ? "visible" : "hidden" }}
          />
        ))}
      </div>
    </div>
  );
}
