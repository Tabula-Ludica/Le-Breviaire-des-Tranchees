/* =====================================================================
   BESTIAIRE INTERACTIF (chapitre VII)
   Données : assets/bestiaire/bestiaire.json (une entrée par ennemi).
   Images : champ "image" de l'entrée, sinon assets/bestiaire/<id>.webp,
   puis .jpg, puis .png. Sans image, un fond par défaut s'affiche.
   Format conseillé : paysage, 1600 × 900 environ, sujet un peu à droite.
   ===================================================================== */
(function () {
  const DOSSIER = "assets/bestiaire/";
  const FORMATS = ["webp", "jpg", "png"];
  let donnees = null;
  const imagesConnues = {};   // id → url trouvée, ou null si aucune

  const esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const EMBLEME = { damnes: "⛧", fideles: "✝" };

  function chargerDonnees() {
    if (!donnees) donnees = fetch(DOSSIER + "bestiaire.json", { cache: "no-cache" }).then(r => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
    return donnees;
  }

  // Cherche l'image d'un ennemi (une seule fois par session) et la passe à `poser`.
  function trouverImage(e, poser) {
    if (e.id in imagesConnues) { if (imagesConnues[e.id]) poser(imagesConnues[e.id]); return; }
    const essais = e.image ? [e.image] : FORMATS.map(f => `${DOSSIER}${e.id}.${f}`);
    const essayer = i => {
      if (i >= essais.length) { imagesConnues[e.id] = null; return; }
      const img = new Image();
      img.onload = () => { imagesConnues[e.id] = essais[i]; poser(essais[i]); };
      img.onerror = () => essayer(i + 1);
      img.src = essais[i];
    };
    essayer(0);
  }

  function fond(el, e) {
    el.classList.add("sans-image");
    trouverImage(e, url => {
      el.style.backgroundImage = `url("${url}")`;
      el.classList.remove("sans-image");
    });
  }

  /* ---------- la liste en bandeaux ---------- */
  function construireListe(conteneur, tout) {
    const camp = conteneur.dataset.liste;
    const ennemis = tout.ennemis.filter(e => e.camp === camp);
    conteneur.innerHTML = "";
    conteneur.classList.add("camp-" + camp);
    const factions = [...new Set(ennemis.map(e => e.faction))];
    for (const f of factions) {
      const h = document.createElement("h3");
      h.textContent = f;
      conteneur.appendChild(h);
      const ul = document.createElement("ul");
      ul.className = "bandeaux";
      for (const e of ennemis.filter(x => x.faction === f)) {
        const li = document.createElement("li");
        li.innerHTML = `
          <button type="button" class="bandeau" data-id="${e.id}">
            <span class="bandeau-image"><span class="embleme">${EMBLEME[camp]}</span></span>
            <span class="bandeau-texte">
              <span class="bandeau-role">${esc(e.role)}</span>
              <span class="bandeau-nom">${esc(e.nom)}</span>
              <span class="bandeau-traits">${esc(e.traits.join(" · ") || "Sans trait")}</span>
            </span>
            <span class="bandeau-stats">
              <span><b>${e.menace}</b>Menace</span>
              <span><b>${e.blessures}</b>Blessures</span>
              <span><b>${e.protection}</b>Prot.</span>
              <span><b>${e.deplacement} m</b>Dépl.</span>
            </span>
          </button>`;
        fond(li.querySelector(".bandeau-image"), e);
        li.querySelector("button").addEventListener("click", () => ouvrir(e.id));
        ul.appendChild(li);
      }
      conteneur.appendChild(ul);
    }
  }

  /* ---------- la fenêtre ---------- */
  let fenetre = null, courant = null, dernierFocus = null;

  function creerFenetre() {
    fenetre = document.createElement("div");
    fenetre.className = "fiche-ennemi";
    fenetre.setAttribute("role", "dialog");
    fenetre.setAttribute("aria-modal", "true");
    fenetre.hidden = true;
    fenetre.addEventListener("click", ev => { if (ev.target === fenetre) fermer(); });
    document.addEventListener("keydown", ev => {
      if (fenetre.hidden) return;
      if (ev.key === "Escape") fermer();
      if (ev.key === "ArrowRight") voisin(1);
      if (ev.key === "ArrowLeft") voisin(-1);
    });
    document.body.appendChild(fenetre);
  }

  function voisin(sens) {
    donnees.then(tout => {
      const l = tout.ennemis.filter(e => e.camp === courant.camp);
      const i = l.findIndex(e => e.id === courant.id);
      ouvrir(l[(i + sens + l.length) % l.length].id);
    });
  }

  function ouvrir(id) {
    chargerDonnees().then(tout => {
      const e = tout.ennemis.find(x => x.id === id);
      if (!e) return;
      if (!fenetre) creerFenetre();
      if (fenetre.hidden) dernierFocus = document.activeElement;
      courant = e;
      const memeFaction = tout.ennemis.filter(x => x.faction === e.faction && x.id !== e.id);
      const titreMots = esc(e.nom).split(" ");

      fenetre.className = "fiche-ennemi camp-" + e.camp;
      fenetre.innerHTML = `
        <div class="fiche-cadre">
          <div class="fiche-fond"></div>
          <div class="fiche-voile"></div>
          <button type="button" class="fiche-fermer" aria-label="Fermer">✕</button>
          <div class="fiche-gauche">
            <div class="fiche-surtitre">${e.camp === "damnes" ? "⛧ Damnés" : "✝ Fidèles"} · ${esc(e.faction)}</div>
            <h2 class="fiche-nom">${titreMots.map(m => `<span>${m}</span>`).join(" ")}</h2>
            <div class="fiche-role">${esc(e.role)}</div>
            ${e.source ? `<div class="fiche-source">D'après Trench Crusade : ${esc(e.source)}</div>` : ""}
          </div>
          <div class="fiche-droite">
            <p class="fiche-accroche">${esc(e.description)}</p>
            <div class="fiche-valeurs">
              <span class="fort">Menace ${e.menace}</span><i>|</i>
              <span>${e.blessures} Blessures</span><i>|</i>
              <span>Protection ${e.protection}</span><i>|</i>
              <span>${e.deplacement} m</span>
            </div>
            <p class="fiche-tactique">${esc(e.tactique)}</p>
            <div class="fiche-onglets" role="tablist">
              <button type="button" class="actif" data-onglet="armes">⚔ Attaques</button>
              <button type="button" data-onglet="traits">Traits</button>
            </div>
            <div class="fiche-panneau" data-panneau="armes">
              ${e.armes.map(a => `<div class="arme"><b>${esc(a.nom)}</b> <em>${esc(a.degats)}</em>
                <small>${esc([a.portee, a.particularites].filter(x => x && x !== "—").join(" · "))}</small></div>`).join("")}
            </div>
            <div class="fiche-panneau" data-panneau="traits" hidden>
              ${e.traits.length ? e.traits.map(t => `<div class="trait"><b>${esc(t)}</b> ${esc(tout.traits[t] || "")}</div>`).join("")
                : `<div class="trait">Aucun : un adversaire ordinaire, dangereux par le nombre.</div>`}
            </div>
          </div>
          ${memeFaction.length ? `
          <div class="fiche-suite">
            <div class="fiche-suite-titre">Même faction</div>
            <div class="fiche-vignettes">
              ${memeFaction.map(x => `<button type="button" class="vignette" data-id="${x.id}" title="${esc(x.nom)}">
                <span class="vignette-image"><span class="embleme">${EMBLEME[x.camp]}</span></span><span class="vignette-nom">${esc(x.nom)}</span></button>`).join("")}
            </div>
          </div>` : ""}
        </div>`;

      fond(fenetre.querySelector(".fiche-fond"), e);
      fenetre.querySelectorAll(".vignette").forEach(v => {
        fond(v.querySelector(".vignette-image"), tout.ennemis.find(x => x.id === v.dataset.id));
        v.addEventListener("click", () => ouvrir(v.dataset.id));
      });
      fenetre.querySelector(".fiche-fermer").addEventListener("click", fermer);
      fenetre.querySelectorAll(".fiche-onglets button").forEach(b => b.addEventListener("click", () => {
        fenetre.querySelectorAll(".fiche-onglets button").forEach(x => x.classList.toggle("actif", x === b));
        fenetre.querySelectorAll(".fiche-panneau").forEach(p => p.hidden = p.dataset.panneau !== b.dataset.onglet);
      }));

      history.replaceState(null, "", "#bestiaire/" + e.id);
      fenetre.hidden = false;
      document.body.classList.add("fiche-ouverte");
      fenetre.querySelector(".fiche-fermer").focus();
    });
  }

  function fermer() {
    if (!fenetre) return;
    fenetre.hidden = true;
    document.body.classList.remove("fiche-ouverte");
    history.replaceState(null, "", "#bestiaire");
    dernierFocus?.focus?.();
  }

  window.construireBestiaire = function (page) {
    const listes = page.querySelectorAll(".bestiaire[data-liste]");
    if (!listes.length) return;
    chargerDonnees()
      .then(tout => {
        listes.forEach(c => construireListe(c, tout));
        // lien direct vers une fiche : #bestiaire/<id>
        const id = decodeURIComponent(location.hash.slice(1)).split("/")[1];
        if (id && tout.ennemis.some(e => e.id === id)) ouvrir(id);
      })
      .catch(err => listes.forEach(c => c.innerHTML = `<p class="erreur">Le bestiaire est illisible (${esc(err.message)}).</p>`));
  };
})();
