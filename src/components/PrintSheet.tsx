import type { Orientation } from '../types';

export function PrintSheet({
  imageSrc,
  orientation,
  crisp,
}: {
  imageSrc: string | null;
  orientation: Orientation;
  crisp: boolean;
}) {
  if (!imageSrc) return null;

  return (
    <>
      <style>{`@media print { @page { size: A4 ${orientation}; margin: 8mm; } }`}</style>
      <div
        className={`print-sheet ${orientation === 'landscape' ? 'is-landscape' : 'is-portrait'} ${crisp ? 'is-crisp' : ''}`}
        data-testid="print-sheet"
      >
        <img src={imageSrc} alt="" />
      </div>
    </>
  );
}
