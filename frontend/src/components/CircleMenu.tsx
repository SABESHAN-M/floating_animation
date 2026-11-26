import { CSSProperties } from "react";
import askAiIcon from "../assets/icons/menu/ask-ai.svg";
import customizeIcon from "../assets/icons/menu/customize.svg";
import settingsIcon from "../assets/icons/menu/settings.svg";
import shortcutsIcon from "../assets/icons/menu/shortcuts.svg";
import { DockPosition } from "../types/ballSettings";
import "./CircleMenu.css";

export type PanelMode = "customize" | "settings" | "shortcuts" | "prompt";

interface CircleMenuItem {
  id: PanelMode;
  label: string;
  iconSrc: string;
}

interface CircleMenuProps {
  ballSizePx: number;
  dockPosition: DockPosition;
  activePanel: PanelMode | null;
  onSelect: (mode: PanelMode) => void;
}

const MENU_ITEMS: CircleMenuItem[] = [
  { id: "customize", label: "Customize", iconSrc: customizeIcon },
  { id: "settings", label: "Settings", iconSrc: settingsIcon },
  { id: "shortcuts", label: "Shortcuts", iconSrc: shortcutsIcon },
  { id: "prompt", label: "Ask AI", iconSrc: askAiIcon },
];

const ARC_BY_DOCK: Record<DockPosition, number[]> = {
  right: [190, 156, 122, 88],
  left: [-10, 24, 58, 92],
  center: [144, 108, 72, 36],
};

export function CircleMenu({
  ballSizePx,
  dockPosition,
  activePanel,
  onSelect,
}: CircleMenuProps) {
  const radius = ballSizePx * 0.5 + 50;
  const angles = ARC_BY_DOCK[dockPosition];

  return (
    <nav
      className={`circle-menu circle-menu--${dockPosition}`}
      aria-label="Floating ball quick circle menu"
    >
      {MENU_ITEMS.map((item, index) => {
        const rad = (angles[index] * Math.PI) / 180;
        const x = Math.cos(rad) * radius;
        const y = Math.sin(rad) * radius;
        const isActive = activePanel === item.id;

        const nodeStyle = {
          "--node-x": `${x.toFixed(1)}px`,
          "--node-y": `${y.toFixed(1)}px`,
          "--node-delay": `${index * 55}ms`,
        } as CSSProperties;

        return (
          <button
            key={item.id}
            type="button"
            style={nodeStyle}
            className={`circle-menu__node interactive-hit${isActive ? " circle-menu__node--active" : ""}`}
            aria-label={item.label}
            aria-pressed={isActive}
            onClick={() => onSelect(item.id)}
          >
            <img
              src={item.iconSrc}
              alt=""
              draggable={false}
              className="circle-menu__icon"
              aria-hidden="true"
            />
            <span className="circle-menu__tooltip" aria-hidden="true">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
