// Carte Mapbox commune aux deux interfaces, limitée à la Métropole de Lyon.
//
// Rendu : style Mapbox Standard (bâtiments 3D, éclairage jour / nuit suivant le thème, fond atténué)
// et caméra inclinée. Avec un style « classique » (light-v11…), les bâtiments sont extrudés à la main.
//
// Véhicules : camion de pompier 3D (modèle glTF, scripts/generer-camion.py) dès que la vue est inclinée,
// silhouette orientée en vue 2D, disque de couleur pour le statut, itinéraire routier restant.
// Leurs positions arrivent une fois par seconde : elles sont rejouées à vitesse constante, avec un léger
// retard, le long du tracé routier (voir pisteur()), ce qui donne un déplacement continu.
//
// Performances : la carte ne redessine que si quelque chose bouge, inclinaison plafonnée,
// résolution limitée à 2x, sources mises à jour seulement si leurs données changent.
import { COUL_GRAVITE, COUL_VEHICULE, COUL_ETEINT } from "./ui.js";
import { themeCourant } from "./theme.js";

const VIDE = { type: "FeatureCollection", features: [] };
const VUE_3D = { pitch: 50, bearing: -17.6 };
const PITCH_3D = 8; // au-delà de cette inclinaison : modèle 3D ; en dessous (vue 2D) : silhouette
const PERIODE = 1000; // période des positions envoyées par Décision (ms)
const RETARD = PERIODE + 450; // marge pour la gigue du flux SSE (réseau, onglet en arrière-plan)
const EXTRAPOLATION = 400; // ms de prolongation le long de la route si un échantillon tarde encore // on affiche le passé proche : toujours deux positions encadrantes connues
const MODELE_CAMION = "/commun/modeles/camion-pompier.glb";
const CAP_MODELE = 180; // le glTF a son avant en +Z, que Mapbox oriente vers le sud : demi-tour

export const pt = (o, props) => ({ type: "Feature", geometry: { type: "Point", coordinates: [o.lng, o.lat] }, properties: props });
export const seg = (a, b, props) => ({
  type: "Feature",
  geometry: { type: "LineString", coordinates: [[a.lng, a.lat], [b.lng, b.lat]] },
  properties: props,
});

export const featIncident = (i) =>
  pt(i, { id: i.id, intensite: i.intensite, couleur: i.statut === "eteint" ? COUL_ETEINT : COUL_GRAVITE[i.gravite] });
export const featVehicule = (v, moi = false) =>
  pt(v, { id: v.id, moi, etape: v.etape ?? null, cap: v.cap || 0, rotation: [0, 0, (v.cap || 0) + CAP_MODELE],
    couleur: COUL_VEHICULE[v.statut] || COUL_ETEINT });

/**
 * Trajet restant d'un véhicule : son itinéraire routier à partir du dernier point franchi,
 * ou une ligne droite vers la cible si l'itinéraire n'est pas (encore) connu.
 */
export function featTrajet(v, it, cible, props) {
  if (it?.coordinates?.length > 1) {
    const depuis = Math.max(0, (v.etape ?? 1) - 1);
    const coords = it.coordinates.slice(depuis);
    if (coords.length > 1) return { type: "Feature", geometry: { type: "LineString", coordinates: coords }, properties: { ...props, vers: it.vers } };
  }
  return cible ? seg(v, cible, { ...props, vers: "incident" }) : null;
}
export const featCaserne = (c) => pt(c, { id: c.id, nom: c.nom });

const PALETTE = {
  clair: { texte: "#1d1d1f", halo: "rgba(255,255,255,0.9)", contour: "#ffffff", eclairage: "day", batiments: "#e6e6e8" },
  sombre: { texte: "#f5f5f7", halo: "rgba(20,20,20,0.85)", contour: "#1e1e1e", eclairage: "night", batiments: "#2c2c2e" },
};

const ICONES = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  moins: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  boussole: '<svg viewBox="0 0 24 24"><path d="M12 3 16 12H8z" fill="#ff3b30"/><path d="M12 21 8 12h8z" fill="currentColor" opacity=".45"/></svg>',
  trafic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="8" y="2.5" width="8" height="19" rx="2.5"/><circle cx="12" cy="7" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="17" r="1.4" fill="currentColor"/></svg>',
};

