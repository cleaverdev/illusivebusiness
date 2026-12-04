"use client";

import { useActionState, useState, useTransition } from "react";
import { saveCardAction, uploadMediaAction } from "@/app/actions/cards";
import { CardFace, WalletPreview } from "@/components/cards/CardVisuals";
import { Field, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import { contrastRatio, HEX_RE, type CardContent, type ProgramKind } from "@/lib/cards";
import styles from "../cartes.module.css";

const PALETTES = [
  { background: "#CE2C37", foreground: "#F5EFDC", label: "#F3D9D2" },
  { background: "#2A1416", foreground: "#F5EFDC", label: "#CDBD9C" },
  { background: "#F5EFDC", foreground: "#2A1416", label: "#A81F2A" },
  { background: "#1F3A5F", foreground: "#FFFFFF", label: "#B9CBE3" },
  { background: "#2C6E3F", foreground: "#FFFFFF", label: "#CDE4D2" },
  { background: "#111111", foreground: "#E8C872", label: "#BFA25A" },
];

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <Field label={label}>
      <span className={styles.color}>
        <input
          type="color"
          value={value}
          aria-label={`${label} : sélecteur`}
          onChange={(e) => {
            onChange(e.target.value.toUpperCase());
            setText(e.target.value.toUpperCase());
          }}
        />
        <input
          type="text"
          value={text}
          aria-label={`${label} : code hexadécimal`}
          maxLength={7}
          onChange={(e) => {
            setText(e.target.value);
            if (HEX_RE.test(e.target.value)) onChange(e.target.value.toUpperCase());
          }}
        />
      </span>
    </Field>
  );
}

