const d3 = window.d3;

import { METHOD_COLORS, METHOD_ORDER, METRIC_CONFIG, buildTooltipHtml } from './utils.js';

export class OrbitAtlas {
  constructor({ parentElement, tooltipElement, onPlanetSelect, globalYearExtent }) {
    this.parentElement = parentElement;
    this.tooltip = d3.select(tooltipElement);
    this.onPlanetSelect = onPlanetSelect;
    this.globalYearExtent = globalYearExtent;
    this.margin = { top: 12, right: 18, bottom: 12, left: 18 };
    this.height = 470;
    this.ringValues = [0.01, 0.1, 1, 10, 100, 1000];
    this.initVis();
  }

  initVis() {
    this.container = d3.select(this.parentElement);
    this.svg = this.container.append('svg');
    this.chart = this.svg.append('g');
    this.ringGroup = this.chart.append('g');
    this.dividerGroup = this.chart.append('g');
    this.pointLayer = this.chart.append('g');
    this.selectionLayer = this.chart.append('g');
    this.labelLayer = this.chart.append('g');
    this.starLayer = this.chart.append('g');
    this.countLabel = this.chart.append('text').attr('class', 'atlas-caption').attr('x', 0).attr('y', 6);
    this.emptyText = this.chart.append('text').attr('class', 'empty-message').attr('text-anchor', 'middle').style('display', 'none');
    this.resize();
  }

  resize() {
    this.width = this.container.node().clientWidth;
    this.innerWidth = Math.max(320, this.width - this.margin.left - this.margin.right);
    this.innerHeight = this.height - this.margin.top - this.margin.bottom;
    this.svg.attr('width', this.width).attr('height', this.height);
    this.chart.attr('transform', `translate(${this.margin.left},${this.margin.top})`);
    this.centerX = this.innerWidth / 2;
    this.centerY = this.innerHeight / 2 + 8;
    this.outerRadius = Math.min(this.innerWidth, this.innerHeight) * 0.42;
    this.emptyText.attr('x', this.centerX).attr('y', this.centerY);

    if (this.metricKey) this.render();
  }

  update({ data, metricKey, selectedId, yearRange }) {
    this.metricKey = metricKey;
    this.metric = METRIC_CONFIG[metricKey];
    this.selectedId = selectedId;
    this.yearRange = yearRange;
    this.data = data.filter(d => d.pl_orbsmax != null && d.pl_orbsmax > 0 && d.disc_year != null);
    this.rScale = d3.scaleLog().domain([0.01, 1000]).range([18, this.outerRadius]).clamp(true);
    this.sizeScale = d3.scaleSqrt().domain(this.metric.domain).range([2.5, 10]).clamp(true);
    this.render();
  }

