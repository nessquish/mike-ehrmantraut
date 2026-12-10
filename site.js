'use strict';

const page = document.querySelector('#page');
const overlay = document.querySelector('#overlay');
const desktop = page.firstElementChild;
const views = new Map([['desktop', desktop]]);
const panelsByLayout = new WeakMap();
const viewWidths = { desktop: 1440, tablet: 768, mobile: 360 };
const node = (root, id) => root.querySelector('[data-node-id="' + id + '"]');
const named = (root, name) => root?.querySelector('[data-name="' + name + '"]');
const text = element => element?.textContent.trim() || '';
const template = name => document.querySelector('#view-' + name).content.firstElementChild.cloneNode(true);
let layout;
let layoutName;
let currentPanel = 'top';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const revealedSections = new Set(['top']);
const revealedDetails = new WeakSet();
const detailAnimations = new WeakMap();
const photoReveal = { from: { scale: '0.95' }, opacity: 0.72, duration: 480 };
const heroPhoto = '[data-node-id="8:245"] > img, [data-name="Hero — фото"] img';
const revealGroups = [
  {
    selector: heroPhoto, ...photoReveal, duration: 650, onLoad: true,
  },
  {
    selector: '[data-panel="top"] :is([data-node-id="21:545"], [data-node-id="21:547"], '
      + '[data-node-id="29:366"], [data-node-id="29:368"], '
      + '[data-node-id="29:764"], [data-node-id="29:766"])',
    from: { translate: '-22px 0' }, opacity: 0.65, duration: 540, stagger: true, onLoad: true,
  },
  {
    selector: '[data-gallery-preview] > img, .gallery-picker img, .timeline-card, '
      + '[data-node-id="8:302"] img, [data-name="Изображение — две стороны"] img, '
      + '[data-name="Разбор — фон (фото)"] > img, [data-section="mind"] > .tablet-layer-498 > img, '
      + '[data-name="Карточка ISTJ — фото"] > img, [data-name="Карточка ISTJ"] > img',
    ...photoReveal,
  },
  {
    selector: '[data-node-id="8:305"], [data-node-id="21:507"], '
      + '[data-name="Семья / Работа"] > p:first-child, [data-name="Тексты семья/работа"] > :first-child',
    from: { translate: '-18px 0' }, duration: 470,
  },
  {
    selector: '[data-node-id="8:306"], [data-node-id="21:508"], '
      + '[data-name="Семья / Работа"] > p:last-child, [data-name="Тексты семья/работа"] > :last-child',
    from: { translate: '18px 0' }, duration: 470,
  },
  {
    selector: '[data-name="шкала — значение"], [data-name="самооценка — норма"]',
    from: { clipPath: 'inset(0 100% 0 0)' }, to: { clipPath: 'inset(0)' }, opacity: 1, duration: 780, stagger: true,
  },
  {
    selector: '[data-node-id="8:433"], [data-node-id="29:709"], [data-node-id="29:1101"]',
    from: { scale: '0.76' }, duration: 620,
  },
  {
    selector: '[data-section]:not([data-section="question"]) > p:first-child, .timeline-heading, .feedback-heading, '
      + '[data-node-id="8:300"], [data-node-id="8:357"]',
    from: { translate: '0 12px' }, duration: 360,
  },
  {
    selector: '.biography-photo, .relation-portrait',
    from: { translate: '12px 0' }, duration: 480,
  },
  {
    selector: '.gallery-picker, .relation-details, [data-name="Карточка персонажа"], '
      + '[data-name^="Принцип —"], [data-name="Фото принципа"], '
      + '.quote-card, [data-name="QuoteCard"], [data-name^="Карточка —"], .feedback-form',
    from: { translate: '0 14px' }, duration: 400, stagger: true,
  },
];

const revealObserver = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting || !layout.contains(target)) continue;
    revealObserver.unobserve(target);
    const detail = detailAnimations.get(target);
    if (detail) revealedDetails.add(target);
    else revealedSections.add(target.dataset.panel);

    if (detail) playReveal(target, detail);
    else playReveal(target.firstElementChild, sectionReveal, 'section-reveal');
  }
}, { rootMargin: '0px 0px -24px' });

const sectionReveal = { from: { translate: '0 6px' }, opacity: 0.88, duration: 360 };

function playReveal(element, { from, to, opacity = 0.64, duration, delay = 0 }, id = 'detail-reveal') {
  if (reducedMotion.matches) return;
  for (const animation of element.getAnimations()) {
    if (animation.id === id) animation.cancel();
  }
  element.animate(
    [{ ...from, opacity: Number(getComputedStyle(element).opacity) * opacity }, { ...to, offset: 1 }],
    { id, duration, delay, easing: 'ease-out', fill: 'backwards' }
  );
}

function revealChangedPhoto(photo, target = photo) {
  if (reducedMotion.matches) return;
  const source = photo.src;
  photo.decode().then(() => {
    if (photo.isConnected && photo.src === source) playReveal(target, photoReveal);
  }, () => {});
}

function observeSectionReveals(initialLoad = false) {
  revealObserver.disconnect();
  const alreadyVisible = element => {
    const { top, bottom } = element.getBoundingClientRect();
    return bottom > 0 && top < innerHeight;
  };

  for (const [name, { panel }] of panelsByLayout.get(layout)) {
    if (revealedSections.has(name)) continue;
    if (alreadyVisible(panel)) revealedSections.add(name);
    else revealObserver.observe(panel);
  }

  for (const { selector, from, to, opacity, duration, stagger, onLoad } of revealGroups) {
    layout.querySelectorAll(selector).forEach((element, index) => {
      if (revealedDetails.has(element) || !element.getClientRects().length) return;
      const effect = { from, to, opacity, duration, delay: stagger ? (index % 3) * 55 : 0 };
      if (alreadyVisible(element)) {
        revealedDetails.add(element);
        if (initialLoad && onLoad && window.scrollY === 0) playReveal(element, effect);
        return;
      }
      detailAnimations.set(element, effect);
      revealObserver.observe(element);
    });
  }
}

reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches) return;
  for (const animation of document.getAnimations()) {
    if (animation.id === 'section-reveal' || animation.id === 'detail-reveal') animation.cancel();
  }
});

function emphasizeChange(...elements) {
  if (reducedMotion.matches) return;
  for (const element of elements.filter(Boolean)) {
    element.getAnimations().forEach(animation => animation.cancel());
    element.animate([{ opacity: 0.68 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
  }
}

function stableText(element, options) {
  element.classList.add('stable-text');
  const variants = options.map(text => {
    const span = document.createElement('span');
    span.textContent = text;
    return span;
  });
  element.replaceChildren(...variants);
  return index => variants.forEach((span, i) => span.setAttribute('aria-hidden', String(i !== index)));
}

function command(element, label, action) {
  if (!element) return;
  if (element.tagName !== 'BUTTON' && !element.hasAttribute('href')) {
    element.setAttribute('role', 'button');
    element.tabIndex = 0;
    element.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        element.click();
      }
    });
  }
  if (label) element.setAttribute('aria-label', label);
  element.addEventListener('click', event => {
    event.preventDefault();
    action();
  });
}

function markSections(root) {
  if (root !== desktop) return;
  const sections = {
    about: '8:472', gallery: '33:879', timeline: '8:291', conflict: '8:300',
    relations: '8:473', principles: '8:474', mind: '27:75', quotes: '8:398',
    watch: '33:178', question: '8:433', feedback: '8:475',
  };
  for (const [section, id] of Object.entries(sections)) {
    const target = node(root, id);
    if (target) target.dataset.section = section;
  }
}

function go(section, updateUrl = true, immediate = false) {
  const top = section === 'top';
  const target = panelsByLayout.get(layout)?.get(section)?.panel;
  if (!target) return;
  const behavior = immediate || reducedMotion.matches ? 'instant' : 'smooth';
  target.scrollIntoView({ behavior, block: 'start' });
  if (updateUrl) history.replaceState(history.state, '', top ? location.pathname : '#' + section);
}

function openNavigation() {
  const view = template('menu-' + layoutName);
  const mobile = layoutName === 'mobile';
  const source = mobile ? view : node(view, '29:1178');
  const drawer = document.createElement('div');
  drawer.className = 'navigation-drawer';
  drawer.append(...Array.from(source.children).filter(element => !['29:1140', '29:1141'].includes(element.dataset.nodeId)));
  overlay.setAttribute('aria-label', 'Меню');
  overlay.classList.add('navigation-overlay');
  overlay.classList.toggle('navigation-mobile', mobile);
  overlay.replaceChildren(drawer);
  overlay.showModal();
  return drawer;
}

function bindNavigation(root) {
  const desktopLinks = {
    '21:549': 'about', '8:468': 'about', '21:551': 'mind', '8:469': 'mind',
    '21:555': 'about', '33:880': 'gallery', '21:563': 'conflict', '33:179': 'watch',
    '21:565': 'feedback',
    '8:467': 'top', '8:477': 'top', '28:349': 'watch',
  };
  if (root === desktop) {
    for (const [id, section] of Object.entries(desktopLinks)) {
      const element = node(root, id);
      command(element, text(element) || element?.dataset.name?.split(' — ').at(-1), () => go(section));
    }
    return;
  }
  command(root.querySelector('[data-id="node-28_136"], [data-node-id="node-28_136"]'), null, () => go('about'));
  command(root.querySelector('[data-name^="Кнопка — ПЕРЕЙТИ"]'), 'Перейти к анализу', () => go('mind'));
  command([...root.querySelectorAll('button')].find(button => text(button) === '↑ НАВЕРХ'), 'Наверх', () => go('top'));
  const toggle = node(root, '28:206');
  if (!toggle) return;
  toggle.dataset.menuToggle = '';
  toggle.setAttribute('aria-haspopup', 'dialog');
  command(toggle, 'Открыть меню', () => {
    const view = openNavigation();
    const close = view.querySelector('button');
    close.dataset.close = '';
    command(close, 'Закрыть меню', () => overlay.close());
    const items = {
      'ОБРАЗ': 'about', 'ГАЛЕРЕЯ': 'gallery', 'ВНУТРЕННИЙ МИР': 'conflict',
      'ПОРЯДОК ПРОСМОТРА': 'watch', 'ОБРАТНАЯ СВЯЗЬ': 'feedback',
    };
    for (const [label, section] of Object.entries(items)) {
      const item = named(view, 'Пункт — ' + label);
      command(item, label, () => { overlay.close(); go(section); });
    }
  });
}

function mod(value, length) {
  return (value + length) % length;
}

