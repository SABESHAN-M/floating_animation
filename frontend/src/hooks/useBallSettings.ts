import { useCallback, useEffect, useState } from "react";
import {
  BallSettings,
  DEFAULT_BALL_SETTINGS,
  DEFAULT_GENERATED_SHAPE,
  GeneratedShapeParams,
  isValidBallShape,
  isValidHotkey,
} from "../types/ballSettings";

const STORAGE_KEY = "floation_icon.ball_settings.v1";

function sanitizeGeneratedShape(raw: unknown): GeneratedShapeParams {
  if (!raw || typeof raw !== "object") return DEFAULT_GENERATED_SHAPE;
  const candidate = raw as Partial<GeneratedShapeParams>;
  return {
    points:
      typeof candidate.points === "number"
        ? Math.min(12, Math.max(4, Math.round(candidate.points)))
        : DEFAULT_GENERATED_SHAPE.points,
    innerRatio:
      typeof candidate.innerRatio === "number"
        ? Math.min(0.85, Math.max(0.42, candidate.innerRatio))
        : DEFAULT_GENERATED_SHAPE.innerRatio,
    smooth:
      typeof candidate.smooth === "boolean"
        ? candidate.smooth
        : DEFAULT_GENERATED_SHAPE.smooth,
    seed:
      typeof candidate.seed === "number"
        ? candidate.seed
        : DEFAULT_GENERATED_SHAPE.seed,
  };
}

function loadStoredSettings(): BallSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BALL_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BallSettings>;
    return {
      shape: isValidBallShape(parsed.shape)
        ? parsed.shape
        : DEFAULT_BALL_SETTINGS.shape,
      generatedShape: sanitizeGeneratedShape(parsed.generatedShape),
      colorHex:
        typeof parsed.colorHex === "string"
          ? parsed.colorHex
          : DEFAULT_BALL_SETTINGS.colorHex,
      label:
        typeof parsed.label === "string"
          ? parsed.label.slice(0, 4)
          : DEFAULT_BALL_SETTINGS.label,
      sizePx:
        typeof parsed.sizePx === "number"
          ? Math.min(76, Math.max(44, parsed.sizePx))
          : DEFAULT_BALL_SETTINGS.sizePx,
      threadLength:
        typeof parsed.threadLength === "number"
          ? Math.min(100, Math.max(24, parsed.threadLength))
          : DEFAULT_BALL_SETTINGS.threadLength,
      bounceMode:
        parsed.bounceMode === "calm" ||
        parsed.bounceMode === "bouncy" ||
        parsed.bounceMode === "elastic"
          ? parsed.bounceMode
          : DEFAULT_BALL_SETTINGS.bounceMode,
      dockPosition:
        parsed.dockPosition === "left" ||
        parsed.dockPosition === "center" ||
        parsed.dockPosition === "right"
          ? parsed.dockPosition
          : DEFAULT_BALL_SETTINGS.dockPosition,
      idleMotion:
        typeof parsed.idleMotion === "boolean"
          ? parsed.idleMotion
          : DEFAULT_BALL_SETTINGS.idleMotion,
      opacityPercent:
        typeof parsed.opacityPercent === "number"
          ? Math.min(100, Math.max(45, parsed.opacityPercent))
          : DEFAULT_BALL_SETTINGS.opacityPercent,
      alwaysOnTop:
        typeof parsed.alwaysOnTop === "boolean"
          ? parsed.alwaysOnTop
          : DEFAULT_BALL_SETTINGS.alwaysOnTop,
      hotkey: isValidHotkey(parsed.hotkey)
        ? parsed.hotkey
        : DEFAULT_BALL_SETTINGS.hotkey,
    };
  } catch {
    return DEFAULT_BALL_SETTINGS;
  }
}

/**
 * Manages persisted customization and behavior settings for the floating pendant.
 */
export function useBallSettings() {
  const [settings, setSettings] = useState<BallSettings>(loadStoredSettings);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota or restricted context errors.
    }
  }, [settings]);

  useEffect(() => {
    window.electronAPI?.setAlwaysOnTop(settings.alwaysOnTop);
  }, [settings.alwaysOnTop]);

  useEffect(() => {
    window.electronAPI?.setGlobalHotkey(settings.hotkey);
  }, [settings.hotkey]);

  const updateSettings = useCallback((patch: Partial<BallSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_BALL_SETTINGS);
  }, []);

  return { settings, updateSettings, resetSettings };
}