// Trafic : seuls les tronçons ralentis sont dessinés (façon Waze), le fluide reste invisible.
const COUL_TRAFIC = { dense: "#ff9500", sature: "#ff3b30", bloque: "#9b0a12" };

/** Commandes de carte : zoom, 2D / 3D, boussole, trafic. */
class Commandes {
  constructor({ basculerTrafic } = {}) {
    this.basculerTrafic = basculerTrafic;
  }
  onAdd(map) {
    const el = document.createElement("div");
    el.className = "mapboxgl-ctrl commandes";
    el.innerHTML = `
      <div class="groupe-verre verre">
        <button data-a="plus" aria-label="Zoomer">${ICONES.plus}</button>
        <button data-a="moins" aria-label="Dézoomer">${ICONES.moins}</button>
      </div>
      <div class="groupe-verre verre">
        <button data-a="3d" class="actif" aria-label="Basculer 2D / 3D" title="Vue 2D / 3D">3D</button>
        <button data-a="nord" aria-label="Réorienter vers le nord" title="Nord">${ICONES.boussole}</button>
      </div>
      <div class="groupe-verre verre">
        <button data-a="trafic" class="actif" aria-label="Afficher / masquer le trafic" aria-pressed="true" title="Trafic">${ICONES.trafic}</button>
      </div>`;
    const b3d = el.querySelector('[data-a="3d"]');
    const aiguille = el.querySelector('[data-a="nord"] svg');
    el.onclick = (e) => {
      const a = e.target.closest("button")?.dataset.a;
      if (a === "plus") map.zoomIn();
      if (a === "moins") map.zoomOut();
      if (a === "nord") map.easeTo({ bearing: 0, duration: 500 });
      if (a === "3d") map.easeTo({ ...(map.getPitch() > 5 ? { pitch: 0, bearing: 0 } : VUE_3D), duration: 800 });
      if (a === "trafic") {
        const b = e.target.closest("button");
        const actif = this.basculerTrafic?.();
        b.classList.toggle("actif", actif);
        b.setAttribute("aria-pressed", actif);
      }
    };
    // Mis à jour en fin de mouvement seulement : pas de travail DOM à chaque image.
    map.on("moveend", () => {
      aiguille.style.transform = `rotate(${-map.getBearing()}deg)`;
      const en3d = map.getPitch() > 5;
      b3d.classList.toggle("actif", en3d);
      b3d.textContent = en3d ? "3D" : "2D";
    });
    return el;
  }
  onRemove() {}
}

/**
 * @param conteneur élément qui accueille la carte
 * @param marges      fonction qui renvoie { top, left, right, bottom } : zone masquée par les panneaux flottants
 * @param itineraires fonction qui renvoie la Map vehiculeId -> itinéraire (pour suivre les routes entre deux positions)
 * @param trafic      fonction asynchrone qui renvoie l'état du trafic (GET /api/trafic)
 */
