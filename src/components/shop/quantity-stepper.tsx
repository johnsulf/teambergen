"use client";

const buttonClass =
  "grid size-10 place-items-center text-lg transition-colors hover:bg-primary focus-visible:bg-primary outline-none disabled:opacity-30 disabled:hover:bg-transparent";

export function QuantityStepper({
  value,
  max,
  label,
  onChange,
}: {
  value: number;
  max: number;
  label: string;
  onChange: (value: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center border-2 border-border bg-card">
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Færre"
        className={buttonClass}
      >
        &minus;
      </button>
      <span aria-live="polite" className="w-10 text-center font-semibold tabular-nums">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Flere"
        className={buttonClass}
      >
        +
      </button>
    </div>
  );
}
