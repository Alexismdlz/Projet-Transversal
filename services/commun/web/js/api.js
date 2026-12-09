// Client du service Décision : REST (/api/...) + flux temps réel SSE (/api/events).

export function creerApi(auth) {
  async function requete(methode, chemin, corps) {
    await auth.rafraichir();
    const r = await fetch(`/api${chemin}`, {
      method: methode,
      headers: {
        Authorization: `Bearer ${auth.token()}`,
        ...(corps && { "Content-Type": "application/json" }),
      },
      body: corps ? JSON.stringify(corps) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.erreur || `Erreur ${r.status} sur ${chemin}`);
    return data;
  }

  /** Ouvre le flux SSE ; se reconnecte avec un jeton frais en cas de coupure. */
  function flux(handlers, surStatut) {
    let es = null;
    let arret = false;
    const ouvrir = async () => {
      await auth.rafraichir();
      es = new EventSource(`/api/events?access_token=${encodeURIComponent(auth.token())}`);
      es.onopen = () => surStatut(true);
      es.onerror = () => {
        surStatut(false);
        es.close();
        if (!arret) setTimeout(ouvrir, 3000);
      };
      for (const [ev, fn] of Object.entries(handlers)) es.addEventListener(ev, (e) => fn(JSON.parse(e.data)));
    };
    ouvrir();
    return () => { arret = true; es?.close(); };
  }

  return {
    get: (chemin) => requete("GET", chemin),
    post: (chemin, corps = {}) => requete("POST", chemin, corps),
    flux,
  };
}