function bindGallery(root) {
  const desktopGallery = root === desktop;
  const gallery = root.querySelector('[data-section="gallery"]');
  const preview = galleryPhoto(desktopGallery ? node(root, '8:479') : gallery.querySelector('[data-name^="Выбранный кадр"]'));
  const thumbnails = desktopGallery
    ? ['8:283', '8:286', '8:288'].map(id => node(root, id))
    : [...gallery.querySelectorAll('[data-name="GalleryThumb"]')];
  const previewPhoto = preview.querySelector('img');
  const frames = sourceContent.gallery;
  let selectedFrame = 0;
  const frameGrid = document.createElement('div');
  frameGrid.className = 'gallery-frames';
  const picker = document.createElement('div');
  picker.className = 'gallery-picker';
  preview.dataset.galleryPreview = '';
  preview.before(frameGrid);
  frameGrid.append(picker, preview);
  if (desktopGallery) {
    ['8:282','8:284','8:285','8:287','8:289','8:290','21:509','21:511','21:515','21:516',
      '21:517','21:518','21:519','21:520'].forEach(id => node(root, id)?.remove());
    thumbnails.forEach(thumb => thumb.remove());
  } else {
    named(gallery, 'Лента кадров (горизонтальный скролл)').remove();
    named(gallery, 'Навигация слайдера — по центру').remove();
  }
  const slots = [-1, 0, 1].map(offset => {
    const button = document.createElement('button');
    button.type = 'button';
    const number = document.createElement('span');
    const photo = document.createElement('img');
    photo.alt = '';
    button.append(number, photo);
    picker.append(button);
    button.addEventListener('click', () => {
      if (offset === 0) return;
      chooseFrame(selectedFrame + offset);
      revealChangedPhoto(previewPhoto);
      slots.forEach(({ photo }) => revealChangedPhoto(photo));
    });
    return { button, number, photo, offset };
  });
  function chooseFrame(index) {
    selectedFrame = mod(index, frames.length);
    const active = frames[selectedFrame];
    previewPhoto.src = 'assets/' + active.image;
    previewPhoto.alt = active.alt;
    slots.forEach(({button, number, photo, offset}) => {
      const current = mod(selectedFrame + offset, frames.length);
      photo.src = 'assets/' + frames[current].image;
      button.setAttribute('aria-current', String(current === selectedFrame));
      button.setAttribute('aria-label', 'Кадр ' + (current + 1) + ' из ' + frames.length + ': ' + frames[current].alt);
      number.textContent = String(current + 1).padStart(2, '0');
    });
  }
  chooseFrame(selectedFrame);
}

function galleryPhoto(element) {
  if (element.tagName !== 'BUTTON') return element;
  const replacement = document.createElement('div');
  for (const attribute of element.attributes) {
    if (attribute.name !== 'type') replacement.setAttribute(attribute.name, attribute.value);
  }
  replacement.append(...element.childNodes);
  element.replaceWith(replacement);
  return replacement;
}

function bindTimeline(root) {
  const section = root.querySelector('[data-section="timeline"]');
  const standard = root === desktop;
  const cards = standard
    ? ['8:295', '8:481', '8:294'].map(id => node(root, id))
    : [...(named(section, 'Стопка карточек') || named(section, 'Карточка + стрелки')).children].reverse();
  const photos = cards.map(card => {
    card.classList.add('timeline-card');
    const photo = card.querySelector('img');
    photo.classList.add('timeline-photo');
    return photo;
  });
  if (standard) cards[0].append(node(root, '8:296'), node(root, '8:297'));
  const title = standard ? node(root, '8:298') : section.children[1];
  const description = standard ? node(root, '8:299') : section.children[2];
  const episode = standard ? null : node(root, root.classList.contains('tablet') ? '29:444' : '29:836');
  const slides = sourceContent.timeline;
  const mobile = root.classList.contains('mobile');
  const updateText = [
    stableText(title, slides.map(slide => slide.title)),
    stableText(description, slides.map(slide => episode ? slide.description : slide.description + ' · ' + slide.episode)),
  ];
  if (mobile) title.before(named(section, 'Карточка + стрелки'));
  const navigation = named(section, 'Стрелки / точки');
  description.classList.add('timeline-copy');
  const counter = document.createElement('output');
  counter.className = 'gallery-count';
  if (navigation) {
    navigation.querySelectorAll('[data-name="Ellipse"]').forEach(dot => { dot.hidden = true; });
    navigation.insertBefore(counter, navigation.lastElementChild);
  }
  let index = 0;
  const show = next => {
    index = mod(next, slides.length);
    photos.forEach((photo, i) => {
      const frame = slides[mod(index - i, slides.length)];
      photo.src = 'assets/' + frame.image;
      photo.alt = i === 0 ? frame.alt : '';
    });
    updateText.forEach(update => update(index));
    if (episode) episode.textContent = slides[index].episode;
    counter.textContent = (index + 1) + ' / ' + slides.length;
  };
  let previous = navigation?.firstElementChild;
  let next = navigation?.lastElementChild;
  if (standard) {
    const bar = document.createElement('div');
    bar.className = 'timeline-arrows';
    for (const symbol of ['←', '→']) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = symbol;
      bar.append(button);
    }
    description.after(bar);
    previous = bar.firstElementChild;
    next = bar.lastElementChild;
    bar.insertBefore(counter, next);
  }
  const move = direction => {
    show(index + direction);
    emphasizeChange(title, description);
    photos.forEach((photo, i) => revealChangedPhoto(photo, cards[i]));
  };
  command(previous, 'Предыдущий момент', () => move(-1));
  command(next, 'Следующий момент', () => move(1));
  show(index);
}

function replaceWithLabel(wrapper) {
  const label = document.createElement('label');
  label.className = wrapper.className + ' feedback-field';
  label.append(...wrapper.childNodes);
  wrapper.replaceWith(label);
  return label;
}

let feedbackSending = false;

