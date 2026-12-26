(function bootTheme() {
  var VALID_MODES = { auto: true, light: true, dark: true };
  var VALID_COLORS = {
    teal: true,
    purple: true,
    blue: true,
    green: true,
    pink: true,
    orange: true,
  };

  var mode = "auto";
  var color = "teal";
  var dim = 30;
  var blur = 0;

  try {
    var raw = window.localStorage.getItem("lacitab_theme_boot");
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        if (VALID_MODES[parsed.mode]) {
          mode = parsed.mode;
        }
        if (VALID_COLORS[parsed.color]) {
          color = parsed.color;
        }
        if (typeof parsed.dim === "number" && Number.isFinite(parsed.dim)) {
          dim = Math.min(85, Math.max(0, Math.round(parsed.dim)));
        }
        if (typeof parsed.blur === "number" && Number.isFinite(parsed.blur)) {
          blur = Math.min(24, Math.max(0, Math.round(parsed.blur)));
        }
      }
    }
  } catch {
    // Fall back to defaults if localStorage is unavailable.
  }

  var resolved = mode;
  if (resolved === "auto") {
    resolved =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
  }

  var root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.setAttribute("data-accent", color);
  root.style.setProperty("--lacitab-wallpaper-dim", String(dim / 100));
  root.style.setProperty("--lacitab-wallpaper-blur", blur + "px");
})();