export function creerCarte(conteneur, { marges, itineraires = () => new Map(), trafic = null } = {}) {
  const cfg = window.MAP_CONFIG;
  const standard = /standard/.test(cfg.style || "");
  const theme = () => PALETTE[themeCourant()] || PALETTE.clair;
  mapboxgl.accessToken = cfg.token;

  const map = new mapboxgl.Map({
    container: conteneur,
    style: cfg.style,
    center: cfg.center,
    zoom: Math.max(cfg.zoom, 13.2),
    ...VUE_3D,
    minZoom: 9.5,
    maxPitch: 60,
    maxBounds: cfg.bounds,
    language: "fr",
    pixelRatio: Math.min(window.devicePixelRatio || 1, 2), // au-delà, coût GPU élevé pour un gain invisible
    ...(standard && { config: { basemap: configFond(theme()) } }),
  });
  window.sdmisCarte = map; // accès depuis la console du navigateur, pour le débogage
  let traficVisible = true;
  let sourceTrafic = "mapbox"; // « grandlyon » dès que l'API Métropole répond
  const visibiliteTrafic = () => {
    if (!map.getLayer("trafic-gl")) return;
    map.setLayoutProperty("trafic-gl", "visibility", traficVisible && sourceTrafic === "grandlyon" ? "visible" : "none");
    map.setLayoutProperty("trafic-mb", "visibility", traficVisible && sourceTrafic === "mapbox" ? "visible" : "none");
  };
  map.addControl(new Commandes({ basculerTrafic: () => { traficVisible = !traficVisible; visibiliteTrafic(); return traficVisible; } }), "top-right");
  map.addControl(new mapboxgl.ScaleControl({ unit: "metric" }), "bottom-right");

  const appliquerMarges = () => marges && map.setPadding(marges());
  let attente;
  window.addEventListener("resize", () => {
    clearTimeout(attente);
    attente = setTimeout(appliquerMarges, 150);
  });

  const pret = new Promise((ok) =>
    map.on("load", () => {
      appliquerMarges();
      if (!standard) ajouterBatiments(map, theme());
      map.addImage("camion", silhouetteCamion(), { pixelRatio: 2 });
      try {
        map.addModel("camion", MODELE_CAMION);
      } catch (e) {
        console.warn("Modèle 3D du camion non chargé :", e);
      }
      ajouterCouches(map, standard, theme());
      basculerModele();
      visibiliteTrafic();
      if (trafic) {
        const charger = async () => {
          try {
            const d = await trafic();
            sourceTrafic = d.source === "grandlyon" && d.features.length ? "grandlyon" : "mapbox";
            if (sourceTrafic === "grandlyon")
              map.getSource("trafic-gl").setData({ type: "FeatureCollection", features: d.features.filter((f) => COUL_TRAFIC[f.properties.niveau]) });
          } catch {
            sourceTrafic = "mapbox";
          }
          visibiliteTrafic();
        };
        charger();
        setInterval(charger, 60000);
      }
      ok();
    }));
  map.on("style.load", () => standard && appliquerFond(map, theme()));

  // Vue inclinée : camions en 3D à tous les zooms ; vue 2D : silhouettes à plat.
  let en3d = null;
  function basculerModele() {
    const v = map.getPitch() > PITCH_3D;
    if (v === en3d || !map.getLayer("vehicules-3d")) return;
    en3d = v;
    map.setLayoutProperty("vehicules-3d", "visibility", v ? "visible" : "none");
    map.setLayoutProperty("vehicules-icone", "visibility", v ? "none" : "visible");
  }
  map.on("pitch", basculerModele);

  window.addEventListener("theme", () => {
    const t = theme();
    if (standard) appliquerFond(map, t);
    else if (map.getLayer("batiments-3d")) map.setPaintProperty("batiments-3d", "fill-extrusion-color", t.batiments);
    for (const id of ["incidents-nom", "vehicules-nom"]) {
      if (!map.getLayer(id)) continue;
      map.setPaintProperty(id, "text-color", t.texte);
      map.setPaintProperty(id, "text-halo-color", t.halo);
    }
    if (map.getLayer("incidents")) map.setPaintProperty("incidents", "circle-stroke-color", t.contour);
    if (map.getLayer("trajets-bord")) map.setPaintProperty("trajets-bord", "line-color", t.contour);
  });

  // Ne renvoie à Mapbox que ce qui a changé (évite de retrianguler à chaque notification).
  const derniers = {};
  // Suivi GPS (app Terrain) : la caméra reste accrochée au camion affiché, orientée dans son sens de marche.
  const suivi = { id: null, actif: false, surChangement: null, dernier: null };
  const cameraSuivi = (f, anime = false) => {
    if (!f) return;
    const opts = { center: f.geometry.coordinates, bearing: f.properties.cap };
    if (anime) map.easeTo({ ...opts, pitch: Math.max(map.getPitch(), 55), zoom: Math.max(map.getZoom(), 16), duration: 900 });
    else map.jumpTo(opts);
  };
  const animation = pisteur((features) => {
    map.getSource("vehicules")?.setData({ type: "FeatureCollection", features });
    if (!suivi.id) return;
    suivi.dernier = features.find((f) => f.properties.id === suivi.id) || suivi.dernier;
    if (suivi.actif && !map.isEasing()) cameraSuivi(suivi.dernier);
  }, itineraires);
  // un geste de l'utilisateur (glisser, pivoter) suspend le suivi ; le zoom le conserve
  const geste = (e) => {
    if (!e.originalEvent || !suivi.actif) return;
    suivi.actif = false;
    suivi.surChangement?.(false);
  };
  map.on("dragstart", geste);
  map.on("rotatestart", geste);
  // adresse choisie dans la barre de recherche : repère et vol vers l'adresse
  const repere = new mapboxgl.Marker({ element: Object.assign(document.createElement("div"), { className: "repere-adresse" }), anchor: "bottom" });
  window.addEventListener("adresse", ({ detail: a }) => {
    repere.setLngLat([a.lng, a.lat]).addTo(map);
    map.flyTo({ center: [a.lng, a.lat], zoom: Math.max(map.getZoom(), 16.2), pitch: 55, duration: 1600, essential: true });
  });

  const maj = (source, features) => {
    features = features.filter(Boolean);
    const json = JSON.stringify(features);
    if (derniers[source] === json) return;
    derniers[source] = json;
    if (source === "vehicules") animation(features);
    else map.getSource(source)?.setData({ type: "FeatureCollection", features });
  };
  const surClic = (couche, fn) => {
    map.on("click", couche, (e) => fn(e.features[0].properties, e));
    map.on("mouseenter", couche, () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", couche, () => (map.getCanvas().style.cursor = ""));
  };
  /**
   * Active (id) ou coupe (null) le suivi GPS d'un véhicule ; surChangement(actif) prévient l'interface.
   * v (position connue { lng, lat, cap }) sert tant que le camion n'a pas encore été dessiné.
   */
  function suivre(id, surChangement, v) {
    if (surChangement) suivi.surChangement = surChangement;
    if (id && id !== suivi.id) suivi.dernier = null;
    suivi.id = id || suivi.id;
    suivi.actif = !!id;
    if (suivi.actif) cameraSuivi(suivi.dernier || (v && { geometry: { coordinates: [v.lng, v.lat] }, properties: { cap: v.cap || 0 } }), true);
    suivi.surChangement?.(suivi.actif);
  }

  return { map, pret, maj, surClic, appliquerMarges, suivre, retirerRepere: () => repere.remove() };
}

// ---------------------------------------------------------------- fond de carte
const configFond = (t) => ({
  lightPreset: t.eclairage,
  theme: "faded", // fond atténué : les couleurs métier ressortent
  showPointOfInterestLabels: false,
  showTransitLabels: false,
  show3dObjects: true,
});

function appliquerFond(map, t) {
  for (const [cle, val] of Object.entries(configFond(t))) {
    try {
      map.setConfigProperty("basemap", cle, val);
    } catch { /* propriété absente de cette version du style */ }
  }
}

function ajouterBatiments(map, t) {
  if (!map.getSource("composite")) return;
  const premierLibelle = map.getStyle().layers.find((l) => l.type === "symbol" && l.layout?.["text-field"])?.id;
  map.addLayer({
    id: "batiments-3d", source: "composite", "source-layer": "building", type: "fill-extrusion", minzoom: 14,
    filter: ["==", ["get", "extrude"], "true"],
    paint: {
      "fill-extrusion-color": t.batiments,
      "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 14, 0, 15, ["get", "height"]],
      "fill-extrusion-base": ["get", "min_height"],
      "fill-extrusion-opacity": 0.9,
    },
  }, premierLibelle);
}

// ---------------------------------------------------------------- couches métier
function ajouterCouches(map, standard, t) {
  for (const s of ["casernes", "missions", "incidents", "vehicules"]) map.addSource(s, { type: "geojson", data: VIDE });
  // emissive : garde les couleurs métier telles quelles quand l'éclairage de nuit assombrit la carte
  const pleine = (prefixe) => ({ [`${prefixe}-emissive-strength`]: 1 });
  const texte = { "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"], "text-size": 11 };
  const halo = { "text-halo-color": t.halo, "text-halo-width": 1.5, ...pleine("text") };

  const ajouter = (couche) => {
    const c = standard ? { ...couche, slot: "top" } : couche;
    try {
      map.addLayer(c);
    } catch { /* vérifié juste après */ }
    if (!map.getLayer(c.id)) {
      // moteur sans les propriétés « emissive » : on réessaie sans
      const paint = Object.fromEntries(Object.entries(c.paint || {}).filter(([k]) => !k.includes("emissive")));
      map.addLayer({ ...c, paint });
    }
  };

  // trafic : Grand Lyon (GeoJSON servi par Décision) ou, à défaut, tuiles trafic temps réel de Mapbox
  map.addSource("trafic-gl", { type: "geojson", data: VIDE });
  map.addSource("trafic-mb", { type: "vector", url: "mapbox://mapbox.mapbox-traffic-v1" });
  const largeurTrafic = ["interpolate", ["linear"], ["zoom"], 10, 1.5, 14, 4, 17, 8];
  ajouter({ id: "trafic-gl", type: "line", source: "trafic-gl", layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": ["match", ["get", "niveau"], "dense", COUL_TRAFIC.dense, "sature", COUL_TRAFIC.sature, COUL_TRAFIC.bloque],
      "line-width": largeurTrafic, "line-opacity": 0.8, ...pleine("line") } });
  ajouter({ id: "trafic-mb", type: "line", source: "trafic-mb", "source-layer": "traffic", minzoom: 10,
    filter: ["in", ["get", "congestion"], ["literal", ["moderate", "heavy", "severe"]]],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": ["match", ["get", "congestion"], "moderate", COUL_TRAFIC.dense, "heavy", COUL_TRAFIC.sature, COUL_TRAFIC.bloque],
      "line-width": largeurTrafic, "line-opacity": 0.75,
      // décalage vers la droite : les deux sens de circulation restent lisibles
      "line-offset": ["interpolate", ["linear"], ["zoom"], 12, 1, 17, 5], ...pleine("line") } });

  ajouter({ id: "casernes", type: "circle", source: "casernes",
    paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 3, 15, 6], "circle-color": "#ffffff",
      "circle-stroke-color": "#ff3b30", "circle-stroke-width": 2, "circle-pitch-alignment": "map", ...pleine("circle") } });
  ajouter({ id: "casernes-nom", type: "symbol", source: "casernes", minzoom: 13,
    layout: { ...texte, "text-field": ["get", "nom"], "text-offset": [0, 1], "text-anchor": "top" },
    paint: { "text-color": "#d70015", ...halo } });

  // trajets : liseré clair + trait de la couleur du statut ; retour en caserne en pointillés fins
  const retour = ["==", ["get", "vers"], "caserne"];
  ajouter({ id: "trajets-bord", type: "line", source: "missions", layout: { "line-cap": "round", "line-join": "round" },
    filter: ["!", retour],
    paint: { "line-color": t.contour, "line-width": ["interpolate", ["linear"], ["zoom"], 11, 4, 16, 9], "line-opacity": 0.9, ...pleine("line") } });
  ajouter({ id: "trajets", type: "line", source: "missions", layout: { "line-cap": "round", "line-join": "round" },
    filter: ["!", retour],
    paint: { "line-color": ["get", "couleur"], "line-width": ["interpolate", ["linear"], ["zoom"], 11, 2.5, 16, 5.5], ...pleine("line") } });
  ajouter({ id: "trajets-retour", type: "line", source: "missions", layout: { "line-cap": "round", "line-join": "round" },
    filter: retour,
    paint: { "line-color": ["get", "couleur"], "line-width": 2, "line-opacity": 0.6, "line-dasharray": [1, 2], ...pleine("line") } });

  ajouter({ id: "incidents-zone", type: "circle", source: "incidents",
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["get", "intensite"], 0, 12, 100, 30],
      "circle-color": ["get", "couleur"], "circle-opacity": 0.16, "circle-pitch-alignment": "map", ...pleine("circle"),
    } });
  ajouter({ id: "incidents", type: "circle", source: "incidents",
    paint: { "circle-radius": 7, "circle-color": ["get", "couleur"], "circle-stroke-color": t.contour, "circle-stroke-width": 2,
      "circle-pitch-alignment": "map", ...pleine("circle") } });
  ajouter({ id: "incidents-nom", type: "symbol", source: "incidents", minzoom: 12,
    layout: { ...texte, "text-field": ["get", "id"], "text-offset": [0, -1.4], "text-anchor": "bottom" },
    paint: { "text-color": t.texte, ...halo } });

  // disque de statut posé au sol sous le camion (sert aussi de cible au clic)
  ajouter({ id: "vehicules", type: "circle", source: "vehicules",
    paint: {
      "circle-radius": ["interpolate", ["exponential", 1.6], ["zoom"], 10, ["case", ["get", "moi"], 13, 10], 15, ["case", ["get", "moi"], 20, 16], 18, ["case", ["get", "moi"], 52, 40]],
      "circle-color": ["get", "couleur"], "circle-opacity": 0.22,
      "circle-stroke-color": ["get", "couleur"], "circle-stroke-width": ["case", ["get", "moi"], 2.5, 1.5],
      "circle-pitch-alignment": "map", ...pleine("circle"),
    } });
  // vue 2D : silhouette vue de dessus, orientée selon le cap
  ajouter({ id: "vehicules-icone", type: "symbol", source: "vehicules",
    layout: {
      "icon-image": "camion", "icon-rotate": ["get", "cap"], "icon-rotation-alignment": "map", "icon-pitch-alignment": "map",
      "icon-size": ["interpolate", ["linear"], ["zoom"], 10, ["case", ["get", "moi"], 0.65, 0.5], 15, ["case", ["get", "moi"], 1.15, 0.95], 18, ["case", ["get", "moi"], 2, 1.7]],
      "icon-allow-overlap": true, "icon-ignore-placement": true,
    },
    paint: { ...pleine("icon") } });
  // vue inclinée : modèle 3D. Taille réelle (≈ 8,6 m) à partir du zoom 17,5 ; en dessous, l'échelle double
  // à chaque niveau de dézoom, pour garder une taille à l'écran constante (≈ 40 px), puis tend vers la taille réelle aux zooms maximaux au lieu de disparaître.
  ajouter({ id: "vehicules-3d", type: "model", source: "vehicules",
    layout: { "model-id": "camion" },
    paint: {
      "model-scale": ["interpolate", ["exponential", 0.5], ["zoom"], 10, ["literal", [520, 520, 520]], 18, ["literal", [2.03, 2.03, 2.03]], 19.5, ["literal", [1.2, 1.2, 1.2]]],
      "model-rotation": ["array", "number", 3, ["get", "rotation"]],
      "model-type": "common-3d",
      "model-cast-shadows": false, // les ombres de modèles coûtent une passe de rendu
      ...pleine("model"),
    } });
  ajouter({ id: "vehicules-nom", type: "symbol", source: "vehicules", minzoom: 13,
    layout: { ...texte, "text-size": 10, "text-field": ["get", "id"], "text-offset": [0, 1.8], "text-anchor": "top" },
    paint: { "text-color": t.texte, ...halo } });
}

