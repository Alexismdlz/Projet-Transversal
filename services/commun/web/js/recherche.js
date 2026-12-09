// Recherche d'adresse dans la barre du haut (API Geocoding v6 de Mapbox, limitée à la Métropole de Lyon).
// Le choix d'un résultat émet l'événement « adresse » { lng, lat, nom, detail } :
// la carte s'y centre, et l'app QG propose d'y déclarer un incident.
import { esc } from "./ui.js";

const API = "https://api.mapbox.com/search/geocode/v6/forward";
const LOUPE = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';

export function creerRecherche(conteneur) {
  const cfg = window.MAP_CONFIG;
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  conteneur.innerHTML = `
    <label class="champ-recherche">${LOUPE}
      <input type="search" placeholder="Rechercher une adresse" autocomplete="off" spellcheck="false"
        role="combobox" aria-expanded="false" aria-controls="resultats-adresse" aria-label="Rechercher une adresse" />
      <kbd>${mac ? "⌘" : "Ctrl"} K</kbd>
    </label>
    <ul class="resultats verre epais" id="resultats-adresse" role="listbox" hidden></ul>`;
  const champ = conteneur.querySelector("input");
  const liste = conteneur.querySelector(".resultats");
  let resultats = [];
  let actif = -1;
  let attente = null;
  let requete = null;

  const fermer = () => {
    liste.hidden = true;
    champ.setAttribute("aria-expanded", "false");
    actif = -1;
  };

  function afficher() {
    if (!resultats.length) {
      liste.innerHTML = `<li class="aucun">Aucune adresse trouvée dans la métropole</li>`;
    } else {
      liste.innerHTML = resultats.map((r, n) => `
        <li role="option" data-n="${n}" aria-selected="${n === actif}" class="${n === actif ? "actif" : ""}">
          <strong>${esc(r.nom)}</strong><small>${esc(r.detail)}</small></li>`).join("");
    }
    liste.hidden = false;
    champ.setAttribute("aria-expanded", "true");
  }

  async function chercher(texte) {
    requete?.abort();
    requete = new AbortController();
    const [[minLng, minLat], [maxLng, maxLat]] = cfg.bounds;
    const params = new URLSearchParams({
      q: texte, access_token: cfg.token, autocomplete: "true", language: "fr", country: "fr", limit: "6",
      proximity: cfg.center.join(","), bbox: [minLng, minLat, maxLng, maxLat].join(","),
    });
    try {
      const r = await fetch(`${API}?${params}`, { signal: requete.signal });
      const d = await r.json();
      resultats = (d.features || []).map((f) => ({
        nom: f.properties.name,
        detail: f.properties.place_formatted || f.properties.full_address || "",
        lng: f.properties.coordinates.longitude,
        lat: f.properties.coordinates.latitude,
      }));
      actif = resultats.length ? 0 : -1;
      afficher();
    } catch (e) {
      if (e.name !== "AbortError") console.warn("Recherche d'adresse impossible :", e);
    }
  }

  function choisir(n) {
    const r = resultats[n];
    if (!r) return;
    champ.value = r.nom;
    fermer();
    champ.blur();
    window.dispatchEvent(new CustomEvent("adresse", { detail: r }));
  }

  champ.addEventListener("input", () => {
    clearTimeout(attente);
    const texte = champ.value.trim();
    if (texte.length < 3) return fermer();
    attente = setTimeout(() => chercher(texte), 220);
  });
  champ.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!resultats.length) return;
      e.preventDefault();
      actif = (actif + (e.key === "ArrowDown" ? 1 : -1) + resultats.length) % resultats.length;
      afficher();
    } else if (e.key === "Enter") {
      e.preventDefault();
      choisir(actif);
    } else if (e.key === "Escape") {
      fermer();
      champ.blur();
    }
  });
  champ.addEventListener("focus", () => champ.value.trim().length >= 3 && resultats.length && afficher());
  liste.addEventListener("mousedown", (e) => {
    const li = e.target.closest("[data-n]");
    if (li) {
      e.preventDefault();
      choisir(+li.dataset.n);
    }
  });
  champ.addEventListener("blur", () => setTimeout(fermer, 120));
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      champ.focus();
      champ.select();
    }
  });
}
