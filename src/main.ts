/**
 * Entry point. Two routes share one page:
 *   /            the game
 *   /sprites     the sprite sheet debug page (also reachable as #/sprites,
 *                which is the form that works from file:// inside Electron)
 */
function isSpritesRoute(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path.endsWith('/sprites') || window.location.hash.replace(/\/+$/, '') === '#/sprites';
}

const root = document.getElementById('app')!;

if (isSpritesRoute()) {
  void import('./debug/spritesPage').then((m) => m.mountSpritesPage(root));
} else {
  void import('./game/boot').then((m) => m.boot(root));
}

window.addEventListener('hashchange', () => window.location.reload());
