import { useMemo, useState } from 'react';
import { AlertTriangle, LogOut } from 'lucide-react';
import { TopBar } from '../components/TopBar';
import { TaggingModal, type TaggingTarget } from '../components/TaggingModal';
import { ParentDiscoverTab } from '../components/parent/ParentDiscoverTab';
import { ParentLibraryTab } from '../components/parent/ParentLibraryTab';
import { ParentKidsTab } from '../components/parent/ParentKidsTab';
import { ParentSettingsTab } from '../components/parent/ParentSettingsTab';
import { useI18n } from '../i18n';
import { driveThumbnailUrl } from '../lib/imageMeta';
import type {
  DrawingMetadataInput,
  Kid,
  ParentData,
  PublicSettings,
  SearchResult,
  UploadPayload,
} from '../types';

type ParentTab = 'discover' | 'library' | 'kids' | 'settings';

export function ParentPage({
  data,
  apiUrl,
  nowMs,
  onExit,
  onSearch,
  onSyncDrive,
  onAddFromUrl,
  onAddUpload,
  onUpdateDrawing,
  onDeleteDrawing,
  onSaveKid,
  onResetCooldown,
  onSaveSettings,
  onChangePin,
}: {
  data: ParentData;
  apiUrl: string;
  nowMs: number;
  onExit: () => void;
  onSearch: (query: string) => Promise<SearchResult[]>;
  onSyncDrive?: () => Promise<number>;
  onAddFromUrl: (imageUrl: string, metadata: DrawingMetadataInput) => Promise<void>;
  onAddUpload: (payload: UploadPayload, metadata: DrawingMetadataInput) => Promise<void>;
  onUpdateDrawing: (id: string, metadata: Partial<DrawingMetadataInput>) => Promise<void>;
  onDeleteDrawing: (id: string) => Promise<void>;
  onSaveKid: (kid: Partial<Kid>) => Promise<void>;
  onResetCooldown: (kidId: string) => Promise<void>;
  onSaveSettings: (patch: Partial<PublicSettings>) => Promise<void>;
  onChangePin: (newPin: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [tab, setTab] = useState<ParentTab>('discover');
  const [tagging, setTagging] = useState<TaggingTarget | null>(null);
  const [pendingUpload, setPendingUpload] = useState<UploadPayload | null>(null);

  const existingCharsFr = useMemo(
    () => Array.from(new Set(data.drawings.map((d) => d.character_fr).filter(Boolean))).sort(),
    [data.drawings]
  );
  const existingCharsNl = useMemo(
    () => Array.from(new Set(data.drawings.map((d) => d.character_nl).filter(Boolean))).sort(),
    [data.drawings]
  );

  const handleSaveTagging = async (metadata: DrawingMetadataInput) => {
    if (!tagging) return;
    if (tagging.mode === 'edit' && tagging.drawing) {
      await onUpdateDrawing(tagging.drawing.id, metadata);
    } else if (tagging.mode === 'create-upload' && pendingUpload) {
      await onAddUpload(pendingUpload, metadata);
      setPendingUpload(null);
    } else if (tagging.mode === 'create-url' && tagging.imageUrl) {
      await onAddFromUrl(tagging.imageUrl, metadata);
    }
  };

  const tabs: Array<{ id: ParentTab; label: string }> = [
    { id: 'discover', label: t.parent.tabs.discover },
    { id: 'library', label: t.parent.tabs.library },
    { id: 'kids', label: t.parent.tabs.kids },
    { id: 'settings', label: t.parent.tabs.settings },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        title={t.parent.title}
        onBack={onExit}
        centerSlot={
          <button
            type="button"
            onClick={onExit}
            className="min-h-10 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <LogOut className="w-4 h-4" />
            <span>{t.parent.exit}</span>
          </button>
        }
      />

      <main className="flex-1 p-4 max-w-6xl mx-auto w-full space-y-4">
        {data.pin_is_default && (
          <div className="rounded-2xl bg-amber-100 text-amber-950 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{t.parent.defaultPinWarning}</span>
            </div>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
            >
              {t.parent.goToSettings}
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: 'var(--color-border)' }}>
          {tabs.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              className={`min-h-11 px-4 rounded-2xl font-display font-semibold text-sm transition cursor-pointer ${
                tab === tb.id ? 'bg-blue-600 text-white' : 'border'
              }`}
              style={tab === tb.id ? undefined : { borderColor: 'var(--color-border)' }}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {tab === 'discover' && (
          <ParentDiscoverTab
            quota={data.search_quota}
            onSearch={onSearch}
            onSyncDrive={onSyncDrive}
            onOpenTagging={(target) => {
              setPendingUpload(null);
              setTagging(target);
            }}
            onUploadReady={(payload, previewUrl) => {
              setPendingUpload(payload);
              setTagging({
                mode: 'create-upload',
                previewUrl,
                width: payload.width,
                height: payload.height,
              });
            }}
          />
        )}

        {tab === 'library' && (
          <ParentLibraryTab
            drawings={data.drawings}
            kids={data.kids}
            printCounts={data.print_counts}
            onEdit={(drawing) =>
              setTagging({
                mode: 'edit',
                previewUrl: driveThumbnailUrl(drawing.drive_file_id, 600),
                width: drawing.width,
                height: drawing.height,
                drawing,
              })
            }
            onDelete={onDeleteDrawing}
          />
        )}

        {tab === 'kids' && (
          <ParentKidsTab
            kids={data.kids}
            drawings={data.drawings}
            cooldowns={data.cooldowns}
            cooldownMinutes={data.settings.cooldown_minutes}
            nowMs={nowMs}
            onSaveKid={onSaveKid}
            onResetCooldown={onResetCooldown}
          />
        )}

        {tab === 'settings' && (
          <ParentSettingsTab
            settings={data.settings}
            sheetUrl={data.sheet_url}
            driveFolderUrl={data.drive_folder_url}
            apiUrl={apiUrl}
            onSaveSettings={onSaveSettings}
            onChangePin={onChangePin}
          />
        )}
      </main>

      <TaggingModal
        target={tagging}
        existingCharactersFr={existingCharsFr}
        existingCharactersNl={existingCharsNl}
        onClose={() => {
          setTagging(null);
          setPendingUpload(null);
        }}
        onSave={handleSaveTagging}
      />
    </div>
  );
}
