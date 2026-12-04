"use client";

import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";
import { liveQrAction } from "@/app/actions/client";
import ui from "@/components/ui/ui.module.css";
import styles from "../../client.module.css";

/**
 * QR à présenter au comptoir. Il est à usage unique et expire après 2 minutes :
 * il est renouvelé automatiquement tant que la page est ouverte.
 */
export function LiveQr({ membershipId }: { membershipId: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const r = await liveQrAction(membershipId);
    if ("error" in r) {
      setError(r.error);
      return;
    }
    setError(null);
    setCode(r.code);
    setExpiresAt(Date.now() + r.expiresInSeconds * 1000);
    setSvg(await QRCode.toString(r.code, { type: "svg", margin: 1, errorCorrectionLevel: "M" }));
  }, [membershipId]);

  useEffect(() => {
    const t = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(t);
  }, [refresh]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Renouvelle 15 s avant l'expiration, et au retour sur l'onglet.
  useEffect(() => {
    if (!expiresAt) return;
    const t = setTimeout(() => void refresh(), Math.max(0, expiresAt - Date.now() - 15_000));
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [expiresAt, refresh]);

  if (error) return <p className={ui.error}>{error}</p>;
  const left = Math.max(0, Math.round((expiresAt - now) / 1000));

  return (
    <>
      <div
        className={`${styles.qr} ${left === 0 && svg ? styles.qrExpired : ""}`}
        role="img"
        aria-label="QR code de votre carte, à présenter au comptoir"
        dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
      />
      <p className={styles.timer} aria-live="polite">
        {svg ? "Présentez ce code au comptoir. Il change à chaque passage." : "Préparation du code…"}
      </p>
      {code && (
        <details>
          <summary className={ui.small}>Code manuel</summary>
          <p className={styles.manualCode}>{code.replace(/^ILV1\./, "")}</p>
        </details>
      )}
      <button type="button" className={ui.buttonGhost} onClick={() => void refresh()}>
        Nouveau code
      </button>
    </>
  );
}
