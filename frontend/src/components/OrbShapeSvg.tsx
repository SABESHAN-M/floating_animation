import { useId } from "react";
import botIcon from "../assets/icons/shapes/bot.svg";
import boltIcon from "../assets/icons/shapes/bolt.svg";
import catIcon from "../assets/icons/shapes/cat.svg";
import gemIcon from "../assets/icons/shapes/gem.svg";
import heartIcon from "../assets/icons/shapes/heart.svg";
import rocketIcon from "../assets/icons/shapes/rocket.svg";
import starIcon from "../assets/icons/shapes/star.svg";
import {
  BallPalette,
  BallShape,
  buildGeneratedSvgPath,
  DEFAULT_GENERATED_SHAPE,
  GeneratedShapeParams,
} from "../types/ballSettings";

interface OrbShapeSvgProps {
  shape: BallShape;
  generatedShape?: GeneratedShapeParams;
  palette?: Partial<BallPalette>;
  animate?: boolean;
  className?: string;
}

const DOWNLOADED_SHAPE_ICONS: Partial<Record<BallShape, string>> = {
  star: starIcon,
  gem: gemIcon,
  heart: heartIcon,
  cat: catIcon,
  bot: botIcon,
  rocket: rocketIcon,
  bolt: boltIcon,
};

export function isSilhouetteShape(shape: BallShape): boolean {
  return shape !== "ball";
}

/**
 * Renders downloaded realistic 3D icon assets for preset shapes,
 * a 3D preview sphere for `ball`, and procedural geometry for `generated`.
 */
export function OrbShapeSvg({
  shape,
  generatedShape = DEFAULT_GENERATED_SHAPE,
  palette = {},
  animate = false,
  className,
}: OrbShapeSvgProps) {
  const uid = useId();
  const bodyGradId = `${uid}-body`;
  const specGradId = `${uid}-spec`;

  const animClass = animate ? `orb-shape-anim--${shape}` : undefined;

  const iconSrc = DOWNLOADED_SHAPE_ICONS[shape];
  if (iconSrc) {
    const classes = [
      className,
      shape === "rocket" ? "orb-shape-rocket" : undefined,
      animClass,
    ]
      .filter(Boolean)
      .join(" ");
    return (
      <img
        src={iconSrc}
        alt=""
        draggable={false}
        className={classes}
        aria-hidden="true"
      />
    );
  }

  const specular = palette.specular ?? "#f2fffd";
  const highlight = palette.highlight ?? "#7fd9d2";
  const mid = palette.mid ?? "#2b9e96";
  const shade = palette.shade ?? "#18585f";
  const deep = palette.deep ?? "#0b222d";
  const rimBounce = palette.rimBounce ?? "#7ab8bf";
  const border = palette.border ?? "rgba(180, 225, 220, 0.5)";

  if (shape === "ball") {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <radialGradient id={bodyGradId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor={specular} />
            <stop offset="32%" stopColor={mid} />
            <stop offset="78%" stopColor={shade} />
            <stop offset="100%" stopColor={deep} />
          </radialGradient>
        </defs>
        <circle
          cx="12"
          cy="12"
          r="9"
          fill={`url(#${bodyGradId})`}
          stroke={border}
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  const genClasses = [className, animClass].filter(Boolean).join(" ");

  return (
    <svg className={genClasses} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <radialGradient id={bodyGradId} cx="32%" cy="26%" r="76%">
          <stop offset="0%" stopColor={highlight} />
          <stop offset="34%" stopColor={mid} />
          <stop offset="72%" stopColor={shade} />
          <stop offset="92%" stopColor={deep} />
          <stop offset="100%" stopColor={rimBounce} />
        </radialGradient>
        <radialGradient id={specGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={specular} stopOpacity="0.88" />
          <stop offset="55%" stopColor={specular} stopOpacity="0.25" />
          <stop offset="100%" stopColor={specular} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path
        d={buildGeneratedSvgPath(generatedShape)}
        fill={`url(#${bodyGradId})`}
        stroke={border}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <ellipse cx="25" cy="23" rx="9" ry="5.5" fill={`url(#${specGradId})`} />
    </svg>
  );
}
