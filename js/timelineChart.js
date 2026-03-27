const d3 = window.d3;

import { METHOD_ORDER, METHOD_COLORS, clamp } from './utils.js';

export class TimelineChart {
  constructor({ parentElement, onYearRangeChange }) {
    this.parentElement = parentElement;
    this.onYearRangeChange = onYearRangeChange;
    this.margin = { top: 18, right: 22, bottom: 42, left: 56 };
    this.height = 320;
    this.suppressBrush = false;
    this.initVis();
  }

  initVis() {
    this.container = d3.select(this.parentElement);
    this.svg = this.container.append('svg');
    this.chart = this.svg.append('g');
    this.gridGroup = this.chart.append('g').attr('class', 'grid');
    this.areaGroup = this.chart.append('g');
    this.xAxisGroup = this.chart.append('g').attr('class', 'axis');
    this.yAxisGroup = this.chart.append('g').attr('class', 'axis');
    this.xLabel = this.chart.append('text').attr('class', 'axis-label').attr('text-anchor', 'middle').text('Discovery year');
    this.yLabel = this.chart.append('text').attr('class', 'axis-label').attr('text-anchor', 'middle').text('Planets added to the archive');
    this.brushGroup = this.chart.append('g').attr('class', 'brush');

    this.brush = d3.brushX().on('brush end', (event) => this.brushed(event));
    this.resize();
  }

  resize() {
    this.width = this.container.node().clientWidth;
    this.innerWidth = Math.max(320, this.width - this.margin.left - this.margin.right);
    this.innerHeight = this.height - this.margin.top - this.margin.bottom;

    this.svg
      .attr('width', this.width)
      .attr('height', this.height);

    this.chart.attr('transform', `translate(${this.margin.left},${this.margin.top})`);
    this.xLabel.attr('x', this.innerWidth / 2).attr('y', this.innerHeight + 36);
    this.yLabel.attr('transform', `translate(${-42}, ${this.innerHeight / 2}) rotate(-90)`);

    if (this.xScale && this.yScale) {
      this.render();
    }
  }

  update({ timelineRows, yearRange, yearExtent }) {
    this.timelineRows = timelineRows;
    this.yearRange = yearRange;
    this.yearExtent = yearExtent;

    this.xScale = d3.scaleLinear()
      .domain(yearExtent)
      .range([0, this.innerWidth]);

    const stack = d3.stack().keys(METHOD_ORDER);
    this.series = stack(this.timelineRows);
    const maxY = d3.max(this.series, layer => d3.max(layer, d => d[1])) || 1;

    this.yScale = d3.scaleLinear()
      .domain([0, maxY * 1.06])
      .nice()
      .range([this.innerHeight, 0]);

    this.area = d3.area()
      .curve(d3.curveMonotoneX)
      .x(d => this.xScale(d.data.year))
      .y0(d => this.yScale(d[0]))
      .y1(d => this.yScale(d[1]));

    this.render();
  }

  render() {
    const t = this.svg.transition().duration(700).ease(d3.easeCubicOut);

    const yGrid = d3.axisLeft(this.yScale)
      .ticks(5)
      .tickSize(-this.innerWidth)
      .tickFormat('');

    this.gridGroup.call(yGrid).call(g => g.select('.domain').remove());

    const baselineArea = d3.area()
      .curve(d3.curveMonotoneX)
      .x(d => this.xScale(d.data.year))
      .y0(this.yScale(0))
      .y1(this.yScale(0));

    const layers = this.areaGroup.selectAll('.timeline-layer')
      .data(this.series, d => d.key)
      .join(
        enter => enter.append('path')
          .attr('class', 'timeline-layer')
          .attr('fill', d => METHOD_COLORS[d.key])
          .attr('opacity', 0.86)
          .attr('d', d => baselineArea(d)),
        update => update,
        exit => exit.remove()
      );

    layers.transition(t).attr('d', d => this.area(d));

    const xAxis = d3.axisBottom(this.xScale)
      .ticks(Math.min(10, this.yearExtent[1] - this.yearExtent[0] + 1))
      .tickFormat(d3.format('d'));

    const yAxis = d3.axisLeft(this.yScale).ticks(5).tickFormat(d3.format('~s'));

    this.xAxisGroup
      .attr('transform', `translate(0,${this.innerHeight})`)
      .transition(t)
      .call(xAxis);

    this.yAxisGroup.transition(t).call(yAxis);

    this.brush.extent([[0, 0], [this.innerWidth, this.innerHeight]]);
    this.brushGroup.call(this.brush);
    this.moveBrush(this.yearRange, true);
  }

  moveBrush(yearRange, immediate = false) {
    if (!yearRange || !this.xScale) return;
    const pixelRange = [this.xScale(yearRange[0]), this.xScale(yearRange[1])];
    this.suppressBrush = true;
    if (immediate) {
      this.brushGroup.call(this.brush.move, pixelRange);
    } else {
      this.brushGroup.transition().duration(450).call(this.brush.move, pixelRange);
    }
    setTimeout(() => { this.suppressBrush = false; }, immediate ? 0 : 480);
  }

  brushed(event) {
    if (!event.selection || this.suppressBrush || !this.xScale) return;
    const [x0, x1] = event.selection;
    const start = clamp(Math.round(this.xScale.invert(x0)), this.yearExtent);
    const end = clamp(Math.round(this.xScale.invert(x1)), this.yearExtent);
    const normalized = start <= end ? [start, end] : [end, start];
    if (normalized[0] === this.yearRange?.[0] && normalized[1] === this.yearRange?.[1]) return;
    this.onYearRangeChange(normalized);
  }
}
