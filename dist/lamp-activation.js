// Activate at contact, before a browser decides whether that contact is a tap
// or a native scroll. Gesture cancellation must never cancel the reveal.
const WHEEL_QUIET_MS = 150;

export function bindLampActivation(element, {activate, now = () => performance.now()}) {
  let lastWheel = -Infinity;
  const options = {passive: true};

  const pointerDown = event => {
    if (event.isPrimary === false || (event.button != null && event.button !== 0)) return;
    activate(event);
  };
  const wheel = event => {
    const timestamp = now();
    const startsGesture = timestamp - lastWheel >= WHEEL_QUIET_MS || timestamp < lastWheel;
    lastWheel = timestamp;
    if (startsGesture) activate(event);
  };
  const click = event => {
    // Physical clicks already activated on pointerdown. Keep native keyboard
    // and assistive/synthetic clicks, whose click count is zero or absent.
    if (event.detail > 0 || (event.button != null && event.button !== 0)) return;
    activate(event);
  };

  element.addEventListener('pointerdown', pointerDown, options);
  element.addEventListener('wheel', wheel, options);
  element.addEventListener('click', click, options);

  return () => {
    element.removeEventListener('pointerdown', pointerDown, options);
    element.removeEventListener('wheel', wheel, options);
    element.removeEventListener('click', click, options);
  };
}
