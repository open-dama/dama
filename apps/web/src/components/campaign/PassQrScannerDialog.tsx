"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { parseCupCampaignPassCode } from "@/lib/parse-cup-campaign-pass-code";
import { Camera, Loader2, SwitchCamera } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";

type Chrome = Record<string, string | undefined>;

type Html5QrcodeModule = typeof import("html5-qrcode");
type Html5QrcodeInstance = InstanceType<Html5QrcodeModule["Html5Qrcode"]>;
type CameraDevice = { id: string; label: string };

function label(chrome: Chrome | undefined, key: string): string {
  return (chrome?.[key] || "").trim();
}

export function PassQrScannerDialog({
  open,
  onOpenChange,
  onCodeScanned,
  chrome,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCodeScanned: (code: string) => void;
  chrome: Chrome | undefined;
}) {
  const regionId = useId().replace(/:/g, "");
  const scannerRef = useRef<Html5QrcodeInstance | null>(null);
  const handledRef = useRef(false);
  const onCodeScannedRef = useRef(onCodeScanned);
  const onOpenChangeRef = useRef(onOpenChange);
  const startScannerRef = useRef<((cameraId?: string | null) => Promise<void>) | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [activeCameraId, setActiveCameraId] = useState<string | null>(null);

  const title = label(chrome, "redeem_scan_title");
  const description = label(chrome, "redeem_scan_blurb");
  const scanActionLabel = label(chrome, "redeem_scan_start");
  const invalidCodeMessage = label(chrome, "redeem_scan_invalid");
  const cameraErrorMessage = label(chrome, "redeem_scan_camera");
  const startingLabel = label(chrome, "redeem_scan_starting");
  const switchLabel = label(chrome, "redeem_scan_switch");
  const cancelLabel = label(chrome, "redeem_scan_cancel");

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (!scanner) return;
    try {
      if (scanner.isScanning) {
        await scanner.stop();
      }
    } catch {
      // Scanner may already be stopped when the dialog closes quickly.
    }
    try {
      scanner.clear();
    } catch {
      // clear() is best-effort after stop().
    }
  }, []);

  useEffect(() => {
    onCodeScannedRef.current = onCodeScanned;
  }, [onCodeScanned]);

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const handleDecodedText = useCallback(
    (raw: string) => {
      if (handledRef.current) return;
      const code = parseCupCampaignPassCode(raw);
      if (!code) {
        if (invalidCodeMessage) toast.error(invalidCodeMessage);
        return;
      }
      handledRef.current = true;
      void stopScanner();
      onCodeScannedRef.current(code);
      onOpenChangeRef.current(false);
    },
    [invalidCodeMessage, stopScanner],
  );

  const startScanner = useCallback(
    async (cameraId?: string | null) => {
      if (!cameraErrorMessage) return;
      setIsStarting(true);
      handledRef.current = false;
      try {
        const html5QrcodeModule = (await import("html5-qrcode")) as Html5QrcodeModule;
        await stopScanner();

        const devices = await html5QrcodeModule.Html5Qrcode.getCameras();
        if (!devices.length) {
          toast.error(cameraErrorMessage);
          return;
        }

        setCameras(devices);
        const preferredCamera =
          cameraId ??
          devices.find((device) => /back|rear|environment/i.test(device.label))?.id ??
          devices[0]?.id ??
          null;

        if (!preferredCamera) {
          toast.error(cameraErrorMessage);
          return;
        }

        const scanner = new html5QrcodeModule.Html5Qrcode(regionId, { verbose: false });
        scannerRef.current = scanner;
        setActiveCameraId(preferredCamera);

        await scanner.start(
          preferredCamera,
          {
            fps: 10,
            aspectRatio: 1,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const edge = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72);
              return { width: edge, height: edge };
            },
          },
          (decodedText) => handleDecodedText(decodedText),
          () => {
            // Ignore per-frame decode misses while camera is running.
          },
        );
        setIsScanning(true);
      } catch {
        toast.error(cameraErrorMessage);
        await stopScanner();
        setIsScanning(false);
      } finally {
        setIsStarting(false);
      }
    },
    [cameraErrorMessage, handleDecodedText, regionId, stopScanner],
  );

  useEffect(() => {
    startScannerRef.current = startScanner;
  }, [startScanner]);

  useEffect(() => {
    if (!open) {
      void stopScanner();
      setIsScanning(false);
      setIsStarting(false);
      handledRef.current = false;
      return;
    }

    handledRef.current = false;
    void startScannerRef.current?.();
    return () => {
      void stopScanner();
    };
  }, [open, stopScanner]);

  const switchCamera = async () => {
    if (!cameras.length) return;
    const currentIndex = cameras.findIndex((camera) => camera.id === activeCameraId);
    const nextCamera = cameras[(currentIndex + 1) % cameras.length];
    if (!nextCamera) return;
    setIsScanning(false);
    await startScanner(nextCamera.id);
  };

  if (
    !title ||
    !description ||
    !scanActionLabel ||
    !invalidCodeMessage ||
    !cameraErrorMessage ||
    !startingLabel ||
    !switchLabel ||
    !cancelLabel
  ) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" closeLabel={cancelLabel}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-lg border border-[var(--dama-border)] bg-black">
          <div
            id={regionId}
            className="min-h-[240px] w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover"
          />
          {isStarting || !isScanning ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 text-white">
              {isStarting ? (
                <>
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <p className="text-sm text-white/80">{startingLabel}</p>
                </>
              ) : (
                <>
                  <Camera className="h-8 w-8 opacity-80" />
                  <Button type="button" onClick={() => void startScanner(activeCameraId)}>
                    {scanActionLabel}
                  </Button>
                </>
              )}
            </div>
          ) : null}
        </div>
        <DialogFooter damaDialogFooter>
          {cameras.length > 1 ? (
            <Button
              type="button"
              variant="outline"
              disabled={isStarting}
              onClick={() => void switchCamera()}
            >
              <SwitchCamera className="mr-2 h-4 w-4" />
              {switchLabel}
            </Button>
          ) : null}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
