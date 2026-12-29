import { memo } from "react";

import {
  buildScadaOverlayStyle,
  type ScadaOverlayPlacement,
} from "../../scada/scadaLayoutPosition";
import { SCADA_FONT_FAMILY } from "../../scada/scadaTypography";
import type { ScadaLayoutPosition } from "../../types/scada-layouts";

interface Props {
  tag?: string | null;
  label?: string | null;
  value: unknown;
  unit?: string | null;
  valueOnly?: boolean;
  position?: ScadaLayoutPosition | null;
  scale?: number;
  placement?: ScadaOverlayPlacement | null;
  onClick?: () => void;
}

const KPI_BACKGROUND = "#f4f6f8";
const KPI_BORDER_COLOR = "#9aa3ad";

function formatValue(value: unknown): string {
  if (value === undefined || value === null || value === "") return "- -";
  if (typeof value === "number" && Number.isFinite(value)) return value.toFixed(2);
  if (typeof value === "boolean") return value ? "ON" : "OFF";
  return String(value);
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function formatTagTitle(tag?: string | null, label?: string | null): string {
  const explicitLabel = normalizeText(label ?? "");
  if (explicitLabel) return explicitLabel.toUpperCase();

  const source = normalizeText(tag ?? "");
  if (!source) return "--";

  const cleaned = source
    .toUpperCase()
    .replace(/(?:_R)?_SCADA$/i, "")
    .replace(/\s+/g, "_");

  if (/^[A-Z]+\d+$/.test(cleaned)) {
    return cleaned.replace(/^([A-Z]+)(\d+)$/, "$1_$2");
  }

  return cleaned;
}

function KPIComponent({ tag, label, value, unit, valueOnly = false, position, scale = 1, placement, onClick }: Props) {
  const effectiveScale = placement?.scale ?? scale;
  const overlayStyle = placement?.style ?? (
    position?.left && position.top
      ? buildScadaOverlayStyle(position, effectiveScale)
      : null
  );

  if (!overlayStyle) return null;

  const displayLabel = formatTagTitle(tag, label);
  const displayValue = formatValue(value);
  const isCompact = effectiveScale < 0.75;
  if (valueOnly) {
    return (
      <div
        className={`absolute inline-flex w-max items-baseline gap-1 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 leading-none text-white shadow-sm ring-1 ring-white/25 ${isCompact ? "text-xs" : "text-sm"}`}
        style={{ ...overlayStyle, fontFamily: SCADA_FONT_FAMILY }}
      >
        <span className="sr-only">{displayLabel}: </span>
        <span className="font-semibold tabular-nums">{displayValue}</span>
        {unit && <span className="text-[0.8em] text-slate-200">{unit}</span>}
      </div>
    );
  }

  const showLabel = effectiveScale >= 0.65;
  const overlayTitle = `${displayLabel}: ${displayValue}${unit ? ` ${unit}` : ""}`;

  return (
    <div
      className={[
        "absolute rounded-[6px] border text-center shadow-sm",
        onClick ? "pointer-events-auto cursor-pointer transition-shadow hover:shadow-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-1" : "",
        isCompact
          ? showLabel
            ? "w-[76px] px-[5px] py-[3px]"
            : "w-[54px] px-[4px] py-[3px]"
          : "w-fit min-w-[122px] px-[12px] py-[6px]",
      ].join(" ")}
      title={onClick ? `${overlayTitle}. Show historical chart` : overlayTitle}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? `Show historical chart for ${displayLabel}` : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick();
        }
      } : undefined}
      style={{
        ...overlayStyle,
        backgroundColor: KPI_BACKGROUND,
        borderColor: KPI_BORDER_COLOR,
        fontFamily: SCADA_FONT_FAMILY,
      }}
    >
      {showLabel ? (
        <div
          className={[
            "whitespace-nowrap font-semibold leading-[1.1] text-[#374151]",
            isCompact ? "overflow-hidden text-ellipsis text-[9px]" : "text-[16px]",
          ].join(" ")}
        >
          {displayLabel}
        </div>
      ) : null}
      {!isCompact ? (
        <div
          className="mb-1 mt-[3px] h-px w-full"
          style={{ backgroundColor: KPI_BORDER_COLOR }}
        />
      ) : null}
      <div className="flex items-baseline justify-center gap-1 leading-none">
        <span
          className={[
            "font-semibold text-[#111827]",
            isCompact ? "text-[13px]" : "text-[16px]",
          ].join(" ")}
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {displayValue}
        </span>
        {unit ? (
          <span className={isCompact ? "text-[8px] text-[#6b7280]" : "text-[11px] text-[#6b7280]"}>
            {unit}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default memo(KPIComponent);
