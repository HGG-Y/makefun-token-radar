// One calculation serves the submitted board, its audit trail and the browser sandbox.
// Fit on observed circulating caps in this snapshot. These are analogues for a launch,
// not observations of future launches. Growth, maturity and reach are bounded assumptions.
(function () {
  'use strict';

  const referenceTvl = 100_000_000;
  const clamp = (x, low, high) => Math.min(high, Math.max(low, x));

  function quantile(values, p) {
    if (!values.length) return null;
    const sorted = values.slice().sort((a, b) => a - b);
    const at = (sorted.length - 1) * p;
    const lower = Math.floor(at);
    return sorted[lower] + (at - lower) * (sorted[Math.ceil(at)] - sorted[lower]);
  }

  function defaultModel() {
    return {
      base_multiple: 0.25, size_power: 1, growth_weight: 0.30,
      // One year tracked and one chain are reference levels. Missing growth/age is neutral.
      maturity_power: 0.20, breadth_power: 0.08, categories: Object.create(null)
    };
  }

  function evaluate(row, model) {
    const growth = clamp(row.change_7d ?? 0, -75, 150);
    const age = clamp(row.age_days ?? 365, 0, 1460);
    const growthMult = Math.pow(1 + growth / 100, model.growth_weight);
    const maturityMult = Math.pow((365 + age) / 730, model.maturity_power);
    const breadthMult = Math.pow(clamp(row.chains.length, 1, 8), model.breadth_power);
    const categoryMult = model.categories[row.category]?.multiple ?? 1;
    const base = referenceTvl * model.base_multiple * Math.pow(row.tvl_usd / referenceTvl, model.size_power);
    const implied = clamp(Math.round(base * growthMult * maturityMult * breadthMult * categoryMult), 1, 1e14);
    return { base, implied, categoryMult, growthMult, maturityMult, breadthMult };
  }

  // Robust Theil–Sen size slope in log space. Anchor at $100m of deposits so size is
  // distinguishable from the cap/TVL multiple. Tiny peer sets fall back to linear size.
  function fit(peers) {
    const model = defaultModel();
    if (!peers.length) return model;
    const points = peers.map(row => {
      const { growthMult, maturityMult, breadthMult } = evaluate(row, model);
      return {
        x: Math.log(row.tvl_usd / referenceTvl),
        y: Math.log(row.mcap_usd / referenceTvl / growthMult / maturityMult / breadthMult),
        category: row.category
      };
    });
    const slopes = [];
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const dx = points[j].x - points[i].x;
        if (Math.abs(dx) > 1e-8) slopes.push((points[j].y - points[i].y) / dx);
      }
    }
    if (peers.length >= 5 && slopes.length) model.size_power = clamp(quantile(slopes, 0.5), 0.1, 1.5);
    const intercept = quantile(points.map(p => p.y - p.x * model.size_power), 0.5);
    model.base_multiple = Math.exp(intercept);

    const residuals = new Map();
    for (const p of points) {
      if (!p.category) continue;
      if (!residuals.has(p.category)) residuals.set(p.category, []);
      residuals.get(p.category).push(p.y - intercept - p.x * model.size_power);
    }
    // Four equivalent neutral peers shrink small sectors toward the global curve.
    // A sector with fewer than three peers provides no defensible independent offset.
    for (const [category, values] of residuals) {
      const weight = values.length >= 3 ? values.length / (values.length + 4) : 0;
      const multiple = Math.exp(clamp(quantile(values, 0.5) * weight, -Math.log(4), Math.log(4)));
      model.categories[category] = { count: values.length, multiple };
    }
    return model;
  }

  function errorsAgainst(train, test) {
    if (!train.length) return [];
    const model = fit(train);
    const flat = quantile(train.map(p => p.mcap_usd / p.tvl_usd), 0.5);
    return test.map(p => ({
      model: Math.abs(Math.log(evaluate(p, model).implied / p.mcap_usd)),
      flat: Math.abs(Math.log(p.tvl_usd * flat / p.mcap_usd))
    }));
  }

  function factor(errors, field, percentile = 0.5) {
    return errors.length ? Math.exp(quantile(errors.map(e => e[field]), percentile)) : null;
  }

  function calibrate(rows) {
    // One target per token. Use the largest TVL representative when records share it.
    const tokens = new Map();
    for (const row of rows) {
      if (!(row.tvl_usd > 0 && row.mcap_usd > 0)) continue;
      const token = (row.gecko_id || row.symbol || row.slug).toLowerCase();
      const old = tokens.get(token);
      if (!old || row.tvl_usd > old.tvl_usd || (row.tvl_usd === old.tvl_usd && row.slug < old.slug)) {
        tokens.set(token, row);
      }
    }
    const peers = Array.from(tokens.values());
    const model = fit(peers);
    // A token's cap never enters its own test fit or the comparator's median multiple.
    const errors = peers.flatMap((peer, i) => errorsAgainst(peers.filter((_, j) => i !== j), [peer]));
    const dated = peers.filter(p => p.listed_at).sort((a, b) => a.listed_at.localeCompare(b.listed_at));
    // Independent age-cohort stress test; differentiate a one-date comparison from a price backtest.
    const cutoff = dated[Math.floor(dated.length * 0.75)]?.listed_at;
    const older = dated.filter(p => p.listed_at < cutoff);
    const newer = dated.filter(p => p.listed_at >= cutoff);
    const recent = errorsAgainst(older, newer);
    model.evidence = {
      peers: peers.length, tested: errors.length, median_factor: factor(errors, 'model'),
      baseline_factor: factor(errors, 'flat'), p80_factor: factor(errors, 'model', 0.8),
      within_three: errors.length ? errors.filter(e => e.model <= Math.log(3)).length / errors.length : null,
      newer_count: recent.length, older_count: older.length, cutoff: cutoff || null,
      newer_factor: factor(recent, 'model'), newer_baseline_factor: factor(recent, 'flat')
    };
    return model;
  }

  const api = { calibrate, evaluate, defaultModel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RadarValuation = api;
})();