// ---------------------------------------------------------------- véhicules : icône et animation
/** Silhouette de camion de pompier vue de dessus, avant vers le haut (dessinée une fois, en 2x). */
function silhouetteCamion() {
  const l = 26, h = 56; // px à l'échelle 2x
  const c = document.createElement("canvas");
  c.width = l + 8;
  c.height = h + 8;
  const g = c.getContext("2d");
  const arrondi = (x, y, w, hh, r) => { g.beginPath(); g.roundRect(x, y, w, hh, r); };
  g.translate(4, 4);
  g.shadowColor = "rgba(0,0,0,0.35)";
  g.shadowBlur = 4;
  g.shadowOffsetY = 1;
  g.fillStyle = "#d0141c";
  arrondi(0, 0, l, h, 5); g.fill();                  // caisse + cabine
  g.shadowColor = "transparent";
  g.fillStyle = "#1b2633";
  arrondi(3, 3, l - 6, 7, 2); g.fill();              // pare-brise
  g.fillStyle = "#f4f4f2";
  g.fillRect(3, 12, l - 6, 4);                        // toit de cabine
  g.fillStyle = "#a9aeb6";
  g.fillRect(7, 19, 2.5, h - 22);                     // échelle
  g.fillRect(l - 9.5, 19, 2.5, h - 22);
  for (let y = 21; y < h - 3; y += 4.5) g.fillRect(9.5, y, l - 19, 1.2);
  g.fillStyle = "#1f6fff";
  g.fillRect(6, 10, l - 12, 2);                       // gyrophare
  g.strokeStyle = "rgba(255,255,255,0.9)";
  g.lineWidth = 1.5;
  arrondi(0, 0, l, h, 5); g.stroke();
  return g.getImageData(0, 0, c.width, c.height);
}

