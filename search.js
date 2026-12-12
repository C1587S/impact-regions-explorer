// What every page shares besides its style: the search, the sign-in and the way from one page to another.
//
// The search. Results come in groups, each with at most six lines and no line twice: the
// countries by name, with their flag, the regions of each set by their id or their name, and the admin units by
// name. A name is found with or without its accents. A country that is picked goes to the page, which keeps it and
// fades the others. A region or a unit that is picked is flown to and marked, unless the page does that itself.
//
//   const search = window.regionSearch({ host, config, view, FeatureLayer, Graphic, countries, goTo, onCountry, onRegion, onUnit });
//   search.clear()   takes the mark of the last region or unit away
//
// host is the element of the header that takes the box. countries is a Map from the code of a country to its row.
// goTo(extent) moves the map of the page. onRegion(set, hierid) and onUnit(unit) are optional: where a page gives one,
// it shows the region or the unit itself and this file draws nothing.
window.regionSearch = options => {
  const { host, config, view, FeatureLayer, Graphic, countries, goTo, onCountry, onRegion, onUnit } = options;
  const shared = config.shared, settings = config.search, MOST = 6;
  const escape = text => String(text ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const quote = text => String(text).replace(/'/g, "''");
  const plain = text => String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const flag = code => `<img class="flag" src="flags/${encodeURIComponent(code || "none")}.svg" alt="" onerror="this.onerror=null;this.src='flags/none.svg'">`;
  const codeOf = iso => config.same_place[iso] || iso;
  const nameOf = iso => (countries.get(codeOf(iso)) || {}).country || iso;
  const typed = unit => (unit.type ? `${unit.name} · ${unit.type}` : unit.name);
  const names = [...countries.values()].map(row => ({ iso: row.iso, country: row.country, plain: plain(row.country) }))
    .sort((p, q) => p.country.localeCompare(q.country));
  const layers = new Map();
  const layer = url => { if (!layers.has(url)) layers.set(url, new FeatureLayer({ url })); return layers.get(url); };
  const tables = { regions: layer(settings.tables.region_units), units: layer(settings.tables.admin_names) };

  host.classList.add("search");
  host.innerHTML = `<input type="search" autocomplete="off" spellcheck="false" placeholder="Country, region or admin unit" aria-label="Search">`
    + `<div class="results" role="listbox"></div>`;
  const input = host.querySelector("input"), box = host.querySelector(".results");

  // The mark of a region or a unit that the page does not show itself: a dark outline and a light fill.
  let marked = null, marks = 0;
  const clear = () => { marks += 1; if (marked) view.graphics.remove(marked); marked = null; };
  async function mark(url, where) {
    clear();
    const mine = marks;
    const answer = await layer(url).queryFeatures({ where, outFields: ["*"], returnGeometry: true, outSpatialReference: view.spatialReference, num: 1 });
    if (mine !== marks || !answer.features.length || !answer.features[0].geometry) return;
    marked = new Graphic({ geometry: answer.features[0].geometry, symbol: {
      type: "simple-fill", color: [34, 34, 34, 0.1], outline: { type: "simple-line", color: config.colors.mark, width: 2 } } });
    view.graphics.add(marked);
    goTo(answer.features[0].geometry.extent);
  }
  // A page that shows the region or the unit itself answers anything but false.
  const pickRegion = (set, hierid) => { if (!onRegion || onRegion(set, hierid) === false) mark(settings.regions[set], `hierid = '${quote(hierid)}'`); };
  const pickUnit = unit => { if (!onUnit || onUnit(unit) === false) mark(settings.units[`${unit.version}|${unit.level}`], `unit_id = '${quote(unit.unit_id)}'`); };

  let asked = 0, hits = [], active = -1;
  function show(groups, pending) {
    hits = groups.flatMap(group => group.rows);
    active = -1;
    let number = 0;
    box.innerHTML = groups.filter(group => group.rows.length).map(group => `<h3>${escape(group.title)}</h3>` + group.rows.map(row =>
      `<div class="hit" role="option" data-n="${number++}">${row.flag ? flag(row.flag) : ""}<div>${escape(row.label)}${row.sub ? `<small>${escape(row.sub)}</small>` : ""}</div></div>`).join("")).join("")
      || `<p class="none">${pending ? "Searching" : "No results"}</p>`;
    box.classList.add("on");
  }
  const hide = () => { box.classList.remove("on"); active = -1; };
  async function search(text) {
    const mine = ++asked, wanted = plain(text.trim());
    if (wanted.length < 2) return hide();
    const first = names.filter(row => row.plain.startsWith(wanted) || row.iso.toLowerCase() === wanted);
    const rest = names.filter(row => !first.includes(row) && row.plain.includes(wanted));
    const groups = [{ title: "Countries", rows: [...first, ...rest].slice(0, MOST).map(row => ({ label: row.country, flag: row.iso, pick: () => { clear(); onCountry(row.iso); } })) }];
    show(groups, true);
    const upper = quote(text.trim().toUpperCase()), lower = quote(wanted);
    const [regions, units] = await Promise.all([
      tables.regions.queryFeatures({ where: `UPPER(hierid) LIKE '${upper}%' OR name_plain LIKE '${lower}%'`, outFields: ["regions_set", "hierid", "iso", "name"],
                                     returnGeometry: false, orderByFields: ["regions_set DESC", "hierid"], num: 200 }),
      // The table names the level of a unit level_, since level is a reserved word there.
      tables.units.queryFeatures({ where: `name_plain LIKE '${lower}%' OR name_drop LIKE '${lower}%'`, outFields: ["*"], returnGeometry: false,
                                   orderByFields: ["level_", "name_plain", "version DESC"], num: 60 }),
    ]).catch(() => [{ features: [] }, { features: [] }]);
    if (mine !== asked) return;
    const named = name => { const text = String(name ?? "").trim(); return text && text !== "None" ? text : ""; };
    const found = Object.entries(shared.sets).reverse().map(([key, set]) => ({
      title: set.name, rows: regions.features.map(row => row.attributes).filter(row => row.regions_set === set.name.slice(0, 4)).slice(0, MOST).map(row => ({
        label: named(row.name) ? `${row.hierid} · ${named(row.name)}` : row.hierid, sub: nameOf(row.iso), pick: () => pickRegion(key, row.hierid) })),
    }));
    // A unit with the same name, country and level in both versions of GADM is one line, which leads to the newer one.
    const seen = new Map(), order = [];
    units.features.map(row => ({ ...row.attributes, level: row.attributes.level_ })).forEach(unit => {
      const keys = [unit.name_plain, unit.name_drop].map(name => `${name}|${unit.iso}|${unit.level}|${plain(unit.adm1)}`);
      const known = keys.map(key => seen.get(key)).find(Boolean);
      if (known) { if (!known.versions.includes(unit.version)) known.versions.push(unit.version); return; }
      const fresh = { ...unit, versions: [unit.version] };
      keys.forEach(key => seen.set(key, fresh));
      order.push(fresh);
    });
    const unitRows = order.slice(0, MOST).map(unit => ({
      label: typed(unit), sub: `Level ${unit.level} · ${[unit.adm1, unit.adm2, nameOf(unit.iso)].filter(Boolean).join(", ")} · GADM ${unit.versions.join(", ")}`,
      pick: () => pickUnit(unit) }));
    show([...groups, ...found, { title: shared.admin_label, rows: unitRows }], false);
  }
  let wait = 0;
  input.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(() => search(input.value), 220); });
  input.addEventListener("focus", () => { if (input.value.trim().length >= 2) search(input.value); });
  const pick = number => { const hit = hits[number]; if (!hit) return; hide(); input.blur(); hit.pick(); };
  box.addEventListener("mousedown", event => { const line = event.target.closest(".hit"); if (line) { event.preventDefault(); pick(Number(line.dataset.n)); } });
  input.addEventListener("keydown", event => {
    if (event.key === "Escape") return hide();
    if (event.key === "Enter") return pick(Math.max(active, 0));
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (!hits.length) return;
    active = (active + (event.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length;
    box.querySelectorAll(".hit").forEach(line => line.classList.toggle("active", Number(line.dataset.n) === active));
    const line = box.querySelector(".hit.active");
    if (line) line.scrollIntoView({ block: "nearest" });
  });
  document.addEventListener("mousedown", event => { if (!event.target.closest(".search")) hide(); });
  return { clear, search, input, pickRegion, pickUnit };
};

// Sign in to ArcGIS Online: by a redirect when the page stands alone, by a small window when it is shown inside
// another page. The page is covered until the sign-in is done.
window.signIn = async (config, esriId, OAuthInfo) => {
  const gate = document.getElementById("gate"), button = document.getElementById("sign-in");
  const framed = window.self !== window.top;
  const sharing = `${config.portal}/sharing`;
  esriId.registerOAuthInfos([new OAuthInfo({ appId: config.client_id, portalUrl: config.portal, popup: framed,
                                             popupCallbackUrl: new URL("oauth-callback.html", location.href).href })]);
  gate.classList.add("on");
  try { await esriId.checkSignInStatus(sharing); }
  catch {
    if (!framed) await esriId.getCredential(sharing);
    else {
      for (;;) {
        try { await esriId.getCredential(sharing); break; }
        catch {
          gate.classList.add("ask");
          await new Promise(again => button.addEventListener("click", again, { once: true }));
          gate.classList.remove("ask");
        }
      }
    }
  }
  gate.classList.remove("on", "ask");
};

// The way from one page to another, with a country, a region or a unit for the other page to open.
//
//   const links = window.pageLinks(config);
//   links.open("boundaries", { country: "COL" })   go to the page of the region boundaries and open Colombia there
//   links.take("boundaries", parameters)            what this page was asked to open: { country, region, unit, from }
//   links.save(text, "text/csv", "name.csv")        hand a file to the reader
//
// The app shows a page in a frame that may neither move the whole window nor start a download. So a page inside
// the app goes to the file of the other page in its own frame, and the other page shows a way back. A file is
// handed over through save.html in a small window of its own, which the frame may open.
window.pageLinks = config => {
  const KEY = "open-on-page", KEPT_MS = 120000;
  const framed = window.self !== window.top;
  // The key of the page that this file shows.
  const here = () => {
    const file = location.pathname.split("/").pop() || "index.html", asked = new URLSearchParams(location.search).get("page");
    return Object.keys(config.files).find(key => config.files[key] === (file === "map.html" ? `map.html?page=${asked || "boundaries"}` : file)) || null;
  };
  function open(key, what = {}) {
    try { localStorage.setItem(KEY, JSON.stringify({ ...what, page: key, from: here(), at: Date.now() })); } catch { /* the address carries the country */ }
    location.href = config.files[key] + (what.country ? `${config.files[key].includes("?") ? "&" : "?"}country=${encodeURIComponent(what.country)}` : "");
  }
  function take(key, parameters) {
    let kept = {};
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved && saved.page === key) { localStorage.removeItem(KEY); if (Date.now() - saved.at < KEPT_MS) kept = saved; }
    } catch { /* nothing was kept */ }
    return { country: (parameters && parameters.get("country")) || kept.country || null, region: kept.region || null, unit: kept.unit || null,
             from: kept.from && kept.from !== key ? { key: kept.from, label: config.page_labels[kept.from] } : null };
  }
  // Show the way back to the page that led here, in a button of the header.
  function back(button, from) {
    if (!button || !from) return;
    button.textContent = `\u2190 ${from.label}`;
    button.style.display = "block";
    button.addEventListener("click", () => { location.href = config.files[from.key]; });
  }
  function save(text, type, name) {
    if (framed) {
      // A frame of the app may not start a download. It opens save.html in a small window, which asks for the file
      // and saves it.
      const other = window.open("save.html", "_blank", "width=420,height=160");
      if (other) {
        const hand = event => {
          if (event.origin !== location.origin || event.source !== other || !event.data || event.data.kind !== "save-ready") return;
          window.removeEventListener("message", hand);
          other.postMessage({ kind: "save", text, type, name }, location.origin);
        };
        window.addEventListener("message", hand);
        return;
      }
    }
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
  }
  return { open, take, back, save };
};
