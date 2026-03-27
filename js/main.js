const d3 = window.d3;

import {
  METHOD_ORDER,
  SIZE_CLASS_ORDER,
  STORY_PRESETS,
  METRIC_CONFIG,
  METHOD_COLORS,
  parseRow,
  summarizeDominantMethod,
  formatMaybe,
  formatMedianMetric,
  debounce
} from './utils.js';
import { TimelineChart } from './timelineChart.js';
import { ScatterPlot } from './scatterPlot.js';
import { OrbitAtlas } from './orbitAtlas.js';
import { DetailPanel } from './detailPanel.js';

const state = {
  allData: [],
  yearExtent: [1992, 2026],
  yearRange: [1992, 2026],
  selectedMethods: new Set(METHOD_ORDER),
  selectedSizeClasses: new Set(SIZE_CLASS_ORDER),
  locale: 'All',
  search: '',
  metric: 'pl_rade',
  selectedPlanetId: null,
  activeStory: 'all',
  isPlaying: false,
  playTimer: null
};

let timelineChart;
let scatterPlot;
let orbitAtlas;
let detailPanel;

const elements = {
  storyButtons: document.getElementById('story-buttons'),
  storyNote: document.getElementById('story-note'),
  metricButtons: document.getElementById('metric-buttons'),
  methodFilters: document.getElementById('method-filters'),
  sizeFilters: document.getElementById('size-filters'),
  localeSelect: document.getElementById('locale-select'),
  searchInput: document.getElementById('search-input'),
  resetButton: document.getElementById('reset-button'),
  playButton: document.getElementById('play-button'),
  yearRangeReadout: document.getElementById('year-range-readout'),
  scatterCaption: document.getElementById('scatter-caption'),
  statVisible: document.getElementById('stat-visible'),
  statMethod: document.getElementById('stat-method'),
  statPeriod: document.getElementById('stat-period'),
  statMetricLabel: document.getElementById('stat-metric-label'),
  statMetric: document.getElementById('stat-metric')
};

init();

async function init() {
  const data = await d3.csv('data/exoplanets.csv', parseRow);
  state.allData = data;
  state.yearExtent = d3.extent(data, d => d.disc_year);
  state.yearRange = [...state.yearExtent];

  buildFilterButtons();

  timelineChart = new TimelineChart({
    parentElement: '#timeline-chart',
    onYearRangeChange: (range) => {
      state.yearRange = range;
      stopPlayback();
      state.activeStory = 'custom';
      updateStoryButtons();
      updateAll();
    }
  });

  scatterPlot = new ScatterPlot({
    parentElement: '#scatter-plot',
    tooltipElement: '#tooltip',
    onPlanetSelect: (planetId) => {
      state.selectedPlanetId = planetId === state.selectedPlanetId ? null : planetId;
      updateAll();
    }
  });

  orbitAtlas = new OrbitAtlas({
    parentElement: '#orbit-atlas',
    tooltipElement: '#tooltip',
    onPlanetSelect: (planetId) => {
      state.selectedPlanetId = planetId === state.selectedPlanetId ? null : planetId;
      updateAll();
    },
    globalYearExtent: state.yearExtent
  });

  detailPanel = new DetailPanel({ parentElement: '#detail-panel' });

  bindControls();
  updateStoryButtons();
  updateAll();

  window.addEventListener('resize', debounce(() => {
    timelineChart.resize();
    scatterPlot.resize();
    orbitAtlas.resize();
  }, 120));

  document.body.addEventListener('click', (event) => {
    if (!event.target.closest('.planet-point') && !event.target.closest('.atlas-point')) {
      // keep selection unless background inside chart container is clicked
      if (event.target.closest('#scatter-plot') || event.target.closest('#orbit-atlas')) {
        state.selectedPlanetId = null;
        updateAll();
      }
    }
  });
}

