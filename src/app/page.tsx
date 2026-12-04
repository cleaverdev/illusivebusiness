import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { BusinessSignupForm } from "@/app/business/(auth)/inscription/SignupForm";
import { Emblem } from "@/components/brand/Emblem";
import { Wordmark } from "@/components/brand/Wordmark";
import { CardFace, WalletPreview } from "@/components/cards/CardVisuals";
import { getCurrentUser } from "@/lib/auth";
import { DEFAULT_DESIGN, type CardDesign } from "@/lib/cards";
import { db } from "@/lib/db";
import { formatPrice, listPlans, trialSettings, type Plan } from "@/lib/platform";
import { qrSvg } from "@/lib/qr";
import { appUrl } from "@/lib/request";
import { Minus, Plus } from "lucide-react";
import { Band } from "./home/Band";
import styles from "./home.module.css";

export const metadata: Metadata = {
  title: { absolute: "Illusive · La fidélité de votre commerce, dans le Wallet de vos clients" },
  description:
    "Illusive remplace vos cartes de fidélité papier : vous dessinez votre carte, vos clients l'ajoutent à Apple Wallet, vous validez chaque passage en quelques secondes avec Scan Express.",
};

/** Carte d'illustration : sert uniquement à montrer le produit, toujours étiquetée « Exemple ». */
const EXAMPLE_DESIGN: CardDesign = { ...DEFAULT_DESIGN, logoText: "Barber du Port" };
const EXAMPLE = {
  kind: "stamps" as const,
  name: "Carte coupe",
  rewardLabel: "10e coupe offerte",
  required: 10,
  establishmentName: "Barber du Port",
  design: EXAMPLE_DESIGN,
};

function limit(n: number, one: string, many: string) {
  return `${n} ${n > 1 ? many : one}`;
}

function planLines(p: Plan) {
  return [
    p.maxEstablishments === null ? "Établissements illimités" : limit(p.maxEstablishments, "établissement", "établissements"),
    p.maxPrograms === null ? "Cartes illimitées" : limit(p.maxPrograms, "carte active", "cartes actives"),
    p.maxStaff === null ? "Équipe illimitée" : limit(p.maxStaff, "membre d'équipe", "membres d'équipe"),
    p.maxCustomers === null ? "Clients illimités" : `Jusqu'à ${p.maxCustomers.toLocaleString("fr-FR")} clients`,
    p.appleWallet ? "Pass Apple Wallet" : "Carte Illusive (sans Apple Wallet)",
  ];
}

