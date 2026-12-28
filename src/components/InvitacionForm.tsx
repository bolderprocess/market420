import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

/**
 * Captura de correo para la próxima edición.
 * Usa el mismo endpoint de siempre (POST /api/registro → Supabase `tickets` + Resend):
 * sólo cambia la interfaz, el backend queda intacto.
 */

type Estado = "idle" | "sending" | "done";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function InvitacionForm() {
  const reduce = useReducedMotion();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  const [estado, setEstado] = useState<Estado>("idle");
  const [error, setError] = useState<string | null>(null);
  // Validamos en vivo sólo después del primer intento: nunca regañar mientras se escribe.
  const [touched, setTouched] = useState(false);
  const [email, setEmail] = useState("");
  const [existing, setExisting] = useState(false);

  useEffect(() => {
    if (estado === "done") doneRef.current?.focus({ preventScroll: true });
  }, [estado]);

  const validar = (v: string) => (EMAIL_RE.test(v.trim()) ? null : v.trim() ? "Ese correo no se ve bien. Revísalo." : "Escribe tu correo.");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (estado === "sending") return;
    setTouched(true);

    const err = validar(email);
    setError(err);
    if (err) {
      inputRef.current?.focus();
      return;
    }

    // Honeypot: un bot lo llena, una persona no lo ve.
    const trampa = new FormData(e.currentTarget).get("empresa");
    if (trampa) {
      setEstado("done");
      return;
    }

    setEstado("sending");
    try {
      const res = await fetch("/api/registro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error ?? "No pudimos guardar tu correo. Intenta otra vez.");
        setEstado("idle");
        requestAnimationFrame(() => inputRef.current?.focus());
        return;
      }
      setExisting(!!data.existing);
      setEstado("done");
    } catch {
      setError("Sin conexión. Intenta otra vez.");
      setEstado("idle");
    }
  }

  const swap = reduce
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.2 } },
        exit: { opacity: 0, transition: { duration: 0.12 } },
      }
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE_OUT } },
        exit: { opacity: 0, y: -4, filter: "blur(2px)", transition: { duration: 0.15, ease: EASE_OUT } },
      };

  const sending = estado === "sending";
  const errId = `${id}-err`;

  return (
    <div className="grid" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        {estado !== "done" ? (
          <motion.form key="form" {...swap} onSubmit={onSubmit} noValidate className="grid gap-3">
            <label htmlFor={id} className="label">
              Tu correo
            </label>

            <div className="grid gap-2.5 sm:grid-cols-[1fr_auto] sm:gap-0">
              <input
                ref={inputRef}
                id={id}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="nombre@correo.cl"
                value={email}
                disabled={sending}
                aria-invalid={!!error}
                aria-describedby={error ? errId : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (touched) setError(validar(e.target.value));
                }}
                className="field"
              />

              <button type="submit" disabled={sending} aria-busy={sending} className="submit">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={sending ? "sending" : "idle"}
                    initial={{ opacity: 0, filter: "blur(2px)" }}
                    animate={{ opacity: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, filter: "blur(2px)" }}
                    transition={{ duration: 0.16, ease: EASE_OUT }}
                    className="inline-flex items-center justify-center gap-2.5"
                  >
                    {sending ? (
                      <>
                        <span className="spinner" aria-hidden /> Enviando
                      </>
                    ) : (
                      "Quiero la invitación"
                    )}
                  </motion.span>
                </AnimatePresence>
              </button>
            </div>

            {/* Espacio reservado: el error aparece sin empujar nada. */}
            <div className="min-h-5">
              <AnimatePresence initial={false}>
                {error && (
                  <motion.p
                    key="err"
                    id={errId}
                    role="alert"
                    initial={{ opacity: 0, y: reduce ? 0 : -2 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: EASE_OUT } }}
                    exit={{ opacity: 0, transition: { duration: 0.1 } }}
                    className="text-[13px] leading-5 font-medium"
                  >
                    <span aria-hidden>× </span>
                    {error}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <p className="-mt-1 text-[13px] leading-snug text-[var(--ink-3)]">
              Sólo te escribimos para avisarte de Market420. Nada de spam.
            </p>

            {/* Honeypot */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label>
                Empresa <input name="empresa" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
          </motion.form>
        ) : (
          <motion.div key="done" {...swap} className="grid content-start gap-3">
            <div className="flex items-center gap-3">
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden className="shrink-0">
                <motion.path
                  d="M3 11.5 L8.5 17 L19 5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.25"
                  strokeLinecap="square"
                  initial={{ pathLength: reduce ? 1 : 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.36, delay: 0.12, ease: EASE_OUT }}
                />
              </svg>
              <h3 ref={doneRef} tabIndex={-1} className="text-[1.35rem] leading-tight font-semibold tracking-[-0.015em] outline-none">
                {existing ? "Ya estabas en la lista." : "Estás dentro."}
              </h3>
            </div>
            <p className="max-w-[44ch] text-[15px] leading-relaxed break-words text-[var(--ink-2)]">
              Cuando anunciemos la próxima edición, la invitación llega directo a{" "}
              <span className="font-medium text-[var(--ink)]">{email.trim().toLowerCase()}</span>. Sin algoritmo de
              por medio.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