function bindControls() {
  elements.metricButtons.querySelectorAll('[data-metric]').forEach((button) => {
    button.addEventListener('click', () => {
      state.metric = button.dataset.metric;
      stopPlayback();
      markCustomStory();
      updateMetricButtons();
      updateAll();
    });
  });

  elements.localeSelect.addEventListener('change', () => {
    state.locale = elements.localeSelect.value;
    stopPlayback();
    markCustomStory();
    updateAll();
  });

  elements.resetButton.addEventListener('click', () => applyStory('all'));
  elements.playButton.addEventListener('click', togglePlayback);

  elements.searchInput.addEventListener('input', debounce(() => {
    state.search = elements.searchInput.value.trim().toLowerCase();
    stopPlayback();
    markCustomStory();
    updateAll();
  }, 140));

  elements.storyButtons.querySelectorAll('[data-story]').forEach((button) => {
    button.addEventListener('click', () => applyStory(button.dataset.story));
  });
}

function buildFilterButtons() {
  METHOD_ORDER.forEach((method) => {
    const button = document.createElement('button');
    button.className = 'chip-btn active';
    button.dataset.method = method;
    button.textContent = method;
    button.style.borderColor = `${METHOD_COLORS[method]}66`;
    button.addEventListener('click', () => {
      toggleSetValue(state.selectedMethods, method);
      stopPlayback();
      markCustomStory();
      updateFilterButtonStates();
      updateAll();
    });
    elements.methodFilters.appendChild(button);
  });

  SIZE_CLASS_ORDER.forEach((sizeClass) => {
    const button = document.createElement('button');
    button.className = 'chip-btn active';
    button.dataset.size = sizeClass;
    button.textContent = sizeClass;
    button.addEventListener('click', () => {
      toggleSetValue(state.selectedSizeClasses, sizeClass);
      stopPlayback();
      markCustomStory();
      updateFilterButtonStates();
      updateAll();
    });
    elements.sizeFilters.appendChild(button);
  });

  updateFilterButtonStates();
  updateMetricButtons();
}

function toggleSetValue(set, value) {
  if (set.has(value) && set.size > 1) {
    set.delete(value);
  } else if (!set.has(value)) {
    set.add(value);
  }
}

function applyStory(key) {
  const preset = STORY_PRESETS[key];
  if (!preset) return;
  stopPlayback();
  state.activeStory = key;
  state.yearRange = preset.yearRange ? [...preset.yearRange] : [...state.yearExtent];
  state.selectedMethods = new Set(preset.methods);
  state.selectedSizeClasses = new Set(preset.sizeClasses);
  state.locale = preset.locale;
  state.metric = preset.metric;
  state.search = preset.search;
  state.selectedPlanetId = null;

  elements.localeSelect.value = state.locale;
  elements.searchInput.value = state.search;
  updateFilterButtonStates();
  updateMetricButtons();
  updateStoryButtons();
  updateAll();
}

function markCustomStory() {
  state.activeStory = 'custom';
  updateStoryButtons();
}

function updateStoryButtons() {
  elements.storyButtons.querySelectorAll('[data-story]').forEach((button) => {
    button.classList.toggle('active', button.dataset.story === state.activeStory);
  });
  if (state.activeStory && STORY_PRESETS[state.activeStory]) {
    elements.storyNote.textContent = STORY_PRESETS[state.activeStory].note;
  } else {
    elements.storyNote.textContent = 'You are now exploring a custom view of the archive. Use reset to return to the full catalog.';
  }
}

function updateMetricButtons() {
  elements.metricButtons.querySelectorAll('[data-metric]').forEach((button) => {
    button.classList.toggle('active', button.dataset.metric === state.metric);
  });
}

function updateFilterButtonStates() {
  elements.methodFilters.querySelectorAll('[data-method]').forEach((button) => {
    const active = state.selectedMethods.has(button.dataset.method);
    button.classList.toggle('active', active);
    button.classList.toggle('inactive', !active);
  });

  elements.sizeFilters.querySelectorAll('[data-size]').forEach((button) => {
    const active = state.selectedSizeClasses.has(button.dataset.size);
    button.classList.toggle('active', active);
    button.classList.toggle('inactive', !active);
  });
}

