/**
 * Small single-series time chart: line, limit lines, crosshair and tooltip. No dependencies.
 */
(function () {
    'use strict';
    const { html } = Core;
    const PAD = { top: 6, right: 6, bottom: 16, left: 26 };
    const clock = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    class TimeChart {
        /** options: { label, unit, digits, domain: (values) => [min, max], limits: () => [{ value, kind }] } */
        constructor(host, options) {
            this.host = host;
            this.options = options;
            this.points = [];
            this.hover = null;
            host.classList.add('chart');
            host.addEventListener('pointermove', (e) => this.point(e));
            host.addEventListener('pointerleave', () => { this.hover = null; this.draw(); });
            new ResizeObserver(() => this.draw()).observe(host);
        }

        update(points) {
            this.points = points.filter((p) => p.v !== null && p.v !== undefined);
            this.draw();
        }

        point(event) {
            if (this.points.length < 2) return;
            const x = event.clientX - this.host.getBoundingClientRect().left;
            const t = this.t0 + ((x - PAD.left) / this.plotWidth) * (this.t1 - this.t0);
            this.hover = this.points.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
            this.draw();
        }

        draw() {
            const { host, options, points } = this;
            const width = host.clientWidth, height = host.clientHeight;
            if (!width || !height) return;
            if (points.length < 2) {
                host.innerHTML = html`<p class="chart-empty">Collecting readings</p>`;
                return;
            }
            const limits = options.limits ? options.limits() : [];
            const [min, max] = options.domain(points.map((p) => p.v), limits.map((l) => l.value));
            this.t0 = points[0].t;
            this.t1 = points[points.length - 1].t;
            this.plotWidth = width - PAD.left - PAD.right;
            const plotHeight = height - PAD.top - PAD.bottom;
            const x = (t) => PAD.left + ((t - this.t0) / (this.t1 - this.t0 || 1)) * this.plotWidth;
            const y = (v) => PAD.top + (1 - (v - min) / (max - min || 1)) * plotHeight;
            const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
            const last = points[points.length - 1];
            const shown = this.hover && points.includes(this.hover) ? this.hover : null;
            const value = (v) => `${v.toFixed(options.digits)} ${options.unit}`;

            host.innerHTML = html`
                <svg width="${width}" height="${height}" role="img" aria-label="${options.label}, ${points.length} readings, now ${value(last.v)}">
                    ${[min, max].map((v) => html`
                        <line class="grid" x1="${PAD.left}" x2="${width - PAD.right}" y1="${y(v)}" y2="${y(v)}" />
                        <text class="tick" x="${PAD.left - 5}" y="${y(v) + 3}" text-anchor="end">${Math.round(v)}</text>`)}
                    ${limits.map((l) => html`<line class="limit ${l.kind}" x1="${PAD.left}" x2="${width - PAD.right}" y1="${y(l.value)}" y2="${y(l.value)}" />`)}
                    ${this.plotWidth > 150 && html`<text class="tick" x="${PAD.left}" y="${height - 3}">${clock(this.t0)}</text>`}
                    <text class="tick" x="${width - PAD.right}" y="${height - 3}" text-anchor="end">${clock(this.t1)}</text>
                    <path class="line" d="${path}" />
                    ${shown && html`<line class="cross" x1="${x(shown.t)}" x2="${x(shown.t)}" y1="${PAD.top}" y2="${height - PAD.bottom}" />`}
                    <circle class="dot" cx="${x((shown || last).t)}" cy="${y((shown || last).v)}" r="4" />
                </svg>
                ${shown && html`<div class="tip" style="left:${Math.min(Math.max(x(shown.t), 55), width - 55)}px"><b>${value(shown.v)}</b> ${clock(shown.t)}</div>`}`;
        }
    }

    window.TimeChart = TimeChart;
})();
