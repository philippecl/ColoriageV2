import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { driveThumbnailUrl } from '../../lib/imageMeta';
import { getEligibleDrawings } from '../../lib/selection';
import type { Drawing, Kid } from '../../types';

export function ParentLibraryTab({
  drawings,
  kids,
  printCounts,
  onEdit,
  onDelete,
}: {
  drawings: Drawing[];
  kids: Kid[];
  printCounts: Record<string, number>;
  onEdit: (drawing: Drawing) => void;
  onDelete: (drawingId: string) => Promise<void>;
}) {
  const { lang, t } = useI18n();
  const [kidFilter, setKidFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const filtered = drawings.filter((d) => {
    if (statusFilter === 'active' && !d.active) return false;
    if (statusFilter === 'inactive' && d.active) return false;
    if (kidFilter !== 'all') {
      const kid = kids.find((k) => k.id === kidFilter);
      if (kid && !getEligibleDrawings([d], kid).length) return false;
    }
    return true;
  });

  const handleDelete = async (id: string) => {
    if (window.confirm(t.library.confirmDelete)) {
      await onDelete(id);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <select
          value={kidFilter}
          onChange={(e) => setKidFilter(e.target.value)}
          className="min-h-11 rounded-xl border px-3 text-sm font-semibold"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
        >
          <option value="all">{t.library.filterAllKids}</option>
          {kids.map((k) => (
            <option key={k.id} value={k.id}>
              {k.avatar_emoji} {k.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
          className="min-h-11 rounded-xl border px-3 text-sm font-semibold"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
        >
          <option value="all">{t.library.filterAllStatus}</option>
          <option value="active">{t.library.statusActive}</option>
          <option value="inactive">{t.library.statusInactive}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
          {t.library.empty}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((d) => {
            const title =
              lang === 'nl' ? d.character_nl || d.subject_nl : d.character_fr || d.subject_fr;
            const prints = printCounts[d.id] || 0;
            return (
              <div
                key={d.id}
                className="rounded-2xl border p-3 flex gap-3 items-center"
                style={{
                  borderColor: 'var(--color-border)',
                  backgroundColor: 'var(--color-surface)',
                  opacity: d.active ? 1 : 0.6,
                }}
              >
                <div className="paper-frame w-20 h-20 rounded-xl p-1 flex items-center justify-center shrink-0">
                  <img
                    src={driveThumbnailUrl(d.drive_file_id, 300)}
                    alt={title}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold truncate">{title}</div>
                  <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
                    {d.min_age}–{d.max_age} {t.kidPicker.yearsOld} · {prints} {t.library.prints}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(d)}
                    aria-label={t.app.edit}
                    className="min-h-10 min-w-10 rounded-xl border flex items-center justify-center cursor-pointer"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(d.id)}
                    aria-label={t.app.delete}
                    className="min-h-10 min-w-10 rounded-xl border text-red-600 flex items-center justify-center cursor-pointer"
                    style={{ borderColor: 'var(--color-border)' }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
