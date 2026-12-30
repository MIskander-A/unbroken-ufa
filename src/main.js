import './styles/fonts.css';
import './styles/main.css';

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

/* Header surface after leaving the hero top */
const header = $('#site-header');
const updateHeader = () => header?.classList.toggle('is-scrolled', window.scrollY > 24);
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });

/* Mobile full-screen menu */
const mobileMenu = $('#mobile-menu');
const menuToggle = $('.menu-toggle');

function syncPageLock() {
  const anyOpen = $$('dialog').some((dialog) => dialog.open);
  document.documentElement.classList.toggle('modal-open', anyOpen);
}

function closeMobileMenu() {
  if (mobileMenu?.open) mobileMenu.close();
  menuToggle?.setAttribute('aria-expanded', 'false');
}

if (mobileMenu && menuToggle) {
  menuToggle.addEventListener('click', () => {
    if (mobileMenu.open) {
      closeMobileMenu();
      return;
    }
    mobileMenu.showModal();
    menuToggle.setAttribute('aria-expanded', 'true');
    syncPageLock();
  });

  mobileMenu.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest('[data-menu-close]')) {
      closeMobileMenu();
      return;
    }
    if (target.closest('[data-menu-link]')) closeMobileMenu();
  });

  mobileMenu.addEventListener('close', () => {
    menuToggle.setAttribute('aria-expanded', 'false');
    syncPageLock();
  });

  window.matchMedia('(min-width: 961px)').addEventListener('change', (event) => {
    if (event.matches) closeMobileMenu();
  });
}

/* Scroll reveal */
const revealItems = $$('[data-reveal]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
if (reducedMotion.matches || !('IntersectionObserver' in window)) {
  revealItems.forEach((item) => item.classList.add('is-visible'));
} else {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
  );
  revealItems.forEach((item) => revealObserver.observe(item));
}

/* Weekly schedule tabs: Monday–Saturday 09:00–22:00, Sunday closed */
const scheduleDays = {
  mon: { name: 'Понедельник', hours: '09:00–22:00', desc: 'Индивидуальные тренировки по записи. Свободное время согласуется в Авито.' },
  tue: { name: 'Вторник', hours: '09:00–22:00', desc: 'Индивидуальные тренировки по записи. Свободное время согласуется в Авито.' },
  wed: { name: 'Среда', hours: '09:00–22:00', desc: 'Индивидуальные тренировки по записи. Свободное время согласуется в Авито.' },
  thu: { name: 'Четверг', hours: '09:00–22:00', desc: 'Индивидуальные тренировки по записи. Свободное время согласуется в Авито.' },
  fri: { name: 'Пятница', hours: '09:00–22:00', desc: 'Индивидуальные тренировки по записи. Свободное время согласуется в Авито.' },
  sat: { name: 'Суббота', hours: '09:00–22:00', desc: 'Индивидуальные тренировки по записи. Свободное время согласуется в Авито.' },
  sun: { name: 'Воскресенье', hours: 'Выходной', desc: 'Тренировки не проводятся. Написать в Авито можно в любой день.' },
};

const dayTabs = $$('.day-tab');
const dayPanel = $('#day-panel');
const dayName = $('#day-name');
const dayHours = $('#day-hours');
const dayDesc = $('#day-desc');

function selectDay(tab, focus = false) {
  if (!tab || !dayPanel) return;
  const data = scheduleDays[tab.dataset.day];
  if (!data) return;
  dayTabs.forEach((item) => {
    const selected = item === tab;
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
  });
  dayPanel.setAttribute('aria-labelledby', tab.id);
  if (dayName) dayName.textContent = data.name;
  if (dayHours) dayHours.textContent = data.hours;
  if (dayDesc) dayDesc.textContent = data.desc;
  if (focus) tab.focus();
}

dayTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectDay(tab));
  tab.addEventListener('keydown', (event) => {
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % dayTabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + dayTabs.length) % dayTabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = dayTabs.length - 1;
    else return;
    event.preventDefault();
    selectDay(dayTabs[nextIndex], true);
  });
});

/* FAQ: one open item at a time */
const faqItems = $$('.faq-item');
faqItems.forEach((item) => {
  item.addEventListener('toggle', () => {
    if (!item.open) return;
    faqItems.forEach((other) => {
      if (other !== item && other.open) other.open = false;
    });
  });
});

