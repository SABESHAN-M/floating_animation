export type BounceMode = "calm" | "bouncy" | "elastic";

export type DockPosition = "left" | "center" | "right";

export type HotkeyPreset =
  | "CommandOrControl+Shift+Space"
  | "Alt+Space"
  | "CommandOrControl+Alt+A"
  | "F9";

export type BallShape =
  | "ball"
  | "star"
  | "gem"
  | "heart"
  | "bot"
  | "rocket"
  | "bolt"
  | "cat"
  | "generated";

export interface GeneratedShapeParams {
  points: number;
  innerRatio: number;
  smooth: boolean;
  seed: number;
}

export interface BallSettings {
  shape: BallShape;
  generatedShape: GeneratedShapeParams;
  colorHex: string;
  label: string;
  sizePx: number;
  threadLength: number;
  bounceMode: BounceMode;
  dockPosition: DockPosition;
  idleMotion: boolean;
  opacityPercent: number;
  alwaysOnTop: boolean;
  hotkey: HotkeyPreset;
}

export interface ColorPreset {
  id: string;
  name: string;
  hex: string;
}

export interface ShapeOption {
  id: BallShape;
  label: string;
}

export const SHAPE_OPTIONS: ShapeOption[] = [
  { id: "ball", label: "Ball" },
  { id: "star", label: "Star" },
  { id: "gem", label: "Gem" },
  { id: "heart", label: "Heart" },
  { id: "cat", label: "Cat" },
  { id: "bot", label: "Bot" },
  { id: "rocket", label: "Rocket" },
  { id: "bolt", label: "Bolt" },
  { id: "generated", label: "Generated" },
];

/**
 * Fraction of pendant height from top of bounding box to the shape's top thread attachment point.
 */
export const SHAPE_ATTACH_RATIO: Record<BallShape, number> = {
  ball: 0.04,
  star: 0.09,
  gem: 0.27,
  heart: 0.28,
  cat: 0.32,
  bot: 0.12,
  rocket: 0.09,
  bolt: 0.11,
  generated: 0.12,
};

export const COLOR_PRESETS: ColorPreset[] = [
  { id: "pearl-teal", name: "Pearl Teal", hex: "#2b9e96" },
  { id: "sapphire", name: "Sapphire", hex: "#2563eb" },
  { id: "gold", name: "Warm Gold", hex: "#d99b26" },
  { id: "ruby", name: "Ruby", hex: "#c82848" },
  { id: "jade", name: "Jade", hex: "#1e8a64" },
  { id: "titanium", name: "Titanium", hex: "#8b95a5" },
  { id: "quartz", name: "Rose Quartz", hex: "#d66c84" },
  { id: "obsidian", name: "Obsidian", hex: "#334155" },
];

export const LABEL_PRESETS = ["AI", "✦", "⚡", "●"];

export const BOUNCE_PHYSICS: Record<
  BounceMode,
  { label: string; stiffness: number; damping: number }
> = {
  calm: { label: "Calm", stiffness: 180, damping: 14 },
  bouncy: { label: "Bouncy", stiffness: 225, damping: 6.2 },
  elastic: { label: "Super Elastic", stiffness: 270, damping: 4.1 },
};

export const DOCK_POSITIONS: Array<{ id: DockPosition; label: string }> = [
  { id: "left", label: "Top-Left" },
  { id: "center", label: "Top-Center" },
  { id: "right", label: "Top-Right" },
];

export const HOTKEY_OPTIONS: Array<{ id: HotkeyPreset; label: string }> = [
  { id: "CommandOrControl+Shift+Space", label: "Ctrl+Shift+Space" },
  { id: "Alt+Space", label: "Alt+Space" },
  { id: "CommandOrControl+Alt+A", label: "Ctrl+Alt+A" },
  { id: "F9", label: "F9" },
];

export const DEFAULT_GENERATED_SHAPE: GeneratedShapeParams = {
  points: 7,
  innerRatio: 0.64,
  smooth: true,
  seed: 1,
};

export const DEFAULT_BALL_SETTINGS: BallSettings = {
  shape: "ball",
  generatedShape: DEFAULT_GENERATED_SHAPE,
  colorHex: "#2b9e96",
  label: "AI",
  sizePx: 58,
  threadLength: 46,
  bounceMode: "bouncy",
  dockPosition: "right",
  idleMotion: true,
  opacityPercent: 100,
  alwaysOnTop: true,
  hotkey: "CommandOrControl+Shift+Space",
};