function bindFeedback(root) {
  const standard = root === desktop;
  const section = root.querySelector('[data-section="feedback"]');
  const submit = standard ? node(root, '28:121') : named(section, 'Кнопка — Отправить') || node(section, 'node-28_121');
  const sources = standard
    ? ['28:332', '28:162', '28:340'].map(id => node(root, id))
    : [...section.querySelectorAll('[data-name^="Поле —"]')];
  if (!submit || sources.length !== 3) return;
  if (standard) {
    node(root, '8:476')?.remove();
    const heading = document.createElement('header');
    heading.className = 'feedback-heading';
    const headingParts = ['8:440', '8:441', '8:442'].map(id => node(root, id));
    headingParts[0].before(heading);
    heading.append(...headingParts);
    const footerIntro = ['8:457', '8:458', '8:459'].map(id => node(root, id));
    footerIntro[0].textContent = footerIntro.map(text).join(' ');
    footerIntro.slice(1).forEach(part => part.remove());
  }
  const form = document.querySelector('#feedback-form-template').content.firstElementChild.cloneNode(true);
  sources[0].before(form);
  form.append(...sources, submit);
  const fields = sources.map((wrapper, i) => {
    const label = replaceWithLabel(wrapper);
    const box = label.children[1];
    box.classList.add('field-box');
    const control = document.createElement(i === 2 ? 'textarea' : 'input');
    if (i !== 2) control.type = i === 1 ? 'email' : 'text';
    control.name = ['name', 'email', 'message'][i];
    control.autocomplete = i === 0 ? 'name' : i === 1 ? 'email' : 'off';
    control.required = i > 0;
    control.placeholder = text(box);
    control.className = 'field-control';
    box.replaceChildren(control);
    const error = document.createElement('span');
    error.id = 'error-' + control.name;
    error.className = 'field-error';
    error.hidden = true;
    label.append(error);
    control.setAttribute('aria-describedby', error.id);
    control.addEventListener('input', () => {
      control.removeAttribute('aria-invalid');
      error.hidden = true;
      status.textContent = '';
    });
    return { control, error };
  });
  const submitButton = document.createElement('button');
  submitButton.type = 'submit';
  submitButton.className = submit.className;
  submitButton.dataset.submit = '';
  submitButton.append(...submit.childNodes);
  submit.replaceWith(submitButton);
  const status = document.createElement('p');
  status.className = 'feedback-status';
  status.setAttribute('role', 'status');
  form.append(status);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (feedbackSending) {
      status.textContent = 'Ответ уже отправляется. Дождитесь завершения.';
      return;
    }

    status.textContent = '';
    const [, email, message] = fields;
    const checks = [
      [email, !email.control.value.trim()
        ? 'Введите email'
        : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.control.value.trim())
          ? 'Введите корректный email, например name@mail.ru'
          : ''],
      [message, message.control.value.trim() ? '' : 'Введите ваш ответ'],
    ];
    for (const [field, errorText] of checks) {
      field.control.setAttribute('aria-invalid', String(Boolean(errorText)));
      field.error.hidden = !errorText;
      field.error.textContent = errorText;
    }
    const firstError = checks.find(([, errorText]) => errorText);
    if (firstError) {
      firstError[0].control.focus();
      return;
    }

    if (!/^https:\/\/formspree\.io\/f\/[a-z0-9]+\/?$/.test(form.getAttribute('action'))) {
      status.textContent = 'Форма пока не подключена к сервису отправки.';
      return;
    }

    const data = new FormData(form);
    for (const { control } of fields) data.set(control.name, control.value.trim());
    feedbackSending = true;
    submitButton.disabled = true;
    fields.forEach(({ control }) => { control.readOnly = true; });
    status.textContent = 'Отправляем ответ…';
    try {
      const response = await fetch(form.action, {
        method: form.method,
        headers: { Accept: 'application/json' },
        body: data,
      });
      if (response.ok) {
        form.reset();
        status.textContent = 'Спасибо! Ваш ответ отправлен.';
      } else if (response.status === 429) {
        status.textContent = 'Слишком много попыток. Подождите немного и попробуйте снова.';
      } else {
        status.textContent = 'Не удалось отправить ответ. Попробуйте ещё раз.';
      }
    } catch {
      status.textContent = 'Не удалось связаться с сервисом. Проверьте подключение и попробуйте снова.';
    } finally {
      feedbackSending = false;
      submitButton.disabled = false;
      fields.forEach(({ control }) => { control.readOnly = false; });
    }
  });
}

function bindDesktopText(root) {
  const layer = id => node(root, id);
  const grouped = (tag, className, ids) => {
    const element = document.createElement(tag);
    element.className = className;
    const children = ids.map(layer);
    children[0].before(element);
    element.append(...children);
    return element;
  };
  grouped('div', 'timeline-heading', ['8:291', '8:292']);
  const featureQuote = grouped('blockquote', 'quote-feature', ['8:403', '8:404', '8:405', '8:406', '8:407']);
  const quoteLine = featureQuote.firstElementChild;
  const extraLines = [...featureQuote.children].slice(1, 3);
  quoteLine.textContent = [text(quoteLine), ...extraLines.map(text)].join('\n');
  extraLines.forEach(line => line.remove());

  const cards = document.createElement('div');
  cards.className = 'quote-cards';
  layer('8:409').before(cards);
  for (const [frame, number, quote] of [
    ['8:409','8:410','8:411'], ['8:413','8:414','8:415'],
    ['8:418','8:419','8:420'], ['8:423','8:424','8:425'],
  ]) {
    cards.append(grouped('blockquote', 'quote-card', [number, quote]));
    layer(frame).remove();
  }

  const footer = document.createElement('footer');
  footer.className = 'desktop-footer';
  layer('8:455').before(footer);
  const columns = document.createElement('div');
  columns.className = 'footer-columns';
  columns.append(
    grouped('div', 'footer-copy', ['8:456','8:457']),
    grouped('div', 'footer-sources', ['8:460','8:461','8:462','8:463']),
    grouped('div', 'footer-project', ['28:347','28:348','28:349']),
  );
  footer.append(columns, grouped('div', 'footer-note', ['8:465','8:466','8:467']));
  ['8:455','8:464','28:350'].forEach(id => layer(id)?.remove());
}

