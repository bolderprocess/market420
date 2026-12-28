import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Entrada en gravedad cero.
 * Los íconos flotan a la deriva, chocan entre sí y rebotan en los bordes.
 * Se agarran, se arrastran y se lanzan (la velocidad del gesto se conserva);
 * un toque sin arrastrar les da un empujón.
 *
 * Física propia y mínima: un loop de rAF escribe `transform` directo en el DOM
 * (sin re-renders de React), sólo transform/opacity → compositor.
 */

type Spec = { src: string; k: number; up?: number }; // k: tamaño relativo · up: fuerza para volver a quedar derecho
const SPECS: Spec[] = [
  { src: "/gif-web/logo-market-chico-negro.png", k: 1.55, up: 0.0016 },
  { src: "/gif-web/hoja-2.png", k: 1.15 },
  { src: "/gif-web/1-mano.png", k: 1 },
  { src: "/gif-web/3-flama.png", k: 0.95 },
  { src: "/gif-web/4-ojo.png", k: 1.05 },
  { src: "/gif-web/5-pizza.png", k: 1 },
  { src: "/gif-web/hoja-2.png", k: 0.7 },
  { src: "/gif-web/3-flama.png", k: 0.65 },
  { src: "/gif-web/4-ojo.png", k: 0.7 },
];

// Radio de colisión respecto al lado de la imagen (el dibujo no llena el cuadro).
const HIT = 0.4;
const DAMP = 0.997; // fricción del "vacío": casi nada
const MIN_SPEED = 0.22; // px/frame: nunca se quedan quietos del todo
const MAX_THROW = 38;
const RESTITUTION = 0.88;
const WALL = 0.82;

type Body = {
  el: HTMLDivElement | null;
  size: number;
  r: number;
  m: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  s: number; // escala visual actual (para el "levantar")
  held: boolean;
  hover: boolean;
  tx: number;
  ty: number;
  px: number;
  py: number;
  samples: { x: number; y: number; t: number }[];
  downAt: number;
  downX: number;
  downY: number;
};

