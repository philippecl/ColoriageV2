import { WifiOff } from 'lucide-react';
import { useI18n } from '../i18n';

export function OfflineBanner({ isOffline }: { isOffline: boolean }) {
  const { t } = useI18n();
  if (!isOffline) return null;

  return (
    <div
      role="status"
      className="no-print w-full bg-amber-500 text-slate-950 px-4 py-2 text-sm font-bold flex items-center justify-center gap-2"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>{t.offline.banner}</span>
    </div>
  );
}
