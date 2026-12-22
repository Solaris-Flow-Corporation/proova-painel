import { acquisition } from '@/lib/acquisition';

export function AcquisitionLabel({ value }: { value: unknown }) {
  const { source, details } = acquisition(value);
  return (
    <div className="text-xs max-w-56 break-words">
      <span className="font-bold text-foreground">{source}</span>
      {details && <div className="mt-1 text-[11px] text-muted-foreground">{details}</div>}
    </div>
  );
}
