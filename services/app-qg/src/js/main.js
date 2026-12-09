// App QG / Hotline — accès réservé par Keycloak au rôle operateur_qg (client sdmis-qg).
import { lancerApp } from "../commun/js/app.js";
import { demarrerQG } from "./qg.js";

lancerApp({
  role: "operateur_qg",
  titre: "Supervision QG — Hotline",
  autre: { role: "equipe_terrain", app: "terrain", nom: "Terrain" },
  demarrer: demarrerQG,
});
