// Draw the table of the steps and the bars of the effects of each input. The Country explorer and the page
// "Effect of each input" share this file, so that both show the same numbers in the same way.
//
// A row holds, for a country or for the world: reg_<step>, re_<step> and gini_<step> for each step (regions, people
// reassigned from the 2017 regions, Gini index of people per region), c_<input> and p_<input> for each input (its
// effect in people and in percent of the people reassigned between the 2017 and the 2024 regions), and total.
window.inputSteps = (() => {
  const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const one = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const three = new Intl.NumberFormat("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const escape = text => String(text ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const minus = "−";
  // People, in millions with M from a million up. A negative number takes a minus sign.
  const people = count => {
    if (count == null) return "";
    const size = Math.abs(count), sign = count < 0 ? minus : "";
    return sign + (size >= 1e6 ? `${size >= 1e8 ? whole.format(size / 1e6) : one.format(size / 1e6)} M` : whole.format(size));
  };
  const signed = value => (value > 0 ? "+" : value < 0 ? minus : "") + one.format(Math.abs(value));

  // The row of the world, from the totals in the settings.
  function worldRow(inputs) {
    const world = inputs.world, row = { country: "All countries", total: world.total, lead: world.lead };
    inputs.steps.forEach(step => {
      row[`reg_${step.key}`] = world[step.key].regions;
      row[`re_${step.key}`] = world[step.key].reassigned;
      row[`gini_${step.key}`] = world[step.key].gini;
    });
    Object.keys(inputs.changes).forEach(key => { row[`c_${key}`] = world.effects[key]; row[`p_${key}`] = world.shares[key]; });
    return row;
  }

  // The table: one line per step, with the regions, the people reassigned and the Gini index.
  function stepsTable(table, inputs, row) {
    const cell = (value, format) => (value == null || Number.isNaN(value) ? '<td class="none">none</td>' : `<td>${format(value)}</td>`);
    table.innerHTML = "<thead><tr><th></th><th>Regions</th><th>Reassigned</th><th>Gini</th></tr></thead><tbody>"
      + inputs.steps.map(step => `<tr><th scope="row">${escape(step.short)}</th>${cell(row[`reg_${step.key}`], whole.format)}`
        + `${cell(row[`re_${step.key}`], people)}${cell(row[`gini_${step.key}`], three.format)}</tr>`).join("") + "</tbody>";
  }

  // The bars: one per input, from 0 to its share of the people reassigned. A negative share goes to the left of 0.
  function effectsChart(svg, inputs, row) {
    const keys = Object.keys(inputs.changes);
    const width = svg.clientWidth || 320, rowHeight = 20, left = 84, right = 112, top = 2;
    const height = keys.length * rowHeight + top + 14;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("height", height);
    if (!(row.total > 0)) {
      svg.innerHTML = `<text class="dim" x="0" y="16">${escape(inputs.no_lead)}.</text>`;
      return;
    }
    const shares = keys.map(key => row[`p_${key}`] || 0);
    const low = Math.min(0, ...shares), high = Math.max(0, ...shares), span = (high - low) || 1;
    const x = value => left + (width - left - right) * (value - low) / span;
    const bars = keys.map((key, i) => {
      const share = row[`p_${key}`] || 0, y = top + i * rowHeight;
      const from = Math.min(x(0), x(share)), length = Math.max(1.5, Math.abs(x(share) - x(0)));
      const change = inputs.changes[key];
      return `<g><title>${escape(change.label)}: ${signed(share)}% of the people reassigned, ${people(row[`c_${key}`])} people</title>
        <text x="${left - 8}" y="${y + 14}" text-anchor="end">${escape(change.label)}</text>
        <rect x="${from}" y="${y + 4}" width="${length}" height="${rowHeight - 8}" rx="2" fill="${change.color}"></rect>
        <text class="dim" x="${width - 2}" y="${y + 14}" text-anchor="end">${signed(share)}% · ${people(row[`c_${key}`])}</text></g>`;
    }).join("");
    svg.innerHTML = bars + `<line x1="${x(0)}" x2="${x(0)}" y1="${top}" y2="${top + keys.length * rowHeight}" stroke="#8a8a86" stroke-width="1"></line>
      <text class="dim" x="${x(0)}" y="${height - 2}" text-anchor="middle">0</text>`;
  }

  // A small bar for a line of a list: the positive effects stacked to the right of 0, the negative ones to its left.
  function miniBar(inputs, row, width = 150) {
    const zero = width * 0.18, full = width * 0.62, tall = 8;
    if (!(row.total > 0)) return `<svg class="mini" width="${width}" height="${tall}" role="img" aria-label="${escape(inputs.no_lead)}"></svg>`;
    let right = zero, leftEdge = zero, parts = "";
    Object.entries(inputs.changes).forEach(([key, change]) => {
      const share = row[`p_${key}`] || 0, length = Math.abs(share) / 100 * full;
      if (length < 0.4) return;
      if (share >= 0) { parts += `<rect x="${right}" y="0" width="${Math.min(length, width - right)}" height="${tall}" fill="${change.color}"></rect>`; right += length; }
      else { leftEdge -= length; parts += `<rect x="${Math.max(0, leftEdge)}" y="0" width="${Math.min(length, zero)}" height="${tall}" fill="${change.color}"></rect>`; }
    });
    const said = Object.entries(inputs.changes).map(([key, change]) => `${change.label} ${signed(row[`p_${key}`] || 0)}%`).join(", ");
    return `<svg class="mini" width="${width}" height="${tall + 2}" role="img" aria-label="${escape(said)}"><title>${escape(said)}</title>${parts}
      <line x1="${zero}" x2="${zero}" y1="0" y2="${tall + 2}" stroke="#6e6e6e" stroke-width="1"></line></svg>`;
  }

  // The key of the colours of the inputs.
  const key = inputs => Object.values(inputs.changes).map(change => `<span><i style="background:${change.color};"></i>${escape(change.label)}</span>`).join("");

  return { worldRow, stepsTable, effectsChart, miniBar, key, people, signed };
})();
