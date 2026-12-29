import './styles/fonts.css';
import './styles/main.css';

const header = document.querySelector('.site-header');
const menuButton = document.querySelector('.menu-toggle');
const mobileMenu = document.querySelector('#mobile-menu');
const menuIconOpen = menuButton?.querySelector('.menu-toggle__open');
const menuIconClose = menuButton?.querySelector('.menu-toggle__close');
const desktopQuery = window.matchMedia('(min-width: 981px)');

function setMenu(open) {
  if (!menuButton || !mobileMenu || !menuIconOpen || !menuIconClose) return;
  mobileMenu.hidden = !open;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  // SVGElement has no `hidden` IDL property, so toggle the attribute explicitly.
  menuIconOpen.toggleAttribute('hidden', open);
  menuIconClose.toggleAttribute('hidden', !open);
}

function onScroll() {
  header?.classList.toggle('is-scrolled', window.scrollY > 8);
}

if (menuButton && mobileMenu) {
  menuButton.addEventListener('click', () => {
    setMenu(mobileMenu.hidden);
  });

  mobileMenu.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) setMenu(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !mobileMenu.hidden) {
      setMenu(false);
      menuButton.focus();
    }
  });

  desktopQuery.addEventListener('change', (event) => {
    if (event.matches) setMenu(false);
  });
}

onScroll();
window.addEventListener('scroll', onScroll, { passive: true });
