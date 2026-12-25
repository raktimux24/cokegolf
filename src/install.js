// Puts the game on the home screen, where it opens full screen like an app.
// On mobile browsers (not yet installed as a PWA), shows an Add to Home Screen modal first on open.

const KEY_INSTALL_SEEN = 'beatmyputt_install_prompt_seen_v1';

export function shouldAutoPromptInstall({ isMobile, isInstalled, hasMoveHash, dismissed }) {
  return Boolean(isMobile) && !isInstalled && !hasMoveHash && !dismissed;
}

function detectEnvironment() {
  if (typeof window === 'undefined') {
    return { isInstalled: true, isApple: false, isMobile: false };
  }
  const isInstalled =
    window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
    window.navigator.standalone === true;
  // An iPad says it's a Mac, but no Mac has a touch screen
  const ua = navigator.userAgent || '';
  const isApple =
    /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const isMobile =
    isApple ||
    /Android|Mobile/i.test(ua) ||
    window.matchMedia('(pointer: coarse)').matches;
  return { isInstalled, isApple, isMobile };
}

function isDismissedThisSession() {
  try {
    return sessionStorage.getItem(KEY_INSTALL_SEEN) === '1';
  } catch {
    return false;
  }
}

function markDismissedThisSession() {
  try {
    sessionStorage.setItem(KEY_INSTALL_SEEN, '1');
  } catch {
    // ignore
  }
}

export function setUpInstall() {
  if (
    'serviceWorker' in navigator &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  const { isInstalled, isApple, isMobile } = detectEnvironment();
  const button = document.getElementById('btn-install');
  const overlay = document.getElementById('install-overlay');
  const closeBtn = document.getElementById('btn-install-close');
  const installNowBtn = document.getElementById('btn-install-now');
  const iosSteps = document.getElementById('install-steps-ios');
  const androidSteps = document.getElementById('install-steps-android');
  if (!button || !overlay) return;

  let ask = null;

  function renderModal() {
    if (ask) {
      iosSteps?.classList.add('hidden');
      androidSteps?.classList.add('hidden');
      installNowBtn?.classList.remove('hidden');
      closeBtn.textContent = 'Not Now';
      closeBtn.className = 'secondary-btn';
    } else if (isApple) {
      iosSteps?.classList.remove('hidden');
      androidSteps?.classList.add('hidden');
      installNowBtn?.classList.add('hidden');
      closeBtn.textContent = 'Continue in Browser';
      closeBtn.className = 'primary-btn';
    } else {
      iosSteps?.classList.add('hidden');
      androidSteps?.classList.remove('hidden');
      installNowBtn?.classList.add('hidden');
      closeBtn.textContent = 'Continue in Browser';
      closeBtn.className = 'primary-btn';
    }
  }

  function openModal() {
    renderModal();
    overlay.classList.remove('hidden');
  }

  function closeModal() {
    markDismissedThisSession();
    overlay.classList.add('hidden');
  }

  async function triggerNativePrompt() {
    if (!ask) {
      openModal();
      return;
    }
    ask.prompt();
    const { outcome } = await ask.userChoice;
    ask = null; // Each prompt works once
    if (outcome === 'accepted') {
      button.classList.add('hidden');
      closeModal();
    } else {
      renderModal();
    }
  }

  closeBtn?.addEventListener('click', closeModal);
  installNowBtn?.addEventListener('click', triggerNativePrompt);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !overlay.classList.contains('hidden')) closeModal();
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // Prevent browser mini-infobar from colliding with our modal
    ask = e;
    if (!isInstalled) button.classList.remove('hidden');
    if (!overlay.classList.contains('hidden')) renderModal();
  });

  window.addEventListener('appinstalled', () => {
    button.classList.add('hidden');
    overlay.classList.add('hidden');
  });

  button.classList.toggle('hidden', isInstalled || !isMobile);
  button.addEventListener('click', () => {
    if (ask) triggerNativePrompt();
    else openModal();
  });

  // Show the Add to Home Screen modal first whenever opened on a mobile browser
  const hasMoveHash = window.location.hash.startsWith('#move=');
  if (
    shouldAutoPromptInstall({
      isMobile,
      isInstalled,
      hasMoveHash,
      dismissed: isDismissedThisSession(),
    })
  ) {
    openModal();
  }
}
