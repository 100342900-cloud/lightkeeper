// Local preview stand-ins for @devvit/web/client (not shipped).
export const showToast = (t: string | { text: string }) => {
  const text = typeof t === 'string' ? t : t.text;
  const el = document.createElement('div');
  el.textContent = text;
  Object.assign(el.style, { position: 'fixed', bottom: '18px', left: '50%', transform: 'translateX(-50%)', background: '#f4f7fb', color: '#0b1a33', padding: '10px 16px', borderRadius: '10px', font: '600 14px system-ui', zIndex: '99', boxShadow: '0 6px 20px #0006' });
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
};
export const navigateTo = (url: string) => console.log('navigateTo', url);
export const requestExpandedMode = () => {
  location.href = `/game.html${location.search}`;
};
export const context = { username: 'preview' };
