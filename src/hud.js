// The HTML drawn over the canvas.

const $ = (id) => document.getElementById(id);

const number = (value, decimals) => value.toLocaleString('en-US', {
  minimumFractionDigits: decimals,
  maximumFractionDigits: 2,
});
const temperature = (value) => `${number(value, 0).replace('-', '−')} °C`;

function statistics(data) {
  if (data.id === 'sun') {
    return [['Star', [
      ['Diameter', `${number(data.diameterKm / 1e6, 1)} million km`],
      ['Surface temperature', temperature(data.surfaceTempC)],
      ['One spin (equator)', `${data.spinDays} days`],
      ['Axial tilt', `${data.tiltDeg}°`],
    ]]];
  }
  if (data.id === 'halley') {
    return [
      ['Comet', [
        ['Nucleus', '15 × 8 km'],
        ['Mass', '2.2 × 10¹⁴ kg'],
        ['Last closest approach', '1986'],
        ['Next', '2061'],
      ]],
      ['Orbit', [
        ['Closest to Sun', '88 million km'],
        ['Farthest from Sun', '5,250 million km'],
        ['One orbit', 'about 76 years'],
        ['Tilt', '162° (backwards)'],
      ]],
    ];
  }
  const oneDecimalBelow1000 = (value) => number(value, value < 1000 ? 1 : 0);
  return [
    ['Planet', [
      ['Diameter', `${number(data.diameterKm, 0)} km`],
      ['Mass', `${data.massE24Kg} × 10²⁴ kg`],
      ['Gravity', `${data.gravity} m/s²`],
      ['Mean temperature', temperature(data.tempC)],
      ['Moons', `${data.moons}`],
    ]],
    ['Orbit', [
      ['Distance from Sun', `${oneDecimalBelow1000(data.distanceMillionKm)} million km`],
      ['One orbit', `${oneDecimalBelow1000(data.orbitDays)} Earth days`],
      ['One spin', `${number(data.spinHours, 1)} hours${data.retrograde ? ', backwards' : ''}`],
      ['Axial tilt', `${data.tiltDeg}°`],
    ]],
  ];
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

// SVG disc, with tilted rings if the planet has them.
function planetShape(x, y, radius, data, gap) {
  const disc = `<circle cx="0" cy="0" r="${radius}"/>`;
  if (!data.rings) return `<g fill="currentColor" transform="translate(${x} ${y})">${disc}</g>`;

  const outer = radius * data.rings.outer;
  const inner = radius * data.rings.inner * 1.15;
  const flat = 0.28;
  const half = (sweep) => `<path d="M ${-outer} 0 A ${outer} ${outer * flat} 0 0 ${sweep} ${outer} 0
    L ${inner} 0 A ${inner} ${inner * flat} 0 0 ${1 - sweep} ${-inner} 0 Z"/>`;
  return `<g fill="currentColor" stroke="${gap}" stroke-width="${radius * 0.1}"
    transform="translate(${x} ${y}) rotate(${data.tiltDeg})">${half(1)}${disc}${half(0)}</g>`;
}

// The planet beside a familiar body at the same scale: Earth, or the Moon
// and Jupiter for Earth and the Sun.
function sizeDiagram(data, bodies) {
  const find = (id) => bodies.find((body) => body.id === id).data;
  let other = find('earth');
  if (data.id === 'earth') other = other.moon;
  if (data.id === 'sun') other = find('jupiter');

  const largest = Math.max(data.diameterKm, other.diameterKm);
  const radius = (46 * data.diameterKm) / largest;
  const otherRadius = (46 * other.diameterKm) / largest;

  // Half-width including the axis or rings.
  const axis = radius + 12;
  const tilt = (data.tiltDeg * Math.PI) / 180;
  const reach = data.rings
    ? radius * data.rings.outer * Math.cos(tilt)
    : Math.max(radius, axis * Math.sin(tilt));
  const otherX = reach * 2 + 24 + otherRadius;

  return `<svg viewBox="0 0 ${otherX + otherRadius} 120" aria-hidden="true">
    <line x1="0" y1="${-axis}" x2="0" y2="${axis}" stroke="currentColor" stroke-width="2"
      transform="translate(${reach} 60) rotate(${data.tiltDeg})"/>
    ${planetShape(reach, 60, radius, data, 'var(--surface)')}
    <circle cx="${otherX}" cy="60" r="${otherRadius}" fill="currentColor"/>
  </svg><p>${other.name}<br>to scale</p>`;
}

export function createHud(bodies, actions) {
  // The first click opens the list; the next one selects.
  const list = $('planet-list');
  const buttons = new Map();
  const setListOpen = (open) => {
    list.classList.toggle('open', open);
    for (const button of buttons.values()) button.setAttribute('aria-expanded', open);
  };
  for (const body of bodies) {
    const button = document.createElement('button');
    button.type = 'button';
    button.style.setProperty('--own', body.data.color);
    const radius = body.id === 'sun' ? 10 : 2 + 2.6 * Math.sqrt(body.radius);
    const icon = body.id === 'halley'
      ? '<path d="M -14 -7 L 5 0 L 3 4 Z" fill="currentColor" opacity="0.5"/><circle cx="5" cy="2" r="3.5" fill="currentColor"/>'
      : planetShape(0, 0, Math.min(radius, body.data.rings ? 7 : 10), body.data, '#000');
    button.innerHTML = `<svg viewBox="-16 -12 32 24" aria-hidden="true">${icon}</svg>`;
    button.append(element('span', body.data.name));
    button.addEventListener('click', () => {
      if (!list.classList.contains('open')) {
        setListOpen(true);
        return;
      }
      setListOpen(false);
      actions.select(body);
    });
    buttons.set(body.id, button);
    list.append(button);
  }
  setListOpen(false);
  document.addEventListener('pointerdown', (event) => {
    if (!list.contains(event.target)) setListOpen(false);
  });

  function setExpanded(expanded) {
    $('panel-body').hidden = !expanded;
    $('panel').classList.toggle('expanded', expanded);
    $('panel-toggle').setAttribute('aria-expanded', expanded);
    $('panel-more').textContent = expanded ? 'Less' : 'More';
  }
  $('panel-toggle').addEventListener('click', () => setExpanded($('panel-body').hidden));

  markSelected(null);

  $('panel-close').addEventListener('click', actions.close);
  $('pause').addEventListener('click', actions.togglePause);
  $('speed').addEventListener('input', (event) => actions.setSpeed(Number(event.target.value)));
  $('help-button').addEventListener('click', actions.toggleHelp);
  $('help-close').addEventListener('click', actions.toggleHelp);

  for (const tab of ['controls', 'credits']) {
    $(`tab-${tab}`).addEventListener('click', () => {
      for (const other of ['controls', 'credits']) {
        $(`help-${other}`).hidden = other !== tab;
        $(`tab-${other}`).classList.toggle('active', other === tab);
      }
    });
  }

  // Do not let clicked controls keep keyboard focus.
  document.addEventListener('click', (event) => event.target.closest('button')?.blur());
  $('speed').addEventListener('change', (event) => event.target.blur());

  function markSelected(selectedId) {
    for (const [id, button] of buttons) {
      button.classList.toggle('selected', id === selectedId);
      button.setAttribute('aria-pressed', id === selectedId);
    }
  }

  function showPanel(body) {
    const { data } = body;
    $('panel-name').textContent = data.name;
    $('panel-type').textContent = data.type;
    $('panel-description').textContent = data.description;
    $('panel-summary').textContent = data.description;
    // A 15 km nucleus would be invisible drawn to scale.
    $('panel-diagram').innerHTML = data.id === 'halley' ? '' : sizeDiagram(data, bodies);
    $('panel').style.setProperty('--planet', data.color);
    $('panel-stats').replaceChildren(...statistics(data).flatMap(([title, rows]) => {
      const list = document.createElement('dl');
      for (const [label, value] of rows) list.append(element('dt', label), element('dd', value));
      const group = document.createElement('section');
      group.append(element('h2', title), list);
      return [group];
    }));
    $('panel-body').scrollTop = 0;
    document.body.classList.add('panel-open');
    markSelected(body.id);
  }

  function hidePanel() {
    document.body.classList.remove('panel-open');
    setExpanded(false);
    markSelected(null);
  }

  function placeLabel(id, body, point) {
    const label = $(id);
    label.hidden = !body || !point;
    if (label.hidden) return;
    label.textContent = body.data.name;
    label.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -100%)`;
  }

  return {
    showPanel,
    hidePanel,
    setHoverLabel: (body, point) => placeLabel('hover-label', body, point),
    setSelectedLabel: (body, point) => placeLabel('selected-label', body, point),
    covered: () => {
      if (!$('help').hidden) return { right: $('help').offsetWidth, bottom: 0 };
      const open = document.body.classList.contains('panel-open');
      return { right: 0, bottom: open ? $('panel').offsetHeight : 0 };
    },
    setPaused: (paused) => { $('pause').textContent = paused ? 'Resume' : 'Pause'; },
    setSpeed: (days) => { $('speed-text').textContent = `${days} ${days === 1 ? 'day' : 'days'} per second`; },
    helpOpen: () => !$('help').hidden,
    toggleHelp: () => {
      $('help').hidden = !$('help').hidden;
      document.body.classList.toggle('help-open', !$('help').hidden);
    },
  };
}

export const loadingScreen = {
  progress: (fraction) => { $('progress').value = fraction; },
  done: () => { $('loading').hidden = true; },
};

export function showError(message) {
  $('loading').hidden = true;
  $('error').hidden = false;
  $('error-text').textContent = message;
}
