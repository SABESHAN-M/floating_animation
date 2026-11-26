import {
  CSSProperties,
  PointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useFloatingAnimation } from "../hooks/useFloatingAnimation";
import {
  BallSettings,
  BOUNCE_PHYSICS,
  buildBallPalette,
  SHAPE_ATTACH_RATIO,
} from "../types/ballSettings";
import { CircleMenu, PanelMode } from "./CircleMenu";
import { isSilhouetteShape, OrbShapeSvg } from "./OrbShapeSvg";
import "./FloatingOrb.css";

interface FloatingOrbProps {
  menuOpen: boolean;
  activePanel: PanelMode | null;
  settings: BallSettings;
  disabled?: boolean;
  onToggleMenu: () => void;
  onSelectPanel: (mode: PanelMode) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

const DRAG_THRESHOLD_PX = 5;
const BURST_PARTICLES = Array.from({ length: 10 }, (_, idx) => {
  const angle = (idx * Math.PI * 2) / 10;
  const dist = idx % 2 === 0 ? 54 : 38;
  return {
    id: idx,
    bx: `${(Math.cos(angle) * dist).toFixed(1)}px`,
    by: `${(Math.sin(angle) * dist).toFixed(1)}px`,
  };
});

export function FloatingOrb({
  menuOpen,
  activePanel,
  settings,
  disabled = false,
  onToggleMenu,
  onSelectPanel,
  onDragStateChange,
}: FloatingOrbProps) {
  const [dragging, setDragging] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const pointerStateRef = useRef<{
    pointerId: number;
    startScreenX: number;
    startScreenY: number;
    moved: boolean;
  } | null>(null);

  const shapeSignature = `${settings.shape}:${settings.generatedShape.seed}`;
  const prevShapeRef = useRef(shapeSignature);

  const palette = useMemo(
    () => buildBallPalette(settings.colorHex),
    [settings.colorHex]
  );
  const physics = BOUNCE_PHYSICS[settings.bounceMode];
  const attachOffsetPx = Math.round(
    settings.sizePx * SHAPE_ATTACH_RATIO[settings.shape]
  );

  const {
    ballRef,
    threadPathRef,
    applyImpulse,
    setPullTarget,
    releasePull,
  } = useFloatingAnimation({
    anchorX: 70,
    baseThreadLength: settings.threadLength,
    attachOffsetPx,
    stiffness: physics.stiffness,
    damping: physics.damping,
    idleMotion: settings.idleMotion,
    dockPosition: settings.dockPosition,
    disabled,
  });

  // Trigger a circle-bomb radial burst + spring bounce whenever the shape changes.
  useEffect(() => {
    if (prevShapeRef.current === shapeSignature) return;
    prevShapeRef.current = shapeSignature;

    setBurstKey((prev) => prev + 1);
    applyImpulse(52, 42);

    const timer = window.setTimeout(() => {
      setBurstKey(0);
    }, 420);

    return () => {
      window.clearTimeout(timer);
    };
  }, [applyImpulse, shapeSignature]);

  const anchorStyle = {
    "--ball-size": `${settings.sizePx}px`,
    "--thread-length": `${settings.threadLength}px`,
    "--orb-attach-y": `${attachOffsetPx}px`,
    "--orb-rest-opacity": (settings.opacityPercent / 100).toFixed(2),
    "--ball-specular": palette.specular,
    "--ball-highlight": palette.highlight,
    "--ball-mid": palette.mid,
    "--ball-shade": palette.shade,
    "--ball-deep": palette.deep,
    "--ball-rim-bounce": palette.rimBounce,
    "--ball-border": palette.border,
    "--ball-ring": palette.ring,
    "--thread-tip": palette.threadTip,
  } as CSSProperties;

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    pointerStateRef.current = {
      pointerId: event.pointerId,
      startScreenX: event.screenX,
      startScreenY: event.screenY,
      moved: false,
    };
    setDragging(true);
    onDragStateChange?.(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const state = pointerStateRef.current;
    if (!state || state.pointerId !== event.pointerId) return;

    const totalDx = event.screenX - state.startScreenX;
    const totalDy = event.screenY - state.startScreenY;

    if (!state.moved && Math.hypot(totalDx, totalDy) > DRAG_THRESHOLD_PX) {
      state.moved = true;
    }

    if (state.moved) {
      setPullTarget(totalDx, totalDy);
    }
  };

  const finishPull = (event: PointerEvent<HTMLButtonElement>) => {
    const state = pointerStateRef.current;
    if (!state || state.pointerId !== event.pointerId) return;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    pointerStateRef.current = null;
    setDragging(false);
    onDragStateChange?.(false);

    if (!state.moved) {
      applyImpulse(46, 32);
      onToggleMenu();
    } else {
      releasePull();
    }
  };

  const displayLabel = menuOpen ? "×" : settings.label || "AI";
  const customShape = isSilhouetteShape(settings.shape);

  return (
    <div className="pendulum-anchor" style={anchorStyle}>
      <span className="pendulum-pin" aria-hidden="true" />

      <svg
        className="pendulum-thread-svg"
        viewBox="0 0 140 120"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="threadGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(203, 213, 225, 0.9)" />
            <stop offset="100%" stopColor={palette.threadTip} />
          </linearGradient>
        </defs>
        <path
          ref={threadPathRef}
          className="pendulum-thread-path"
          d={`M 70 0 Q 70 ${(settings.threadLength - 1 + attachOffsetPx) * 0.5} 70 ${settings.threadLength - 1 + attachOffsetPx}`}
        />
      </svg>

      {burstKey > 0 && (
        <div key={burstKey} className="shape-bomb" aria-hidden="true">
          <span className="shape-bomb__shockwave" />
          {BURST_PARTICLES.map((particle) => (
            <span
              key={particle.id}
              className="shape-bomb__particle"
              style={
                {
                  "--bx": particle.bx,
                  "--by": particle.by,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}

      <button
        ref={ballRef}
        type="button"
        className={`floating-ball interactive-hit${customShape ? " floating-ball--custom-shape" : ""}${menuOpen ? " floating-ball--active" : ""}${dragging ? " floating-ball--dragging" : ""}${!settings.idleMotion ? " floating-ball--still" : ""}`}
        aria-label={
          menuOpen
            ? "Close circular quick menu (pull to stretch and bounce)"
            : "Open circular quick menu (pull to stretch and bounce)"
        }
        aria-expanded={menuOpen}
        disabled={disabled}
        onMouseEnter={() => {
          if (!dragging) applyImpulse(36, 14);
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPull}
        onPointerCancel={finishPull}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            applyImpulse(42, 26);
            onToggleMenu();
          }
        }}
      >
        <div
          key={shapeSignature}
          className={burstKey > 0 ? "floating-ball__content-morph" : undefined}
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {customShape ? (
            <>
              <OrbShapeSvg
                shape={settings.shape}
                generatedShape={settings.generatedShape}
                animate={settings.idleMotion && !dragging}
                className="floating-ball__shape-svg"
                palette={palette}
              />
              {menuOpen && (
                <span className="floating-ball__close-badge" aria-hidden="true">
                  ×
                </span>
              )}
            </>
          ) : (
            <>
              <span className="floating-ball__shine" aria-hidden="true" />
              <span className="floating-ball__glyph">{displayLabel}</span>
            </>
          )}
        </div>
      </button>

      {menuOpen && !dragging && (
        <CircleMenu
          ballSizePx={settings.sizePx}
          dockPosition={settings.dockPosition}
          activePanel={activePanel}
          onSelect={onSelectPanel}
        />
      )}
    </div>
  );
}