function bindAbout(root) {
  const wide = root === desktop;
  const original = wide ? node(root, '33:200') : root.querySelector('[data-section="about"]');
  const tabs = wide
    ? ['33:205', '33:206', '33:207', '33:208', '33:209'].map(id => node(root, id))
    : [...original.querySelectorAll('[data-name^="Вкладка —"]')];
  const photoBox = named(original, 'Фото');
  photoBox.classList.add('biography-photo');
  const aboutPhoto = photoBox.querySelector('img');
  const title = node(original, wide ? '33:202' : root.classList.contains('tablet') ? 'I33:612;33:440' : 'I33:829;33:657');
  const originalDescription = node(original, wide ? '33:203' : root.classList.contains('tablet') ? 'I33:612;33:452' : 'I33:829;33:669');
  const description = document.createElement('div');
  description.className = 'biography-description';
  description.dataset.nodeId = originalDescription.dataset.nodeId;
  originalDescription.replaceWith(description);
  const facts = wide
    ? [['33:211', '33:212'], ['33:215', '33:216'], ['33:219', '33:220']].map(ids => ids.map(id => node(original, id)))
    : [...original.querySelectorAll('[data-name="FactCard"]')].map(card => [...card.children]);
  if (wide) {
    const body = document.createElement('div');
    body.className = 'biography-body';
    const factList = document.createElement('div');
    factList.className = 'biography-facts';
    for (const pair of facts) {
      const fact = document.createElement('div');
      fact.append(...pair);
      factList.append(fact);
    }
    body.append(original.querySelector('.biography-tabs'), title, description, factList);
    original.append(body);
    for (const id of ['33:210', '33:214', '33:218']) node(original, id).hidden = true;
  }
  const entries = [
    [text(title), aboutPhoto.getAttribute('src')],
    ['ПРОШЛОЕ', 'assets/' + sourceContent.about[1].image],
    ['СЕМЬЯ', 'assets/' + sourceContent.about[2].image],
    ['РАБОТА', node(desktop, '8:392').querySelector('img').getAttribute('src')],
    ['ФИНАЛ', 'assets/' + sourceContent.about[4].image],
  ];
  const labels = ['Образ', 'Прошлое', 'Семья', 'Работа', 'Финал'];
  const descriptions = sourceContent.about.map(copy => {
    const panel = document.createElement('div');
    panel.className = 'biography-paragraphs';
    for (const paragraph of copy.text) {
      const element = document.createElement('p');
      element.textContent = paragraph;
      panel.append(element);
    }
    return panel;
  });
  const stacks = [descriptions];
  description.replaceChildren(...descriptions);
  facts.forEach((card, position) => {
    card.forEach((element, part) => {
      const variants = sourceContent.about.map(copy => {
        const variant = document.createElement('span');
        variant.textContent = copy.facts[position][part];
        return variant;
      });
      element.classList.add('biography-copy-stack');
      element.replaceChildren(...variants);
      stacks.push(variants);
    });
  });
  let selected = 0;
  function choose(index) {
    title.textContent = entries[index][0];
    for (const stack of stacks) {
      stack.forEach((panel, i) => panel.setAttribute('aria-hidden', String(i !== index)));
    }
    aboutPhoto.src = entries[index][1];
    photoBox.classList.toggle('biography-photo-alternate', index !== 0);
    if (selected !== index) emphasizeChange(descriptions[index], aboutPhoto);
    selected = index;
    tabs.forEach((tab, i) => {
      tab.toggleAttribute('data-tab-active', index === i);
      tab.setAttribute('aria-pressed', String(index === i));
    });
  }
  tabs.forEach((tab, index) => command(tab, labels[index], () => choose(index)));
  choose(0);
}

