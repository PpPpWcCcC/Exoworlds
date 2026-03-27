import { METRIC_CONFIG, formatMaybe, metricUnit } from './utils.js';

export class DetailPanel {
  constructor({ parentElement }) {
    this.container = document.querySelector(parentElement);
  }

  update({ selectedPlanet, metricKey, hiddenByFilters = false }) {
    if (!selectedPlanet) {
      this.container.innerHTML = `<p class="empty-detail">Hover for quick details. Click a point in either view to lock a planet here and highlight it across both charts.</p>`;
      return;
    }

    const metric = METRIC_CONFIG[metricKey];
    const hiddenNote = hiddenByFilters ? `<p class="empty-detail">This planet is currently filtered out of one or both charts, but its details remain locked here.</p>` : '';

    this.container.innerHTML = `
      <div class="detail-title">${selectedPlanet.pl_name}</div>
      <div class="detail-subtitle">${selectedPlanet.hostname} · ${selectedPlanet.discoverymethod} · ${selectedPlanet.disc_year ?? 'Unknown year'}</div>
      <div class="detail-grid-list">
        <div>
          <div class="detail-label">Discovery facility</div>
          <div class="detail-value">${selectedPlanet.disc_facility || '—'}</div>
        </div>
        <div>
          <div class="detail-label">Discovery locale</div>
          <div class="detail-value">${selectedPlanet.disc_locale || '—'}</div>
        </div>
        <div>
          <div class="detail-label">Orbital period</div>
          <div class="detail-value">${formatMaybe(selectedPlanet.pl_orbper, 'days')}</div>
        </div>
        <div>
          <div class="detail-label">Semi-major axis</div>
          <div class="detail-value">${formatMaybe(selectedPlanet.pl_orbsmax, 'AU')}</div>
        </div>
        <div>
          <div class="detail-label">Planet radius</div>
          <div class="detail-value">${formatMaybe(selectedPlanet.pl_rade, metricUnit('pl_rade'))}</div>
        </div>
        <div>
          <div class="detail-label">Planet mass / M·sin(i)</div>
          <div class="detail-value">${formatMaybe(selectedPlanet.pl_bmasse, metricUnit('pl_bmasse'))}</div>
        </div>
        <div>
          <div class="detail-label">Equilibrium temperature</div>
          <div class="detail-value">${formatMaybe(selectedPlanet.pl_eqt, metricUnit('pl_eqt'))}</div>
        </div>
        <div>
          <div class="detail-label">Distance from Earth</div>
          <div class="detail-value">${formatMaybe(selectedPlanet.sy_dist, 'pc')}</div>
        </div>
        <div>
          <div class="detail-label">Planets in system</div>
          <div class="detail-value">${selectedPlanet.sy_pnum ?? '—'}</div>
        </div>
        <div>
          <div class="detail-label">Highlighted metric</div>
          <div class="detail-value">${metric.title}: ${formatMaybe(selectedPlanet[metricKey], metricUnit(metricKey))}</div>
        </div>
      </div>
      ${hiddenNote}
    `;
  }
}
