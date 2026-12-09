// Petits utilitaires d'affichage partagés par les deux interfaces.

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const heure = (iso, secondes = false) =>
  iso ? new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", ...(secondes && { second: "2-digit" }) }) : "";

export function distanceKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Distance restante par la route (itinéraire à partir de l'étape courante), sinon à vol d'oiseau. */
export function resteKm(v, it, cible) {
  const pts = it?.coordinates;
  if (!pts || v.etape == null) return cible ? distanceKm(v, cible) : 0;
  let d = 0;
  let p = v;
  for (let k = v.etape; k < pts.length; k++) {
    const q = { lng: pts[k][0], lat: pts[k][1] };
    d += distanceKm(p, q);
    p = q;
  }
  return d;
}

export function toast(texte, type = "info") {
  let zone = document.getElementById("toasts");
  if (!zone) {
    zone = document.createElement("div");
    zone.id = "toasts";
    document.body.append(zone);
  }
  const t = document.createElement("div");
  t.className = `toast verre ${type}`;
  t.setAttribute("role", "status");
  t.textContent = texte;
  zone.append(t);
  setTimeout(() => {
    t.classList.add("sort");
    t.addEventListener("animationend", () => t.remove(), { once: true });
  }, 4000);
}

export const LIB_INCIDENT = {
  nouveau: "Nouveau",
  propose: "À valider",
  en_attente_moyen: "Sans moyen",
  engage: "Ordre envoyé",
  en_route: "En route",
  sur_place: "Sur place",
  eteint: "Éteint",
  clos: "Clos",
};

export const LIB_VEHICULE = {
  disponible: "Disponible",
  sollicite: "Sollicité",
  en_route: "En route",
  sur_place: "Sur place",
};

// Couleurs système macOS : lisibles en clair comme en sombre, sur fond de carte atténué.
export const COUL_GRAVITE = { 1: "#ffcc00", 2: "#ff9500", 3: "#ff6a2b", 4: "#ff3b30", 5: "#b0001e" };
export const COUL_VEHICULE = { disponible: "#34c759", sollicite: "#ff9500", en_route: "#007aff", sur_place: "#af52de" };
export const COUL_ETEINT = "#8e8e93";

/** Initiales pour l'avatar (« Opérateur QG » -> « OQ »). */
export const initiales = (nom) =>
  String(nom || "?").split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((m) => m[0].toUpperCase()).join("");