function bindRelations(root) {
  const wide = root === desktop;
  const section = root.querySelector('[data-section="relations"]');
  const card = wide ? root : named(section, 'Карточка персонажа');
  const read = ids => ids.map(id => node(card, id));
  const fields = read(wide
    ? ['8:342', '8:343', '8:344', '8:346', '8:348', '8:351', '8:354', '8:355']
    : root.classList.contains('tablet')
      ? ['28:201', '29:504', '29:505', '29:507', '29:509', '29:511', '29:513', '29:514']
      : ['28:201', '29:898', '29:899', '29:901', '29:903', '29:905', '29:907', '29:908']);
  const controls = wide
    ? read(['8:313', '8:316', '8:319', '8:322', '8:325', '8:329', '8:332', '8:335'])
    : [...section.querySelectorAll('[data-name^="Аватар —"]')];
  const photos = wide
    ? read(['65:253', '66:256', '8:317', '8:320', '8:323', '8:327', '8:330', '8:333'])
    : controls;
  const portrait = (wide ? node(root, '8:337') : named(card, 'Фото персонажа'))?.querySelector('img');
  const visibleCount = root.classList.contains('mobile') ? 3 : 5;
  const keys = ['matt', 'kaylee', 'gus', 'nacho', 'werner', 'jimmy', 'jesse', 'walter'];
  const people = keys.map(key => sourceContent.people[key]);
  let track;
  let previous;
  let next;
  let activeIndex = keys.indexOf('jimmy');
  if (wide) {
    const details = document.createElement('div');
    details.className = 'relation-details';
    const quote = document.createElement('blockquote');
    quote.append(fields[6], fields[7]);
    details.append(...fields.slice(0, 3), node(root, '8:345'), fields[3],
      node(root, '8:347'), fields[4], node(root, '8:350'), fields[5], quote);
    root.append(details);
    ['8:311', '8:312', '66:260', '8:326', '8:341', '8:349', '8:352', '8:353']
      .forEach(id => { node(root, id).hidden = true; });
  }
  fields[0].classList.add('relation-impact');
  const values = people.map(person => {
    const levelName = person.level.split(' (')[0];
    const level = { 'ВЫСОКИЙ': 'ВЫСОКОЕ', 'СРЕДНИЙ': 'СРЕДНЕЕ' }[levelName] || levelName.replace(/ЫЙ$/, 'ОЕ');
    return ['ВЛИЯНИЕ ' + level, person.name, person.role, person.link, person.change, person.scene, person.quote, person.cite];
  });
  const updateFields = fields.map((field, i) => stableText(field, values.map(value => value[i])));
  const avatars = controls.map((control, i) => {
    const photo = photos[i].querySelector('img');
    const name = wide ? control : control.querySelector('p');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'relation-avatar';
    button.dataset.person = keys[i];
    if (keys[i] === 'jimmy') button.classList.add('relation-avatar-jimmy');
    const picture = document.createElement('span');
    picture.className = 'relation-avatar-picture';
    const image = document.createElement('img');
    image.alt = '';
    image.src = people[i].avatar ? 'assets/' + people[i].avatar : photo.getAttribute('src');
    picture.append(image);
    const caption = document.createElement('span');
    caption.textContent = text(name);
    button.append(picture, caption);
    command(button, people[i].name, () => select(i));
    if (wide) {
      control.hidden = true;
      photos[i].hidden = true;
    } else control.replaceWith(button);
    return button;
  });
  if (wide) {
    const list = document.createElement('div');
    list.className = 'relation-list';
    list.append(...avatars);
    root.append(list);
  } else {
    const carousel = document.createElement('div');
    carousel.className = 'relation-carousel';
    const window = document.createElement('div');
    window.className = 'relation-carousel-window';
    track = document.createElement('div');
    track.className = 'relation-carousel-track';
    track.append(...avatars);
    window.append(track);
    carousel.append(window);
    section.querySelector('[data-name^="Лента аватаров"]').replaceWith(carousel);
    previous = document.createElement('button');
    next = document.createElement('button');
    previous.type = next.type = 'button';
    previous.textContent = '←';
    next.textContent = '→';
    command(previous, 'Предыдущий персонаж', () => select(activeIndex - 1));
    command(next, 'Следующий персонаж', () => select(activeIndex + 1));
    carousel.prepend(previous);
    carousel.append(next);
  }

  function select(index) {
    if (index < 0 || index >= people.length) return;
    const changed = index !== activeIndex;
    activeIndex = index;
    const person = people[index];
    updateFields.forEach(update => update(index));
    if (portrait) {
      portrait.src = 'assets/' + person.image;
      portrait.alt = person.alt;
    }
    const start = Math.min(Math.max(index - Math.floor(visibleCount / 2), 0), people.length - visibleCount);
    if (track) {
      track.style.setProperty('--first-character', start);
      previous.disabled = index === 0;
      next.disabled = index === people.length - 1;
    }
    avatars.forEach((avatar, i) => {
      avatar.setAttribute('aria-pressed', String(i === index));
      avatar.inert = Boolean(track) && (i < start || i >= start + visibleCount);
    });
    if (changed) emphasizeChange(...fields, portrait);
  }
  select(activeIndex);
}

function linkSources(root) {
  const sourceLinks = {
    'Википедия: Майк Эрмантраут': sourceContent.links['Майк_Эрмантраут'],
    'GitHub ↗': sourceContent.links['mike-ehrmantraut'],
  };
  const watch = {
    'ЛУЧШЕ ЗВОНИТЕ СОЛУ': sourceContent.links['better-call-saul--1002061'],
    'ВО ВСЕ ТЯЖКИЕ': sourceContent.links['breaking-bad--1000001'],
  };
  for (const [label, url] of Object.entries(watch)) {
    const target = named(named(root, 'Карточка — ' + label), 'Button');
    command(target, 'Официальная страница AMC', () => window.open(url, '_blank', 'noopener'));
  }
  for (const element of root.querySelectorAll('p')) {
    const url = sourceLinks[text(element)];
    if (url) {
      const link = document.createElement('a');
      link.href = url;
      link.textContent = text(element);
      element.replaceChildren(link);
    }
  }
}


function openReading(title, paragraphs) {
  const article = document.createElement('article');
  article.className = 'reading-panel';
  const heading = document.createElement('h2');
  heading.textContent = title;
  const close = document.createElement('button');
  close.textContent = 'Закрыть';
  close.addEventListener('click', () => overlay.close());
  article.append(heading);
  for (const paragraph of paragraphs) {
    const item = document.createElement('p');
    item.textContent = paragraph;
    article.append(item);
  }
  article.append(close);
  overlay.setAttribute('aria-label', title);
  overlay.classList.remove('navigation-overlay', 'navigation-mobile');
  overlay.replaceChildren(article);
  overlay.showModal();
  emphasizeChange(article);
}

