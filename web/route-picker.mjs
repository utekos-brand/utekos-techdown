// Egen velger for modusskiftene i guiden. Den skjulte <select> er fortsatt datakilden (mode-guide.mjs
// leser selectedIndex og lytter på change); velgeren viser rutene som kort i to grupper og kan brukes
// med mus, berøring, tastatur og skjermleser (WAI-ARIA listbox).
export const GROUPS = ['Bytt lengde', 'Juster i langform'];
export const ROUTE_INFO = {
  'Langform → parkas': {group: 0, title: 'Langform til parkas',
    summary: 'Åpne fronten, løft nederkanten inn på innsiden og stram snoren.'},
  'Parkas → jakke': {group: 0, title: 'Parkas til jakke',
    summary: 'Dra kanten høyere opp på innsiden og lukk fronten.'},
  'Jakke → langform': {group: 0, title: 'Jakke til langform',
    summary: 'Slipp kanten ned trinn for trinn til full lengde.'},
  'Parkas → langform': {group: 0, title: 'Parkas til langform',
    summary: 'Løsne snoren og trekk nederkanten ned til full lengde.'},
  'Oppjustert': {group: 1, title: 'Oppjustert',
    summary: 'Løft nederdelen i sidene og lås den med sidesnoren, så den ikke subber i bakken.'},
  'Oppjustert → langform': {group: 1, title: 'Fra oppjustert til langform',
    summary: 'Slakk sidesnoren og senk nederdelen igjen.'},
  'Stram livet i langform': {group: 1, title: 'Stram livet',
    summary: 'Trekk sidesnoren ut, så langformen sitter tettere rundt livet.'},
};

// Rutene (fra available() i mode-guide) som grupper med kort, i fast rekkefølge.
export function routeCards(routes) {
  return GROUPS.map((label, group) => ({label, items: routes.map((r, value) => {
    const info = ROUTE_INFO[r.route.name] ?? {group: 1, title: r.route.name, summary: r.route.result};
    return {value, group: info.group, title: info.title, summary: info.summary, name: r.route.name};
  }).filter(item => item.group === group)})).filter(g => g.items.length);
}

export function installRoutePicker({select, routes, root, label}) {
  const cards = routeCards(routes);
  const items = cards.flatMap(g => g.items);
  const trigger = document.createElement('button');
  trigger.type = 'button'; trigger.id = 'guide-route-button'; trigger.className = 'route-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox'); trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'guide-route-list');
  const list = document.createElement('div');
  list.id = 'guide-route-list'; list.className = 'route-list'; list.hidden = true;
  list.setAttribute('role', 'listbox'); list.tabIndex = -1;
  if (label) { label.htmlFor = trigger.id; list.setAttribute('aria-labelledby', label.id || ''); }
  const options = new Map();
  cards.forEach((g, gi) => {
    const group = document.createElement('div');
    group.setAttribute('role', 'group'); group.className = 'route-group';
    const heading = document.createElement('div');
    heading.className = 'route-group-label'; heading.id = 'guide-route-group-' + gi; heading.textContent = g.label;
    group.setAttribute('aria-labelledby', heading.id);
    group.append(heading);
    for (const item of g.items) {
      const o = document.createElement('div');
      o.className = 'route-option'; o.id = 'guide-route-option-' + item.value;
      o.setAttribute('role', 'option'); o.dataset.value = item.value;
      o.innerHTML = '<span class="route-option-title"></span><span class="route-check" aria-hidden="true"></span>';
      o.querySelector('.route-option-title').textContent = item.title;
      o.onclick = () => choose(item.value);
      o.onpointermove = () => activate(item.value);
      group.append(o);
      options.set(item.value, o);
    }
    list.append(group);
  });
  // Beskrivelsen av valgt modusskifte ligger lukket i en accordion (som shadcn/ui): én linje til den åpnes.
  const about = document.createElement('div');
  about.className = 'accordion';
  about.innerHTML = '<h3 class="accordion-header"><button type="button" class="accordion-trigger" id="guide-about-trigger"'
    + ' aria-expanded="false" aria-controls="guide-about"><span>Om modusskiftet</span>'
    + '<span class="accordion-icon" aria-hidden="true"></span></button></h3>'
    + '<div class="accordion-content" id="guide-about" role="region" aria-labelledby="guide-about-trigger" data-state="closed">'
    + '<div class="accordion-inner"><p class="accordion-text"></p></div></div>';
  const aboutTrigger = about.querySelector('.accordion-trigger'), aboutContent = about.querySelector('.accordion-content');
  aboutTrigger.onclick = () => {
    const open = aboutTrigger.getAttribute('aria-expanded') !== 'true';
    aboutTrigger.setAttribute('aria-expanded', String(open));
    aboutContent.dataset.state = open ? 'open' : 'closed';
  };
  select.hidden = true;
  select.tabIndex = -1;
  select.after(trigger, list, about);
  let active = select.selectedIndex;

  function sync() {
    const item = items.find(i => i.value === select.selectedIndex) ?? items[0];
    trigger.innerHTML = '<span class="route-trigger-title"></span><span class="route-chevron" aria-hidden="true"></span>';
    trigger.querySelector('.route-trigger-title').textContent = item.title;
    about.querySelector('.accordion-text').textContent = item.summary;
    for (const [value, o] of options) o.setAttribute('aria-selected', String(value === select.selectedIndex));
  }
  function activate(value) {
    active = value;
    for (const [v, o] of options) o.classList.toggle('active', v === value);
    list.setAttribute('aria-activedescendant', options.get(value)?.id ?? '');
    options.get(value)?.scrollIntoView?.({block: 'nearest'});
  }
  function open() {
    list.hidden = false; trigger.setAttribute('aria-expanded', 'true');
    document.body.classList.add('route-open');       // på mobil vises listen som et ark nederst
    activate(select.selectedIndex); list.focus();
  }
  function close(focus = true) {
    if (list.hidden) return;
    list.hidden = true; trigger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('route-open');
    if (focus) trigger.focus();
  }
  function choose(value) {
    const changed = value !== select.selectedIndex;
    select.selectedIndex = value;
    sync(); close();
    if (changed) select.dispatchEvent(new Event('change'));
  }
  trigger.onclick = () => (list.hidden ? open() : close());
  trigger.onkeydown = e => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); }
  };
  list.onkeydown = e => {
    const order = items.map(i => i.value), at = order.indexOf(active);
    const move = {ArrowDown: 1, ArrowUp: -1}[e.key];
    if (move) { e.preventDefault(); activate(order[(at + move + order.length) % order.length]); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); activate(order[e.key === 'Home' ? 0 : order.length - 1]); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') close(false);
  };
  document.addEventListener('pointerdown', e => {
    if (!list.hidden && !list.contains(e.target) && !trigger.contains(e.target)) close(false);
  });
  sync();
  return {sync, close};
}
