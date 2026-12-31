import { useCallback, useEffect, useMemo, useState } from 'react';
import { createApiClient, ApiError } from './api/client';
import { OfflineBanner } from './components/OfflineBanner';
import { PinModal, type PinVerifyResult } from './components/PinModal';
import { PrintPreviewModal } from './components/PrintPreviewModal';
import { PrintSheet } from './components/PrintSheet';
import { SetupUrlCard } from './components/SetupUrlCard';
import { I18nProvider, useI18n } from './i18n';
import { getApiUrl, getBootstrapCache, setBootstrapCache } from './lib/cache';
import { ThemeProvider } from './lib/theme';
import { GalleryPage } from './pages/GalleryPage';
import { KidPickerPage } from './pages/KidPickerPage';
import { ParentPage } from './pages/ParentPage';
import type {
  BootstrapData,
  Drawing,
  DrawingMetadataInput,
  Kid,
  Orientation,
  ParentData,
  PublicSettings,
  UploadPayload,
} from './types';

type Route =
  | { view: 'picker' }
  | { view: 'gallery'; kidId: string }
  | { view: 'parent' };

function parseHash(): Route {
  const hash = window.location.hash || '#/';
  if (hash.startsWith('#/parent')) return { view: 'parent' };
  const kidMatch = /^#\/kid\/([^/]+)/.exec(hash);
  if (kidMatch) return { view: 'gallery', kidId: decodeURIComponent(kidMatch[1]) };
  return { view: 'picker' };
}

function navigate(hash: string) {
  window.location.hash = hash;
}