export default function ZeroG() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const bodies = useRef<Body[]>([]);
  const [ready, setReady] = useState(false);
  const [touched, setTouched] = useState(false);

  // ── Montaje: tamaños, posiciones iniciales y el loop ───────
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let W = el.clientWidth;
    let H = el.clientHeight;

    const base = () => Math.max(68, Math.min(168, Math.min(W, H) * 0.19));

    const layout = (first: boolean) => {
      W = el.clientWidth;
      H = el.clientHeight;
      const b0 = base();
      bodies.current.forEach((b, i) => {
        b.size = Math.round(b0 * SPECS[i].k);
        b.r = b.size * HIT;
        b.m = b.r * b.r;
        if (b.el) {
          b.el.style.width = b.el.style.height = `${b.size}px`;
        }
        if (first) {
          // Nacen cerca del centro y estallan hacia afuera: el "big bang" de la entrada.
          const ang = (i / SPECS.length) * Math.PI * 2 + Math.random() * 0.5;
          const dist = Math.min(W, H) * (0.06 + Math.random() * 0.08);
          b.x = W / 2 + Math.cos(ang) * dist;
          b.y = H / 2 + Math.sin(ang) * dist;
          const v = reduce ? 0 : 5 + Math.random() * 4;
          b.vx = Math.cos(ang) * v;
          b.vy = Math.sin(ang) * v;
          b.a = (Math.random() - 0.5) * 0.6;
          b.va = reduce ? 0 : (Math.random() - 0.5) * 0.03;
          if (reduce) {
            // Sin estallido: repartidos en una elipse.
            b.x = W / 2 + Math.cos(ang) * W * 0.3;
            b.y = H / 2 + Math.sin(ang) * H * 0.3;
          }
        }
        b.x = Math.min(Math.max(b.x, b.r), W - b.r);
        b.y = Math.min(Math.max(b.y, b.r), H - b.r);
      });
    };

    layout(true);
    paint();
    const raf0 = requestAnimationFrame(() => setReady(true));

    // Pausa fuera de pantalla y con la pestaña oculta.
    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) kick();
    });
    io.observe(el);
    const onVis = () => !document.hidden && kick();
    document.addEventListener("visibilitychange", onVis);

    const ro = new ResizeObserver(() => layout(false));
    ro.observe(el);

    // iOS (Safari y Chrome usan WebKit) no siempre respeta touch-action en
    // elementos que se mueven cada cuadro: empieza a hacer scroll y cancela el
    // arrastre. Listeners no pasivos: bloqueamos el scroll sólo al tocar un
    // ícono o mientras uno está agarrado; el fondo sigue haciendo scroll normal.
    const onTouchStart = (e: TouchEvent) => {
      if ((e.target as Element | null)?.closest?.(".zg-body")) e.preventDefault();
    };
    const onTouchMove = (e: TouchEvent) => {
      if (bodies.current.some((b) => b.held)) e.preventDefault();
    };
    el.addEventListener("touchstart", onTouchStart, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = Math.min((now - last) / 16.667, 2.5);
      last = now;
      step(dt, W, H);
      paint();
      raf = requestAnimationFrame(loop);
    };
    function kick() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
    kick();

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(raf0);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce]);

  // ── Física ─────────────────────────────────────────────────
  function step(dt: number, W: number, H: number) {
    const bs = bodies.current;
    for (const b of bs) {
      if (b.held) {
        b.px = b.x;
        b.py = b.y;
        // Sigue al dedo con un mínimo de suavizado: pegado, pero no rígido.
        const f = 1 - Math.pow(1 - 0.45, dt);
        b.x += (b.tx - b.x) * f;
        b.y += (b.ty - b.y) * f;
        b.vx = (b.x - b.px) / dt;
        b.vy = (b.y - b.py) / dt;
        b.va *= Math.pow(0.85, dt);
      } else {
        const d = Math.pow(DAMP, dt);
        b.vx *= d;
        b.vy *= d;
        const sp = Math.hypot(b.vx, b.vy);
        if (!reduce && sp < MIN_SPEED) {
          // Deriva: nunca quietos, como en órbita.
          const ang = sp > 0.001 ? Math.atan2(b.vy, b.vx) : Math.random() * Math.PI * 2;
          b.vx += Math.cos(ang) * 0.004 * dt;
          b.vy += Math.sin(ang) * 0.004 * dt;
        }
        if (reduce) {
          // Lo que el usuario lanza sí se mueve, pero se frena pronto.
          b.vx *= Math.pow(0.94, dt);
          b.vy *= Math.pow(0.94, dt);
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Bordes
        if (b.x < b.r) {
          b.x = b.r;
          b.vx = Math.abs(b.vx) * WALL;
          b.va += b.vy * 0.002;
        } else if (b.x > W - b.r) {
          b.x = W - b.r;
          b.vx = -Math.abs(b.vx) * WALL;
          b.va -= b.vy * 0.002;
        }
        if (b.y < b.r) {
          b.y = b.r;
          b.vy = Math.abs(b.vy) * WALL;
          b.va -= b.vx * 0.002;
        } else if (b.y > H - b.r) {
          b.y = H - b.r;
          b.vy = -Math.abs(b.vy) * WALL;
          b.va += b.vx * 0.002;
        }
      }
      // Se balancean de vuelta a quedar derechos (el logo siempre debe poder leerse).
      if (!b.held) b.va -= Math.sin(b.a) * (SPECS[bs.indexOf(b)].up ?? 0.00035) * dt;
      b.a += b.va * dt;
      b.va *= Math.pow(0.99, dt);

      // Escala: se "levanta" al agarrarlo, apenas crece al pasar el cursor.
      const target = b.held ? 1.08 : b.hover ? 1.03 : 1;
      b.s += (target - b.s) * (1 - Math.pow(1 - 0.25, dt));
    }

    // Colisiones círculo-círculo (n pequeño: O(n²) sobra).
    for (let i = 0; i < bs.length; i++) {
      for (let j = i + 1; j < bs.length; j++) {
        const A = bs[i];
        const B = bs[j];
        const dx = B.x - A.x;
        const dy = B.y - A.y;
        const min = A.r + B.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        // Lo que tienes en la mano es inamovible: empuja, no lo empujan.
        const ia = A.held ? 0 : 1 / A.m;
        const ib = B.held ? 0 : 1 / B.m;
        const sum = ia + ib;
        if (sum === 0) continue;
        const overlap = min - d;
        A.x -= nx * overlap * (ia / sum);
        A.y -= ny * overlap * (ia / sum);
        B.x += nx * overlap * (ib / sum);
        B.y += ny * overlap * (ib / sum);

        const rvx = B.vx - A.vx;
        const rvy = B.vy - A.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn > 0) continue;
        const jImp = (-(1 + RESTITUTION) * vn) / sum;
        A.vx -= jImp * nx * ia;
        A.vy -= jImp * ny * ia;
        B.vx += jImp * nx * ib;
        B.vy += jImp * ny * ib;
        // Roce tangencial → giro.
        const vt = rvx * -ny + rvy * nx;
        A.va -= vt * 0.004 * (ia > 0 ? 1 : 0);
        B.va += vt * 0.004 * (ib > 0 ? 1 : 0);
      }
    }
  }

  function paint() {
    for (const b of bodies.current) {
      if (!b.el) continue;
      b.el.style.transform = `translate3d(${b.x - b.size / 2}px, ${b.y - b.size / 2}px, 0) rotate(${b.a}rad) scale(${b.s})`;
    }
  }

  // ── Gestos ─────────────────────────────────────────────────
  const local = (e: React.PointerEvent) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onDown = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    const b = bodies.current[i];
    // Un solo puntero por cuerpo: cambiar de dedo a mitad no lo hace saltar.
    if (b.held || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    b.held = true;
    b.tx = p.x;
    b.ty = p.y;
    b.downAt = performance.now();
    b.downX = p.x;
    b.downY = p.y;
    b.samples = [{ ...p, t: b.downAt }];
    e.currentTarget.style.zIndex = String(10 + Date.now() % 1000);
    if (!touched) setTouched(true);
  };

  const onMove = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    const b = bodies.current[i];
    if (!b.held) return;
    const p = local(e);
    b.tx = p.x;
    b.ty = p.y;
    const t = performance.now();
    b.samples.push({ ...p, t });
    while (b.samples.length > 2 && t - b.samples[0].t > 90) b.samples.shift();
  };

  const onUp = (i: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    const b = bodies.current[i];
    if (!b.held) return;
    b.held = false;
    const t = performance.now();
    const p = local(e);
    const moved = Math.hypot(p.x - b.downX, p.y - b.downY);

    if (moved < 5 && t - b.downAt < 260) {
      // Toque: empujón en una dirección al azar y un giro.
      const ang = Math.random() * Math.PI * 2;
      const v = reduce ? 4 : 7;
      b.vx = Math.cos(ang) * v;
      b.vy = Math.sin(ang) * v;
      b.va = reduce ? 0 : (Math.random() - 0.5) * 0.12;
      return;
    }

    // Lanzamiento: velocidad real del gesto en los últimos ~90ms.
    const s0 = b.samples[0];
    const dtMs = Math.max(t - s0.t, 16);
    let vx = ((p.x - s0.x) / dtMs) * 16.667;
    let vy = ((p.y - s0.y) / dtMs) * 16.667;
    const sp = Math.hypot(vx, vy);
    if (sp > MAX_THROW) {
      vx *= MAX_THROW / sp;
      vy *= MAX_THROW / sp;
    }
    b.vx = vx;
    b.vy = vy;
    b.va += reduce ? 0 : vx * 0.0025;
  };

  const onHover = (i: number, v: boolean) => () => {
    bodies.current[i].hover = v;
  };

  return (
    <div
      ref={stage}
      className="absolute inset-0 overflow-hidden"
      style={{ opacity: ready ? 1 : 0, transition: "opacity 400ms ease" }}
    >
      {SPECS.map((s, i) => (
        <div
          key={i}
          ref={(el) => {
            if (!bodies.current[i]) {
              bodies.current[i] = {
                el,
                size: 100,
                r: 40,
                m: 1600,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                a: 0,
                va: 0,
                s: 1,
                held: false,
                hover: false,
                tx: 0,
                ty: 0,
                px: 0,
                py: 0,
                samples: [],
                downAt: 0,
                downX: 0,
                downY: 0,
              };
            } else bodies.current[i].el = el;
          }}
          className="zg-body"
          onPointerDown={onDown(i)}
          onPointerMove={onMove(i)}
          onPointerUp={onUp(i)}
          onPointerCancel={onUp(i)}
          onPointerEnter={onHover(i, true)}
          onPointerLeave={onHover(i, false)}
        >
          <img src={s.src} alt="" draggable={false} width={320} height={320} />
        </div>
      ))}

      <p
        aria-hidden
        className="label pointer-events-none absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 whitespace-nowrap"
        style={{
          opacity: ready && !touched ? 1 : 0,
          transition: `opacity ${touched ? 200 : 500}ms ease ${touched ? 0 : 900}ms`,
        }}
      >
        Agarra · arrastra · lanza
      </p>
    </div>
  );
}
