const d3 = window.d3;

import { METHOD_COLORS, METHOD_ORDER, METRIC_CONFIG, buildTooltipHtml } from './utils.js';

export class ScatterPlot {
  constructor({ parentElement, tooltipElement, onPlanetSelect }) {
    this.parentElement = parentElement;
    this.tooltip = d3.select(tooltipElement);
    this.onPlanetSelect = onPlanetSelect;
    this.margin = { top: 16, right: 18, bottom: 52, left: 64 };
    this.height = 470;
    this.initVis();
  }

  initVis() {
    this.container = d3.select(this.parentElement);
    this.svg = this.container.append('svg');
    this.chart = this.svg.append('g');
    this.gridX = this.chart.append('g').attr('class', 'grid');
    this.gridY = this.chart.append('g').attr('class', 'grid');
    this.xAxisGroup = this.chart.append('g').attr('class', 'axis');
    this.yAxisGroup = this.chart.append('g').attr('class', 'axis');
    this.pointLayer = this.chart.append('g');
    this.selectionLayer = this.chart.append('g');
    this.countLabel = this.chart.append('text').attr('class', 'atlas-caption').attr('x', 0).attr('y', -2);
    this.xLabel = this.chart.append('text').attr('class', 'axis-label').attr('text-anchor', 'middle');
    this.yLabel = this.chart.append('text').attr('class', 'axis-label').attr('text-anchor', 'middle');
    this.emptyText = this.chart.append('text').attr('class', 'empty-message').attr('text-anchor', 'middle').style('display', 'none');
    this.legend = this.chart.append('g');
    this.resize();
  }

  resize() {
    this.width = this.container.node().clientWidth;
    this.innerWidth = Math.max(320, this.width - this.margin.left - this.margin.right);
    this.innerHeight = this.height - this.margin.top - this.margin.bottom;

    this.svg.attr('width', this.width).attr('height', this.height);
    this.chart.attr('transform', `translate(${this.margin.left},${this.margin.top})`);
    this.xLabel.attr('x', this.innerWidth / 2).attr('y', this.innerHeight + 42);
    this.yLabel.attr('transform', `translate(${-48}, ${this.innerHeight / 2}) rotate(-90)`);
    this.emptyText.attr('x', this.innerWidth / 2).attr('y', this.innerHeight / 2);

    if (this.metricKey) this.render();
  }

  update({ data, metricKey, selectedId }) {
    this.metricKey = metricKey;
    this.metric = METRIC_CONFIG[metricKey];
    this.selectedId = selectedId;
    this.data = data.filter(d => d.pl_orbper != null && d.pl_orbper > 0 && d[metricKey] != null && d[metricKey] > 0);
    this.render();
  }

  render() {
    const metric = this.metric;
    const t = this.svg.transition().duration(700).ease(d3.easeCubicOut);

    this.xScale = d3.scaleLog()
      .domain([0.1, 100000])
      .range([0, this.innerWidth])
      .clamp(true);

    this.yScale = d3.scaleLog()
      .domain(metric.domain)
      .range([this.innerHeight, 0])
      .clamp(true);

    const xAxis = d3.axisBottom(this.xScale, '.0e')
      .tickValues([0.1, 1, 10, 100, 1000, 10000, 100000])
      .tickFormat(d => {
        if (d === 0.1) return '0.1';
        if (d >= 1000) return d3.format('~s')(d);
        return d3.format('~g')(d);
      });

    const yTicks = metric.key === 'pl_eqt'
      ? [30, 100, 300, 1000, 3000]
      : metric.key === 'pl_bmasse'
        ? [0.03, 0.3, 3, 30, 300, 3000]
        : [0.3, 1, 3, 10, 30];

    const yAxis = d3.axisLeft(this.yScale)
      .tickValues(yTicks.filter(v => v >= metric.domain[0] && v <= metric.domain[1]))
      .tickFormat(d => d3.format('~g')(d));

    this.gridX
      .attr('transform', `translate(0,${this.innerHeight})`)
      .call(d3.axisBottom(this.xScale)
        .tickValues([0.1, 1, 10, 100, 1000, 10000, 100000])
        .tickSize(-this.innerHeight)
        .tickFormat(''));
    this.gridY
      .call(d3.axisLeft(this.yScale)
        .tickValues(yTicks.filter(v => v >= metric.domain[0] && v <= metric.domain[1]))
        .tickSize(-this.innerWidth)
        .tickFormat(''));
    this.gridX.select('.domain').remove();
    this.gridY.select('.domain').remove();

    this.xAxisGroup.attr('transform', `translate(0,${this.innerHeight})`).transition(t).call(xAxis);
    this.yAxisGroup.transition(t).call(yAxis);

    this.xLabel.text('Orbital period (days, log scale)');
    this.yLabel.text(`${metric.label} (log scale)`);

    this.countLabel.text(`${this.data.length.toLocaleString()} planets shown in this view`);

    if (!this.data.length) {
      this.emptyText.style('display', null).text('No planets match the current filters in this chart.');
    } else {
      this.emptyText.style('display', 'none');
    }

    const points = this.pointLayer.selectAll('.planet-point')
      .data(this.data, d => d.id)
      .join(
        enter => enter.append('circle')
          .attr('class', 'planet-point')
          .attr('cx', d => this.xScale(d.pl_orbper))
          .attr('cy', this.innerHeight)
          .attr('r', 0)
          .attr('fill', d => METHOD_COLORS[d.method_group])
          .attr('fill-opacity', 0.68)
          .attr('stroke', 'rgba(255,255,255,0.22)')
          .attr('stroke-width', 0.6)
          .call(enter => enter.transition(t)
            .attr('cy', d => this.yScale(d[metric.key]))
            .attr('r', d => this.pointRadius(d)))
      );

    points
      .transition(t)
      .attr('cx', d => this.xScale(d.pl_orbper))
      .attr('cy', d => this.yScale(d[metric.key]))
      .attr('r', d => this.pointRadius(d))
      .attr('fill', d => METHOD_COLORS[d.method_group])
      .attr('opacity', d => this.selectedId && d.id !== this.selectedId ? 0.18 : 1);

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
        this.selectionLayer.append('circle')
          .attr('class', 'selection-ring')
          .attr('cx', this.xScale(selected.pl_orbper))
          .attr('cy', this.yScale(selected[metric.key]))
          .attr('r', this.pointRadius(selected) + 4);
      }
    }

    this.renderLegend();
  }

  pointRadius(d) {
    return 2 + Math.min(4.4, (d.sy_pnum || 1) * 0.55);
  }

  renderLegend() {
    const x = this.innerWidth - 162;
    const y = 12;
    const rows = this.legend.selectAll('.legend-row')
      .data(METHOD_ORDER, d => d)
      .join(enter => {
        const g = enter.append('g').attr('class', 'legend-row');
        g.append('circle').attr('class', 'legend-dot').attr('r', 5);
        g.append('text').attr('x', 14).attr('y', 4).attr('class', 'atlas-caption');
        return g;
      });

    rows.attr('transform', (_, i) => `translate(${x}, ${y + i * 18})`);
    rows.select('circle').attr('fill', d => METHOD_COLORS[d]);
    rows.select('text').text(d => d);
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
