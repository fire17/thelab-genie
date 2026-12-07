// Only the bar's vertical space changes. Its content never scales, and the
// permanent spacer keeps the hero and every scroll guide in document position.
const header = document.querySelector('.site-header');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const compressionDistance = 72;
let pendingFrame = 0;
let previousProgress = -1;

function updateHeader() {
  pendingFrame = 0;
  if (!header) return;
  const progress = reducedMotion.matches
    ? 0
    : Math.max(0, Math.min(1, window.scrollY / compressionDistance));
  if (progress === previousProgress) return;
  previousProgress = progress;
  header.style.setProperty('--header-compression', String(progress));
}

function scheduleHeader() {
  if (!pendingFrame) pendingFrame = requestAnimationFrame(updateHeader);
}

window.addEventListener('scroll', scheduleHeader, {passive: true});
window.addEventListener('pageshow', scheduleHeader);
reducedMotion.addEventListener('change', scheduleHeader);
updateHeader();
