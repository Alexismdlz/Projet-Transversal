// App Terrain (tablettes des camions) — accès réservé par Keycloak au rôle equipe_terrain (client sdmis-terrain).
import { lancerApp } from "../commun/js/app.js";
import { demarrerTerrain } from "./terrain.js";

lancerApp({
  role: "equipe_terrain",
  titre: "Terrain",
  autre: { role: "operateur_qg", app: "qg", nom: "QG" },
  demarrer: demarrerTerrain,
});
