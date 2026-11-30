/**
 * Entry point. Routes (path or hash form; the hash form also works from
 * file:// inside Electron):
 *   /        the game
 *   /art     the art gallery
 *   /fx      the effects lab
 */
function route(): string {
  const path = window.location.pathname.replace(/\/+$/, '');
  const hash = window.location.hash.replace(/\/+$/, '');
  for (const name of ['art', 'fx']) {
    if (path.endsWith(`/${name}`) || hash === `#/${name}`) return name;
  }
  return 'game';
}

const root = document.getElementById('app')!;

switch (route()) {
  case 'art':
    void import('./debug/gallery').then((m) => m.mountGallery(root));
    break;
  case 'fx':
    void import('./debug/fxlab').then((m) => m.mountFxLab(root));
    break;
  default:
    void import('./app/boot').then((m) => m.boot(root));
}

window.addEventListener('hashchange', () => window.location.reload());
