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

export function toast(texte, type = "info") {
  let zone = document.getElementById("toasts");
  if (!zone) {
    zone = document.createElement("div");
    zone.id = "toasts";
    document.body.append(zone);
  }
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.textContent = texte;
  zone.append(t);
  setTimeout(() => t.remove(), 4000);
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

export const COUL_GRAVITE = { 1: "#ca8a04", 2: "#ea580c", 3: "#dc2626", 4: "#b91c1c", 5: "#7f1d1d" };
export const COUL_VEHICULE = { disponible: "#16a34a", sollicite: "#d97706", en_route: "#2563eb", sur_place: "#7c3aed" };
