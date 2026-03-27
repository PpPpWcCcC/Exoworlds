const d3 = window.d3;

export const METHOD_ORDER = [
  'Transit',
  'Radial Velocity',
  'Microlensing',
  'Imaging',
  'Timing',
  'Other'
];

export const METHOD_COLORS = {
  'Transit': '#7dd3fc',
  'Radial Velocity': '#fb7185',
  'Microlensing': '#f59e0b',
  'Imaging': '#a78bfa',
  'Timing': '#34d399',
  'Other': '#94a3b8'
};

export const SIZE_CLASS_ORDER = [
  'Earth-size',
  'Super-Earth',
  'Neptune-like',
  'Gas giant',
  'Unknown'
];

export const METRIC_CONFIG = {
  pl_rade: {
    key: 'pl_rade',
    title: 'Radius',
    label: 'Planet radius (Earth radii)',
    shortLabel: 'radius',
    domain: [0.3, 30],
    scale: 'log'
  },
  pl_bmasse: {
    key: 'pl_bmasse',
    title: 'Mass',
    label: 'Planet mass or M·sin(i) (Earth masses)',
    shortLabel: 'mass',
    domain: [0.02, 10000],
    scale: 'log'
  },
  pl_eqt: {
    key: 'pl_eqt',
    title: 'Temperature',
    label: 'Equilibrium temperature (K)',
    shortLabel: 'temperature',
    domain: [30, 4000],
    scale: 'log'
  }
};

export const STORY_PRESETS = {
  all: {
    label: 'Full catalog',
    note: 'Start with the full catalog, then brush a time window or click a story preset to watch the known population change.',
    yearRange: null,
    methods: METHOD_ORDER,
    locale: 'All',
    sizeClasses: SIZE_CLASS_ORDER,
    metric: 'pl_rade',
    search: ''
  },
  pioneers: {
    label: 'Pioneer era',
    note: 'In the 1990s, the archive was dominated by timing experiments and radial-velocity detections of large, short-period worlds.',
    yearRange: [1992, 2004],
    methods: ['Radial Velocity', 'Timing', 'Other'],
    locale: 'Ground',
    sizeClasses: SIZE_CLASS_ORDER,
    metric: 'pl_bmasse',
    search: ''
  },
  transit: {
    label: 'Transit boom',
    note: 'Kepler and TESS pushed transits to the forefront, especially for compact systems and smaller planets.',
    yearRange: [2009, 2026],
    methods: ['Transit'],
    locale: 'All',
    sizeClasses: ['Earth-size', 'Super-Earth', 'Neptune-like', 'Gas giant'],
    metric: 'pl_rade',
    search: ''
  },
  outer: {
    label: 'Outer frontiers',
    note: 'Microlensing and direct imaging reach farther from the star, where transits and radial velocity are less efficient.',
    yearRange: [2004, 2026],
    methods: ['Microlensing', 'Imaging'],
    locale: 'All',
    sizeClasses: ['Neptune-like', 'Gas giant', 'Unknown'],
    metric: 'pl_bmasse',
    search: ''
  }
};

export function parseRow(row) {
  const numericKeys = ['disc_year', 'sy_pnum', 'pl_orbper', 'pl_orbsmax', 'pl_rade', 'pl_bmasse', 'pl_eqt', 'st_teff', 'st_rad', 'st_mass', 'sy_dist'];
  for (const key of numericKeys) {
    row[key] = row[key] === '' || row[key] == null ? null : +row[key];
  }

  row.method_group = row.method_group || groupMethod(row.discoverymethod);
  row.radius_class = row.radius_class || classifyRadius(row.pl_rade);
  row.disc_year = row.disc_year ? Math.round(row.disc_year) : null;
  row.search_text = `${row.pl_name || ''} ${row.hostname || ''}`.toLowerCase();
  row.id = row.pl_name;
  row._hash = hashCode(row.id || row.hostname || Math.random().toString());
  return row;
}

export function groupMethod(method) {
  const value = method || '';
  if (value === 'Transit') return 'Transit';
  if (value === 'Radial Velocity') return 'Radial Velocity';
  if (value === 'Microlensing') return 'Microlensing';
  if (value === 'Imaging') return 'Imaging';
  if (value.includes('Timing')) return 'Timing';
  return 'Other';
}

export function classifyRadius(radius) {
  if (radius == null || Number.isNaN(radius)) return 'Unknown';
  if (radius <= 1.25) return 'Earth-size';
  if (radius <= 2) return 'Super-Earth';
  if (radius <= 6) return 'Neptune-like';
  return 'Gas giant';
}

export function hashCode(input) {
  let hash = 0;
  const str = String(input);
  for (let i = 0; i < str.length; i += 1) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function buildTooltipHtml(planet, metricKey) {
  const metric = METRIC_CONFIG[metricKey];
  return `
    <div class="tooltip-title">${planet.pl_name}</div>
    <div class="tooltip-subtitle">${planet.hostname} · ${planet.discoverymethod} · ${planet.disc_year ?? 'Unknown year'}</div>
    <div class="tooltip-grid">
      <div class="key">Period</div><div>${formatMaybe(planet.pl_orbper, 'days')}</div>
      <div class="key">Semi-major axis</div><div>${formatMaybe(planet.pl_orbsmax, 'AU')}</div>
      <div class="key">${metric.title}</div><div>${formatMaybe(planet[metricKey], metricUnit(metricKey))}</div>
      <div class="key">System size</div><div>${planet.sy_pnum ?? '—'} planets</div>
      <div class="key">Facility</div><div>${planet.disc_facility || '—'}</div>
    </div>
  `;
}

export function metricUnit(metricKey) {
  if (metricKey === 'pl_rade') return 'R⊕';
  if (metricKey === 'pl_bmasse') return 'M⊕';
  if (metricKey === 'pl_eqt') return 'K';
  return '';
}

export function formatMaybe(value, suffix = '') {
  if (value == null || Number.isNaN(value)) return '—';
  const abs = Math.abs(value);
  let formatter = d3.format('.3~g');
  if (abs >= 1000) formatter = d3.format(',.3~g');
  if (abs >= 1 && abs < 1000) formatter = d3.format(',.3~f');
  if (abs >= 100 && abs < 1000) formatter = d3.format(',.0f');
  if (abs >= 10 && abs < 100) formatter = d3.format(',.1f');
  const text = formatter(value);
  return suffix ? `${text} ${suffix}` : text;
}

export function formatMedianMetric(metricKey, value) {
  const metric = METRIC_CONFIG[metricKey];
  return formatMaybe(value, metricUnit(metricKey));
}

export function summarizeDominantMethod(data) {
  if (!data.length) return '—';
  const counts = d3.rollup(data, v => v.length, d => d.method_group);
  const sorted = Array.from(counts, ([method, count]) => ({ method, count }))
    .sort((a, b) => d3.descending(a.count, b.count));
  const top = sorted[0];
  const share = (top.count / data.length) * 100;
  return `${top.method} (${d3.format('.1f')(share)}%)`;
}

export function setButtonGroupActive(container, activeValues, attribute = 'data-value') {
  container.querySelectorAll(`[${attribute}]`).forEach((button) => {
    button.classList.toggle('active', activeValues.has(button.getAttribute(attribute)));
    button.classList.toggle('inactive', !activeValues.has(button.getAttribute(attribute)));
  });
}

export function debounce(fn, wait = 180) {
  let timeout = null;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), wait);
  };
}

export function clamp(value, [min, max]) {
  return Math.max(min, Math.min(max, value));
}

export function quantizedTicks(values) {
  return values.filter(v => Number.isFinite(v));
}
