import { useCallback, useEffect, useRef } from "react";
import { DockPosition } from "../types/ballSettings";

interface FloatingAnimationOptions {
  anchorX?: number;
  baseThreadLength?: number;
  attachOffsetPx?: number;
  stiffness?: number;
  damping?: number;
  idleMotion?: boolean;
  dockPosition?: DockPosition;
  disabled?: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Elastic bungee-thread spring physics anchored to the top pin.
 * Updates only GPU-composited `transform` and the SVG path `d` attribute inside RAF,
 * honors `prefers-reduced-motion`, and cleans up its animation frame on unmount.
 */
export function useFloatingAnimation(options: FloatingAnimationOptions = {}) {
  const {
    anchorX = 70,
    baseThreadLength = 46,
    attachOffsetPx = 2,
    stiffness = 225,
    damping = 6.2,
    idleMotion = true,
    dockPosition = "right",
    disabled = false,
  } = options;
  const cordRestLength = Math.max(18, baseThreadLength - 1 + attachOffsetPx);

  const ballRef = useRef<HTMLButtonElement | null>(null);
  const threadPathRef = useRef<SVGPathElement | null>(null);

  const physicsRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    targetX: 0,
    targetY: 0,
    dragging: false,
  });

  const applyImpulse = useCallback((vx: number, vy: number) => {
    physicsRef.current.vx += vx;
    physicsRef.current.vy += vy;
  }, []);

  const setPullTarget = useCallback(
    (dx: number, dy: number) => {
      const p = physicsRef.current;
      p.dragging = true;
      const spanX = Math.max(260, window.innerWidth - 160);
      const minX =
        dockPosition === "left"
          ? -48
          : dockPosition === "center"
            ? -spanX * 0.5
            : -spanX;
      const maxX =
        dockPosition === "left"
          ? spanX
          : dockPosition === "center"
            ? spanX * 0.5
            : 48;
      const maxDown = Math.max(260, window.innerHeight - 130);
      p.targetX = clamp(dx, minX, maxX);
      p.targetY = clamp(dy, -14, maxDown);
    },
    [dockPosition]
  );

  const releasePull = useCallback(() => {
    const p = physicsRef.current;
    p.dragging = false;
    p.targetX = 0;
    p.targetY = 0;
  }, []);

  useEffect(() => {
    const ball = ballRef.current;
    const threadPath = threadPathRef.current;
    if (!ball || !threadPath) return;

    const resetRestPose = () => {
      ball.style.transform = "translate3d(0, 0, 0) rotate(0deg) scale(1, 1)";
      threadPath.setAttribute(
        "d",
        `M ${anchorX} 0 Q ${anchorX} ${cordRestLength * 0.5} ${anchorX} ${cordRestLength}`
      );
      threadPath.style.strokeWidth = "2.2";
    };

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (disabled || mediaQuery.matches) {
      resetRestPose();
      return;
    }

    let rafId = 0;
    let prevTime = performance.now();
    const startTime = prevTime;

    const tick = (now: number) => {
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      const p = physicsRef.current;
      const elapsedSec = (now - startTime) / 1000;

      const idleX =
        p.dragging || !idleMotion ? 0 : Math.sin(elapsedSec * 1.55) * 3.0;
      const idleY =
        p.dragging || !idleMotion ? 0 : Math.sin(elapsedSec * 2.3) * 2.2;

      const goalX = p.targetX + idleX;
      const goalY = p.targetY + idleY;

      const k = p.dragging ? 420 : stiffness;
      const c = p.dragging ? 26 : damping;

      const ax = (goalX - p.x) * k - p.vx * c;
      const ay = (goalY - p.y) * k - p.vy * c;

      p.vx += ax * dt;
      p.vy += ay * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const cordY = Math.max(18, cordRestLength + p.y);
      const cordAngleDeg = clamp(
        (Math.atan2(p.x, cordY) * 180) / Math.PI,
        -45,
        45
      );
      const stretchFactor = clamp(
        1 + p.y * 0.0022 - Math.abs(p.x) * 0.0005,
        0.86,
        1.2
      );
      const squashX = 1 / Math.sqrt(stretchFactor);

      ball.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0) rotate(${cordAngleDeg.toFixed(2)}deg) scale(${squashX.toFixed(3)}, ${stretchFactor.toFixed(3)})`;

      const endX = anchorX + p.x;
      const endY = cordY;
      const ctrlX = anchorX + p.x * 0.45 - p.vx * 0.025;
      const ctrlY = endY * 0.5;

      threadPath.setAttribute(
        "d",
        `M ${anchorX} 0 Q ${ctrlX.toFixed(2)} ${ctrlY.toFixed(2)} ${endX.toFixed(2)} ${endY.toFixed(2)}`
      );

      const totalStretch = Math.hypot(p.x, Math.max(0, p.y));
      const strokeWidth = clamp(2.3 - totalStretch * 0.0025, 1.35, 2.3);
      threadPath.style.strokeWidth = strokeWidth.toFixed(2);

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      resetRestPose();
    };
  }, [anchorX, cordRestLength, stiffness, damping, idleMotion, disabled]);

  return {
    ballRef,
    threadPathRef,
    applyImpulse,
    setPullTarget,
    releasePull,
  };
}
