import styles from "../home.module.css";

/** Épaisseur de chaque bande, de la plus large (en haut) à la plus fine (vers la pointe). */
const HEIGHT = [124, 100, 80, 62, 22, 14, 8];

/**
 * Bande rouge en aplat, entaillée d'un V qui s'élargit vers le bas, comme les bandes de l'emblème.
 * Plus la bande est basse dans la page, plus elle est fine et plus l'entaille est ouverte.
 */
export function Band({ depth, step, title }: { depth: number; step?: string; title?: string }) {
  const h = HEIGHT[Math.min(depth, HEIGHT.length - 1)];
  const style = {
    "--band-h": `${h}px`,
    "--notch": `${28 + depth * 30}px`,
    "--slant": `${Math.round(h * 0.62)}px`,
  } as React.CSSProperties;

  return (
    <div className={`${styles.band} ${title ? "" : styles.bandBare}`} style={style}>
      <div className={styles.bandLeft}>
        {title && (
          <h3 className={styles.bandTitle}>
            <span className={styles.bandStep}>{step}</span>
            {title}
          </h3>
        )}
      </div>
      <div className={styles.bandRight} />
    </div>
  );
}
