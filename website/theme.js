// Day or night look (Neil, 2026-12-10: warm glow by day, cool blue glow at night).
// Auto follows sunrise and sunset in the UK (London) by the visitor's clock; the header
// button overrides it for this browser.
(() => {
  const KEY = 'kosen.site.look';
  const rad = Math.PI / 180;
  // Sunrise and sunset in UTC hours for London (NOAA approximation, good to a few minutes).
  function sunTimes(d) {
    const lat = 51.5, lon = -0.13;
    const start = Date.UTC(d.getUTCFullYear(), 0, 0);
    const n = Math.floor((d.getTime() - start) / 864e5);
    const g = (2 * Math.PI / 365) * (n - 1);
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad;
    return [(720 - 4 * (lon + ha) - eq) / 60, (720 - 4 * (lon - ha) - eq) / 60];
  }
  function autoNight() {
    const now = new Date();
    const [rise, set] = sunTimes(now);
    const h = now.getUTCHours() + now.getUTCMinutes() / 60;
    return h < rise || h >= set;
  }
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  const sun = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>';
  const moon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
  window.kosenTheme = (onChange) => {
    const btn = document.getElementById('mode');
    const apply = (night) => {
      document.body.classList.toggle('night', night);
      if (btn) {
        btn.innerHTML = night ? sun : moon;
        btn.setAttribute('aria-label', night ? 'Switch to day look' : 'Switch to night look');
      }
      if (onChange) onChange(night);
    };
    const s = stored();
    let night = s ? s === 'night' : autoNight();
    apply(night);
    if (btn) btn.addEventListener('click', () => {
      night = !night;
      try { localStorage.setItem(KEY, night ? 'night' : 'day'); } catch (e) {}
      apply(night);
    });
  };
})();