function bindDocumentCopy(root) {
  const wide = root === desktop;
  const buttons = [
    [root.querySelector('[data-section="conflict"]'), 'Две стороны', sourceContent.conflict],
    [root.querySelector('[data-section="quotes"]'), 'Цитаты Майка в переводе', sourceContent.quotes],
  ];
  for (const [section, title, paragraphs] of buttons) {
    const target = wide ? (title === 'Две стороны' ? node(root, '8:301') : node(root, '8:403')) : section?.querySelector('p');
    command(target, title + ' — читать полностью', () => openReading(title, paragraphs));
  }
  if (wide) {
    node(root, '8:434').textContent = sourceContent.question[0];
    node(root, '8:435').textContent = sourceContent.question[1];
  }
}

const panelNames = {
  top: 'Майк Эрмантраут', about: 'Кто он', gallery: 'Галерея', timeline: 'Переломные моменты',
  conflict: 'Две стороны', relations: 'Кто изменил Майка', principles: 'Принципы и противоречия',
  mind: 'Разбор личности', quotes: 'Цитаты', watch: 'Порядок просмотра',
  question: 'Итоговый вопрос', feedback: 'Обратная связь',
};

function makePanels(root) {
  const panels = new Map();
  for (const [name, title] of Object.entries(panelNames)) {
    const panel = document.createElement(name === 'top' ? 'header' : 'section');
    panel.className = 'screen-panel';
    panel.dataset.panel = name;
    panel.setAttribute('aria-label', title);
    const canvas = document.createElement('div');
    canvas.className = 'screen-canvas';
    panel.append(canvas);
    panels.set(name, { panel, canvas, stage: canvas });
  }
  const layers = [...root.children];
  if (root === desktop) {
    // Keep percentages in the desktop design relative to their original canvas.
    const bounds = {
      top: [0, 790], about: [790, 1630], gallery: [1630, 2395], timeline: [2395, 3020],
      conflict: [3020, 3890], relations: [3890, 4740], principles: [4740, 6410],
      mind: [6410, 7420], quotes: [7420, 8172], watch: [8172, 8872],
      question: [8872, 9620], feedback: [9620, 10648],
    };
    for (const [name, view] of panels) {
      const [start, end] = bounds[name];
      view.height = end - start;
      view.stage = document.createElement('div');
      view.stage.className = 'screen-desktop-stage';
      view.stage.style.top = -start + 'px';
      view.canvas.append(view.stage);
    }
    panels.get('top').panel.classList.add('desktop-hero');
    const starts = {
      '33:200': 'about', '8:279': 'gallery', '8:291': 'timeline', '8:300': 'conflict', '8:308': 'relations',
      '8:356': 'principles', '27:75': 'mind', '8:398': 'quotes',
      '8:428': 'question', '8:436': 'feedback',
    };
    const placed = {
      '8:244': 'top', '28:2': 'about', '33:878': 'about', '8:468': 'top', '8:469': 'top',
      '8:472': 'about', '8:473': 'relations', '8:474': 'principles', '8:475': 'feedback',
      '8:477': 'feedback', '8:478': 'top', '21:507': 'conflict', '21:508': 'conflict',
      '21:509': 'gallery', '21:511': 'gallery', '28:299': 'watch', '33:178': 'watch', '33:879': 'gallery',
      '33:880': 'top', '71:245': 'timeline',
    };
    const glowLayers = new Set(['8:279', '8:308', '8:356', '8:428', '8:429']);
    let active = 'top';
    for (const layer of layers) {
      const id = layer.dataset.nodeId;
      active = (layer.matches('.timeline-heading') ? 'timeline' : starts[id]) || active;
      let name = placed[id] || active;
      if (layer.matches('.relation-details, .relation-list')) name = 'relations';
      if (/^21:(?:49[4-9]|50[0-5])$/.test(id)) name = 'principles';
      const view = panels.get(name);
      if (glowLayers.has(id)) {
        if (!view.glowStage) {
          const glow = document.createElement('div');
          glow.className = 'screen-glow';
          glow.setAttribute('aria-hidden', 'true');
          view.glowStage = document.createElement('div');
          view.glowStage.className = 'screen-desktop-stage';
          view.glowStage.style.top = view.stage.style.top;
          glow.append(view.glowStage);
          view.canvas.prepend(glow);
        }
        view.glowStage.append(layer);
      } else {
        view.stage.append(layer);
      }
    }
  } else {
    for (const layer of layers) {
      const name = layer.dataset.section || (layer === layers[0] ? 'top' : 'feedback');
      panels.get(name).canvas.append(layer);
    }
  }
  const [hero, ...sections] = Array.from(panels.values(), view => view.panel);
  const flow = document.createElement('div');
  flow.className = 'screen-flow';
  flow.append(...sections);
  root.append(hero, flow);
  panelsByLayout.set(root, panels);
  const observer = new ResizeObserver(() => {
    if (layout === root) requestAnimationFrame(fitPanels);
  });
  if (root === desktop) {
    observer.observe(node(root, '33:200'));
    observer.observe(root.querySelector('.relation-details'));
  }
  else for (const { canvas } of panels.values()) observer.observe(canvas);
}

function fitPanels() {
  const panels = panelsByLayout.get(layout);
  if (!panels) return;
  const ideal = viewWidths[layoutName];
  const width = document.documentElement.clientWidth;
  const viewport = panels.get('top').panel.clientHeight;
  const widthScale = Math.min(1, width / ideal);
  for (const [name, view] of panels) {
    view.canvas.style.width = ideal + 'px';
    if (view.height) {
      let required = view.height;
      if (name === 'about') required = Math.max(required, node(layout, '33:200').offsetHeight);
      if (name === 'relations') {
        const details = layout.querySelector('.relation-details');
        required = Math.max(required, details.offsetTop + details.offsetHeight + 20 - 3890);
      }
      if (name === 'quotes' || name === 'feedback') {
        const content = view.stage.querySelector(name === 'quotes' ? '.quote-cards' : '.desktop-footer');
        required = Math.max(required, content.offsetTop + content.offsetHeight + 36 + view.stage.offsetTop);
      }
      view.canvas.style.height = required + 'px';
    }
    const height = name === 'top' ? view.canvas.offsetHeight : 0;
    const scale = height ? Math.min(widthScale, viewport / height) : widthScale;
    view.canvas.style.setProperty('--screen-scale', scale);
  }
}

