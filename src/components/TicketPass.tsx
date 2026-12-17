import { useMemo, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from "react";
import {
  AnimatePresence,
  motion,
  useAnimate,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { Toaster, toast } from "sonner";
import { ArrowRight, CircleAlert, Copy, UserPlus } from "lucide-react";
import { BANDS, OVERHANG, STITCH, pathOf, size, stitchPaths } from "../lib/knit";

type Estado = "idle" | "sending" | "done";
type Errores = { nombre?: string; email?: string };
type Resultado = { code: string; nombre: string; email: string; simulated: boolean };

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Seguimiento decorativo del cursor/dedo: spring para que tenga inercia, no 1:1.
const TILT_SPRING = { stiffness: 170, damping: 20, mass: 0.6 };
const MAX_TILT = 6;

// Mismo payload que el QR del correo (src/lib/ticket-email.ts): apunta a /staff?code=
const SITE = "https://www.market420.cl";
const qrSrc = (code: string) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=0&data=${encodeURIComponent(
    `${SITE}/staff?code=${encodeURIComponent(code)}`,
  )}`;

export default function TicketPass() {
  const reduce = useReducedMotion();
  const [estado, setEstado] = useState<Estado>("idle");
  const [errores, setErrores] = useState<Errores>({});
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const typing = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [bodyScope, animateBody] = useAnimate<HTMLDivElement>();

  // ── Inclinación física ─────────────────────────────────────
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-MAX_TILT, MAX_TILT]), TILT_SPRING);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [MAX_TILT, -MAX_TILT]), TILT_SPRING);
  const gx = useTransform(rotateY, [-MAX_TILT, MAX_TILT], [12, 88]);
  const gy = useTransform(rotateX, [MAX_TILT, -MAX_TILT], [10, 90]);
  const glare = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgb(255 255 255 / 0.22), transparent 55%)`;

  const track = (e: PointerEvent<HTMLDivElement>) => {
    if (reduce || typing.current) return;
    // Mouse: sigue al hover. Touch/pen: sólo mientras el dedo está apoyado.
    if (e.pointerType !== "mouse" && e.buttons === 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const settle = () => {
    px.set(0);
    py.set(0);
  };

  // ── Envío ──────────────────────────────────────────────────
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (estado === "sending") return;
    const fd = new FormData(e.currentTarget);
    const nombre = String(fd.get("nombre") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim();
    const empresa = String(fd.get("empresa") ?? "");

    const errs: Errores = {};
    if (nombre.length < 2) errs.nombre = "Escribe tu nombre.";
    if (!EMAIL_RE.test(email)) errs.email = "Revisa tu email.";
    setErrores(errs);
    if (errs.nombre || errs.email) {
      formRef.current?.querySelector<HTMLInputElement>(`[name="${errs.nombre ? "nombre" : "email"}"]`)?.focus();
      return;
    }

    setEstado("sending");
    try {
      const res = await fetch("/api/registro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre, email, empresa, tema: document.documentElement.dataset.theme }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (data.errors) setErrores(data.errors);
        toast.error(data.error ?? "Revisa los datos marcados.");
        setEstado("idle");
        return;
      }
      typing.current = false;
      settle();
      setResultado({ code: data.code, nombre, email, simulated: !!data.simulated });
      setEstado("done");
      // El "golpe" del bordado: el parche cede justo cuando la insignia toca.
      if (!reduce && bodyScope.current) {
        // 140ms salida del form + 60ms delay de la insignia + ~180ms hasta que toca (scale = 1).
        animateBody(bodyScope.current, { scale: [1, 0.982, 1] }, { duration: 0.3, delay: 0.38, ease: EASE_OUT });
      }
      toast.success("¡Entrada liberada!", {
        description: data.simulated
          ? `Modo prueba: correo simulado para ${email}.`
          : `Enviamos tu pase ${data.code} a ${email}.`,
      });
    } catch {
      toast.error("Sin conexión. Intenta otra vez.");
      setEstado("idle");
    }
  }

  async function copiar() {
    if (!resultado) return;
    try {
      await navigator.clipboard.writeText(resultado.code);
      toast("Código copiado", { description: resultado.code });
    } catch {
      toast.error("No se pudo copiar. Anótalo: " + resultado.code);
    }
  }

  function otraPersona() {
    setResultado(null);
    setErrores({});
    setEstado("idle");
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLInputElement>("input[name=nombre]")?.focus());
  }

  const swap = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE_OUT } },
        exit: { opacity: 0, y: -6, filter: "blur(2px)", transition: { duration: 0.14, ease: EASE_OUT } },
      };

  return (
    <>
      <div
        className="patch-stage"
        onPointerMove={track}
        onPointerDown={track}
        onPointerLeave={settle}
        onPointerUp={(e) => e.pointerType !== "mouse" && settle()}
        onPointerCancel={settle}
      >
        <motion.div className="patch-tilt" style={reduce ? undefined : { rotateX, rotateY }}>
          <div ref={bodyScope} className="patch seam on-field">
            {/* Cuerpo del parche */}
            <div className="patch-main">
              <div className="patch-band">
                <span>Pase QR · Ed. Navidad</span>
                <span>Market 420</span>
                <span>Dom 20.12 · 12–20 h</span>
              </div>
              <KnitStrip />

              <div className="relative grid min-h-[330px] px-6 pt-4 pb-8 sm:px-9 sm:pb-10">
                <AnimatePresence mode="wait" initial={false}>
                  {estado !== "done" ? (
                    <motion.form
                      key="form"
                      ref={formRef}
                      {...swap}
                      onSubmit={onSubmit}
                      noValidate
                      className="grid content-start gap-4"
                      onFocus={() => {
                        typing.current = true;
                        settle();
                      }}
                      onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node)) typing.current = false;
                      }}
                    >
                      <div className="grid gap-2">
                        <h3 className="font-display text-[clamp(1.6rem,5vw,2.3rem)] leading-[1.02] uppercase text-balance">
                          Reserva tu cupo gratis
                        </h3>
                        <p className="max-w-[42ch] text-[15px] leading-snug opacity-85">
                          Gratis. Déjanos tu nombre y email y te llega el QR para mostrar en la puerta.
                        </p>
                      </div>

                      <Campo label="Nombre" name="nombre" autoComplete="name" placeholder="Cómo te llamas" error={errores.nombre} disabled={estado === "sending"} />
                      <Campo label="Email" name="email" type="email" inputMode="email" autoComplete="email" placeholder="tu@correo.cl" error={errores.email} disabled={estado === "sending"} />

                      {/* Honeypot */}
                      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                        <label>
                          Empresa <input name="empresa" tabIndex={-1} autoComplete="off" />
                        </label>
                      </div>

                      <button type="submit" disabled={estado === "sending"} className="btn mt-1 w-full">
                        <AnimatePresence mode="popLayout" initial={false}>
                          <motion.span
                            key={estado}
                            initial={{ opacity: 0, filter: "blur(2px)" }}
                            animate={{ opacity: 1, filter: "blur(0px)" }}
                            exit={{ opacity: 0, filter: "blur(2px)" }}
                            transition={{ duration: 0.16, ease: EASE_OUT }}
                            className="inline-flex items-center gap-2.5"
                          >
                            {estado === "sending" ? (
                              <>
                                <span className="spinner" aria-hidden /> Tejiendo tu pase…
                              </>
                            ) : (
                              <>
                                Reservar mi cupo <ArrowRight className="arrow" size={18} strokeWidth={2.5} aria-hidden />
                              </>
                            )}
                          </motion.span>
                        </AnimatePresence>
                      </button>
                      <p className="text-xs leading-snug opacity-75">Sólo usamos tu correo para enviarte el pase e info del evento.</p>
                    </motion.form>
                  ) : (
                    resultado && (
                      <motion.div key="done" {...swap} className="grid content-start gap-4" role="status" aria-live="polite">
                        <h3 className="max-w-[calc(100%-120px)] font-display text-[clamp(1.6rem,5vw,2.3rem)] leading-[1.02] uppercase break-words text-balance sm:max-w-[calc(100%-130px)]">
                          ¡Nos vemos, {resultado.nombre.split(" ")[0]}!
                        </h3>

                        <div className="relative w-fit">
                          <p className="text-xs font-semibold tracking-[0.08em] uppercase opacity-80">Tu código de acceso</p>
                          <motion.p
                            className="code-chip"
                            initial={reduce ? { opacity: 0 } : { clipPath: "inset(0 100% 0 0)" }}
                            animate={reduce ? { opacity: 1 } : { clipPath: "inset(0 0% 0 0)" }}
                            transition={{ duration: 0.5, delay: 0.22, ease: EASE_OUT }}
                          >
                            {resultado.code}
                          </motion.p>
                        </div>

                        <p className="max-w-[46ch] text-sm leading-relaxed break-words">
                          {resultado.simulated
                            ? `Modo prueba: el correo a ${resultado.email} fue simulado.`
                            : `Enviamos el pase a ${resultado.email}. Saca un pantallazo del QR por si no hay señal en la puerta.`}
                        </p>

                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={copiar} className="btn btn--dark btn--sm">
                            <Copy size={16} strokeWidth={2.5} aria-hidden /> Copiar código
                          </button>
                          <button type="button" onClick={otraPersona} className="btn btn--ghost btn--sm !text-[var(--field-text)]">
                            <UserPlus size={16} strokeWidth={2.5} aria-hidden /> Inscribir a otra persona
                          </button>
                        </div>

                        {/* Insignia bordada: el lead del momento de éxito */}
                        <motion.div
                          aria-hidden
                          className="badge seam"
                          initial={reduce ? { opacity: 0, rotate: -10 } : { opacity: 0, scale: 1.5, rotate: -22 }}
                          animate={reduce ? { opacity: 1, rotate: -10 } : { opacity: 1, scale: 1, rotate: -10 }}
                          transition={reduce ? { duration: 0.2 } : { type: "spring", duration: 0.45, bounce: 0.35, delay: 0.06 }}
                        >
                          <span>Validado</span>
                          <small>M420 · 20.12</small>
                        </motion.div>
                      </motion.div>
                    )
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Panel QR */}
            <div className="patch-qr">
              <div className="qr-frame">
                <AnimatePresence mode="wait" initial={false}>
                  {resultado ? (
                    <motion.img
                      key={resultado.code}
                      src={qrSrc(resultado.code)}
                      alt={`Código QR de tu entrada ${resultado.code}`}
                      width={164}
                      height={164}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, filter: "blur(4px)" }}
                      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                      transition={{ duration: 0.4, delay: 0.3, ease: EASE_OUT }}
                    />
                  ) : (
                    <motion.div key="placeholder" className="h-full w-full" exit={{ opacity: 0, transition: { duration: 0.14 } }}>
                      <KnitQR seed="MARKET420" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <div className="grid gap-1.5">
                <span className="text-[11px] font-semibold tracking-[0.12em] uppercase opacity-85">
                  {resultado ? "Admite uno" : "Tu QR aparece aquí"}
                </span>
                <span className="font-display text-2xl leading-none uppercase">{resultado ? "Válida" : "Liberada"}</span>
                <span className="font-mono text-base leading-none font-bold tabular-nums">{resultado?.code ?? "M420-·····"}</span>
              </div>
            </div>

            {!reduce && <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-[2] mix-blend-soft-light" style={{ background: glare }} />}
          </div>
        </motion.div>
      </div>

      <Toaster
        position="bottom-center"
        offset={20}
        mobileOffset={16}
        style={
          {
            "--normal-bg": "var(--field)",
            "--normal-text": "var(--field-text)",
            "--normal-border": "var(--field-text)",
            "--border-radius": "12px",
            fontFamily: "var(--font-sans)",
          } as CSSProperties
        }
      />
    </>
  );
}

