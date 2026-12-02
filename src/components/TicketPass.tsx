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

type Estado = "idle" | "sending" | "done";
type Errores = { nombre?: string; email?: string };
type Resultado = { code: string; nombre: string; email: string; simulated: boolean };

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Seguimiento decorativo del cursor: spring para que tenga inercia, no 1:1.
const TILT_SPRING = { stiffness: 170, damping: 20, mass: 0.6 };
const MAX_TILT = 6;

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
  const glare = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgb(255 255 255 / 0.28), transparent 55%)`;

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
      // El "golpe" del timbre: el ticket cede justo cuando el sello impacta.
      if (!reduce && bodyScope.current) {
        // 140ms salida del form + 60ms delay del sello + ~180ms hasta que el sello toca (scale = 1).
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
      <div className="ticket-stage" onPointerMove={track} onPointerDown={track} onPointerLeave={settle} onPointerUp={(e) => e.pointerType !== "mouse" && settle()} onPointerCancel={settle}>
        <motion.div className="ticket-tilt" style={reduce ? undefined : { rotateX, rotateY }}>
          <div ref={bodyScope} className="ticket-shadow">
            <div className="ticket">
              {/* Cuerpo */}
              <div className="ticket-main">
                <div className="ticket-band">
                  <span>Pase digital</span>
                  <span aria-hidden>✦</span>
                  <span>Dom 06.12 · 12–20 hrs</span>
                </div>

                <div className="relative grid min-h-[300px] px-5 pt-5 pb-6 sm:px-8 sm:pt-7 sm:pb-8">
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
                        <div>
                          <p className="font-mono text-xs tracking-[0.2em] uppercase">Inscripción gratuita</p>
                          <h3 className="mt-1 text-4xl leading-[0.9] text-[var(--ink)] sm:text-5xl">
                            Obtén tu entrada liberada
                          </h3>
                        </div>

                        <Campo label="Nombre" name="nombre" autoComplete="name" error={errores.nombre} disabled={estado === "sending"} />
                        <Campo label="Email" name="email" type="email" inputMode="email" autoComplete="email" error={errores.email} disabled={estado === "sending"} />

                        {/* Honeypot */}
                        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                          <label>
                            Empresa <input name="empresa" tabIndex={-1} autoComplete="off" />
                          </label>
                        </div>

                        <button type="submit" disabled={estado === "sending"} className="ticket-btn press">
                          <AnimatePresence mode="popLayout" initial={false}>
                            <motion.span
                              key={estado}
                              initial={{ opacity: 0, filter: "blur(2px)" }}
                              animate={{ opacity: 1, filter: "blur(0px)" }}
                              exit={{ opacity: 0, filter: "blur(2px)" }}
                              transition={{ duration: 0.16, ease: EASE_OUT }}
                              className="inline-flex items-center gap-2"
                            >
                              {estado === "sending" ? (
                                <>
                                  <span className="spinner" aria-hidden /> Validando…
                                </>
                              ) : (
                                <>Liberar mi entrada →</>
                              )}
                            </motion.span>
                          </AnimatePresence>
                        </button>
                        <p className="font-mono text-[11px] leading-snug opacity-80">
                          Te enviaremos el pase a tu correo. Sin spam, sólo info del evento.
                        </p>
                      </motion.form>
                    ) : (
                      resultado && (
                        <motion.div key="done" {...swap} className="grid content-start gap-4" role="status" aria-live="polite">
                          <p className="font-mono text-xs tracking-[0.2em] uppercase">Inscripción validada</p>
                          <h3 className="text-4xl leading-[0.9] text-[var(--ink)] break-words sm:text-5xl">
                            ¡Nos vemos, {resultado.nombre.split(" ")[0]}!
                          </h3>

                          <div className="relative mt-1 w-fit">
                            <p className="font-mono text-[11px] tracking-[0.2em] uppercase">Tu código de acceso</p>
                            <motion.p
                              className="code-chip"
                              initial={reduce ? { opacity: 0 } : { clipPath: "inset(0 100% 0 0)" }}
                              animate={reduce ? { opacity: 1 } : { clipPath: "inset(0 0% 0 0)" }}
                              transition={{ duration: 0.5, delay: 0.22, ease: EASE_OUT }}
                            >
                              {resultado.code}
                            </motion.p>
                          </div>

                          <p className="font-mono text-xs leading-relaxed break-words">
                            {resultado.simulated
                              ? `Modo prueba: el correo a ${resultado.email} fue simulado.`
                              : `Enviamos el pase a ${resultado.email}. Muéstralo en la puerta.`}
                          </p>

                          <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={copiar} className="ticket-btn ticket-btn--sm press">
                              Copiar código
                            </button>
                            <button type="button" onClick={otraPersona} className="ticket-btn ticket-btn--ghost ticket-btn--sm press">
                              Inscribir a otra persona
                            </button>
                          </div>

                          {/* Sello: el lead del momento de éxito */}
                          <motion.div
                            aria-hidden
                            className="stamp"
                            initial={reduce ? { opacity: 0, rotate: -12 } : { opacity: 0, scale: 1.55, rotate: -24 }}
                            animate={reduce ? { opacity: 1, rotate: -12 } : { opacity: 1, scale: 1, rotate: -12 }}
                            transition={reduce ? { duration: 0.2 } : { type: "spring", duration: 0.45, bounce: 0.35, delay: 0.06 }}
                          >
                            <span>Validado</span>
                            <small>Market 420 · 06.12</small>
                          </motion.div>
                        </motion.div>
                      )
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Talón */}
              <div className="ticket-stub">
                <div className="grid gap-1">
                  <span className="font-mono text-[10px] tracking-[0.25em] uppercase">Admite uno</span>
                  <span className="text-3xl leading-none">{resultado ? "Válida" : "Liberada"}</span>
                </div>
                <div className="grid gap-1">
                  <span className="font-mono text-[10px] tracking-[0.25em] uppercase">Nº</span>
                  <span className="font-mono text-lg leading-none font-bold">{resultado?.code ?? "M420-····"}</span>
                </div>
                <Barcode seed={resultado?.code ?? "MARKET420"} />
              </div>
              {!reduce && <motion.div aria-hidden className="ticket-glare" style={{ background: glare }} />}
            </div>
          </div>
        </motion.div>
      </div>

      <Toaster
        position="bottom-center"
        offset={20}
        mobileOffset={16}
        style={
          {
            "--normal-bg": "var(--text)",
            "--normal-text": "var(--paper)",
            "--normal-border": "var(--text)",
            "--border-radius": "0px",
            fontFamily: "var(--font-mono)",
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
      <label htmlFor={id} className="font-mono text-xs font-bold tracking-[0.2em] uppercase">
        {label}
      </label>
      <input
        id={id}
        name={name}
        required
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : undefined}
        className="ticket-input"
        {...props}
      />
      {error && (
        <p id={`${id}-err`} className="font-mono text-xs font-bold">
          ✕ {error}
        </p>
      )}
    </div>
  );
}

function Barcode({ seed }: { seed: string }) {
  const bars = useMemo(() => {
    let h = 2166136261;
    const out: number[] = [];
    for (let i = 0; i < 34; i++) {
      h ^= seed.charCodeAt(i % seed.length) + i;
      h = Math.imul(h, 16777619) >>> 0;
      out.push((h % 4) + 1);
    }
    return out;
  }, [seed]);
  return (
    <div className="barcode" aria-hidden>
      {bars.map((w, i) => (
        <span key={i} style={{ flexGrow: w, opacity: i % 2 ? 0 : 1 }} />
      ))}
    </div>
  );
}