function AppShell() {
  const { lang, t } = useI18n();
  const [apiUrl, setApiUrlState] = useState<string>(() => getApiUrl());
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(() => getBootstrapCache());
  const [route, setRoute] = useState<Route>(() => parseHash());
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [loading, setLoading] = useState<boolean>(() => Boolean(getApiUrl()) && !getBootstrapCache());

  const [selectedDrawing, setSelectedDrawing] = useState<Drawing | null>(null);
  const [printImageSrc, setPrintImageSrc] = useState<string | null>(null);
  const [printOrientation, setPrintOrientation] = useState<Orientation>('portrait');
  const [printCrisp, setPrintCrisp] = useState<boolean>(false);

  const [parentPinOpen, setParentPinOpen] = useState(false);
  const [parentPin, setParentPin] = useState<string | null>(null);
  const [parentData, setParentData] = useState<ParentData | null>(null);

  const client = useMemo(() => (apiUrl ? createApiClient(apiUrl) : null), [apiUrl]);

  const refreshBootstrap = useCallback(async () => {
    if (!client) return;
    try {
      const data = await client.bootstrap();
      setBootstrap(data);
      setBootstrapCache(data);
    } catch {
      // Keep cached data if offline or temporarily unreachable
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    if (client) {
      refreshBootstrap();
    }
  }, [client, refreshBootstrap]);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const fetchImageFallback = useCallback(
    async (driveFileId: string): Promise<string | null> => {
      if (!client) return null;
      try {
        const res = await client.getImageData(driveFileId);
        return res.data_url;
      } catch {
        return null;
      }
    },
    [client]
  );

  const handleOpenParent = () => {
    if (parentPin && parentData) {
      navigate('#/parent');
      return;
    }
    setParentPinOpen(true);
  };

  const verifyPin = async (pin: string): Promise<PinVerifyResult> => {
    if (!client) return { ok: false, code: 'NETWORK_ERROR' };
    try {
      const data = await client.getParentData(pin);
      setParentPin(pin);
      setParentData(data);
      setBootstrap({
        kids: data.kids,
        drawings: data.drawings,
        cooldowns: data.cooldowns,
        settings: data.settings,
        server_time: data.server_time,
      });
      navigate('#/parent');
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError) {
        return { ok: false, code: err.code, retryAfterSeconds: err.retryAfterSeconds };
      }
      return { ok: false, code: 'NETWORK_ERROR' };
    }
  };

  const verifyOverridePin = async (pin: string): Promise<PinVerifyResult> => {
    if (!client) return { ok: false, code: 'NETWORK_ERROR' };
    try {
      await client.verifyPin(pin);
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError) {
        return { ok: false, code: err.code, retryAfterSeconds: err.retryAfterSeconds };
      }
      return { ok: false, code: 'NETWORK_ERROR' };
    }
  };

  const refreshParent = async () => {
    if (!client || !parentPin) return;
    const data = await client.getParentData(parentPin);
    setParentData(data);
    setBootstrap({
      kids: data.kids,
      drawings: data.drawings,
      cooldowns: data.cooldowns,
      settings: data.settings,
      server_time: data.server_time,
    });
    setBootstrapCache({
      kids: data.kids,
      drawings: data.drawings,
      cooldowns: data.cooldowns,
      settings: data.settings,
      server_time: data.server_time,
    });
  };

  if (!apiUrl) {
    return (
      <SetupUrlCard
        onConnected={(url, data) => {
          setApiUrlState(url);
          setBootstrap(data);
          setBootstrapCache(data);
          setLoading(false);
        }}
      />
    );
  }

  if (loading && !bootstrap) {
    return (
      <div className="min-h-screen flex items-center justify-center font-display text-2xl">
        {t.app.loading}
      </div>
    );
  }

  const kids = bootstrap?.kids ?? [];
  const drawings = bootstrap?.drawings ?? [];
  const cooldowns = bootstrap?.cooldowns ?? {};
  const settings = bootstrap?.settings ?? {
    cooldown_minutes: 15,
    default_language: 'fr' as const,
    printer_setup_done: false,
    printer_note: '',
  };
  const activeKid =
    route.view === 'gallery' ? kids.find((k) => k.id === route.kidId) ?? null : null;

  const handleRequestPrint = async ({
    drawing,
    imageSrc,
    overridePin,
  }: {
    drawing: Drawing;
    imageSrc: string;
    overridePin?: string;
  }) => {
    if (!client || !activeKid) return;
    setPrintImageSrc(imageSrc);
    setPrintOrientation(drawing.orientation);

    const res = await client.logPrint({
      kid_id: activeKid.id,
      drawing_id: drawing.id,
      override_by_parent: Boolean(overridePin),
      pin: overridePin,
    });
    setBootstrap((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        cooldowns: { ...prev.cooldowns, [activeKid.id]: res.cooldown },
      };
      setBootstrapCache(next);
      return next;
    });

    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    window.print();
  };

  return (
    <>
      <div className="no-print">
        <OfflineBanner isOffline={isOffline} />

        {route.view === 'parent' && parentData && parentPin ? (
          <ParentPage
            data={parentData}
            apiUrl={apiUrl}
            nowMs={nowMs}
            onExit={() => {
              setParentPin(null);
              setParentData(null);
              navigate('#/');
            }}
            onSearch={async (query) => {
              if (!client) return [];
              const res = await client.searchImages(parentPin, query, lang, 20);
              setParentData((prev) => (prev ? { ...prev, search_quota: res.search_quota } : prev));
              return res.results;
            }}
            onSyncDrive={async () => {
              if (!client) return 0;
              const res = await client.syncDriveFolder(parentPin);
              await refreshParent();
              return res.added;
            }}
            onAddFromUrl={async (imageUrl: string, metadata: DrawingMetadataInput) => {
              if (!client) return;
              await client.addDrawingFromUrl(parentPin, imageUrl, metadata);
              await refreshParent();
            }}
            onAddUpload={async (payload: UploadPayload, metadata: DrawingMetadataInput) => {
              if (!client) return;
              await client.addDrawingUpload(parentPin, payload, metadata);
              await refreshParent();
            }}
            onUpdateDrawing={async (id: string, metadata: Partial<DrawingMetadataInput>) => {
              if (!client) return;
              await client.updateDrawing(parentPin, id, metadata);
              await refreshParent();
            }}
            onDeleteDrawing={async (id: string) => {
              if (!client) return;
              await client.deleteDrawing(parentPin, id);
              await refreshParent();
            }}
            onSaveKid={async (kid: Partial<Kid>) => {
              if (!client) return;
              await client.upsertKid(parentPin, kid);
              await refreshParent();
            }}
            onResetCooldown={async (kidId: string) => {
              if (!client) return;
              await client.resetCooldown(parentPin, kidId);
              await refreshParent();
            }}
            onSaveSettings={async (patch: Partial<PublicSettings>) => {
              if (!client) return;
              await client.updateSettings(parentPin, patch);
              await refreshParent();
            }}
            onChangePin={async (newPin: string) => {
              if (!client) return;
              await client.changePin(parentPin, newPin);
              setParentPin(newPin);
              await refreshParent();
            }}
          />
        ) : route.view === 'gallery' && activeKid ? (
          <GalleryPage
            kid={activeKid}
            drawings={drawings}
            cooldownEntry={cooldowns[activeKid.id]}
            cooldownMinutes={settings.cooldown_minutes}
            nowMs={nowMs}
            onBack={() => navigate('#/')}
            onOpenParent={handleOpenParent}
            onSelectDrawing={(d) => {
              setSelectedDrawing(d);
              setPrintOrientation(d.orientation);
            }}
            fetchImageFallback={fetchImageFallback}
          />
        ) : (
          <KidPickerPage
            kids={kids}
            cooldowns={cooldowns}
            cooldownMinutes={settings.cooldown_minutes}
            nowMs={nowMs}
            activeDrawingCount={drawings.filter((d) => d.active).length}
            onSelectKid={(kidId) => navigate(`#/kid/${encodeURIComponent(kidId)}`)}
            onOpenParent={handleOpenParent}
          />
        )}

        {activeKid && (
          <PrintPreviewModal
            drawing={selectedDrawing}
            kid={activeKid}
            cooldownEntry={cooldowns[activeKid.id]}
            cooldownMinutes={settings.cooldown_minutes}
            nowMs={nowMs}
            isOffline={isOffline}
            printerSetupDone={settings.printer_setup_done}
            printerNote={settings.printer_note}
            onClose={() => setSelectedDrawing(null)}
            onImageReady={(src, crisp) => {
              setPrintImageSrc(src);
              setPrintCrisp(crisp);
            }}
            onRequestPrint={handleRequestPrint}
            onVerifyOverridePin={verifyOverridePin}
            onConfirmPrinterSetup={async (note) => {
              setBootstrap((prev) =>
                prev
                  ? {
                      ...prev,
                      settings: { ...prev.settings, printer_setup_done: true, printer_note: note },
                    }
                  : prev
              );
              if (client && parentPin) {
                await client.updateSettings(parentPin, {
                  printer_setup_done: true,
                  printer_note: note,
                });
              }
            }}
            fetchImageFallback={fetchImageFallback}
          />
        )}

        <PinModal
          open={parentPinOpen}
          title={t.pin.title}
          onClose={() => setParentPinOpen(false)}
          onVerify={verifyPin}
        />
      </div>

      <PrintSheet
        imageSrc={printImageSrc}
        orientation={printOrientation}
        crisp={printCrisp}
      />
    </>
  );
}

export default function App() {
  const cached = getBootstrapCache();
  return (
    <ThemeProvider>
      <I18nProvider defaultLang={cached?.settings?.default_language ?? 'fr'}>
        <AppShell />
      </I18nProvider>
    </ThemeProvider>
  );
}