export default async function Home() {
  await connection();
  const [user, plans, trial, base] = await Promise.all([getCurrentUser(), listPlans({ publicOnly: true }), trialSettings(), appUrl()]);
  const isStaff = user
    ? (await db.query("select 1 from staff_members where user_id = $1 and active limit 1", [user.id])).rowCount! > 0
    : false;
  const space = user ? (isStaff ? { href: "/business", label: "Ouvrir Illusive Business" } : { href: "/client", label: "Ouvrir mes cartes" }) : null;
  const joinQr = await qrSvg(`${base}/client`, { dark: "#2A1416", light: "#FBF8EF", margin: 1 });
  const passQr = await qrSvg(`${base}/client`, { dark: "#111111", light: "#FFFFFF", margin: 1 });
  const trialPlan = plans.find((p) => p.code === trial.plan);
  const contact = process.env.ILLUSIVE_CONTACT_EMAIL;
  const ctaLabel = trial.days > 0 ? `Démarrer l'essai gratuit de ${trial.days} jours` : "Créer mon établissement";

  return (
    <div className={styles.page}>
      <a href="#contenu" className={styles.skip}>
        Aller au contenu
      </a>

      <header className={styles.hero}>
        <nav className={styles.nav} aria-label="Principale">
          <Link href="/" className={styles.brand} aria-label="Illusive, accueil">
            <Emblem className={styles.navEmblem} aria-hidden />
            <Wordmark className={styles.navWordmark} aria-hidden />
          </Link>
          <ul className={styles.navLinks}>
            <li className={styles.navHideSmall}>
              <a href="#fonctionnement">Fonctionnement</a>
            </li>
            <li className={styles.navHideSmall}>
              <a href="#formules">Formules</a>
            </li>
            <li className={styles.navHideSmall}>
              <a href="#client">Je suis client</a>
            </li>
            <li>
              {space ? (
                <Link href={space.href} className={styles.navButton}>
                  {isStaff ? "Mon espace" : "Mes cartes"}
                </Link>
              ) : (
                <Link href="/business/connexion" className={styles.navButton}>
                  Connexion
                </Link>
              )}
            </li>
          </ul>
        </nav>

        <div className={styles.heroBody} id="contenu">
          <div className={styles.heroCopy}>
            <h1 className={styles.heroTitle}>
              <span className={styles.heroLine}>Vos cartes de fidélité,</span>
              <span className={styles.heroLine}>dans le Wallet</span>
              <span className={styles.heroLine}>de vos clients.</span>
            </h1>
            <p className={styles.heroText}>
              Illusive remplace le carton tamponné. Vous dessinez votre carte, vos clients l&apos;ajoutent à leur
              téléphone, et chaque passage se valide en caisse en quelques secondes.
            </p>
            <div className={styles.heroActions}>
              {space ? (
                <Link href={space.href} className={styles.ctaCream}>
                  {space.label}
                </Link>
              ) : (
                <Link href="#inscription" className={styles.ctaCream}>
                  {ctaLabel}
                </Link>
              )}
              <a href="#client" className={styles.ctaGhost}>
                Je suis client
              </a>
            </div>
            {trial.days > 0 && !space && <p className={styles.heroNote}>Sans carte bancaire. Vous choisissez votre formule ensuite.</p>}
          </div>

          <figure className={styles.heroStage}>
            <div className={styles.stageWallet}>
              <WalletPreview {...EXAMPLE} balance={7} holder="Léa Martin" qr={<span dangerouslySetInnerHTML={{ __html: passQr }} />} />
            </div>
            <div className={styles.stageCard}>
              <CardFace {...EXAMPLE} design={{ ...EXAMPLE_DESIGN, background: "#F5EFDC", foreground: "#A81F2A", label: "#6E5452" }} balance={7} compact />
            </div>
            <figcaption className={styles.stageCaption}>Exemple : la même carte dans Illusive et dans Apple Wallet.</figcaption>
          </figure>
        </div>
      </header>

      <main>
        <section id="fonctionnement" className={styles.loop} aria-labelledby="loop-title">
          <h2 id="loop-title" className="visually-hidden">
            Comment fonctionne Illusive
          </h2>

          <Band depth={0} step="1" title="Vous dessinez la carte." />
          <div className={styles.step}>
            <div className={styles.stepCopy}>
              <p className={styles.stepLead}>
                Tampons ou points, la récompense, votre logo, vos couleurs. L&apos;éditeur montre en direct la carte
                Illusive et le pass Apple Wallet qui en sera généré.
              </p>
              <ul className={styles.facts}>
                <li>Brouillons, publication, duplication et archivage.</li>
                <li>Chaque publication crée une nouvelle version : l&apos;historique de vos clients n&apos;est jamais réécrit.</li>
                <li>Une modification publiée met à jour les pass déjà installés sur les téléphones.</li>
              </ul>
            </div>
            <figure className={styles.stepVisual}>
              <div className={styles.editorMock} aria-hidden>
                <div className={styles.editorFields}>
                  <span className={styles.mockLabel}>Nom de la carte</span>
                  <span className={styles.mockInput}>Carte coupe</span>
                  <span className={styles.mockLabel}>Récompense</span>
                  <span className={styles.mockInput}>La 10e coupe offerte</span>
                  <span className={styles.mockLabel}>Tampons pour l&apos;obtenir</span>
                  <span className={styles.mockInput}>10</span>
                  <span className={styles.mockLabel}>Couleurs</span>
                  <span className={styles.swatches}>
                    <i style={{ background: "#CE2C37" }} />
                    <i style={{ background: "#F5EFDC" }} />
                    <i style={{ background: "#F3D9D2" }} />
                  </span>
                </div>
                <div className={styles.editorPreview}>
                  <CardFace {...EXAMPLE} balance={3} compact />
                </div>
              </div>
              <figcaption className={styles.visualCaption}>Exemple de l&apos;éditeur de cartes.</figcaption>
            </figure>
          </div>

          <Band depth={1} step="2" title="Le client l'ajoute en un scan." />
          <div className={`${styles.step} ${styles.stepFlip}`}>
            <div className={styles.stepCopy}>
              <p className={styles.stepLead}>
                Vous imprimez l&apos;affiche de votre établissement. Le client scanne son QR code, crée son compte
                gratuit et retrouve votre carte dans son portefeuille Illusive, puis dans Apple Wallet.
              </p>
              <ul className={styles.facts}>
                <li>Un seul compte client pour toutes les cartes Illusive, de tous les commerces.</li>
                <li>Aucune application à installer : le portefeuille s&apos;ouvre dans le navigateur.</li>
                <li>Vous savez qui revient, avec son nom et son e-mail.</li>
              </ul>
            </div>
            <figure className={styles.stepVisual}>
              <div className={styles.poster} aria-hidden>
                <Emblem className={styles.posterEmblem} />
                <p className={styles.posterTitle}>Barber du Port</p>
                <p className={styles.posterText}>Votre carte de fidélité est ici.</p>
                <span className={styles.posterQr} dangerouslySetInnerHTML={{ __html: joinQr }} />
                <p className={styles.posterFoot}>Scannez, puis ajoutez-la à Apple Wallet.</p>
              </div>
              <figcaption className={styles.visualCaption}>Exemple d&apos;affiche de comptoir, au format A4.</figcaption>
            </figure>
          </div>

          <Band depth={2} step="3" title="Vous validez en trois gestes." />
          <div className={styles.step}>
            <div className={styles.stepCopy}>
              <p className={styles.stepLead}>
                Scan Express ouvre la caméra. Vous scannez la carte, vous voyez le nom et le solde du client, vous
                validez. Le pass se met à jour sur son téléphone.
              </p>
              <ul className={styles.facts}>
                <li>Le QR code ne modifie jamais un solde à lui seul : tout est vérifié et appliqué par le serveur.</li>
                <li>Un code déjà utilisé est refusé, et un double appui n&apos;enregistre rien deux fois.</li>
                <li>Chaque employé a son accès et ses droits ; chaque opération garde son auteur.</li>
              </ul>
            </div>
            <figure className={styles.stepVisual}>
              <div className={styles.scanMock} aria-hidden>
                <div className={styles.scanViewport}>
                  <span className={styles.scanFrame} />
                </div>
                <div className={styles.scanSheet}>
                  <span className={styles.mockLabel}>Carte coupe</span>
                  <strong className={styles.scanName}>Léa Martin</strong>
                  <span className={styles.scanBalance}>
                    <b>7</b> / 10 tampons
                  </span>
                  <span className={styles.scanRow}>
                    <span>Tampons à ajouter</span>
                    <span className={styles.scanStepper}>
                      <i>
                        <Minus size={16} aria-hidden />
                      </i>
                      1
                      <i>
                        <Plus size={16} aria-hidden />
                      </i>
                    </span>
                  </span>
                  <span className={styles.scanValidate}>Valider</span>
                </div>
              </div>
              <figcaption className={styles.visualCaption}>Exemple de l&apos;écran Scan Express.</figcaption>
            </figure>
          </div>

          <Band depth={3} step="4" title="Vous le voyez revenir." />
          <div className={`${styles.step} ${styles.stepFlip}`}>
            <div className={styles.stepCopy}>
              <p className={styles.stepLead}>
                Le tableau de bord montre les visites, les clients actifs, le taux de retour et les récompenses à
                remettre. Chaque opération est consignée et exportable.
              </p>
              <ul className={styles.facts}>
                <li>Statistiques par jour, par jour de la semaine et par heure.</li>
                <li>Historique complet par client, export CSV des opérations.</li>
                <li>Plusieurs établissements dans un même compte.</li>
              </ul>
            </div>
            <figure className={styles.stepVisual}>
              <div className={styles.chartMock}>
                <p className={styles.chartTitle}>
                  Visites <span>par jour</span>
                </p>
                <svg viewBox="0 0 320 150" className={styles.chart} role="img" aria-label="Exemple de courbe de visites sur sept jours, en hausse">
                  <g className={styles.chartGrid}>
                    <line x1="24" x2="312" y1="20" y2="20" />
                    <line x1="24" x2="312" y1="60" y2="60" />
                    <line x1="24" x2="312" y1="100" y2="100" />
                  </g>
                  <line x1="24" x2="312" y1="130" y2="130" className={styles.chartAxis} />
                  <polyline points="36,112 82,96 128,104 174,74 220,82 266,52 306,30" className={styles.chartLine} />
                  {[
                    [36, 112],
                    [82, 96],
                    [128, 104],
                    [174, 74],
                    [220, 82],
                    [266, 52],
                  ].map(([x, y]) => (
                    <rect key={x} x={x - 6.5} y={y - 6.5} width="13" height="13" className={styles.chartPoint} />
                  ))}
                  <rect x={306 - 6.5} y={30 - 6.5} width="13" height="13" className={styles.chartPointNow} />
                </svg>
              </div>
              <figcaption className={styles.visualCaption}>Exemple : données fictives.</figcaption>
            </figure>
          </div>

        </section>

        <section id="client" className={styles.client} aria-labelledby="client-title">
          <div className={styles.clientCopy}>
            <h2 id="client-title" className={styles.sectionTitle}>
              Vous êtes client ?
            </h2>
            <p className={styles.sectionLead}>
              Toutes vos cartes de fidélité Illusive, de tous vos commerces, dans un seul compte gratuit. Vous suivez
              votre progression, vous présentez votre QR code en caisse, vous ajoutez chaque carte à Apple Wallet.
            </p>
            <div className={styles.clientActions}>
              {user && !isStaff ? (
                <Link href="/client" className={styles.ctaRed}>
                  Ouvrir mes cartes
                </Link>
              ) : (
                <>
                  <Link href="/client/inscription" className={styles.ctaRed}>
                    Créer mon compte client
                  </Link>
                  <Link href="/client/connexion" className={styles.textLink}>
                    J&apos;ai déjà un compte
                  </Link>
                </>
              )}
            </div>
          </div>
          <div className={styles.wallet} aria-hidden>
            {[
              { name: "Carte café", logo: "Café des Halles", bg: "#2A1416", fg: "#F5EFDC", label: "#E2D6BD", kind: "stamps" as const, balance: 4, required: 8, reward: "Un café offert" },
              { name: "Carte pain", logo: "Boulangerie Lune", bg: "#F5EFDC", fg: "#2A1416", label: "#A81F2A", kind: "points" as const, balance: 120, required: 200, reward: "Une viennoiserie" },
              { name: "Carte coupe", logo: "Barber du Port", bg: "#CE2C37", fg: "#F5EFDC", label: "#F3D9D2", kind: "stamps" as const, balance: 7, required: 10, reward: "La 10e coupe offerte" },
            ].map((c) => (
              <div key={c.name} className={styles.walletCard}>
                <CardFace
                  kind={c.kind}
                  name={c.name}
                  rewardLabel={c.reward}
                  required={c.required}
                  balance={c.balance}
                  establishmentName={c.logo}
                  design={{ ...DEFAULT_DESIGN, background: c.bg, foreground: c.fg, label: c.label, logoText: c.logo }}
                  compact
                />
              </div>
            ))}
            <p className={styles.walletCaption}>Exemple de portefeuille client.</p>
          </div>
        </section>

        <section id="formules" className={styles.plans} aria-labelledby="plans-title">
          <div className={styles.plansHead}>
            <h2 id="plans-title" className={styles.sectionTitle}>
              Formules
            </h2>
            <p className={styles.sectionLead}>
              {trial.days > 0
                ? `Chaque commerce commence par ${trial.days} jours d'essai gratuit${trialPlan ? ` avec la formule ${trialPlan.name}` : ""}, sans carte bancaire.`
                : "Choisissez la formule adaptée à votre commerce."}{" "}
              Sans engagement, résiliable à tout moment depuis votre espace.
            </p>
          </div>
          {plans.length > 0 ? (
            <div className={styles.planTable} style={{ gridTemplateColumns: `repeat(${Math.min(plans.length, 4)}, minmax(0, 1fr))` }}>
              {plans.map((p) => (
                <article key={p.code} className={`${styles.plan} ${p.code === trial.plan ? styles.planTrial : ""}`}>
                  <h3 className={styles.planName}>{p.name}</h3>
                  <p className={styles.planPrice}>
                    {p.monthlyPriceCents > 0 ? (
                      <>
                        {formatPrice(p.monthlyPriceCents, p.currency)}
                        <span> HT / mois</span>
                      </>
                    ) : (
                      <span className={styles.planOnRequest}>Tarif sur demande</span>
                    )}
                  </p>
                  {p.description && <p className={styles.planText}>{p.description}</p>}
                  <ul className={styles.planLines}>
                    {planLines(p).map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                  {p.code === trial.plan && trial.days > 0 && <p className={styles.planBadge}>Formule de l&apos;essai</p>}
                </article>
              ))}
            </div>
          ) : (
            <p className={styles.sectionLead}>Les formules seront publiées prochainement.</p>
          )}
          {contact && (
            <p className={styles.plansContact}>
              Un réseau, une franchise, une question ?{" "}
              <a href={`mailto:${contact}`} className={styles.textLink}>
                {contact}
              </a>
            </p>
          )}
        </section>

        <div className={styles.taper} aria-hidden>
          <Band depth={4} />
          <Band depth={5} />
          <Band depth={6} />
        </div>

        <section id="inscription" className={styles.signup} aria-labelledby="signup-title">
          <div className={styles.signupCopy}>
            <Emblem className={styles.signupEmblem} aria-hidden />
            <h2 id="signup-title" className={styles.signupTitle}>
              {space ? "Content de vous revoir." : "Votre carte peut être publiée aujourd'hui."}
            </h2>
            <p className={styles.signupText}>
              {space
                ? "Vous êtes connecté. Reprenez là où vous en étiez."
                : "Créez votre compte et votre établissement. Vous arrivez directement dans l'éditeur de cartes."}
            </p>
          </div>
          <div className={styles.signupPanel}>
            {space ? (
              <Link href={space.href} className={styles.ctaRed}>
                {space.label}
              </Link>
            ) : (
              <>
                <BusinessSignupForm withAccount trialDays={trial.days} />
                <p className={styles.signupFoot}>
                  Déjà un compte ?{" "}
                  <Link href="/business/connexion" className={styles.textLink}>
                    Se connecter
                  </Link>
                </p>
              </>
            )}
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <Wordmark className={styles.footWordmark} aria-hidden />
        <nav aria-label="Liens légaux" className={styles.footLinks}>
          <Link href="/business/connexion">Illusive Business</Link>
          <Link href="/client/connexion">Illusive Client</Link>
          <Link href="/conditions">Conditions d&apos;utilisation</Link>
          <Link href="/confidentialite">Confidentialité</Link>
        </nav>
      </footer>
    </div>
  );
}