function ImageUpload({
  kind,
  label,
  hint,
  value,
  onChange,
}: {
  kind: "logo" | "strip";
  label: string;
  hint: string;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className={ui.field}>
      <span className={ui.label}>{label}</span>
      <div className={styles.upload}>
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/media/${value}`} alt="" className={styles.uploadPreview} />
        )}
        <label className={ui.buttonSecondary}>
          {pending ? "Envoi…" : value ? "Remplacer" : "Choisir une image"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="visually-hidden"
            disabled={pending}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const fd = new FormData();
              fd.set("file", file);
              fd.set("kind", kind);
              setError(null);
              start(async () => {
                const r = await uploadMediaAction(fd);
                if (r.id) onChange(r.id);
                else setError(r.error ?? "Envoi impossible.");
              });
              e.target.value = "";
            }}
          />
        </label>
        {value && (
          <button type="button" className={ui.buttonGhost} onClick={() => onChange(null)}>
            Retirer
          </button>
        )}
      </div>
      <span className={ui.hint}>{hint}</span>
      {error && <span className={ui.error}>{error}</span>}
    </div>
  );
}

export function CardEditor({
  programId,
  kind,
  initial,
  establishmentName,
  isPublished,
  hasDraft,
  canOperate,
}: {
  programId: string;
  kind: ProgramKind;
  initial: CardContent;
  establishmentName: string;
  isPublished: boolean;
  hasDraft: boolean;
  canOperate: boolean;
}) {
  const [c, setC] = useState<CardContent>(initial);
  const [preview, setPreview] = useState<"illusive" | "wallet">("illusive");
  const [sample, setSample] = useState(Math.ceil(((kind === "stamps" ? initial.stampsRequired : initial.pointsRequired) ?? 10) * 0.4));
  const [state, action] = useActionState(saveCardAction, null);
  const [dirty, setDirty] = useState(false);

  const set = <K extends keyof CardContent>(key: K, value: CardContent[K]) => {
    setC((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };
  const setDesign = (patch: Partial<CardContent["design"]>) => {
    setC((prev) => ({ ...prev, design: { ...prev.design, ...patch } }));
    setDirty(true);
  };

  const required = (kind === "stamps" ? c.stampsRequired : c.pointsRequired) ?? 0;
  const contrast = contrastRatio(c.design.background, c.design.foreground);
  const visual = {
    kind,
    name: c.name,
    rewardLabel: c.rewardLabel,
    required,
    balance: Math.min(sample, required),
    design: c.design,
    establishmentName,
  };

  return (
    <form action={(fd) => { setDirty(false); action(fd); }} className={styles.editor}>
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="background" value={c.design.background} />
      <input type="hidden" name="foreground" value={c.design.foreground} />
      <input type="hidden" name="label" value={c.design.label} />
      <input type="hidden" name="stampShape" value={c.design.stampShape} />
      <input type="hidden" name="logoMediaId" value={c.design.logoMediaId ?? ""} />
      <input type="hidden" name="stripMediaId" value={c.design.stripMediaId ?? ""} />

      <div className={ui.form}>
        {state?.error && <p className={ui.error} role="alert">{state.error}</p>}
        {state?.success && !dirty && <p className={ui.success} role="status">{state.success}</p>}
        {isPublished && (hasDraft || dirty) && (
          <p className={ui.notice}>
            Vous modifiez un brouillon. La version publiée reste celle de vos clients jusqu&apos;à la publication ; leurs soldes et leur historique ne changent jamais.
          </p>
        )}

        <section className={ui.panel}>
          <h2 className={styles.sectionTitle}>Contenu</h2>
          <div className={ui.form}>
            <Field label="Nom de la carte">
              <input className={ui.input} name="name" value={c.name} maxLength={40} required onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label="Récompense" hint="Ce que le client obtient. Ex. : « Une coupe offerte ».">
              <input className={ui.input} name="rewardLabel" value={c.rewardLabel} maxLength={60} required onChange={(e) => set("rewardLabel", e.target.value)} />
            </Field>
            {kind === "stamps" ? (
              <Field label="Tampons pour obtenir la récompense" hint="Entre 1 et 50.">
                <input
                  className={ui.input}
                  type="number"
                  name="stampsRequired"
                  min={1}
                  max={50}
                  value={c.stampsRequired ?? ""}
                  onChange={(e) => set("stampsRequired", e.target.value === "" ? null : Number(e.target.value))}
                />
              </Field>
            ) : (
              <div className={ui.row}>
                <Field label="Points pour la récompense">
                  <input
                    className={ui.input}
                    type="number"
                    name="pointsRequired"
                    min={1}
                    value={c.pointsRequired ?? ""}
                    onChange={(e) => set("pointsRequired", e.target.value === "" ? null : Number(e.target.value))}
                  />
                </Field>
                <Field label="Points par euro dépensé">
                  <input
                    className={ui.input}
                    type="number"
                    name="pointsPerEuro"
                    min={0.01}
                    step={0.01}
                    value={c.pointsPerEuro ?? ""}
                    onChange={(e) => set("pointsPerEuro", e.target.value === "" ? null : Number(e.target.value))}
                  />
                </Field>
              </div>
            )}
            <Field label="Description" hint="Affichée au dos du pass et dans l'espace client.">
              <textarea className={ui.textarea} name="description" value={c.description} maxLength={300} onChange={(e) => set("description", e.target.value)} />
            </Field>
            <Field label="Conditions" hint="Ex. : non cumulable, valable sur place.">
              <textarea className={ui.textarea} name="terms" value={c.terms} maxLength={1000} onChange={(e) => set("terms", e.target.value)} />
            </Field>
          </div>
        </section>

        <section className={ui.panel}>
          <h2 className={styles.sectionTitle}>Apparence</h2>
          <div className={ui.form}>
            <div>
              <div className={styles.colors}>
                <ColorInput key={`bg-${c.design.background}`} label="Fond" value={c.design.background} onChange={(v) => setDesign({ background: v })} />
                <ColorInput key={`fg-${c.design.foreground}`} label="Texte" value={c.design.foreground} onChange={(v) => setDesign({ foreground: v })} />
                <ColorInput key={`lb-${c.design.label}`} label="Libellés" value={c.design.label} onChange={(v) => setDesign({ label: v })} />
              </div>
              <div className={styles.swatches} role="group" aria-label="Palettes suggérées">
                {PALETTES.map((p) => (
                  <button
                    key={p.background}
                    type="button"
                    className={styles.swatch}
                    style={{ background: `linear-gradient(135deg, ${p.background} 55%, ${p.foreground} 55%)` }}
                    aria-label={`Palette ${p.background} et ${p.foreground}`}
                    onClick={() => setDesign(p)}
                  />
                ))}
              </div>
              {contrast < 3 && (
                <p className={ui.warning} style={{ marginTop: 10 }}>
                  Le texte est peu lisible sur ce fond (contraste {contrast.toFixed(1)}:1). La publication sera refusée en dessous de 3:1.
                </p>
              )}
            </div>
            <Field label="Texte du logo" hint="Affiché à côté du logo dans Apple Wallet. Par défaut : le nom de l'établissement.">
              <input className={ui.input} name="logoText" value={c.design.logoText} maxLength={30} onChange={(e) => setDesign({ logoText: e.target.value })} />
            </Field>
            <ImageUpload kind="logo" label="Logo" hint="PNG transparent de préférence. Affiché en haut de la carte." value={c.design.logoMediaId} onChange={(id) => setDesign({ logoMediaId: id })} />
            <ImageUpload kind="strip" label="Image de bannière" hint="Photo de fond de la bande centrale du pass (375 × 123). Facultatif." value={c.design.stripMediaId} onChange={(id) => setDesign({ stripMediaId: id })} />
            {kind === "stamps" && (
              <Field label="Forme des tampons">
                <select className={ui.select} value={c.design.stampShape} onChange={(e) => setDesign({ stampShape: e.target.value === "square" ? "square" : "round" })}>
                  <option value="round">Ronds</option>
                  <option value="square">Carrés</option>
                </select>
              </Field>
            )}
          </div>
        </section>

        <div className={styles.stickyBar}>
          <span className={ui.small}>{dirty ? "Modifications non enregistrées" : hasDraft || !isPublished ? "Brouillon enregistré" : "À jour"}</span>
          <div className={ui.actions}>
            <SubmitButton variant="buttonSecondary" name="intent" value="save" pending="Enregistrement…">
              Enregistrer le brouillon
            </SubmitButton>
            {canOperate && (
              <SubmitButton name="intent" value="publish" pending="Publication…">
                {isPublished ? "Publier les modifications" : "Publier la carte"}
              </SubmitButton>
            )}
          </div>
        </div>
      </div>

      <aside className={styles.previews} aria-label="Aperçu">
        <div className={styles.previewTabs} role="group" aria-label="Type d'aperçu">
          <button type="button" className={styles.previewTab} aria-pressed={preview === "illusive"} onClick={() => setPreview("illusive")}>
            Illusive
          </button>
          <button type="button" className={styles.previewTab} aria-pressed={preview === "wallet"} onClick={() => setPreview("wallet")}>
            Apple Wallet
          </button>
        </div>
        <div className={`${styles.previewStage} ${preview === "wallet" ? styles.previewStageDark : ""}`}>
          {preview === "illusive" ? <CardFace {...visual} /> : <WalletPreview {...visual} />}
        </div>
        <Field label={`Simuler un solde : ${Math.min(sample, required)} ${kind === "stamps" ? "tampon(s)" : "point(s)"}`}>
          <input type="range" min={0} max={Math.max(required, 1)} value={Math.min(sample, required)} onChange={(e) => setSample(Number(e.target.value))} />
        </Field>
        <p className={ui.small}>
          L&apos;aperçu Wallet reprend la mise en page réelle du pass généré : logo, solde, bande de tampons, récompense et QR code qui change après chaque passage.
        </p>
      </aside>
    </form>
  );
}
