// Puts the game on the home screen, where it opens full screen like an app. Android and desktop browsers ask
// for it themselves once we let them. An iPhone only does it from its share menu, so there we show the way
const isInstalled =
  window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || window.navigator.standalone === true;

// An iPad says it's a Mac, but no Mac has a touch screen
const isApple =
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function setUpInstall() {
  if (
    'serviceWorker' in navigator &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  const button = document.getElementById('btn-install');
  const steps = document.getElementById('install-overlay');
  const close = () => steps.classList.add('hidden');
  let ask = null;

  document.getElementById('btn-install-close').addEventListener('click', close);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') close();
  });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // Or Chrome covers the title with a bar of its own
    ask = e;
    button.classList.remove('hidden');
  });
  window.addEventListener('appinstalled', () => button.classList.add('hidden'));
  button.classList.toggle('hidden', isInstalled || !isApple);
  button.addEventListener('click', async () => {
    if (!ask) {
      steps.classList.remove('hidden');
      return;
    }
    ask.prompt();
    const { outcome } = await ask.userChoice;
    ask = null; // Each one works once
    if (outcome === 'accepted') button.classList.add('hidden');
  });
}
