/**
 * Umriss des FocusLoop-Zeichens: ein Ring, dessen runder Kopf in das eigene Ende läuft.
 * Winkel in Grad ab 12 Uhr im Uhrzeigersinn, `head` ist die Position des Kopfes.
 */
export function loopPath(center: number, radius: number, width: number, head = 40, gap = width * 0.28) {
  const outer = radius + width / 2;
  const inner = radius - width / 2;
  const bite = width / 2 + gap;

  const point = (r: number, degrees: number) => {
    const angle = ((degrees - 90) * Math.PI) / 180;
    return `${(center + r * Math.cos(angle)).toFixed(2)} ${(center + r * Math.sin(angle)).toFixed(2)}`;
  };
  // Winkel, bei dem der Ausschnitt um den Kopf den Kreis mit Radius r schneidet
  const tail = (r: number) =>
    head + (Math.acos((radius ** 2 + r ** 2 - bite ** 2) / (2 * radius * r)) * 180) / Math.PI;

  return [
    `M${point(outer, tail(outer))}`,
    `A${outer} ${outer} 0 1 1 ${point(outer, head)}`,
    `A${width / 2} ${width / 2} 0 0 1 ${point(inner, head)}`,
    `A${inner} ${inner} 0 1 0 ${point(inner, tail(inner))}`,
    `A${bite} ${bite} 0 0 0 ${point(outer, tail(outer))}Z`,
  ].join('');
}