function Campo({
  label,
  name,
  error,
  ...props
}: { label: string; name: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = `f-${name}`;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold tracking-[0.1em] uppercase">
        {label}
      </label>
      <input
        id={id}
        name={name}
        required
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : undefined}
        className="patch-input"
        {...props}
      />
      {error && (
        <p id={`${id}-err`} className="field-error flex items-center gap-1.5 text-xs font-semibold">
          <CircleAlert size={14} strokeWidth={2.5} aria-hidden /> {error}
        </p>
      )}
    </div>
  );
}

/** Ribete tejido bajo la banda del parche. */
function KnitStrip() {
  const rows = BANDS.thin;
  const { cols, rows: n } = size(rows);
  const k = 9 / STITCH;
  return (
    <svg className="block w-full" height={n * 9 + OVERHANG * k} aria-hidden focusable="false">
      <defs>
        <pattern id="patch-strip" width={cols * 9} height={n * 9 + OVERHANG * k} patternUnits="userSpaceOnUse">
          <g transform={`scale(${k})`}>
            {stitchPaths(rows).map((p) => (
              <path key={p.color} d={p.d} fill={p.color} />
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#patch-strip)" />
    </svg>
  );
}

/** QR de muestra tejido: decorativo, sólo indica dónde aparecerá el real. */
function KnitQR({ seed }: { seed: string }) {
  const d = useMemo(() => {
    const N = 21;
    let h = 2166136261;
    const grid: string[] = [];
    const finder = (r: number, c: number) => {
      const inBox = (r0: number, c0: number) => {
        const y = r - r0;
        const x = c - c0;
        if (y < 0 || x < 0 || y > 6 || x > 6) return null;
        const ring = Math.min(y, x, 6 - y, 6 - x);
        return ring !== 1;
      };
      return inBox(0, 0) ?? inBox(0, N - 7) ?? inBox(N - 7, 0);
    };
    for (let r = 0; r < N; r++) {
      let row = "";
      for (let c = 0; c < N; c++) {
        const f = finder(r, c);
        if (f !== null) {
          row += f ? "k" : ".";
          continue;
        }
        h ^= seed.charCodeAt((r * N + c) % seed.length) + r * 31 + c;
        h = Math.imul(h, 16777619) >>> 0;
        row += h % 5 < 2 ? "k" : ".";
      }
      grid.push(row);
    }
    return pathOf(grid, "k");
  }, [seed]);
  return (
    <svg viewBox={`0 0 ${21 * STITCH} ${21 * STITCH + OVERHANG}`} aria-hidden focusable="false" className="opacity-80">
      <path d={d} fill="currentColor" />
    </svg>
  );
}
