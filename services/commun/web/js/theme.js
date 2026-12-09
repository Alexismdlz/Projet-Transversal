// Thème clair / sombre partagé par le portail et les apps.
// Par défaut on suit le système ; le choix manuel est mémorisé dans le navigateur.
// La carte écoute l'événement « theme » pour passer en éclairage jour / nuit.

const CLE = "sdmis.theme";
const systeme = window.matchMedia("(prefers-color-scheme: dark)");

export const themeCourant = () => document.documentElement.dataset.theme;

function appliquer(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "sombre" ? "#0b0d12" : "#eef1f6");
  window.dispatchEvent(new CustomEvent("theme", { detail: theme }));
}

export function initTheme() {
  appliquer(localStorage.getItem(CLE) || (systeme.matches ? "sombre" : "clair"));
  systeme.addEventListener("change", (e) => !localStorage.getItem(CLE) && appliquer(e.matches ? "sombre" : "clair"));
}

export function basculerTheme() {
  const suivant = themeCourant() === "sombre" ? "clair" : "sombre";
  localStorage.setItem(CLE, suivant);
  appliquer(suivant);
}

// Appliqué dès l'import pour éviter un flash du mauvais thème.
initTheme();
