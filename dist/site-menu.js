// Account state comes only from the hosted identity endpoint, never local storage.
const byId = id => document.getElementById(id);
const menuButton = byId('site-menu-button');
const menu = byId('site-menu-panel');
const dialog = byId('signin-dialog');
const choices = byId('signin-choices');
const account = byId('signin-account');
const status = byId('signin-status');
const profileButton = byId('profile-button');
const profileImages = [
  {image: byId('header-profile-image'), fallback: byId('header-profile-person')},
  {image: byId('account-profile-image'), fallback: byId('account-profile-person')}
];
let session = null;
let mode = 'signin';
let showingChoices = false;
let photoRevision = 0;
let sessionRevision = 0;

// Photos come only from the verified session response. This accepts a shared
// field across account providers, never a browser preference or a guessed URL.
function accountPhoto(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, location.origin);
    if (url.username || url.password) return null;
    if (url.protocol === 'https:' || (url.origin === location.origin && url.protocol === 'http:')) return url.href;
  } catch {}
  return null;
}

function renderPhoto(value) {
  const revision = ++photoRevision;
  for (const {image, fallback} of profileImages) {
    image.hidden = true;
    image.removeAttribute('src');
    fallback.hidden = false;
  }
  const url = accountPhoto(value);
  if (!url) return;
  const pendingPhoto = new Image();
  pendingPhoto.referrerPolicy = 'no-referrer';
  pendingPhoto.decoding = 'async';
  pendingPhoto.onload = () => {
    if (revision !== photoRevision || !pendingPhoto.naturalWidth) return;
    for (const {image, fallback} of profileImages) {
      image.onerror = () => { image.hidden = true; fallback.hidden = false; };
      image.src = url;
      image.hidden = false;
      fallback.hidden = true;
    }
  };
  // Keep the fallback if a provider has no image, denies it, or its URL expires.
  pendingPhoto.onerror = () => {};
  pendingPhoto.src = url;
}

function renderAccountView() {
  const showAccount = !!session && !showingChoices;
  choices.hidden = showAccount;
  account.hidden = !showAccount;
  dialog.setAttribute('aria-labelledby', showAccount ? 'account-name' : 'signin-title');
}

function closeMenu({restoreFocus = false} = {}) {
  menu.hidden = true;
  menuButton.setAttribute('aria-expanded', 'false');
  if (restoreFocus) menuButton.focus({preventScroll: true});
}

function setMode(nextMode) {
  mode = nextMode;
  const signingUp = mode === 'signup';
  byId('signin-title').textContent = signingUp ? 'A new possibility.' : 'Welcome to Genie.';
  byId('signin-intro').textContent = signingUp
    ? 'Create your account and make room for what comes next.'
    : 'A place for your curiosity, ideas, and infinite wishes.';
  byId('signin-mode-copy').textContent = signingUp ? 'Already have an account?' : 'New to Genie?';
  byId('signin-mode-button').textContent = signingUp ? 'Sign in' : 'Sign up';
  byId('signin-mode-button').setAttribute('aria-label', signingUp ? 'Switch to sign in' : 'Switch to sign up');
  byId('signin-platform-note').textContent = signingUp
    ? 'Continue with ChatGPT to sign in or create your account securely.'
    : 'Your ChatGPT account securely connects you to Genie.';
  status.textContent = '';
}

function openSignIn({showChoices = false} = {}) {
  closeMenu();
  setMode('signin');
  showingChoices = showChoices;
  renderAccountView();
  if (!dialog.open) dialog.showModal();
}

function renderSession(user) {
  session = user;
  const authenticated = !!user;
  document.body.dataset.authenticated = String(authenticated);
  byId('menu-account-label').textContent = authenticated ? 'Your account' : 'Sign in';
  profileButton.setAttribute('aria-label', authenticated ? 'Open your account' : 'Sign in to your account');
  profileButton.title = authenticated && user.name ? `Your account · ${user.name}` : 'Your account';
  byId('account-name').textContent = user?.name || 'Welcome back.';
  byId('account-email').textContent = user?.email || '';
  byId('account-email').hidden = !user?.email;
  renderPhoto(user?.avatarUrl);
  if (dialog.open) renderAccountView();
}

async function refreshSession() {
  const revision = ++sessionRevision;
  try {
    const response = await fetch('/api/session', {
      credentials: 'same-origin', cache: 'no-store', headers: {Accept: 'application/json'}
    });
    if (revision !== sessionRevision) return;
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
      renderSession(null); return;
    }
    const value = await response.json();
    if (revision !== sessionRevision) return;
    if (value.authenticated === true && value.user && typeof value.user === 'object') {
      renderSession({
        name: typeof value.user.name === 'string' ? value.user.name : '',
        email: typeof value.user.email === 'string' ? value.user.email : '',
        avatarUrl: accountPhoto(value.user.avatarUrl)
      });
    } else renderSession(null);
  } catch {
    // A local static preview has no identity endpoint. Keep the real sign-in UI.
    if (revision === sessionRevision) renderSession(null);
  }
}

menuButton.addEventListener('click', () => {
  const opening = menu.hidden;
  menu.hidden = !opening;
  menuButton.setAttribute('aria-expanded', String(opening));
});
document.addEventListener('click', event => {
  if (!menu.hidden && !menu.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) {
    event.preventDefault(); closeMenu({restoreFocus: true});
  }
});
menu.querySelectorAll('a, #focus-button').forEach(control => control.addEventListener('click', () => closeMenu()));
byId('menu-choreography').addEventListener('click', () => {
  const panel = byId('sequence-panel');
  panel.open = true;
  closeMenu();
  panel.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start'});
});
byId('menu-account').addEventListener('click', () => openSignIn());
profileButton.addEventListener('click', () => openSignIn());
byId('signin-close').addEventListener('click', () => dialog.close());
byId('signin-mode-button').addEventListener('click', () => setMode(mode === 'signin' ? 'signup' : 'signin'));
byId('account-options').addEventListener('click', () => openSignIn({showChoices: true}));
dialog.addEventListener('click', event => {
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});
for (const button of dialog.querySelectorAll('[data-unavailable-provider]')) {
  button.addEventListener('click', () => {
    const provider = button.dataset.unavailableProvider;
    status.textContent = `${provider} sign-in is not connected to Genie yet. Continue with ChatGPT to access your account.`;
  });
}
renderSession(null);
refreshSession();
window.addEventListener('pageshow', event => { if (event.persisted) refreshSession(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshSession(); });
