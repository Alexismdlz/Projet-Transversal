// Carte Mapbox commune aux deux interfaces, limitée à la Métropole de Lyon.
import { COUL_GRAVITE, COUL_VEHICULE } from "./ui.js";

const VIDE = { type: "FeatureCollection", features: [] };

export const pt = (o, props) => ({ type: "Feature", geometry: { type: "Point", coordinates: [o.lng, o.lat] }, properties: props });
export const seg = (a, b, props) => ({
  type: "Feature",
  geometry: { type: "LineString", coordinates: [[a.lng, a.lat], [b.lng, b.lat]] },
  properties: props,
});

export const featIncident = (i) =>
  pt(i, { id: i.id, intensite: i.intensite, couleur: i.statut === "eteint" ? "#6b7280" : COUL_GRAVITE[i.gravite] });
export const featVehicule = (v, moi = false) => pt(v, { id: v.id, moi, couleur: COUL_VEHICULE[v.statut] || "#6b7280" });
export const featCaserne = (c) => pt(c, { id: c.id, nom: c.nom });

export function creerCarte(conteneur) {
  const cfg = window.MAP_CONFIG;
  mapboxgl.accessToken = cfg.token;
  const map = new mapboxgl.Map({
    container: conteneur,
    style: cfg.style,
    center: cfg.center,
    zoom: cfg.zoom,
    minZoom: 9.5,
    maxBounds: cfg.bounds,
  });
  map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
  map.addControl(new mapboxgl.ScaleControl({ unit: "metric" }), "bottom-right");

  const pret = new Promise((ok) => map.on("load", () => { ajouterCouches(map); ok(); }));
  const maj = (source, features) => map.getSource(source)?.setData({ type: "FeatureCollection", features });
  const surClic = (couche, fn) => {
    map.on("click", couche, (e) => fn(e.features[0].properties, e));
    map.on("mouseenter", couche, () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", couche, () => (map.getCanvas().style.cursor = ""));
  };
  return { map, pret, maj, surClic };
}

function ajouterCouches(map) {
  for (const s of ["casernes", "missions", "incidents", "vehicules"]) map.addSource(s, { type: "geojson", data: VIDE });
  const halo = { "text-halo-color": "#ffffff", "text-halo-width": 1.5 };

  map.addLayer({ id: "casernes", type: "circle", source: "casernes",
    paint: { "circle-radius": 5, "circle-color": "#ffffff", "circle-stroke-color": "#b91c1c", "circle-stroke-width": 2 } });
  map.addLayer({ id: "casernes-nom", type: "symbol", source: "casernes", minzoom: 12,
    layout: { "text-field": ["get", "nom"], "text-size": 11, "text-offset": [0, 1.1], "text-anchor": "top" },
    paint: { "text-color": "#7f1d1d", ...halo } });

  map.addLayer({ id: "missions", type: "line", source: "missions",
    paint: { "line-color": ["get", "couleur"], "line-width": 2.5, "line-dasharray": [2, 1.5], "line-opacity": 0.85 } });

  map.addLayer({ id: "incidents-halo", type: "circle", source: "incidents",
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["get", "intensite"], 0, 10, 100, 34],
      "circle-color": ["get", "couleur"], "circle-opacity": 0.2,
    } });
  map.addLayer({ id: "incidents", type: "circle", source: "incidents",
    paint: { "circle-radius": 8, "circle-color": ["get", "couleur"], "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 } });
  map.addLayer({ id: "incidents-nom", type: "symbol", source: "incidents", minzoom: 11.5,
    layout: { "text-field": ["get", "id"], "text-size": 11, "text-offset": [0, -1.5], "text-anchor": "bottom" },
    paint: { "text-color": "#111827", ...halo } });

  map.addLayer({ id: "vehicules", type: "circle", source: "vehicules",
    paint: {
      "circle-radius": ["case", ["get", "moi"], 10, 6],
      "circle-color": ["get", "couleur"], "circle-stroke-color": "#111827", "circle-stroke-width": 1.5,
    } });
  map.addLayer({ id: "vehicules-nom", type: "symbol", source: "vehicules", minzoom: 12.5,
    layout: { "text-field": ["get", "id"], "text-size": 10, "text-offset": [0, 1.2], "text-anchor": "top" },
    paint: { "text-color": "#1f2937", ...halo } });
}