function filterData(includeYear = true) {
  return state.allData.filter((d) => {
    if (!state.selectedMethods.has(d.method_group)) return false;
    if (!state.selectedSizeClasses.has(d.radius_class)) return false;
    if (state.locale !== 'All' && d.disc_locale !== state.locale) return false;
    if (state.search && !d.search_text.includes(state.search)) return false;
    if (includeYear) {
      if (d.disc_year == null || d.disc_year < state.yearRange[0] || d.disc_year > state.yearRange[1]) return false;
    }
    return true;
  });
}

function buildTimelineRows(data) {
  const counts = d3.rollup(data, v => v.length, d => d.disc_year, d => d.method_group);
  return d3.range(state.yearExtent[0], state.yearExtent[1] + 1).map((year) => {
    const row = { year };
    METHOD_ORDER.forEach((method) => {
      row[method] = counts.get(year)?.get(method) || 0;
    });
    return row;
  });
}

function updateAll() {
  const timelineBase = filterData(false);
  const filtered = filterData(true);
  const selectedPlanet = state.selectedPlanetId
    ? state.allData.find(d => d.id === state.selectedPlanetId)
    : null;
  const hiddenByFilters = selectedPlanet ? !filtered.some(d => d.id === selectedPlanet.id) : false;

  const timelineRows = buildTimelineRows(timelineBase);
  timelineChart.update({ timelineRows, yearRange: state.yearRange, yearExtent: state.yearExtent });
  scatterPlot.update({ data: filtered, metricKey: state.metric, selectedId: state.selectedPlanetId });
  orbitAtlas.update({ data: filtered, metricKey: state.metric, selectedId: state.selectedPlanetId, yearRange: state.yearRange });
  detailPanel.update({ selectedPlanet, metricKey: state.metric, hiddenByFilters });

  updateStats(filtered);
  updateReadouts(filtered);
}

function updateStats(filtered) {
  elements.statVisible.textContent = filtered.length.toLocaleString();
  elements.statMethod.textContent = filtered.length ? summarizeDominantMethod(filtered) : '—';

  const medianPeriod = filtered.length
    ? d3.median(filtered.filter(d => d.pl_orbper != null && d.pl_orbper > 0), d => d.pl_orbper)
    : null;
  elements.statPeriod.textContent = formatMaybe(medianPeriod, 'days');

  const metric = METRIC_CONFIG[state.metric];
  elements.statMetricLabel.textContent = `Median ${metric.shortLabel}`;
  const medianMetric = filtered.length
    ? d3.median(filtered.filter(d => d[state.metric] != null && d[state.metric] > 0), d => d[state.metric])
    : null;
  elements.statMetric.textContent = formatMedianMetric(state.metric, medianMetric);
}

function updateReadouts(filtered) {
  elements.yearRangeReadout.textContent = `${state.yearRange[0]}–${state.yearRange[1]}`;
  const metric = METRIC_CONFIG[state.metric];
  elements.scatterCaption.textContent = `Only planets with both orbital period and ${metric.label.toLowerCase()} are shown. Log scales compress the enormous dynamic range.`;

  const methodCounts = d3.rollup(filtered, v => v.length, d => d.method_group);
  elements.methodFilters.querySelectorAll('[data-method]').forEach((button) => {
    const count = methodCounts.get(button.dataset.method) || 0;
    button.textContent = `${button.dataset.method} (${count})`;
  });
}

function togglePlayback() {
  if (state.isPlaying) {
    stopPlayback();
    return;
  }

  state.isPlaying = true;
  elements.playButton.textContent = 'Stop playback';
  const [globalStart, globalEnd] = state.yearExtent;
  const start = state.yearRange[0] ?? globalStart;
  state.yearRange = [start, start];
  updateAll();

  state.playTimer = window.setInterval(() => {
    const [, currentEnd] = state.yearRange;
    if (currentEnd >= globalEnd) {
      stopPlayback();
      return;
    }
    state.yearRange = [start, currentEnd + 1];
    updateAll();
  }, 260);
}

function stopPlayback() {
  if (state.playTimer) {
    clearInterval(state.playTimer);
    state.playTimer = null;
  }
  state.isPlaying = false;
  elements.playButton.textContent = 'Play through years';
}
