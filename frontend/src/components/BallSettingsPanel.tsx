import { useMemo } from "react";
import {
  BallSettings,
  BOUNCE_PHYSICS,
  BounceMode,
  buildBallPalette,
  COLOR_PRESETS,
  DOCK_POSITIONS,
  generateRandomShapeParams,
  HOTKEY_OPTIONS,
  LABEL_PRESETS,
  SHAPE_OPTIONS,
} from "../types/ballSettings";
import { OrbShapeSvg } from "./OrbShapeSvg";
import "./BallSettingsPanel.css";

interface BallSettingsPanelProps {
  section?: "appearance" | "physics" | "all";
  settings: BallSettings;
  onUpdate: (patch: Partial<BallSettings>) => void;
  onReset: () => void;
}

const BOUNCE_MODES: BounceMode[] = ["calm", "bouncy", "elastic"];

export function BallSettingsPanel({
  section = "all",
  settings,
  onUpdate,
  onReset,
}: BallSettingsPanelProps) {
  const showAppearance = section === "all" || section === "appearance";
  const showPhysics = section === "all" || section === "physics";
  const palette = useMemo(
    () => buildBallPalette(settings.colorHex),
    [settings.colorHex]
  );

  return (
    <div className="ball-settings" aria-label="Ball customization and settings">
      {showAppearance && (
        <>
          <div className="ball-settings__group">
            <div className="ball-settings__label-row">
              <span>Icon / Shape</span>
              <button
                type="button"
                className="quick-panel__settings-btn"
                onClick={() =>
                  onUpdate({
                    shape: "generated",
                    generatedShape: generateRandomShapeParams(
                      settings.generatedShape
                    ),
                  })
                }
              >
                ✦ Generate New
              </button>
            </div>
            <div className="ball-settings__row" role="group" aria-label="Ball shape presets">
              {SHAPE_OPTIONS.map((option) => {
                const isSelected = settings.shape === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`shortcut-chip shape-chip${isSelected ? " shortcut-chip--selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => onUpdate({ shape: option.id })}
                  >
                    <OrbShapeSvg
                      shape={option.id}
                      generatedShape={settings.generatedShape}
                      className="shape-chip__icon"
                      palette={palette}
                    />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ball-settings__group">
            <div className="ball-settings__label-row">
              <span>Color</span>
              <span className="ball-settings__value">{settings.colorHex}</span>
            </div>
            <div className="ball-settings__swatches" role="group" aria-label="Ball color presets">
              {COLOR_PRESETS.map((preset) => {
                const isSelected =
                  settings.colorHex.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`color-swatch${isSelected ? " color-swatch--selected" : ""}`}
                    style={{ backgroundColor: preset.hex }}
                    aria-label={preset.name}
                    aria-pressed={isSelected}
                    title={preset.name}
                    onClick={() => onUpdate({ colorHex: preset.hex })}
                  />
                );
              })}
              <label className="color-picker-wrap" title="Pick custom color">
                <span aria-hidden="true">+</span>
                <input
                  type="color"
                  aria-label="Custom ball color"
                  value={settings.colorHex}
                  onChange={(e) => onUpdate({ colorHex: e.target.value })}
                />
              </label>
            </div>
          </div>

          {settings.shape === "ball" && (
            <div className="ball-settings__group">
              <div className="ball-settings__label-row">
                <label htmlFor="ball-label-input">Label</label>
              </div>
              <div className="ball-settings__row">
                {LABEL_PRESETS.map((glyph) => {
                  const isSelected = settings.label === glyph;
                  return (
                    <button
                      key={glyph}
                      type="button"
                      className={`shortcut-chip${isSelected ? " shortcut-chip--selected" : ""}`}
                      aria-pressed={isSelected}
                      onClick={() => onUpdate({ label: glyph })}
                    >
                      {glyph}
                    </button>
                  );
                })}
                <input
                  id="ball-label-input"
                  type="text"
                  maxLength={4}
                  className="ball-settings__text-input"
                  aria-label="Custom ball label"
                  value={settings.label}
                  onChange={(e) => onUpdate({ label: e.target.value })}
                />
              </div>
            </div>
          )}

          <div className="ball-settings__group">
            <div className="ball-settings__label-row">
              <label htmlFor="ball-size-slider">Size</label>
              <span className="ball-settings__value">{settings.sizePx}px</span>
            </div>
            <input
              id="ball-size-slider"
              type="range"
              min={44}
              max={76}
              step={2}
              className="ball-settings__slider"
              value={settings.sizePx}
              onChange={(e) => onUpdate({ sizePx: Number(e.target.value) })}
            />
          </div>
        </>
      )}

      {showPhysics && (
        <>
          <div className="ball-settings__group">
            <div className="ball-settings__label-row">
              <span>Desktop Position</span>
            </div>
            <div className="ball-settings__row" role="group" aria-label="Dock position">
              {DOCK_POSITIONS.map((pos) => {
                const isSelected = settings.dockPosition === pos.id;
                return (
                  <button
                    key={pos.id}
                    type="button"
                    className={`shortcut-chip${isSelected ? " shortcut-chip--selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => onUpdate({ dockPosition: pos.id })}
                  >
                    {pos.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ball-settings__group">
            <div className="ball-settings__label-row">
              <label htmlFor="thread-length-slider">Thread Length</label>
              <span className="ball-settings__value">{settings.threadLength}px</span>
            </div>
            <input
              id="thread-length-slider"
              type="range"
              min={24}
              max={100}
              step={2}
              className="ball-settings__slider"
              value={settings.threadLength}
              onChange={(e) => onUpdate({ threadLength: Number(e.target.value) })}
            />
          </div>

          <div className="ball-settings__group">
            <div className="ball-settings__label-row">
              <label htmlFor="orb-opacity-slider">Resting Opacity</label>
              <span className="ball-settings__value">{settings.opacityPercent}%</span>
            </div>
            <input
              id="orb-opacity-slider"
              type="range"
              min={45}
              max={100}
              step={5}
              className="ball-settings__slider"
              value={settings.opacityPercent}
              onChange={(e) =>
                onUpdate({ opacityPercent: Number(e.target.value) })
              }
            />
          </div>

          <div className="ball-settings__group">
            <div className="ball-settings__label-row">
              <span>Bounce Feel</span>
            </div>
            <div className="ball-settings__row" role="group" aria-label="Bounce mode">
              {BOUNCE_MODES.map((mode) => {
                const isSelected = settings.bounceMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    className={`shortcut-chip${isSelected ? " shortcut-chip--selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => onUpdate({ bounceMode: mode })}
                  >
                    {BOUNCE_PHYSICS[mode].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ball-settings__group">
            <div className="ball-settings__label-row">
              <span>Global Hotkey</span>
            </div>
            <div className="ball-settings__row" role="group" aria-label="Global toggle hotkey">
              {HOTKEY_OPTIONS.map((hk) => {
                const isSelected = settings.hotkey === hk.id;
                return (
                  <button
                    key={hk.id}
                    type="button"
                    className={`shortcut-chip${isSelected ? " shortcut-chip--selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => onUpdate({ hotkey: hk.id })}
                  >
                    {hk.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ball-settings__group">
            <div className="ball-settings__label-row">
              <span>Behavior</span>
            </div>
            <div className="ball-settings__row">
              <button
                type="button"
                className={`shortcut-chip${settings.idleMotion ? " shortcut-chip--selected" : ""}`}
                aria-pressed={settings.idleMotion}
                onClick={() => onUpdate({ idleMotion: !settings.idleMotion })}
              >
                Idle Sway: {settings.idleMotion ? "On" : "Off"}
              </button>
              <button
                type="button"
                className={`shortcut-chip${settings.alwaysOnTop ? " shortcut-chip--selected" : ""}`}
                aria-pressed={settings.alwaysOnTop}
                onClick={() => onUpdate({ alwaysOnTop: !settings.alwaysOnTop })}
              >
                Always on Top: {settings.alwaysOnTop ? "On" : "Off"}
              </button>
            </div>
          </div>

          <div className="ball-settings__footer">
            <button
              type="button"
              className="ball-settings__reset"
              onClick={onReset}
            >
              Reset defaults
            </button>
            {window.electronAPI && (
              <button
                type="button"
                className="ball-settings__quit"
                onClick={() => window.electronAPI?.quitApp()}
              >
                Quit Widget
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
