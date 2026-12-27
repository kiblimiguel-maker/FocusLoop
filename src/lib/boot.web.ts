let finishing = false;

/** Blendet die Startanimation aus public/index.html aus, sobald sich das Logo einmal geschlossen hat. */
export async function finishBoot() {
  const boot = document.getElementById('boot');
  if (!boot || finishing) return;
  finishing = true;

  const intro = (boot.getAnimations?.({ subtree: true }) ?? []).filter(
    (animation) => animation.effect?.getComputedTiming().endTime !== Infinity
  );
  await Promise.race([
    Promise.allSettled(intro.map((animation) => animation.finished)),
    new Promise((resolve) => setTimeout(resolve, 2000)),
  ]);

  boot.classList.add('done');
  setTimeout(() => boot.remove(), 400);
}