export function isValidBallShape(value: unknown): value is BallShape {
  return SHAPE_OPTIONS.some((option) => option.id === value);
}

export function isValidHotkey(value: unknown): value is HotkeyPreset {
  return HOTKEY_OPTIONS.some((option) => option.id === value);
}

export function formatHotkeyLabel(hotkey: HotkeyPreset): string {
  return (
    HOTKEY_OPTIONS.find((item) => item.id === hotkey)?.label ??
    "Ctrl+Shift+Space"
  );
}

/**
 * Generates new procedural polygon/bloom shape parameters distinct from the previous seed.
 */
export function generateRandomShapeParams(
  prev?: GeneratedShapeParams
): GeneratedShapeParams {
  const points = 5 + Math.floor(Math.random() * 6);
  const innerRatio = Number((0.46 + Math.random() * 0.34).toFixed(2));
  const smooth = Math.random() > 0.42;
  const seed = (prev?.seed ?? 0) + 1;
  return { points, innerRatio, smooth, seed };
}

/**
 * Builds a closed SVG path inside a 64x64 viewBox whose top vertex aligns with the thread.
 */
export function buildGeneratedSvgPath(params: GeneratedShapeParams): string {
  const cx = 32;
  const cy = 33;
  const outerR = 27;
  const innerR = outerR * Math.min(0.85, Math.max(0.42, params.innerRatio));
  const count = Math.min(12, Math.max(4, Math.round(params.points)));
  const totalVertices = count * 2;
  const vertices: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < totalVertices; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / count;
    const radius = i % 2 === 0 ? outerR : innerR;
    vertices.push({
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
    });
  }

  if (!params.smooth) {
    return (
      vertices
        .map(
          (pt, idx) =>
            `${idx === 0 ? "M" : "L"}${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`
        )
        .join(" ") + " Z"
    );
  }

  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });

  const firstMid = mid(vertices[vertices.length - 1], vertices[0]);
  const commands = [`M${firstMid.x.toFixed(2)} ${firstMid.y.toFixed(2)}`];
  for (let i = 0; i < vertices.length; i += 1) {
    const curr = vertices[i];
    const next = vertices[(i + 1) % vertices.length];
    const m = mid(curr, next);
    commands.push(
      `Q${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${m.x.toFixed(2)} ${m.y.toFixed(2)}`
    );
  }
  commands.push("Z");
  return commands.join(" ");
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [43, 158, 150];
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return [43, 158, 150];
  return [r, g, b];
}

function mixRgb(
  rgb: [number, number, number],
  target: [number, number, number],
  ratio: number
): string {
  const r = Math.round(rgb[0] * (1 - ratio) + target[0] * ratio);
  const g = Math.round(rgb[1] * (1 - ratio) + target[1] * ratio);
  const b = Math.round(rgb[2] * (1 - ratio) + target[2] * ratio);
  return `rgb(${r}, ${g}, ${b})`;
}

export interface BallPalette {
  specular: string;
  highlight: string;
  mid: string;
  shade: string;
  deep: string;
  rimBounce: string;
  facetLight: string;
  facetDark: string;
  border: string;
  ring: string;
  threadTip: string;
}

/**
 * Generates physically-plausible 3D studio lighting stops (warm key light,
 * cool-shifted core shadow, and bounce rim light) from any hex color.
 */
export function buildBallPalette(colorHex: string): BallPalette {
  const base = parseHex(colorHex);
  return {
    specular: mixRgb(base, [255, 252, 244], 0.84),
    highlight: mixRgb(base, [255, 248, 236], 0.42),
    mid: `rgb(${base[0]}, ${base[1]}, ${base[2]})`,
    shade: mixRgb(base, [14, 24, 48], 0.46),
    deep: mixRgb(base, [6, 10, 22], 0.8),
    rimBounce: mixRgb(base, [216, 234, 255], 0.34),
    facetLight: mixRgb(base, [255, 250, 242], 0.3),
    facetDark: mixRgb(base, [10, 18, 36], 0.52),
    border: `rgba(${base[0]}, ${base[1]}, ${base[2]}, 0.62)`,
    ring: `rgba(${base[0]}, ${base[1]}, ${base[2]}, 0.88)`,
    threadTip: mixRgb(base, [226, 232, 240], 0.35),
  };
}
