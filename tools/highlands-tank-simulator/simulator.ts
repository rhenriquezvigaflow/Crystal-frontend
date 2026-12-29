import principal from "../../src/assets/positions/highlandspark/principal.json";
import { createScadaEquipmentRenderer, type ScadaEquipmentRenderer } from "../../src/scada/svgEquipmentState";

interface SimulatedTank {
  renderer: ScadaEquipmentRenderer;
  reading: SVGTextElement;
  slider: HTMLInputElement;
  min: number;
  max: number;
  value: number;
  from: number;
  to: number;
  rising: boolean;
}

const CYCLE_MS = 2400;
const tankRules = { mode: "multi_level", states: {} } as const;
const numberFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function render(tank: SimulatedTank) {
  const value = Math.round(tank.value * 100) / 100;
  const reading = numberFormat.format(value);
  tank.renderer.update(value);
  tank.reading.textContent = `${reading} cm`;
  tank.slider.value = String(value);
  tank.slider.setAttribute("aria-valuetext", `${reading} centimeters`);
}

function startSimulator() {
  const toggle = document.querySelector<HTMLButtonElement>("#toggle");
  const randomize = document.querySelector<HTMLButtonElement>("#randomize");
  if (!toggle || !randomize) throw new Error("Simulation controls are missing.");

  const tanks = principal.tanks.map<SimulatedTank>((tank, index) => {
    const stage = document.querySelector<HTMLDivElement>(`[data-tank="${tank.tag}"]`);
    const reading = stage?.querySelector<SVGTextElement>("[data-reading]");
    const slider = stage?.querySelector<HTMLInputElement>("input");
    const rangeLabel = stage?.querySelector("[data-range]");
    if (!stage || !reading || !slider || !rangeLabel) throw new Error(`Missing display for ${tank.label}.`);

    const { min, max } = tank.level_range;
    slider.min = String(min);
    slider.max = String(max);
    rangeLabel.textContent = `${min}–${max} cm`;
    const renderer = createScadaEquipmentRenderer(stage, {
      id: tank.tag,
      type: "tank",
      label: tank.label,
      tag: tank.tag,
      svg_target: tank.svg_target,
      level_range: tank.level_range,
    }, tankRules);
    if (!renderer) throw new Error(`Missing SVG tank for ${tank.label}.`);

    const value = min + (max - min) * (index === 0 ? 0.42 : 0.76);
    return { renderer, reading, slider, min, max, value, from: value, to: value, rising: index === 0 };
  });

  let running = false;
  let cycleStart = 0;
  let animationFrame = 0;

  function newTargets(start: number) {
    cycleStart = start;
    for (const tank of tanks) {
      tank.from = tank.value;
      const bound = tank.rising ? tank.max : tank.min;
      const distance = bound - tank.value;
      tank.to = tank.value + distance * (0.35 + Math.random() * 0.65);
      tank.rising = !tank.rising;
    }
  }

  function animate(now: number) {
    const progress = Math.min((now - cycleStart) / CYCLE_MS, 1);
    const eased = progress * progress * (3 - 2 * progress);
    for (const tank of tanks) {
      tank.value = tank.from + (tank.to - tank.from) * eased;
      render(tank);
    }
    if (progress === 1) newTargets(now);
    animationFrame = requestAnimationFrame(animate);
  }

  const setRunning = (next: boolean) => {
    running = next;
    toggle.textContent = running ? "Pause simulation" : "Resume simulation";
    cancelAnimationFrame(animationFrame);
    if (running) {
      newTargets(performance.now());
      animationFrame = requestAnimationFrame(animate);
    }
  };

  for (const tank of tanks) {
    render(tank);
    tank.slider.addEventListener("input", () => {
      setRunning(false);
      tank.value = tank.slider.valueAsNumber;
      render(tank);
    });
  }

  toggle.addEventListener("click", () => setRunning(!running));
  randomize.addEventListener("click", () => {
    if (running) {
      newTargets(performance.now());
      return;
    }
    for (const tank of tanks) {
      tank.value = tank.min + Math.random() * (tank.max - tank.min);
      render(tank);
    }
  });

  setRunning(!matchMedia("(prefers-reduced-motion: reduce)").matches);
}

try {
  startSimulator();
} catch (cause) {
  const error = document.querySelector<HTMLParagraphElement>("#error");
  if (error) {
    error.hidden = false;
    error.textContent = cause instanceof Error ? cause.message : "The simulation could not start.";
  }
}
