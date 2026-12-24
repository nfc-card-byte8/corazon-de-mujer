window.EVS = (() => {
  const C = window.EVS_CONFIG, D = window.EVS_DATOS, A = window.EVS_ALMACEN;
  const $ = (id) => document.getElementById(id);
  const ZONA = "America/Caracas";

  // Crea un elemento. Todo texto entra como texto, nunca como HTML.
  function h(etiqueta, props = {}, ...hijos) {
    const e = document.createElement(etiqueta);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k in e && k !== "list") e[k] = v;
      else e.setAttribute(k, v);
    }
    e.append(...hijos.flat(Infinity).filter(x => x != null && x !== false));
    return e;
  }
  const externo = (href, texto) => h("a", { href, target: "_blank", rel: "noopener", textContent: texto });
  const seguro = (u) => /^https:\/\//i.test(u || "");
  const wa = (texto, numero = C.whatsapp) => `https://wa.me/${numero}${texto ? "?text=" + encodeURIComponent(texto) : ""}`;
  const sinAcentos = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const fecha = (f, op) => new Intl.DateTimeFormat("es-VE", { timeZone: ZONA, ...op }).format(new Date(f));
  const claveDia = (f) => new Date(f).toLocaleDateString("en-CA", { timeZone: ZONA });
  const cuando = (t) => `${fecha(t.inicio, { weekday: "long", day: "numeric", month: "long" })}, ${fecha(t.inicio, { hour: "numeric", minute: "2-digit" })}`;
  const fin = (t) => new Date(t.inicio).getTime() + t.duracion_min * 6e4;
  const idYoutube = (u) => {
    try {
      const x = new URL(u), host = x.hostname.replace(/^(www|m|music)\./, "");
      const id = host === "youtu.be" ? x.pathname.slice(1)
        : host === "youtube.com" ? x.searchParams.get("v") || x.pathname.match(/^\/(?:live|shorts|embed)\/([^/]+)/)?.[1] : "";
      return /^[\w-]{11}$/.test(id || "") ? id : null;
    } catch { return null; }
  };
  const marcoYoutube = (id, titulo, auto) => h("iframe", {
    src: `https://www.youtube-nocookie.com/embed/${id ? `${id}?rel=0` : `live_stream?channel=${C.youtubeCanalId}`}${auto ? "&autoplay=1" : ""}`, title: titulo,
    allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowFullscreen: true, referrerPolicy: "strict-origin-when-cross-origin"
  });
  // Twitch exige indicar el dominio de la web que muestra el reproductor.
  const marcoTwitch = () => h("iframe", {
    src: `https://player.twitch.tv/?${new URLSearchParams({ channel: C.twitch.split("/").pop(), parent: location.hostname, autoplay: "false" })}`,
    title: "Transmisión en vivo en Twitch", allow: "autoplay; fullscreen", allowFullscreen: true
  });
  const ejemplo = (x) => x.ejemplo && h("span", { className: "ejemplo", textContent: "Ejemplo" });

  function opciones(caja, lista, elegir) {
    const botones = lista.map((texto, i) => h("button", {
      type: "button", textContent: texto, "aria-pressed": String(i === 0),
      onclick: () => { botones.forEach(b => b.setAttribute("aria-pressed", String(b === botones[i]))); elegir(texto); }
    }));
    caja.replaceChildren(...botones);
  }

  // Salida rápida, menú y contactos
  $("salir").onclick = () => {
    document.documentElement.hidden = true;
    location.replace("https://www.google.com/search?q=clima+caracas");
  };
  const menu = $("menu"), abrir = $("abrir-menu");
  const alternar = (si) => { menu.classList.toggle("abierto", si); abrir.setAttribute("aria-expanded", String(si)); };
  abrir.onclick = () => alternar(!menu.classList.contains("abierto"));
  menu.onclick = (e) => e.target.closest("a") && alternar(false);
  addEventListener("keydown", (e) => { if (e.key === "Escape") alternar(false); });
  document.querySelectorAll("[data-tel]").forEach(a => { a.href = wa(); a.textContent = `WhatsApp ${C.telefono}`; a.target = "_blank"; a.rel = "noopener"; });
  document.querySelectorAll("[data-correo]").forEach(a => { a.href = `mailto:${C.correo}`; a.textContent = C.correo; });
  document.querySelectorAll("[data-youtube]").forEach(a => { a.href = C.youtube; a.target = "_blank"; a.rel = "noopener"; });
  document.querySelectorAll("[data-wa]").forEach(a => { a.href = wa(a.dataset.wa); a.target = "_blank"; a.rel = "noopener"; });

  // Leyes
  const formas = D.formas.map(([nombre, texto]) => h("button", {
    type: "button", textContent: nombre, "aria-pressed": "false",
    onclick: (e) => {
      formas.forEach(b => b.setAttribute("aria-pressed", String(b === e.target)));
      $("forma-detalle").replaceChildren(h("h4", { textContent: nombre }), h("p", { textContent: texto }));
    }
  }));
  $("formas").append(...formas);
  formas[0].click();

  let temaLey = "Todas";
  function pintarLeyes() {
    const q = sinAcentos($("buscar-ley").value.trim());
    const hay = D.leyes.filter(l => (temaLey === "Todas" || l.tema === temaLey)
      && (!q || q.split(/\s+/).every(p => sinAcentos([l.nombre, l.tema, l.gaceta, l.resumen, ...l.puntos].join(" ")).includes(p))));
    $("lista-leyes").replaceChildren(...(hay.length ? hay.map(l => h("details", { open: Boolean(q) && hay.length < 3 },
      h("summary", {}, h("h4", { textContent: l.nombre }), h("span", { className: "etiqueta", textContent: l.nuevo ? `${l.tema}, nuevo` : l.tema })),
      h("div", { className: "cuerpo" },
        h("p", { textContent: l.resumen }),
        h("ul", {}, l.puntos.map(p => h("li", { textContent: p }))),
        h("p", { className: "dato", textContent: l.gaceta }),
        externo(l.enlace, l.textoEnlace || "Leer el texto"))))
      : [h("p", { className: "vacio", textContent: "Ninguna ley coincide. Prueba con otra palabra o cuéntanos tu caso y te orientamos." })]));
  }
  opciones($("temas-ley"), ["Todas", ...new Set(D.leyes.map(l => l.tema))], t => { temaLey = t; pintarLeyes(); });
  $("buscar-ley").oninput = pintarLeyes;
  pintarLeyes();

  // Canales de ayuda
  $("revisado").textContent = D.revisado;
  function pintarAyuda(tipo) {
    $("lista-ayuda").replaceChildren(...D.ayuda.filter(a => tipo === "Todos" || a.tipo === tipo).map(a => h("li", {},
      h("div", {}, h("h3", { textContent: a.nombre }), h("span", { className: "etiqueta", textContent: a.tipo })),
      h("div", {}, h("p", { textContent: a.detalle }), a.horario && h("p", { textContent: a.horario }),
        h("p", { className: "dato" }, "Fuente: ", externo(a.fuente[1], a.fuente[0]))),
      h("div", { className: "numeros" },
        a.telefonos.map(([texto, n]) => h("a", { href: `tel:${n}`, textContent: texto })),
        a.whatsapp && externo(wa("", a.whatsapp), "Escribir por WhatsApp"),
        a.correo && h("a", { href: `mailto:${a.correo}`, textContent: a.correo })))));
  }
  opciones($("tipos-ayuda"), ["Todos", "Denunciar", "Acompañamiento"], pintarAyuda);
  pintarAyuda("Todos");

  // Asesoría: abre WhatsApp o el correo con el texto listo. No se guarda nada aquí.
  $("form-asesoria").onsubmit = (e) => {
    e.preventDefault();
    const v = (id) => $(id).value.trim();
    const texto = ["Hola, necesito orientación.", v("a-nombre") && `Me llamo ${v("a-nombre")}.`, `Tema: ${v("a-tema")}`,
      v("a-lugar") && `Estoy en: ${v("a-lugar")}`, v("a-seguro") && `Es seguro responderme: ${v("a-seguro")}`, v("a-mensaje")].filter(Boolean).join("\n");
    const correo = e.submitter?.value === "correo";
    const enlace = h("a", correo ? { href: `mailto:${C.correo}?subject=${encodeURIComponent("Consulta")}&body=${encodeURIComponent(texto)}` }
      : { href: wa(texto), target: "_blank", rel: "noopener" });
    enlace.textContent = correo ? "Abrir el correo" : "Abrir WhatsApp";
    enlace.click();
    e.target.querySelector(".aviso").replaceChildren("Falta un paso: pulsa enviar en la ventana que se abrió. Si no se abrió, usa este enlace: ", enlace);
  };

  // Podcast y calendario
  let transmisiones = [], ajustes = {}, mes = claveDia(Date.now()).slice(0, 7), diaElegido = null;
  const futuras = () => transmisiones.filter(t => fin(t) > Date.now());

  // Canales donde se ve el directo ahora. YouTube y Twitch tienen reproductor; TikTok y otras redes solo enlace.
  function canalesEnVivo() {
    if (!ajustes.en_vivo) return [];
    const elegidos = ajustes.canales_vivo || ["YouTube", "Twitch", "TikTok"];
    const propio = seguro(ajustes.enlace_vivo) ? ajustes.enlace_vivo : null, video = propio && idYoutube(propio);
    const tiktok = ajustes.redes?.TikTok || C.tiktok;
    return [
      elegidos.includes("YouTube") && { nombre: "YouTube", enlace: video ? propio : `${C.youtube}/live`, marco: () => marcoYoutube(video, "Transmisión en vivo en YouTube") },
      elegidos.includes("Twitch") && { nombre: "Twitch", enlace: C.twitch, marco: marcoTwitch },
      elegidos.includes("TikTok") && seguro(tiktok) && { nombre: "TikTok", enlace: `${tiktok.split("?")[0].replace(/\/$/, "")}/live` },
      propio && !video && { nombre: "otra red", enlace: propio }
    ].filter(Boolean);
  }

  let canalElegido = null;
  function pintarEmision() {
    const t = futuras()[0], caja = $("reproductor"), canales = canalesEnVivo();
    const conMarco = canales.filter(c => c.marco), actual = conMarco.find(c => c.nombre === canalElegido) || conMarco[0];
    // Solo se redibuja si algo cambió, para no cortar el directo a quien lo está viendo.
    const estado = JSON.stringify([canales, actual?.nombre]);
    if (caja.dataset.estado !== estado) {
      caja.dataset.estado = estado;
      caja.replaceChildren(actual ? actual.marco() : h("div", {}, h("img", { src: "img/sello.webp", alt: "" }),
        h("p", { textContent: canales.length ? "Estamos en vivo. Elige dónde vernos." : "Aquí verás la transmisión cuando estemos en vivo." })));
      if (canales.length) $("proxima").replaceChildren(h("span", { className: "envivo", textContent: "En vivo" }),
        h("p", { className: "cuenta", textContent: "Estamos transmitiendo ahora" }),
        conMarco.length > 1 && h("div", {}, h("p", { textContent: "Si se corta, prueba con el otro canal:" }),
          h("div", { className: "opciones", role: "group", "aria-label": "Canal del directo" }, conMarco.map(c => h("button", {
            type: "button", textContent: `Ver por ${c.nombre}`, "aria-pressed": String(c === actual), onclick: () => { canalElegido = c.nombre; pintarEmision(); }
          })))) || "",
        h("p", { className: "abrir" }, canales.map(c => externo(c.enlace, `Abrir en ${c.nombre}`))));
    }
    if (canales.length) return;
    if (t) {
      const min = Math.max(0, Math.round((new Date(t.inicio) - Date.now()) / 6e4)), d = Math.floor(min / 1440), hs = Math.floor(min % 1440 / 60);
      const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
      const falta = min === 0 ? "Empieza en un momento" : "Faltan " + (d ? `${plural(d, "día", "días")} y ${plural(hs, "hora", "horas")}` : hs ? `${plural(hs, "hora", "horas")} y ${min % 60} min` : `${min} min`);
      $("proxima").replaceChildren(ejemplo(t) || "", h("p", { textContent: "Próxima transmisión" }), h("p", { className: "cuenta", textContent: falta }),
        h("h3", { textContent: t.titulo }), h("p", { className: "cuando", textContent: `${cuando(t)}, hora de Venezuela` }));
    } else {
      $("proxima").replaceChildren(h("p", { className: "cuenta", textContent: "Pronto anunciaremos la próxima transmisión" }),
        h("a", { className: "boton", href: "#apoyar", textContent: "Suscribirme para saberlo" }));
    }
  }

  function enlaceCalendario(t) {
    const f = (x) => new Date(x).toISOString().replace(/[-:]|\.\d{3}/g, "");
    return "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: t.titulo, dates: `${f(t.inicio)}/${f(fin(t))}` });
  }

  function pintarCalendario() {
    const [a, m] = mes.split("-").map(Number), primero = new Date(Date.UTC(a, m - 1, 1));
    const total = new Date(Date.UTC(a, m, 0)).getUTCDate(), hoy = claveDia(Date.now());
    $("mes-titulo").textContent = new Intl.DateTimeFormat("es-VE", { month: "long", year: "numeric", timeZone: "UTC" }).format(primero);
    const celdas = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"].map(x => h("span", { className: "dia-semana", textContent: x }));
    for (let i = 0; i < (primero.getUTCDay() + 6) % 7; i++) celdas.push(h("span"));
    for (let d = 1; d <= total; d++) {
      const clave = `${mes}-${String(d).padStart(2, "0")}`, n = transmisiones.filter(t => claveDia(t.inicio) === clave).length;
      celdas.push(n ? h("button", {
        type: "button", textContent: d, "aria-pressed": String(clave === diaElegido), "aria-label": `${d}, ${n === 1 ? "una transmisión" : n + " transmisiones"}`,
        onclick: () => { diaElegido = diaElegido === clave ? null : clave; pintarCalendario(); }
      }) : h("span", { className: clave === hoy ? "hoy" : "", textContent: d }));
    }
    $("rejilla").replaceChildren(...celdas);
    const lista = diaElegido ? transmisiones.filter(t => claveDia(t.inicio) === diaElegido) : futuras().slice(0, 4);
    $("lista-transmisiones").replaceChildren(...(lista.length ? lista.map(t => h("article", {},
      ejemplo(t), h("h4", { textContent: t.titulo }), h("p", { className: "cuando", textContent: cuando(t) }),
      t.invitada && h("p", { textContent: `Con ${t.invitada}` }), t.descripcion && h("p", { textContent: t.descripcion }),
      fin(t) > Date.now() ? externo(enlaceCalendario(t), "Guardar en mi calendario") : seguro(t.enlace) && externo(t.enlace, "Ver la grabación")))
      : [h("p", { textContent: "Todavía no hay transmisiones programadas. Suscríbete y te avisamos." })]));
  }
  const moverMes = (n) => {
    const [a, m] = mes.split("-").map(Number);
    mes = new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7); diaElegido = null; pintarCalendario();
  };
  $("mes-antes").onclick = () => moverMes(-1);
  $("mes-despues").onclick = () => moverMes(1);

  // Videos
  let videos = [];
  function pintarVideos(tema = "Todos") {
    const lista = videos.filter(v => tema === "Todos" || v.tema === tema);
    $("lista-videos").replaceChildren(...(lista.length ? lista.map(v => {
      const yt = idYoutube(v.enlace);
      const mini = yt && h("img", { className: "mini", src: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, alt: "", loading: "lazy", onerror: (e) => e.target.remove() });
      const sello = h("img", { className: "sello", src: "img/sello.webp", alt: "", loading: "lazy" });
      const marco = yt ? h("button", { type: "button", className: "marco", "aria-label": `Reproducir ${v.titulo}`, onclick: () => marco.replaceWith(h("div", { className: "marco" }, marcoYoutube(yt, v.titulo, true))) }, sello, mini, h("span", { className: "play" }))
        : seguro(v.enlace) ? h("a", { className: "marco", href: v.enlace, target: "_blank", rel: "noopener", "aria-label": `Ver ${v.titulo}` }, sello, h("span", { className: "play" }))
          : h("div", { className: "marco" }, sello);
      return h("article", {}, marco, h("h3", { textContent: v.titulo }),
        h("p", { textContent: [v.tema, fecha(v.fecha + "T12:00:00-04:00", { day: "numeric", month: "long", year: "numeric" })].filter(Boolean).join(", ") }), ejemplo(v));
    }) : [h("p", { className: "vacio", textContent: "Aquí aparecerán los episodios y videos cuando los publiquemos." })]));
  }

  // Suscripción, donaciones y redes
  $("form-suscripcion").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target, aviso = form.querySelector(".aviso"), boton = form.querySelector(".boton");
    const correo = $("s-correo").value.trim(), nombre = $("s-nombre").value.trim();
    if (A.prueba) {
      aviso.replaceChildren("Las suscripciones automáticas aún no están activas. ", externo(wa(`Hola, quiero suscribirme. Mi correo es ${correo}`), "Suscribirme por WhatsApp"));
      return;
    }
    boton.disabled = true;
    try { await A.suscribir(correo, nombre); form.reset(); aviso.textContent = "Listo, quedaste suscrita."; }
    catch { aviso.textContent = "No se pudo guardar tu suscripción. Revisa tu conexión e inténtalo de nuevo."; }
    boton.disabled = false;
  };
  function pintarAjustes() {
    const d = ajustes.donaciones || [];
    $("donaciones").replaceChildren(...(d.length ? [h("dl", {}, d.map(x => [h("dt", { textContent: x.metodo }), h("dd", { textContent: x.datos })]))] : []),
      externo(wa("Hola, quiero hacer una donación a Entre Voces y Soluciones."), d.length ? "Avisar de mi donación" : "Pedir los datos para donar"));
    $("redes").replaceChildren(...Object.entries({ YouTube: C.youtube, Twitch: C.twitch, TikTok: C.tiktok, ...ajustes.redes }).filter(([, u]) => seguro(u)).map(([n, u]) => externo(u, n)));
  }

  async function cargar() {
    const [t, v, a] = await Promise.allSettled([A.transmisiones(), A.videos(), A.ajustes()]);
    if (t.status === "fulfilled") transmisiones = t.value;
    if (v.status === "fulfilled") videos = v.value;
    if (a.status === "fulfilled") ajustes = a.value || {};
    pintarEmision(); pintarCalendario(); pintarAjustes();
    const temas = [...new Set(videos.map(x => x.tema).filter(Boolean))];
    opciones($("temas-video"), temas.length > 1 ? ["Todos", ...temas] : [], pintarVideos);
    pintarVideos();
  }
  cargar();
  setInterval(pintarEmision, 3e4);
  // Quien tenga la página abierta ve el directo sin recargar.
  if (!A.prueba) setInterval(async () => {
    if (document.hidden) return;
    try { ajustes = await A.ajustes() || {}; pintarEmision(); } catch {}
  }, 6e4);

  return { $, h, cargar, seguro, cuando, claveDia, idYoutube };
})();
