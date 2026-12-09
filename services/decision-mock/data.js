"use strict";
// Référentiel de démonstration : casernes et véhicules de la Métropole de Lyon.
// Positions APPROXIMATIVES, données fictives. En production elles viennent de la BDD.

// Zone acceptée pour déclarer un incident (≈ Métropole de Lyon)
const ZONE = { minLng: 4.68, maxLng: 5.07, minLat: 45.62, maxLat: 45.92 };
// Zone où la simulation génère des incidents (centre de l'agglomération)
const ZONE_SIMULATION = { minLng: 4.77, maxLng: 4.95, minLat: 45.70, maxLat: 45.81 };

const CASERNES = [
  { id: "CONF", nom: "Lyon Confluence",     lng: 4.8180, lat: 45.7405 },
  { id: "CORN", nom: "Lyon Corneille",      lng: 4.8466, lat: 45.7640 },
  { id: "CROI", nom: "Lyon Croix-Rousse",   lng: 4.8310, lat: 45.7790 },
  { id: "GERL", nom: "Lyon Gerland",        lng: 4.8320, lat: 45.7300 },
  { id: "DUCH", nom: "Lyon Duchère",        lng: 4.7960, lat: 45.7870 },
  { id: "VILL", nom: "Villeurbanne Cusset", lng: 4.9010, lat: 45.7650 },
  { id: "VENI", nom: "Vénissieux",          lng: 4.8860, lat: 45.7000 },
  { id: "BRON", nom: "Bron",                lng: 4.9100, lat: 45.7380 },
  { id: "CALU", nom: "Caluire",             lng: 4.8480, lat: 45.7980 },
];

// VSAV : secours à personne · FPT : fourgon incendie · EPA : grande échelle
const VEHICULES = [
  ["CONF", ["VSAV", "FPT"]],
  ["CORN", ["VSAV", "FPT", "EPA"]],
  ["CROI", ["VSAV", "FPT"]],
  ["GERL", ["VSAV", "FPT"]],
  ["DUCH", ["VSAV"]],
  ["VILL", ["VSAV", "FPT", "EPA"]],
  ["VENI", ["VSAV", "FPT"]],
  ["BRON", ["VSAV"]],
  ["CALU", ["VSAV", "FPT"]],
].flatMap(([caserneId, types]) => types.map((type) => ({ id: `${type}-${caserneId}`, type, caserneId })));

// Types d'incidents : véhicules compatibles (par ordre de préférence) et poids de tirage en simulation
const TYPES = {
  secours_personne:  { libelle: "Secours à personne",   vehicules: ["VSAV"],        poids: 5 },
  incendie:          { libelle: "Incendie",             vehicules: ["FPT"],         poids: 3 },
  accident_route:    { libelle: "Accident de la route", vehicules: ["VSAV", "FPT"], poids: 2 },
  incendie_immeuble: { libelle: "Feu d'immeuble",       vehicules: ["EPA", "FPT"],  poids: 1 },
  fuite_gaz:         { libelle: "Fuite de gaz",         vehicules: ["FPT"],         poids: 1 },
};

module.exports = { ZONE, ZONE_SIMULATION, CASERNES, VEHICULES, TYPES };
