'use client';

import { useEffect, useRef, useState } from 'react';
import { tx, type Locale } from '@/lib/i18n/shared';
import type { ReceiptOcrResult } from '@/lib/receipt-ocr';
import { RiScan2Line } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { Spinner } from '@/components/base/spinner/spinner';
import { Alert } from '@/components/ui/surface';

type OcrResponse = {
  receipt?: ReceiptOcrResult;
  error?: string;
};

const CLIENT_SCAN_COOLDOWN_MS = 15_000;

export function ReceiptOcrUploader({
  onParsed,
  locale = 'en',
}: {
  onParsed: (receipt: ReceiptOcrResult) => void;
  locale?: Locale;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const cooldownSeconds = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      return;
    }

    const interval = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= cooldownUntil) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [cooldownUntil]);

  async function handleScan() {
    if (cooldownSeconds > 0) {
      setError(
        tx(
          locale,
          `Please wait ${cooldownSeconds}s before scanning again.`,
          `Espera ${cooldownSeconds}s antes de escanear de nuevo.`,
        ),
      );
      setInfo(null);
      return;
    }

    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError(tx(locale, 'Choose a receipt image first.', 'Primero elige una imagen del ticket.'));
      setInfo(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    setInfo(null);

    try {
      const formData = new FormData();
      formData.append('receipt', file);

      const response = await fetch('/api/ocr/receipt', {
        method: 'POST',
        body: formData,
      });

      const payload = (await response.json()) as OcrResponse;
      if (!response.ok || !payload.receipt) {
        setError(payload.error ?? tx(locale, 'Could not read this receipt image.', 'No se pudo leer esta imagen de ticket.'));
        return;
      }

      onParsed(payload.receipt);
      setInfo(tx(locale, 'Receipt scanned. Review values before saving.', 'Ticket escaneado. Revisa los valores antes de guardar.'));
      if (payload.receipt.warnings.length > 0) {
        setInfo(
          tx(
            locale,
            `Receipt scanned with warnings: ${payload.receipt.warnings.join(' | ')}`,
            `Ticket escaneado con advertencias: ${payload.receipt.warnings.join(' | ')}`,
          ),
        );
      }
    } catch {
      setError(tx(locale, 'Receipt scanning failed. Please try again.', 'Falló el escaneo del ticket. Inténtalo de nuevo.'));
    } finally {
      setIsLoading(false);
      setCooldownUntil(Date.now() + CLIENT_SCAN_COOLDOWN_MS);
      setNow(Date.now());
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-dashed border-border-button-hover bg-background-secondary-default p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-background-primary-default shadow-xs">
          <RiScan2Line className="size-5 text-foreground-icon-primary" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-body-semibold text-text-primary">
            {tx(locale, 'Receipt OCR', 'OCR de Ticket')}
            <Chip variant="caption" color="blue">beta</Chip>
          </p>
          <p className="text-caption-1-medium text-text-secondary">
            {tx(
              locale,
              'Upload a receipt photo to auto-fill an itemized expense with detected items and totals. A short cooldown helps avoid duplicate scans.',
              'Sube una foto del ticket para autocompletar un gasto itemizado con artículos y totales detectados. Un pequeño enfriamiento ayuda a evitar escaneos duplicados.',
            )}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="ui-file block w-full min-w-0 text-body-regular text-text-secondary"
        />
        <Button
          type="button"
          variant="secondary"
          size="small"
          onClick={handleScan}
          disabled={isLoading || cooldownSeconds > 0}
          leadingIcon={isLoading ? undefined : RiScan2Line}
          className="shrink-0"
        >
          <span className="inline-flex items-center gap-1.5">
            {isLoading ? <Spinner size="xs" aria-hidden /> : null}
            {isLoading
              ? tx(locale, 'Scanning...', 'Escaneando...')
              : cooldownSeconds > 0
                ? tx(locale, `Wait ${cooldownSeconds}s`, `Espera ${cooldownSeconds}s`)
                : tx(locale, 'Scan receipt', 'Escanear ticket')}
          </span>
        </Button>
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {info ? <Alert tone="success">{info}</Alert> : null}
    </section>
  );
}