/**
 * Rejoue les positions des véhicules de façon continue.
 *
 * Décision envoie une position par seconde, avec une gigue réseau. On garde les dernières positions reçues
 * (horodatées à réception) et on affiche l'état à « maintenant − RETARD » : il y a donc toujours deux
 * positions qui encadrent l'instant affiché, et la vitesse est constante entre elles (pas de pas à pas).
 * Quand les deux positions sont sur le même itinéraire, on avance le long du tracé routier
 * (et non en ligne droite), et le cap suit la direction de la route.
 * La boucle d'animation s'arrête dès que plus rien ne bouge.
 */
function pisteur(dessiner, itineraires) {
  const pistes = new Map(); // id -> { ech: [{ t, lng, lat, it, d }], props, cap }
  const cumuls = new WeakMap(); // itinéraire -> distances cumulées (m)
  let boucle = null;
  let precedent = 0;

  const metres = (a, b) => {
    const kx = 111320 * Math.cos((a[1] * Math.PI) / 180);
    return Math.hypot((b[0] - a[0]) * kx, (b[1] - a[1]) * 110540);
  };
  const capDe = (a, b) => {
    const kx = Math.cos((a[1] * Math.PI) / 180);
    return ((Math.atan2((b[0] - a[0]) * kx, b[1] - a[1]) * 180) / Math.PI + 360) % 360;
  };
  const ecartAngle = (a, b) => ((b - a + 540) % 360) - 180;

  function cumul(it) {
    let c = cumuls.get(it);
    if (!c) {
      const p = it.coordinates;
      c = [0];
      for (let k = 1; k < p.length; k++) c.push(c[k - 1] + metres(p[k - 1], p[k]));
      cumuls.set(it, c);
    }
    return c;
  }
  /** Abscisse (m) d'une position sur l'itinéraire : elle est entre les points etape-1 et etape. */
  function abscisse(it, etape, pos) {
    if (!it || etape == null || etape < 1 || etape > it.coordinates.length) return null;
    return cumul(it)[etape - 1] + metres(it.coordinates[etape - 1], pos);
  }
  /** Point et cap à l'abscisse d (m) de l'itinéraire. */
  function pointA(it, d) {
    const p = it.coordinates;
    const c = cumul(it);
    let bas = 0;
    let haut = c.length - 1;
    while (haut - bas > 1) {
      const m = (bas + haut) >> 1;
      if (c[m] <= d) bas = m;
      else haut = m;
    }
    const lg = c[haut] - c[bas] || 1;
    const k = Math.min(1, Math.max(0, (d - c[bas]) / lg));
    return {
      pos: [p[bas][0] + (p[haut][0] - p[bas][0]) * k, p[bas][1] + (p[haut][1] - p[bas][1]) * k],
      cap: c[haut] - c[bas] > 0.5 ? capDe(p[bas], p[haut]) : null,
    };
  }

  function etat(piste, tr) {
    const e = piste.ech;
    const der = e[e.length - 1];
    if (tr >= der.t || e.length === 1) {
      // échantillon en retard : on prolonge brièvement à la dernière vitesse connue, le long de la route
      const avt = e[e.length - 2];
      if (avt && avt.it && avt.it === der.it && der.d > avt.d && tr - der.t < EXTRAPOLATION) {
        const d = Math.min(der.d + ((der.d - avt.d) * (tr - der.t)) / (der.t - avt.t), cumul(der.it).at(-1));
        const r = pointA(der.it, d);
        return { pos: r.pos, cap: r.cap ?? piste.props.cap, fini: false };
      }
      if (avt && avt.it && avt.it === der.it && der.d > avt.d) {
        const r = pointA(der.it, Math.min(der.d + ((der.d - avt.d) * EXTRAPOLATION) / (der.t - avt.t), cumul(der.it).at(-1)));
        return { pos: r.pos, cap: r.cap ?? piste.props.cap, fini: true };
      }
      return { pos: [der.lng, der.lat], cap: piste.props.cap, fini: true };
    }
    let n = e.length - 2;
    while (n > 0 && e[n].t > tr) n--;
    const a = e[n];
    const b = e[n + 1];
    const k = Math.min(1, Math.max(0, (tr - a.t) / (b.t - a.t)));
    if (a.it && a.it === b.it && a.d != null && b.d != null && b.d >= a.d) {
      const r = pointA(a.it, a.d + (b.d - a.d) * k);
      return { pos: r.pos, cap: r.cap ?? piste.props.cap, fini: false };
    }
    return { pos: [a.lng + (b.lng - a.lng) * k, a.lat + (b.lat - a.lat) * k], cap: piste.props.cap, fini: false };
  }

  function image(maintenant) {
    const dt = Math.min(100, maintenant - (precedent || maintenant));
    precedent = maintenant;
    const tr = maintenant - RETARD;
    let enCours = false;
    const features = [];
    for (const [id, piste] of pistes) {
      const r = etat(piste, tr);
      // cap lissé : le camion tourne en ~0,2 s au lieu de pivoter d'un coup aux virages
      const ecart = ecartAngle(piste.cap, r.cap);
      piste.cap = Math.abs(ecart) < 0.5 ? r.cap : (piste.cap + ecart * Math.min(1, dt / 120) + 360) % 360;
      if (!r.fini || Math.abs(ecart) >= 0.5) enCours = true;
      features.push({
        type: "Feature", geometry: { type: "Point", coordinates: r.pos },
        properties: { ...piste.props, id, cap: piste.cap, rotation: [0, 0, piste.cap + CAP_MODELE] },
      });
    }
    dessiner(features);
    return enCours;
  }

  const pas = (t) => {
    boucle = image(t) ? requestAnimationFrame(pas) : null;
    if (!boucle) precedent = 0;
  };

  return (features) => {
    const maintenant = performance.now();
    const its = itineraires();
    const vus = new Set();
    for (const f of features) {
      const id = f.properties.id;
      vus.add(id);
      const [lng, lat] = f.geometry.coordinates;
      let piste = pistes.get(id);
      const it = its.get(id) || null;
      const ech = { t: maintenant, lng, lat, it, d: abscisse(it, f.properties.etape, [lng, lat]) };
      if (!piste) {
        // première position : affichée tout de suite, sans attendre le retard
        pistes.set(id, { ech: [{ ...ech, t: maintenant - RETARD }], props: f.properties, cap: f.properties.cap });
        continue;
      }
      piste.props = f.properties;
      const der = piste.ech[piste.ech.length - 1];
      if (der.lng === lng && der.lat === lat) continue;
      if (metres([der.lng, der.lat], [lng, lat]) > 1500) {
        piste.ech = [{ ...ech, t: maintenant - RETARD }]; // saut (repositionnement) : pas d'animation
        continue;
      }
      // reprise après un arrêt : le mouvement doit durer une période, pas tout le temps de l'arrêt
      if (maintenant - der.t > PERIODE * 1.6) piste.ech.push({ ...der, t: maintenant - PERIODE });
      piste.ech.push(ech);
      if (piste.ech.length > 4) piste.ech.splice(0, piste.ech.length - 4);
    }
    for (const id of pistes.keys()) if (!vus.has(id)) pistes.delete(id);

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const p of pistes.values()) p.ech = [p.ech[p.ech.length - 1]];
    }
    if (!boucle) boucle = requestAnimationFrame(pas);
  };
}