/* Booking dialog and lead forms */
const bookingModal = $('#booking-modal');
const modalForm = $('[data-step="form"] [data-lead-form]', bookingModal);
const modalResult = $('[data-step="result"]', bookingModal);
const modalFormStep = $('[data-step="form"]', bookingModal);
const preparedText = $('[data-prepared-text]', bookingModal);
const copyButton = $('[data-copy-message]', bookingModal);
const copyLabel = $('[data-copy-label]', bookingModal);
const resetButton = $('[data-reset-form]', bookingModal);
let lastLead = null;
let copyResetTimer = null;

function setModalStep(step) {
  const result = step === 'result';
  modalFormStep.hidden = result;
  modalResult.hidden = !result;
  bookingModal.setAttribute('aria-labelledby', result ? 'booking-result-title' : 'booking-form-title');
}

function fillForm(form, data) {
  if (!form || !data) return;
  const fields = form.elements;
  if (fields.name) fields.name.value = data.name ?? '';
  if (fields.phone) fields.phone.value = data.phone ?? '';
  if (fields.direction) {
    const option = [...fields.direction.options].find((item) => item.value === data.direction);
    fields.direction.value = option ? option.value : 'Первая тренировка';
  }
}

function messageFor(data) {
  return `Здравствуйте, Артур. Пишу с сайта UNBROKEN.\nХочу записаться на тренировку.\n\nИмя: ${data.name}\nТелефон: ${data.phone}\nИнтересует: ${data.direction}`;
}

function openBooking(direction) {
  if (!bookingModal || !modalForm) return;
  closeMobileMenu();
  modalForm.reset();
  if (direction) {
    const option = [...modalForm.elements.direction.options].find((item) => item.value === direction);
    if (option) modalForm.elements.direction.value = option.value;
  }
  if (copyLabel) copyLabel.textContent = 'Скопировать текст';
  setModalStep('form');
  if (!bookingModal.open) bookingModal.showModal();
  syncPageLock();
  window.requestAnimationFrame(() => modalForm.elements.name?.focus());
}

function showPreparedLead(data) {
  if (!bookingModal || !modalResult) return;
  lastLead = data;
  fillForm(modalForm, data);
  if (preparedText) preparedText.textContent = messageFor(data);
  if (copyLabel) copyLabel.textContent = 'Скопировать текст';
  setModalStep('result');
  if (!bookingModal.open) bookingModal.showModal();
  syncPageLock();
  window.requestAnimationFrame(() => copyButton?.focus());
}

function readLeadForm(form) {
  const fields = form.elements;
  const name = fields.name.value.trim();
  const phone = fields.phone.value.trim();
  const direction = fields.direction.value;
  return { name, phone, direction };
}

function validatePhone(input) {
  if (!input) return true;
  const digits = input.value.replace(/\D/g, '');
  if (digits.length < 10) {
    input.setCustomValidity('Укажите телефон — не меньше 10 цифр');
    return false;
  }
  input.setCustomValidity('');
  return true;
}

function wireLeadForm(form) {
  if (!form) return;
  const phoneInput = form.elements.phone;
  phoneInput?.addEventListener('input', () => {
    if (phoneInput.validationMessage) phoneInput.setCustomValidity('');
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    validatePhone(phoneInput);
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    showPreparedLead(readLeadForm(form));
  });
}

wireLeadForm(modalForm);
$$('[data-lead-form]').filter((form) => form !== modalForm).forEach(wireLeadForm);

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;

  const trigger = target.closest('[data-book-trigger]');
  if (trigger) {
    openBooking(trigger.dataset.direction);
    return;
  }

  if (target.closest('[data-modal-close]') && bookingModal?.open) {
    bookingModal.close();
  }
});

if (bookingModal) {
  bookingModal.addEventListener('click', (event) => {
    if (event.target === bookingModal) bookingModal.close();
  });
  bookingModal.addEventListener('close', syncPageLock);

  resetButton?.addEventListener('click', () => {
    if (lastLead) fillForm(modalForm, lastLead);
    setModalStep('form');
    window.requestAnimationFrame(() => modalForm?.elements.name?.focus());
  });

  copyButton?.addEventListener('click', async () => {
    const text = preparedText?.textContent ?? '';
    if (!text) return;
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
      helper.remove();
    }
    if (copyLabel) {
      copyLabel.textContent = copied ? 'Текст скопирован' : 'Выделите текст и скопируйте';
      window.clearTimeout(copyResetTimer);
      copyResetTimer = window.setTimeout(() => {
        copyLabel.textContent = 'Скопировать текст';
      }, 2400);
    }
  });
}

syncPageLock();
