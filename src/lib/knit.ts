// Matriz de punto jersey: cada celda de un patrón es una puntada en V (dos "patas"
// inclinadas). Las patas bajan 6 unidades sobre la fila siguiente, igual que en el
// tejido real, así que las filas se encajan unas con otras.
// Unidad base: 20 × 20 por puntada. Todo se dibuja como <path> vectorial estático.

export const STITCH = 20;
/** Lo que una puntada sobresale hacia la fila de abajo. */
export const OVERHANG = 6;

/** Hilos: cada letra del patrón apunta a un token de color del tema activo. */
export const YARN: Record<string, string> = {
  w: "var(--y-snow)",
  p: "var(--y-pink)",
  g: "var(--y-green)",
  y: "var(--y-gold)",
  r: "var(--y-red)",
  b: "var(--y-blue)",
  o: "var(--y-orange)",
};

function leg(x0: number, y0: number) {
  return (
    `M${x0 + 1} ${y0 + 1}L${x0 + 9.3} ${y0 + 8}V${y0 + 26}L${x0 + 1} ${y0 + 19}Z` +
    `M${x0 + 19} ${y0 + 1}L${x0 + 10.7} ${y0 + 8}V${y0 + 26}L${x0 + 19} ${y0 + 19}Z`
  );
}

/** Todas las puntadas marcadas con `ch` en un solo trazado. */
export function pathOf(rows: string[], ch: string): string {
  let d = "";
  rows.forEach((row, r) => [...row].forEach((c, i) => c === ch && (d += leg(i * STITCH, r * STITCH))));
  return d;
}

/** Agrupa las puntadas por color: un solo <path> por hilo. */
export function stitchPaths(rows: string[]): { color: string; d: string }[] {
  const byChar = new Map<string, string>();
  rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (!YARN[ch]) return;
      byChar.set(ch, (byChar.get(ch) ?? "") + leg(c * STITCH, r * STITCH));
    });
  });
  return [...byChar].map(([ch, d]) => ({ color: YARN[ch], d }));
}

export const size = (rows: string[]) => ({
  cols: Math.max(...rows.map((r) => r.length)),
  rows: rows.length,
});

// ── Cenefas (se repiten en horizontal) ──────────────────────────
export const BANDS = {
  // Borde superior/inferior del afiche: rosa, blanco y verde alternados.
  fairisle: ["pppp", "....", "w.w.", ".g.g", "w.w.", "....", "pppp"],
  // Cenefa fina para separar bloques.
  thin: ["w.g.", "pppp", ".g.w"],
  // Ribete del pase.
  ribbon: ["pp", "w.", "pp"],
} satisfies Record<string, string[]>;

// ── Motivos (iconos tejidos del afiche) ─────────────────────────
export const MOTIFS = {
  leaf: [
    "....g....",
    "....g....",
    ".g..g..g.",
    ".g..g..g.",
    "..g.g.g..",
    "g.g.g.g.g",
    ".gg.g.gg.",
    "..ggggg..",
    "....g....",
    "....g....",
  ],
  tree: [
    "....y....",
    "...ggg...",
    "..ggggg..",
    "...ggg...",
    ".ggggggg.",
    "..ggggg..",
    "ggggggggg",
    "....r....",
  ],
  gift: [
    "..w...w..",
    "...w.w...",
    "oooowoooo",
    "oooowoooo",
    "wwwwwwwww",
    "oooowoooo",
    "oooowoooo",
  ],
  pizza: [
    "...y...",
    "..yry..",
    "..yyy..",
    ".yyyry.",
    ".yryyy.",
    "yyyyyyy",
  ],
  mug: [
    "wwwww..",
    "wyyyw..",
    "wyyywww",
    "wyyyw.w",
    "wyyywww",
    "wyyyw..",
    "wwwww..",
  ],
  note: [
    ".bbbbbb",
    ".b....b",
    ".b....b",
    ".b....b",
    "bb...bb",
    "bb...bb",
  ],
  star: [
    "...w...",
    ".w.w.w.",
    "..www..",
    "wwwwwww",
    "..www..",
    ".w.w.w.",
    "...w...",
  ],
  // ── Iconos protagonistas del afiche (para los motivos flotantes) ──
  // Calavera tejida: cráneo, cuencas huecas, nariz y dentadura en puntada.
  skull: [
    "..wwwwwww..",
    ".wwwwwwwww.",
    "wwwwwwwwwww",
    "ww...w...ww",
    "ww...w...ww",
    "wwwwwwwwwww",
    ".wwww.wwww.",
    "..wwwwwww..",
    "..w.w.w.w..",
    "..wwwwwww..",
  ],
  // Ojo tejido: almendra blanca con iris dorado.
  eye: [
    "....wwwww....",
    "..ww.....ww..",
    ".w...yyy...w.",
    "w...yy.yy...w",
    ".w...yyy...w.",
    "..ww.....ww..",
    "....wwwww....",
  ],
  // Hoja de siete puntas del afiche.
  ganja: [
    "......g......",
    "......g......",
    "..g...g...g..",
    "..g...g...g..",
    "...g..g..g...",
    "g...g.g.g...g",
    ".gg.ggggg.gg.",
    "...ggggggg...",
    "gggg..g..gggg",
    "......g......",
    "......g......",
  ],
} satisfies Record<string, string[]>;

export type MotifName = keyof typeof MOTIFS;
export type BandName = keyof typeof BANDS;
