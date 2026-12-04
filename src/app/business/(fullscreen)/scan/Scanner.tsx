"use client";

import Link from "next/link";
import jsQR from "jsqr";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Check, Gift, Keyboard, Minus, Plus, X } from "lucide-react";
import { applyScanAction, resolveScanAction } from "@/app/actions/scan";
import type { ApplyResult, ScanCard } from "@/lib/scan";
import styles from "./scan.module.css";

type Phase =
  | { name: "scanning" }
  | { name: "resolving" }
  | { name: "card"; card: ScanCard; key: string }
  | { name: "done"; result: Extract<ApplyResult, { ok: true }>; card: ScanCard }
  | { name: "error"; message: string };

type BarcodeDetectorLike = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

function newKey() {
  return crypto.randomUUID().replace(/-/g, "");
}

export function Scanner({ establishmentName, canOperate }: { establishmentName: string; canOperate: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: "scanning" });
  const [camera, setCamera] = useState<"starting" | "on" | "denied" | "unavailable">("starting");
  const [manual, setManual] = useState(false);
  const [pending, start] = useTransition();

  // Choix de l'opération
  const [stamps, setStamps] = useState(1);
  const [euros, setEuros] = useState("");
  const [redeem, setRedeem] = useState(false);

  const scanning = phase.name === "scanning";

  const handleCode = useCallback((code: string) => {
    setPhase({ name: "resolving" });
    if (navigator.vibrate) navigator.vibrate(40);
    start(async () => {
      const r = await resolveScanAction(code);
      if (r.ok) {
        setStamps(r.card.kind === "stamps" ? 1 : 0);
        setEuros("");
        setRedeem(false);
        setPhase({ name: "card", card: r.card, key: newKey() });
      } else {
        setPhase({ name: "error", message: r.error });
      }
    });
  }, []);

  // Caméra arrière, ouverte une fois.
  useEffect(() => {
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      void Promise.resolve().then(() => setCamera("unavailable"));
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
        setCamera("on");
      })
      .catch((err: DOMException) => setCamera(err.name === "NotAllowedError" ? "denied" : "unavailable"));
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Boucle de détection tant qu'on est en phase de scan.
  useEffect(() => {
    if (!scanning || camera !== "on") return;
    let raf = 0;
    let busy = false;
    const Detector = (window as unknown as { BarcodeDetector?: new (o: object) => BarcodeDetectorLike }).BarcodeDetector;
    const detector = Detector ? new Detector({ formats: ["qr_code"] }) : null;

    const tick = async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!busy && video && canvas && video.readyState >= 2) {
        busy = true;
        try {
          let value: string | null = null;
          if (detector) {
            const found = await detector.detect(video);
            value = found[0]?.rawValue ?? null;
          } else {
            const w = Math.min(640, video.videoWidth);
            const h = Math.round((video.videoHeight / video.videoWidth) * w);
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
            ctx.drawImage(video, 0, 0, w, h);
            value = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" })?.data ?? null;
          }
          if (value) {
            handleCode(value);
            return;
          }
        } catch {
          /* image illisible : on continue */
        } finally {
          busy = false;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scanning, camera, handleCode]);

  const reset = () => setPhase({ name: "scanning" });

  const confirm = () => {
    if (phase.name !== "card") return;
    const { card, key } = phase;
    start(async () => {
      const r = await applyScanAction({
        intentId: card.intentId,
        idempotencyKey: key,
        redeem,
        addStamps: card.kind === "stamps" ? stamps : 0,
        euros: card.kind === "points" ? Number(euros.replace(",", ".")) || 0 : 0,
      });
      if (r.ok) {
        if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
        setPhase({ name: "done", result: r, card });
      } else {
        setPhase({ name: "error", message: r.error });
      }
    });
  };

  const pointsPreview =
    phase.name === "card" && phase.card.kind === "points" && phase.card.pointsPerEuro
      ? Math.floor((Number(euros.replace(",", ".")) || 0) * phase.card.pointsPerEuro)
      : 0;
  const nothingToDo =
    phase.name === "card" && !redeem && (phase.card.kind === "stamps" ? stamps === 0 : pointsPreview === 0);

  return (
    <div className={styles.screen}>
      <video ref={videoRef} className={styles.video} playsInline muted aria-hidden />
      <canvas ref={canvasRef} hidden />

      <header className={styles.top}>
        <Link href="/business" className={styles.close} aria-label="Fermer Scan Express">
          <X size={24} aria-hidden />
        </Link>
        <span className={styles.topTitle}>
          Scan Express
          <span>{establishmentName}</span>
        </span>
        <button type="button" className={styles.close} aria-label="Saisir le code" onClick={() => setManual((m) => !m)}>
          <Keyboard size={22} aria-hidden />
        </button>
      </header>

      {!canOperate && (
        <div className={styles.sheet}>
          <p className={styles.sheetTitle}>Scan Express est suspendu</p>
          <p className={styles.sheetText}>L&apos;abonnement de l&apos;établissement est inactif.</p>
          <Link href="/business" className={styles.primary}>
            Retour
          </Link>
        </div>
      )}

      {canOperate && (phase.name === "scanning" || phase.name === "resolving") && (
        <>
          <div className={styles.frame} aria-hidden>
            <span />
          </div>
          <p className={styles.hint} role="status">
            {phase.name === "resolving"
              ? "Vérification de la carte…"
              : camera === "denied"
                ? "Accès à la caméra refusé. Autorisez-la dans les réglages du navigateur, ou saisissez le code."
                : camera === "unavailable"
                  ? "Caméra indisponible sur cet appareil. Saisissez le code affiché sous le QR du client."
                  : "Placez le QR code de la carte du client dans le cadre."}
          </p>
          {(manual || camera === "denied" || camera === "unavailable") && phase.name === "scanning" && (
            <form
              className={styles.manual}
              onSubmit={(e) => {
                e.preventDefault();
                const value = String(new FormData(e.currentTarget).get("code") ?? "").trim();
                if (value) handleCode(value.startsWith("ILV1.") ? value : `ILV1.${value}`);
              }}
            >
              <label htmlFor="manual-code" className="visually-hidden">
                Code de la carte
              </label>
              <input id="manual-code" name="code" placeholder="Code de la carte" autoComplete="off" autoCapitalize="off" spellCheck={false} />
              <button type="submit">Vérifier</button>
            </form>
          )}
        </>
      )}

      {phase.name === "card" && (
        <div className={styles.sheet} role="dialog" aria-labelledby="scan-customer">
          <p className={styles.sheetEyebrow}>{phase.card.programName}</p>
          <p id="scan-customer" className={styles.sheetTitle}>
            {phase.card.customerName}
          </p>
          <p className={styles.balance}>
            <strong>{phase.card.balance}</strong> / {phase.card.required} {phase.card.kind === "stamps" ? "tampons" : "points"}
          </p>

          {phase.card.rewardReady && (
            <label className={styles.reward}>
              <input type="checkbox" checked={redeem} onChange={(e) => setRedeem(e.target.checked)} />
              <Gift size={20} aria-hidden />
              <span>
                Remettre la récompense : <strong>{phase.card.rewardLabel}</strong>
              </span>
            </label>
          )}

          {phase.card.kind === "stamps" ? (
            <div className={styles.stepper}>
              <span>Tampons à ajouter</span>
              <div>
                <button type="button" aria-label="Retirer un tampon" onClick={() => setStamps((s) => Math.max(0, s - 1))}>
                  <Minus size={20} aria-hidden />
                </button>
                <output aria-live="polite">{stamps}</output>
                <button type="button" aria-label="Ajouter un tampon" onClick={() => setStamps((s) => Math.min(10, s + 1))}>
                  <Plus size={20} aria-hidden />
                </button>
              </div>
            </div>
          ) : (
            <label className={styles.amount}>
              <span>Montant de l&apos;achat</span>
              <span className={styles.amountInput}>
                <input inputMode="decimal" value={euros} onChange={(e) => setEuros(e.target.value)} placeholder="0,00" autoFocus />
                <span>€</span>
              </span>
              <span className={styles.amountHint}>= {pointsPreview} point{pointsPreview > 1 ? "s" : ""}</span>
            </label>
          )}

          <div className={styles.sheetActions}>
            <button type="button" className={styles.secondary} onClick={reset} disabled={pending}>
              Annuler
            </button>
            <button type="button" className={styles.primary} onClick={confirm} disabled={pending || nothingToDo}>
              {pending ? "Validation…" : "Valider"}
            </button>
          </div>
          <p className={styles.sheetNote}>Rien n&apos;est enregistré avant « Valider ».</p>
        </div>
      )}

      {phase.name === "done" && (
        <div className={styles.sheet} role="status">
          <span className={styles.okIcon}>
            <Check size={30} aria-hidden />
          </span>
          <p className={styles.sheetTitle}>{phase.result.summary}</p>
          <p className={styles.sheetText}>
            {phase.card.customerName} · {phase.result.balance} / {phase.result.required}{" "}
            {phase.result.kind === "stamps" ? "tampons" : "points"}
            {phase.result.balance >= phase.result.required && " · récompense disponible"}
          </p>
          <button type="button" className={styles.primary} onClick={reset} autoFocus>
            Scanner un autre client
          </button>
        </div>
      )}

      {phase.name === "error" && (
        <div className={styles.sheet} role="alert">
          <p className={styles.sheetTitle}>Opération impossible</p>
          <p className={styles.sheetText}>{phase.message}</p>
          <button type="button" className={styles.primary} onClick={reset} autoFocus>
            Scanner à nouveau
          </button>
        </div>
      )}
    </div>
  );
}