  render() {
    const t = this.svg.transition().duration(700).ease(d3.easeCubicOut);

    this.countLabel.text(`${this.data.length.toLocaleString()} planets shown in this view`);

    this.ringGroup.selectAll('.orbit-ring')
      .data(this.ringValues)
      .join('circle')
      .attr('class', 'orbit-ring')
      .attr('cx', this.centerX)
      .attr('cy', this.centerY)
      .transition(t)
      .attr('r', d => this.rScale(d));

    this.labelLayer.selectAll('.ring-label')
      .data(this.ringValues)
      .join('text')
      .attr('class', 'ring-label')
      .attr('x', this.centerX + 8)
      .attr('y', d => this.centerY - this.rScale(d) - 4)
      .text(d => `${d} AU`);

    const sectorAngle = (Math.PI * 2) / METHOD_ORDER.length;
    const sectors = METHOD_ORDER.map((method, index) => ({
      method,
      index,
      start: -Math.PI / 2 + index * sectorAngle,
      end: -Math.PI / 2 + (index + 1) * sectorAngle,
      mid: -Math.PI / 2 + (index + 0.5) * sectorAngle
    }));

    this.dividerGroup.selectAll('.method-divider')
      .data(sectors)
      .join('line')
      .attr('class', 'method-divider')
      .attr('x1', this.centerX)
      .attr('y1', this.centerY)
      .transition(t)
      .attr('x2', d => this.centerX + Math.cos(d.start) * (this.outerRadius + 8))
      .attr('y2', d => this.centerY + Math.sin(d.start) * (this.outerRadius + 8));

    this.labelLayer.selectAll('.method-label')
      .data(sectors, d => d.method)
      .join('text')
      .attr('class', 'method-label')
      .attr('text-anchor', 'middle')
      .attr('fill', d => METHOD_COLORS[d.method])
      .attr('x', d => this.centerX + Math.cos(d.mid) * (this.outerRadius + 28))
      .attr('y', d => this.centerY + Math.sin(d.mid) * (this.outerRadius + 28))
      .text(d => d.method);

    this.starLayer.selectAll('*').remove();
    this.starLayer.append('circle').attr('class', 'star-glow').attr('cx', this.centerX).attr('cy', this.centerY).attr('r', 26);
    this.starLayer.append('circle').attr('class', 'star-core').attr('cx', this.centerX).attr('cy', this.centerY).attr('r', 7);

    if (!this.data.length) {
      this.emptyText.style('display', null).text('No planets match the current filters in this chart.');
    } else {
      this.emptyText.style('display', 'none');
    }

    const points = this.pointLayer.selectAll('.atlas-point')
      .data(this.data, d => d.id)
      .join(
        enter => enter.append('circle')
          .attr('class', 'atlas-point')
          .attr('cx', this.centerX)
          .attr('cy', this.centerY)
          .attr('r', 0)
          .attr('fill', d => METHOD_COLORS[d.method_group])
          .attr('fill-opacity', 0.72)
          .attr('stroke', 'rgba(255,255,255,0.22)')
          .attr('stroke-width', 0.6)
          .call(enter => enter.transition(t)
            .attr('cx', d => this.positionFor(d).x)
            .attr('cy', d => this.positionFor(d).y)
            .attr('r', d => this.sizeFor(d)))
      );

    points
      .transition(t)
      .attr('cx', d => this.positionFor(d).x)
      .attr('cy', d => this.positionFor(d).y)
      .attr('r', d => this.sizeFor(d))
      .attr('fill', d => METHOD_COLORS[d.method_group])
      .attr('opacity', d => this.selectedId && d.id !== this.selectedId ? 0.16 : 1);

    points
      .on('mouseenter', (event, d) => this.showTooltip(event, d))
      .on('mousemove', (event, d) => this.moveTooltip(event, d))
      .on('mouseleave', () => this.hideTooltip())
      .on('click', (event, d) => {
        event.stopPropagation();
        this.onPlanetSelect(d.id);
      });

    this.selectionLayer.selectAll('*').remove();
    if (this.selectedId) {
      const selected = this.data.find(d => d.id === this.selectedId);
      if (selected) {
        const pos = this.positionFor(selected);
        this.selectionLayer.append('circle')
          .attr('class', 'selection-ring')
          .attr('cx', pos.x)
          .attr('cy', pos.y)
          .attr('r', this.sizeFor(selected) + 4);
      }
    }
  }

  sizeFor(d) {
    const value = d[this.metricKey];
    return value != null && value > 0 ? this.sizeScale(value) : 2.5;
  }

  positionFor(d) {
    const sectorIndex = METHOD_ORDER.indexOf(d.method_group);
    const sectorAngle = (Math.PI * 2) / METHOD_ORDER.length;
    const sectorStart = -Math.PI / 2 + sectorIndex * sectorAngle;
    const sectorEnd = sectorStart + sectorAngle;
    const padding = sectorAngle * 0.14;
    const yearScale = d3.scaleLinear()
      .domain(this.globalYearExtent)
      .range([sectorStart + padding, sectorEnd - padding]);
    const jitter = (((d._hash % 1000) / 1000) - 0.5) * sectorAngle * 0.06;
    const angle = yearScale(d.disc_year) + jitter;
    const radius = this.rScale(d.pl_orbsmax);
    return {
      x: this.centerX + Math.cos(angle) * radius,
      y: this.centerY + Math.sin(angle) * radius
    };
  }

  showTooltip(event, d) {
    this.tooltip.classed('hidden', false).html(buildTooltipHtml(d, this.metricKey));
    this.moveTooltip(event, d);
  }

  moveTooltip(event) {
    this.tooltip
      .style('left', `${event.clientX + 16}px`)
      .style('top', `${event.clientY + 16}px`);
  }

  hideTooltip() {
    this.tooltip.classed('hidden', true);
  }
}