function updateLayout() {
  const viewport = document.documentElement.clientWidth;
  const frame = window.outerWidth;
  const frameRatio = frame / viewport;
  // Chromium reports the outer window in device-independent units and the
  // page viewport in zoomed CSS pixels. Rule out independent viewport emulation.
  const apparentDpi = devicePixelRatio / frameRatio;
  const chromeHeight = outerHeight - innerHeight * frameRatio;
  const nativeDesktopZoom = !navigator.maxTouchPoints && devicePixelRatio !== 1
    && (screen.width !== viewport || screen.height !== innerHeight) && Math.abs(frame - viewport) > 60
    && apparentDpi >= .9 && apparentDpi <= 4.1 && chromeHeight >= -12 && chromeHeight <= 230;
  const width = nativeDesktopZoom ? frame - 16 : viewport;
  const nextLayout = width >= 1000 ? 'desktop' : width >= 600 ? 'tablet' : 'mobile';
  if (layoutName !== nextLayout) {
    if (overlay.open) overlay.close();
    layoutName = nextLayout;
    if (!views.has(nextLayout)) views.set(nextLayout, template(nextLayout));
    layout = views.get(nextLayout);
    page.replaceChildren(layout);
    if (!layout.hasAttribute('data-bound')) {
      markSections(layout);
      bindNavigation(layout);
      bindGallery(layout);
      bindTimeline(layout);
      bindFeedback(layout);
      bindAbout(layout);
      bindRelations(layout);
      if (layout === desktop) bindDesktopText(layout);
      bindDocumentCopy(layout);
      linkSources(layout);
      layout.dataset.bound = '';
      makePanels(layout);
    }
  }
  fitPanels();
}

window.addEventListener('scroll', () => {
  const center = window.innerHeight / 2;
  for (const [name, view] of panelsByLayout.get(layout) || []) {
    const bounds = view.panel.getBoundingClientRect();
    if (bounds.top <= center && bounds.bottom > center) {
      currentPanel = name;
      break;
    }
  }
}, { passive: true });
window.addEventListener('resize', () => {
  const previousLayout = layoutName;
  const name = currentPanel;
  const before = panelsByLayout.get(layout)?.get(name);
  const bounds = before?.panel.getBoundingClientRect();
  const position = bounds?.height ? (innerHeight / 2 - bounds.top) / bounds.height : 0;
  updateLayout();
  if (layoutName === previousLayout) return;
  const target = panelsByLayout.get(layout)?.get(name);
  if (target) {
    const updated = target.panel.getBoundingClientRect();
    const top = name === 'top' ? 0 : window.scrollY + updated.top + updated.height * position - innerHeight / 2;
    window.scrollTo({ top, behavior: 'instant' });
  }
  if (!page.hasAttribute('data-awaiting-layout')) observeSectionReveals();
});
window.addEventListener('hashchange', () => go(location.hash.slice(1) || 'top', false));

const navigationType = performance.getEntriesByType('navigation')[0]?.type;
const restoring = navigationType === 'reload' || navigationType === 'back_forward';
const scrollKey = () => 'site-scroll:' + location.pathname + location.search + location.hash;
let savedScroll = restoring ? history.state?.siteScroll : undefined;
if (navigationType === 'reload') {
  try {
    savedScroll = JSON.parse(sessionStorage.getItem(scrollKey())) ?? savedScroll;
  } catch {
    // History state is still available if storage is blocked.
  }
}
history.scrollRestoration = 'manual';
function scrollPosition() {
  const center = innerHeight / 2;
  const panels = panelsByLayout.get(layout);
  const position = { top: window.scrollY };
  if (position.top > 0) {
    for (const [section, view] of panels) {
      const bounds = view.panel.getBoundingClientRect();
      if (bounds.top <= center && bounds.bottom > center) {
        return { ...position, section, offset: (center - bounds.top) / bounds.height };
      }
    }
  }
  return position;
}
window.addEventListener('pagehide', () => {
  history.replaceState({ ...history.state, siteScroll: scrollPosition() }, '');
});

updateLayout();
window.addEventListener('load', async () => {
  await document.fonts.ready;
  fitPanels();
  if (Number.isFinite(savedScroll?.top)) {
    const target = panelsByLayout.get(layout)?.get(savedScroll.section)?.panel;
    const bounds = target?.getBoundingClientRect();
    const top = bounds
      ? window.scrollY + bounds.top + bounds.height * savedScroll.offset - innerHeight / 2
      : savedScroll.top;
    window.scrollTo({ top, behavior: 'instant' });
  } else if (location.hash) {
    go(location.hash.slice(1), false, true);
  } else {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  page.removeAttribute('data-awaiting-layout');
  observeSectionReveals(true);
  const saveScroll = () => {
    try {
      sessionStorage.setItem(scrollKey(), JSON.stringify(scrollPosition()));
    } catch {
      // Reload restoration can fall back to history state.
    }
  };
  saveScroll();
  window.addEventListener('scroll', saveScroll, { passive: true });
}, { once: true });
