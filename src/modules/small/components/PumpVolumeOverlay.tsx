interface Props {
  pumpLabel: string;
  flowLps: number;
}

/** Compact SCADA label for the pump flow. */
export default function PumpVolumeOverlay({ pumpLabel, flowLps }: Props) {
  return (
    <output
      className="small-pump-volume__card flex flex-col items-center justify-center gap-0.5 text-center leading-none"
      aria-label={`${pumpLabel} flow`}
    >
      <span className="small-pump-volume__label font-medium text-slate-500">Volume Pump</span>
      <span className="small-pump-volume__value font-semibold text-slate-800">
        {flowLps.toFixed(2)}<span className="small-pump-volume__unit ml-0.5 font-medium text-slate-500">L/s</span>
      </span>
    </output>
  );
}
