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
  var VALID_LAYOUTS = { floating: true, full: true, half: true };

  var mode = "auto";
  var color = "teal";
  var layout = "floating";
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
        if (VALID_LAYOUTS[parsed.layout]) {
          layout = parsed.layout;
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
  root.setAttribute("data-layout", layout);
  root.style.setProperty("--lacitab-wallpaper-dim", String(dim / 100));
  root.style.setProperty("--lacitab-wallpaper-blur", blur + "px");
})();
