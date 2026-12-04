import styles from "./dashboard.module.css";

/**
 * Progression vers la récompense, dessinée comme les bandes de l'emblème Illusive :
 * des bandes horizontales empilées qui s'amincissent vers le bas, remplies depuis le haut.
 */
export function StripeGauge({ value, total, size = 34 }: { value: number; total: number; size?: number }) {
  // En petit, moins de bandes et un interstice plus fin pour que le plein reste lisible.
  const compact = size < 28;
  const bands = Math.min(total, compact ? 5 : 12);
  const filled = Math.min(bands, Math.floor((Math.min(value, total) / total) * bands));
  const gap = compact ? 1.2 : 1.6;
  const weights = Array.from({ length: bands }, (_, i) => 1.9 - (i / Math.max(bands - 1, 1)) * 1.2);
  const unit = (size - gap * (bands - 1)) / weights.reduce((a, b) => a + b, 0);

  let y = 0;
  const rects = weights.map((w, i) => {
    const h = w * unit;
    const rect = (
      <rect key={i} x={0} y={y} width={size} height={h} rx={0.6} className={i < filled ? styles.bandOn : styles.bandOff} />
    );
    y += h + gap;
    return rect;
  });

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${Math.min(value, total)} tampons sur ${total}`}
      className={styles.gauge}
    >
      {rects}
    </svg>
  );
}
