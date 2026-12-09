// État local alimenté par le flux SSE. Les vues s'abonnent et sont
// redessinées au plus une fois par frame.

export function creerEtat() {
  const etat = { incidents: new Map(), vehicules: new Map(), itineraires: new Map(), casernes: [], types: {}, journal: [] };
  const abonnes = new Set();
  let planifie = false;

  const notifier = () => {
    if (planifie) return;
    planifie = true;
    requestAnimationFrame(() => {
      planifie = false;
      abonnes.forEach((f) => f());
    });
  };

  const handlers = {
    snapshot: (d) => {
      etat.incidents = new Map(d.incidents.map((i) => [i.id, i]));
      etat.vehicules = new Map(d.vehicules.map((v) => [v.id, v]));
      etat.itineraires = new Map((d.itineraires || []).map((it) => [it.vehiculeId, it]));
      etat.casernes = d.casernes;
      etat.types = d.types;
      etat.journal = d.journal || [];
      notifier();
    },
    incident: (i) => { etat.incidents.set(i.id, i); notifier(); },
    incident_supprime: ({ id }) => { etat.incidents.delete(id); notifier(); },
    vehicule: (v) => { etat.vehicules.set(v.id, v); notifier(); },
    vehicules: (liste) => { liste.forEach((v) => etat.vehicules.set(v.id, v)); notifier(); },
    itineraire: (it) => {
      if (it.coordinates) etat.itineraires.set(it.vehiculeId, it);
      else etat.itineraires.delete(it.vehiculeId);
      notifier();
    },
    journal: (e) => {
      etat.journal.unshift(e);
      if (etat.journal.length > 200) etat.journal.length = 200;
      notifier();
    },
  };

  return { etat, handlers, abonner: (f) => abonnes.add(f) };
}
