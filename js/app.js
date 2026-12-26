window.EVS = (() => {
  const C = window.EVS_CONFIG, D = window.EVS_DATOS, A = window.EVS_ALMACEN;
  const $ = (id) => document.getElementById(id);
  const ZONA = "America/Caracas";
  const VISTAS = ["inicio", "programacion", "leyes", "nosotros", "asesorias", "contacto", "galeria", "suscripcion", "ayuda", "cuenta", "panel", "soporte"];

  // Crea un elemento. Todo texto entra como texto, nunca como HTML.
  function h(etiqueta, props = {}, ...hijos) {
    const e = document.createElement(etiqueta);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k in e && k !== "list") e[k] = v;
      else e.setAttribute(k, v);
    }
    e.append(...hijos.flat(Infinity).filter(x => x != null && x !== false && x !== ""));
    return e;
  }
  function icono(nombre) {
    const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), u = document.createElementNS(NS, "use");
    s.setAttribute("aria-hidden", "true"); u.setAttribute("href", `#i-${nombre}`); s.append(u);
    return s;
  }
  const externo = (href, texto) => h("a", { href, target: "_blank", rel: "noopener", textContent: texto });
  const seguro = (u) => /^https:\/\//i.test(u || "");
  const imagenSegura = (u) => seguro(u) || /^data:image\/jpeg;/.test(u || "");
  const wa = (texto, numero = C.whatsapp) => `https://wa.me/${numero}${texto ? "?text=" + encodeURIComponent(texto) : ""}`;
  const sinAcentos = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const fecha = (f, op) => new Intl.DateTimeFormat("es-VE", { timeZone: ZONA, ...op }).format(new Date(f));
  const soloFecha = (f) => fecha(f + "T12:00:00-04:00", { day: "numeric", month: "long", year: "numeric" });
  const claveDia = (f) => new Date(f).toLocaleDateString("en-CA", { timeZone: ZONA });
  const cuando = (t) => `${fecha(t.inicio, { weekday: "long", day: "numeric", month: "long" })}, ${fecha(t.inicio, { hour: "numeric", minute: "2-digit" }).replace(/\s/g, "\u00a0")}`;
  const fin = (t) => new Date(t.inicio).getTime() + t.duracion_min * 6e4;
  const idYoutube = (u) => {
    try {
      const x = new URL(u), host = x.hostname.replace(/^(www|m|music)\./, "");
      const id = host === "youtu.be" ? x.pathname.slice(1)
        : host === "youtube.com" ? x.searchParams.get("v") || x.pathname.match(/^\/(?:live|shorts|embed)\/([^/]+)/)?.[1] : "";
      return /^[\w-]{11}$/.test(id || "") ? id : null;
    } catch { return null; }
  };
  // Lo que aún falta por entregar se ve marcado en el modo de prueba, y no aparece en la web publicada.
  const hueco = (texto) => A.prueba && h("span", { className: "hueco", textContent: `Falta: ${texto}` });
  const ejemplo = (x) => x.ejemplo && h("span", { className: "ejemplo", textContent: "Ejemplo" });
  const sello = () => h("img", { className: "sello", src: "img/logo.webp", alt: "", loading: "lazy" });

  const marcoYoutube = (id, titulo, auto) => h("iframe", {
    src: `https://www.youtube-nocookie.com/embed/${id ? `${id}?rel=0` : `live_stream?channel=${C.youtubeCanalId}`}${auto ? "&autoplay=1" : ""}`, title: titulo,
    allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowFullscreen: true, referrerPolicy: "strict-origin-when-cross-origin"
  });
  // Twitch exige indicar el dominio de la web que muestra el reproductor.
  const marcoTwitch = () => h("iframe", {
    src: `https://player.twitch.tv/?${new URLSearchParams({ channel: C.twitch.split("/").pop(), parent: location.hostname, autoplay: "false" })}`,
    title: "Transmisión en vivo en Twitch", allow: "autoplay; fullscreen", allowFullscreen: true
  });

  function opciones(caja, lista, elegir) {
    const botones = lista.map((texto, i) => h("button", {
      type: "button", textContent: texto, "aria-pressed": String(i === 0),
      onclick: () => { marcar(botones, botones[i]); elegir(texto); }
    }));
    caja.replaceChildren(...botones);
  }
  const marcar = (botones, activo) => botones.forEach(b => b.setAttribute("aria-pressed", String(b === activo)));

  let transmisiones = [], videos = [], noticias = [], fotos = [], personas = [], anuncios = [], ajustes = {};
  const textos = () => ajustes.textos || {};
  const futuras = () => transmisiones.filter(t => fin(t) > Date.now());
  const redes = () => ({ YouTube: C.youtube, Twitch: C.twitch, TikTok: C.tiktok, ...ajustes.redes });

  // Navegación entre apartados
  let vista = "inicio";
  function navegar() {
    const pedida = location.hash.slice(1), nueva = VISTAS.includes(pedida) ? pedida : pedida === "contenido" ? vista : "inicio";
    const cambia = nueva !== vista;
    vista = nueva;
    document.body.dataset.vista = vista;
    for (const v of VISTAS) $(`v-${v}`).hidden = v !== vista;
    document.querySelectorAll("#menu a, .pestanas a").forEach(a => a.getAttribute("href") === `#${vista}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    document.querySelectorAll("dialog[open]").forEach(d => d.close());
    // Al salir del inicio se quita el video, para que no siga sonando sin verse.
    if (vista === "inicio") pintarInicio(); else vaciarReproductor();
    if (vista !== "galeria") pintarVideos();
    if (vista === "contacto") pintarMapa();
    if (vista === "cuenta") pintarCuenta();
    if (cambia) { scrollTo(0, 0); $("contenido").focus({ preventScroll: true }); }
  }

  // Salida rápida, menús y contactos
  $("salir").onclick = () => {
    document.documentElement.hidden = true;
    location.replace("https://www.google.com/search?q=clima+caracas");
  };
  $("mas").onclick = () => $("hoja-mas").showModal();
  document.querySelectorAll("[data-cerrar]").forEach(b => { b.onclick = () => b.closest("dialog").close(); });
  const enlazar = (sel, href, texto) => document.querySelectorAll(sel).forEach(a => {
    a.href = typeof href === "function" ? href(a) : href;
    if (texto) a.textContent = texto;
    if (a.href.startsWith("https:")) { a.target = "_blank"; a.rel = "noopener"; }
  });
  // Lo que se cambia en Soporte técnico tiene prioridad sobre js/config.js.
  const DE_FABRICA = { ...C };
  function pintarContactos() {
    const c = Object.fromEntries(Object.entries(ajustes.contacto || {}).filter(([, x]) => x));
    Object.assign(C, DE_FABRICA, c, c.youtubeCanalId && { youtube: `https://www.youtube.com/channel/${c.youtubeCanalId}` });
    const { activo, texto } = ajustes.aviso || {};
    $("aviso-web").hidden = !(activo && texto);
    $("aviso-web").textContent = texto || "";
    enlazar("[data-tel]", wa(), C.telefono);
    enlazar("[data-tel-icono]", wa());
    enlazar("[data-ayuda-web]", wa("Hola, necesito soporte técnico con la web de Entre Voces y Soluciones."));
    enlazar("[data-correo]", `mailto:${C.correo}`, C.correo);
    enlazar("[data-youtube]", C.youtube);
    enlazar("[data-wa]", a => wa(a.dataset.wa));
  }
  pintarContactos();

  // Inicio: directo, último video o portada
  // YouTube y Twitch tienen reproductor; TikTok y otras redes solo enlace.
  function canalesEnVivo() {
    if (!ajustes.en_vivo) return [];
    const elegidos = ajustes.canales_vivo || ["YouTube", "Twitch", "TikTok"];
    const propio = seguro(ajustes.enlace_vivo) ? ajustes.enlace_vivo : null, video = propio && idYoutube(propio), tiktok = redes().TikTok;
    return [
      elegidos.includes("YouTube") && { nombre: "YouTube", enlace: video ? propio : `${C.youtube}/live`, marco: () => marcoYoutube(video, "Transmisión en vivo en YouTube") },
      elegidos.includes("Twitch") && { nombre: "Twitch", enlace: C.twitch, marco: marcoTwitch },
      elegidos.includes("TikTok") && seguro(tiktok) && { nombre: "TikTok", enlace: `${tiktok.split("?")[0].replace(/\/$/, "")}/live` },
      propio && !video && { nombre: "otra red", enlace: propio }
    ].filter(Boolean);
  }
  // Portada: el video se reproduce sin sonido dentro del círculo. El logo queda debajo y se ve si YouTube no carga.
  const YT = "https://www.youtube-nocookie.com";
  function portada(id) {
    const logo = h("img", { className: "logo", src: "img/logo.webp", alt: "Con corazón de mujer y fuerza de ley" });
    const caja = h("div", { className: "escudo" }, h("img", { className: "balanza", src: "img/balanza.svg", alt: "" }), logo);
    if (!id) return caja;
    const circulo = h("a", { className: "logo circulo", href: `https://www.youtube.com/shorts/${id}`, target: "_blank", rel: "noopener", "aria-label": "Ver el video con sonido" }, h("span", { className: "play" }));
    caja.append(circulo);
    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData;
    let disponible = quieto;
    if (!quieto) {
      const marco = h("iframe", { title: "Video de portada, sin sonido", tabIndex: -1, allow: "autoplay; encrypted-media", referrerPolicy: "strict-origin-when-cross-origin",
        src: `${YT}/embed/${id}?${new URLSearchParams({ autoplay: 1, mute: 1, controls: 0, loop: 1, playlist: id, playsinline: 1, rel: 0, enablejsapi: 1, origin: location.origin })}` });
      const pedir = (m) => marco.contentWindow?.postMessage(JSON.stringify({ id: 1, channel: "widget", ...m }), YT);
      const oir = (e) => {
        if (!marco.isConnected) return removeEventListener("message", oir);
        if (e.origin !== YT || e.source !== marco.contentWindow) return;
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.event === "onReady") { disponible = true; pedir({ event: "command", func: "addEventListener", args: ["onStateChange"] }); }
        if (m.event === "onError") { disponible = false; circulo.classList.remove("viendo"); }
        if ((m.event === "onStateChange" && m.info === 1) || m.info?.playerState === 1) circulo.classList.add("viendo");
      };
      addEventListener("message", oir);
      marco.onload = () => pedir({ event: "listening" });
      circulo.prepend(marco);
    }
    // Al tocarlo se abre grande y con sonido. Si el reproductor no está disponible, sigue el enlace a YouTube.
    circulo.onclick = (e) => {
      if (!disponible) return;
      e.preventDefault();
      $("reproductor").replaceChildren(marcoYoutube(id, "Video de portada", true));
      $("bajo-video").replaceChildren(h("button", { type: "button", className: "menor", textContent: "Volver a la portada", onclick: () => { vaciarReproductor(); pintarInicio(); } }));
    };
    return caja;
  }
  function vaciarReproductor() { $("reproductor").replaceChildren(); delete $("reproductor").dataset.estado; }

  let canalElegido = null;
  function pintarInicio() {
    if (vista !== "inicio") return;
    const caja = $("reproductor"), canales = canalesEnVivo(), idPortada = idYoutube(textos().portada ?? C.videoPortada), video = !idPortada && videos.find(x => !x.ejemplo);
    const conMarco = canales.filter(c => c.marco), actual = conMarco.find(c => c.nombre === canalElegido) || conMarco[0];
    const ahora = transmisiones.find(t => new Date(t.inicio) - 36e5 < Date.now() && fin(t) > Date.now());
    $("titulo-video").textContent = canales.length ? ahora?.titulo || "Estamos en vivo" : video?.titulo || "Entre Voces & Soluciones";
    // Solo se redibuja si algo cambió, para no cortar lo que alguien está viendo.
    const estado = JSON.stringify([canales, actual?.nombre, video, idPortada]);
    if (caja.dataset.estado !== estado) {
      caja.dataset.estado = estado;
      caja.replaceChildren(actual ? actual.marco() : !canales.length && video ? marcoVideo(video) : portada(idPortada));
      $("bajo-video").replaceChildren(...(canales.length ? [h("span", { className: "envivo", textContent: "En vivo" }),
        conMarco.length > 1 && h("div", { className: "opciones", role: "group", "aria-label": "Canal del directo" }, conMarco.map(c => h("button", {
          type: "button", textContent: `Ver por ${c.nombre}`, "aria-pressed": String(c === actual), onclick: () => { canalElegido = c.nombre; pintarInicio(); }
        }))), ...canales.map(c => externo(c.enlace, `Abrir en ${c.nombre}`))] : [idPortada && h("p", { className: "dato", textContent: "Toca el círculo para ver el video con sonido." })]).filter(Boolean));
    }
    const lista = futuras().slice(0, 3);
    $("proximas").replaceChildren(...(lista.length ? lista.map(t => filaEmision(t, true)) : [h("p", { textContent: "Todavía no hay transmisiones programadas." })]));
  }

  // Programación
  function enlaceCalendario(t) {
    const f = (x) => new Date(x).toISOString().replace(/[-:]|\.\d{3}/g, "");
    return "https://calendar.google.com/calendar/render?" + new URLSearchParams({ action: "TEMPLATE", text: t.titulo, dates: `${f(t.inicio)}/${f(fin(t))}` });
  }
  function filaEmision(t, corta) {
    const foto = h("div", { className: "miniatura" }, imagenSegura(t.imagen) ? h("img", { src: t.imagen, alt: "", loading: "lazy" }) : sello());
    return h("article", { className: "emision" }, h("div", {},
      ejemplo(t), h("h3", { textContent: t.titulo }), h("p", { className: "cuando", textContent: cuando(t) }),
      !corta && [t.invitada && h("p", { textContent: `Con ${t.invitada}` }), t.descripcion && h("p", { textContent: t.descripcion }),
        t.plataforma && h("p", { className: "dato", textContent: `Plataforma: ${t.plataforma}` }),
        fin(t) > Date.now() ? externo(enlaceCalendario(t), "Guardar en mi calendario") : seguro(t.enlace) && externo(t.enlace, "Ver la grabación")]), foto);
  }
  let mes = claveDia(Date.now()).slice(0, 7), diaElegido = null;
  function pintarProgramacion() {
    const [a, m] = mes.split("-").map(Number), primero = new Date(Date.UTC(a, m - 1, 1));
    const total = new Date(Date.UTC(a, m, 0)).getUTCDate(), hoy = claveDia(Date.now());
    $("mes-titulo").textContent = new Intl.DateTimeFormat("es-VE", { month: "long", year: "numeric", timeZone: "UTC" }).format(primero);
    const celdas = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"].map(x => h("span", { className: "dia-semana", textContent: x }));
    for (let i = 0; i < (primero.getUTCDay() + 6) % 7; i++) celdas.push(h("span"));
    for (let d = 1; d <= total; d++) {
      const clave = `${mes}-${String(d).padStart(2, "0")}`, n = transmisiones.filter(t => claveDia(t.inicio) === clave).length;
      celdas.push(n ? h("button", {
        type: "button", textContent: d, "aria-pressed": String(clave === diaElegido), "aria-label": `${d}, ${n === 1 ? "una transmisión" : n + " transmisiones"}`,
        onclick: () => { diaElegido = diaElegido === clave ? null : clave; pintarProgramacion(); }
      }) : h("span", { className: clave === hoy ? "hoy" : "", textContent: d }));
    }
    $("rejilla").replaceChildren(...celdas);
    const lista = diaElegido ? transmisiones.filter(t => claveDia(t.inicio) === diaElegido) : futuras();
    $("lista-transmisiones").replaceChildren(...(lista.length ? lista.map(t => filaEmision(t))
      : [h("p", { textContent: "Todavía no hay transmisiones programadas. Síguenos en las redes para enterarte de la próxima." })]));
    $("anuncios").replaceChildren(...[1, 2, 3].map(n => {
      const x = anuncios.find(y => y.orden === n);
      if (!x) return h("a", { href: "#suscripcion" }, h("b", { textContent: "Espacio publicitario" }), h("span", { textContent: "Anúnciate aquí" }));
      const dentro = imagenSegura(x.imagen) ? h("img", { src: x.imagen, alt: x.titulo }) : h("b", { textContent: x.titulo });
      const clase = imagenSegura(x.imagen) ? "con-imagen" : "";
      return seguro(x.enlace) ? h("a", { href: x.enlace, target: "_blank", rel: "noopener sponsored", className: clase }, dentro) : h("div", { className: clase }, dentro);
    }));
  }
  const moverMes = (n) => {
    const [a, m] = mes.split("-").map(Number);
    mes = new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7); diaElegido = null; pintarProgramacion();
  };
  $("mes-antes").onclick = () => moverMes(-1);
  $("mes-despues").onclick = () => moverMes(1);

  // Leyes
  let temaLey = "Todas";
  function formasDeViolencia() {
    const detalle = h("div", { className: "forma-detalle", "aria-live": "polite" });
    const botones = D.formas.map(([nombre, texto]) => h("button", { type: "button", textContent: nombre, "aria-pressed": "false", onclick: (e) => {
      marcar(botones, e.currentTarget);
      detalle.replaceChildren(h("h3", { textContent: nombre }), h("p", { textContent: texto }));
    } }));
    botones[0].click();
    return h("details", {}, h("summary", { textContent: "Ver las 25 formas de violencia" }), h("p", { textContent: "Toca la que se parezca a lo que vives (art. 19)." }), h("div", { className: "formas" }, botones), detalle);
  }
  function pintarLeyes() {
    const q = sinAcentos($("buscar-ley").value.trim());
    const hay = D.leyes.filter(l => (temaLey === "Todas" || l.tema === temaLey) && (!q || q.split(/\s+/).every(p =>
      sinAcentos([l.nombre, l.claves || "", l.tema, l.gaceta, l.resumen, ...l.puntos, ...(l.formas ? D.formas.flat() : [])].join(" ")).includes(p))));
    $("lista-leyes").replaceChildren(...(hay.length ? hay.map(l => h("article", { className: "ley" },
      h("a", { className: "documento", href: l.enlace, target: "_blank", rel: "noopener", "aria-label": `${l.pdf ? "Abrir PDF" : "Abrir enlace"}: ${l.nombre}` }, icono(l.pdf ? "pdf" : "web"), l.pdf ? "PDF" : "Enlace"),
      h("div", {}, h("h3", { textContent: l.nombre }), l.nuevo && h("span", { className: "nuevo", textContent: "Nuevo" }),
        h("p", { textContent: l.resumen }), h("p", { className: "dato", textContent: l.gaceta }),
        h("details", { open: Boolean(q) && hay.length < 3 }, h("summary", { textContent: "Qué te garantiza" }), h("ul", {}, l.puntos.map(p => h("li", { textContent: p })))),
        l.formas && formasDeViolencia())))
      : [h("p", { textContent: "Ninguna ley coincide. Prueba con otra palabra o pide una asesoría." })]));
  }
  opciones($("temas-ley"), ["Todas", ...new Set(D.leyes.map(l => l.tema))], t => { temaLey = t; pintarLeyes(); });
  $("buscar-ley").oninput = pintarLeyes;
  pintarLeyes();

  // Quiénes somos y asesorías
  const retrato = (p) => h("div", { className: "retrato" }, imagenSegura(p?.foto) ? h("img", { src: p.foto, alt: p.nombre, loading: "lazy" }) : h("div", { className: "centro" }, h("div", { style: "display:grid;justify-items:center" }, icono("persona")), hueco("foto")));
  function pintarNosotros() {
    const t = textos(), bloque = (titulo, clave, falta) => (t[clave] || A.prueba) && [titulo && h("h2", { textContent: titulo }), t[clave] ? h("p", { textContent: t[clave] }) : h("p", {}, hueco(falta))];
    $("textos-nosotros").replaceChildren(...[bloque("", "quienes", "presentación del proyecto"), bloque("Misión", "mision", "texto de la misión"), bloque("Visión", "vision", "texto de la visión"), bloque("Objetivos", "objetivos", "lista de objetivos")].flat().filter(Boolean));
    const faltan = A.prueba ? Math.max(0, 4 - personas.length) : 0;
    $("equipo").replaceChildren(...personas.map(p => h("li", {}, retrato(p), h("h3", { textContent: p.nombre }), p.cargo && h("p", { className: "dato", textContent: p.cargo }))),
      ...Array.from({ length: faltan }, () => h("li", {}, retrato(), hueco("nombre"))));
  }

  let area = "Legal";
  function pintarAsesorias() {
    $("areas").replaceChildren(...D.areas.map(a => h("button", { type: "button", textContent: a.nombre, "aria-pressed": String(a.nombre === area), onclick: () => elegirArea(a.nombre) })));
    const datos = D.areas.find(a => a.nombre === area), gente = personas.filter(p => p.area === area);
    $("perfiles").replaceChildren(...(gente.length ? gente : [null]).map(p => h("article", { className: "perfil" }, h("div", {},
      h("h2", { textContent: datos.titulo }),
      p ? h("p", { className: "nombre", textContent: p.nombre }) : hueco("nombre de quien atiende") || h("p", { textContent: "Escríbenos y te ponemos en contacto con la persona adecuada." }),
      (p?.perfil || A.prueba) && h("h3", { textContent: "Perfil profesional" }), p?.perfil ? h("p", { textContent: p.perfil }) : hueco("perfil profesional")),
      (p?.foto || A.prueba) && retrato(p))));
    $("a-tema").value = datos.titulo;
  }
  function elegirArea(a) { area = a; $("aviso-busqueda").textContent = ""; pintarAsesorias(); }
  $("a-tema").append(...D.areas.map(a => h("option", { textContent: a.titulo })));
  $("a-tema").onchange = (e) => elegirArea(D.areas.find(a => a.titulo === e.target.value).nombre);
  $("buscar-asesoria").oninput = (e) => {
    const q = sinAcentos(e.target.value.trim());
    if (q.length < 3) { $("aviso-busqueda").textContent = ""; return; }
    const palabras = q.split(/\s+/).filter(p => p.length > 2);
    const puntos = (a) => { const t = sinAcentos([a.nombre, a.claves, ...personas.filter(p => p.area === a.nombre).flatMap(p => [p.nombre, p.perfil])].join(" ")); return palabras.filter(p => t.includes(p)).length; };
    const mejor = [...D.areas].sort((x, y) => puntos(y) - puntos(x))[0];
    if (puntos(mejor)) { elegirArea(mejor.nombre); $("aviso-busqueda").textContent = `Te puede ayudar la ${mejor.titulo.toLowerCase()}.`; }
    else $("aviso-busqueda").textContent = "No encontramos ese tema. Cuéntanoslo en el formulario y te orientamos.";
  };

  // Formularios que abren WhatsApp o el correo con el texto listo. Aquí no se guarda nada.
  function prepararMensaje(e, texto, asunto) {
    e.preventDefault();
    const correo = e.submitter?.value === "correo";
    const enlace = h("a", correo ? { href: `mailto:${C.correo}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}` }
      : { href: wa(texto), target: "_blank", rel: "noopener" });
    enlace.textContent = correo ? "Abrir el correo" : "Abrir WhatsApp";
    enlace.click();
    e.target.querySelector(".aviso").replaceChildren("Falta un paso: pulsa enviar en la ventana que se abrió. Si no se abrió, usa este enlace: ", enlace);
  }
  const v = (id) => $(id).value.trim();
  $("form-asesoria").onsubmit = (e) => prepararMensaje(e, ["Hola, necesito orientación.", v("a-nombre") && `Me llamo ${v("a-nombre")}.`, `Tema: ${v("a-tema")}`,
    v("a-seguro") && `Es seguro responderme: ${v("a-seguro")}`, v("a-mensaje")].filter(Boolean).join("\n"), "Consulta");
  $("form-contacto").onsubmit = (e) => prepararMensaje(e, [v("c-nombre") && `Hola, soy ${v("c-nombre")}.`, v("c-mensaje")].filter(Boolean).join("\n"), "Contacto desde la web");

  // Contacto
  function pintarRedes() {
    document.querySelectorAll("[data-redes]").forEach(caja => caja.replaceChildren(...Object.entries(redes()).filter(([n, u]) => seguro(u) || (n === "TikTok" && A.prueba)).map(([n, u]) => {
      const dentro = [h("i", {}, icono(n.toLowerCase())), n];
      return seguro(u) ? h("a", { href: u, target: "_blank", rel: "noopener" }, dentro) : h("a", { title: "Falta la dirección del perfil" }, dentro);
    })));
  }
  let leaflet, mapa;
  function cargarLeaflet() {
    return leaflet ??= new Promise((ok, mal) => {
      document.head.append(h("link", { rel: "stylesheet", href: "js/vendor/leaflet.css" }));
      document.head.append(h("script", { src: "js/vendor/leaflet.js", onload: () => ok(window.L), onerror: () => { leaflet = null; mal(new Error("Sin mapa")); } }));
    });
  }
  async function pintarMapa() {
    const t = textos(), caja = $("mapa"), lat = Number(t.latitud), lng = Number(t.longitud);
    $("direccion").replaceChildren(t.direccion || hueco("dirección") || "Atención en línea");
    const hay = Boolean(t.latitud && t.longitud);
    caja.hidden = !hay && !A.prueba;
    mapa?.remove(); mapa = null;
    const rotulo = h("span", { className: "rotulo", textContent: "Mapa" });
    if (!hay) { caja.replaceChildren(rotulo, hueco("ubicación para el mapa") || ""); return; }
    try {
      const L = await cargarLeaflet();
      if (vista !== "contacto") return;
      const lienzo = h("div", { className: "lienzo" });
      const mando = (nombre, etiqueta, onclick) => h("button", { type: "button", "aria-label": etiqueta, onclick }, icono(nombre));
      caja.replaceChildren(lienzo, rotulo, h("div", { className: "mandos" },
        mando("mas", "Acercar", () => mapa.zoomIn()), mando("menos", "Alejar", () => mapa.zoomOut()), mando("centrar", "Volver a la ubicación", () => mapa.setView([lat, lng], 16)),
        mando("ampliar", "Pantalla completa", () => document.fullscreenElement ? document.exitFullscreen() : caja.requestFullscreen?.())));
      mapa = L.map(lienzo, { zoomControl: false, scrollWheelZoom: false }).setView([lat, lng], 16);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, referrerPolicy: "strict-origin-when-cross-origin", attribution: "© OpenStreetMap" }).addTo(mapa);
      L.circleMarker([lat, lng], { radius: 11, color: "#fff", weight: 3, fillColor: "#7d5a20", fillOpacity: 1 }).addTo(mapa);
    } catch { caja.replaceChildren(rotulo, externo(`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`, "Abrir el mapa")); }
  }

  // Galería
  function pintarFotos() {
    const lista = fotos.length ? fotos : A.prueba ? [1, 2, 3].map(n => ({ titulo: `Foto ${n}`, vacia: true })) : [];
    document.querySelector(".carrusel").hidden = !lista.length;
    $("fotos").replaceChildren(...lista.map(f => h("article", { className: "lamina" },
      h("div", { className: "foto" }, imagenSegura(f.imagen) ? h("img", { src: f.imagen, alt: f.titulo, loading: "lazy" }) : sello()),
      h("div", {}, h("h2", { textContent: f.titulo }), f.vacia ? hueco("foto y descripción") : h("p", { textContent: f.descripcion })))));
    $("foto-antes").hidden = $("foto-despues").hidden = lista.length < 2;
  }
  const moverFoto = (n) => {
    const c = $("fotos"), total = c.children.length, actual = Math.round(c.scrollLeft / c.clientWidth);
    c.scrollTo({ left: ((actual + n + total) % total) * c.clientWidth });
  };
  $("foto-antes").onclick = () => moverFoto(-1);
  $("foto-despues").onclick = () => moverFoto(1);
  $("fotos").onkeydown = (e) => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); moverFoto(n); } };

  function marcoVideo(x) {
    const yt = idYoutube(x.enlace), play = h("span", { className: "play" });
    if (yt) {
      const mini = h("img", { className: "mini", src: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, alt: "", loading: "lazy", onerror: (e) => e.target.remove() });
      const marco = h("button", { type: "button", className: "marco", "aria-label": `Reproducir ${x.titulo}`, onclick: () => marco.replaceWith(h("div", { className: "marco" }, marcoYoutube(yt, x.titulo, true))) }, sello(), mini, play);
      return marco;
    }
    return seguro(x.enlace) ? h("a", { className: "marco", href: x.enlace, target: "_blank", rel: "noopener", "aria-label": `Ver ${x.titulo}` }, sello(), play) : h("div", { className: "marco" }, sello());
  }
  let temaVideo = "Todos";
  function pintarVideos() {
    const lista = videos.filter(x => temaVideo === "Todos" || x.tema === temaVideo);
    $("lista-videos").replaceChildren(...(lista.length ? lista.map(x => h("article", {}, marcoVideo(x), h("h3", { textContent: x.titulo }),
      h("p", { textContent: [x.tema, soloFecha(x.fecha)].filter(Boolean).join(", ") }), ejemplo(x)))
      : [h("p", { textContent: "Aquí aparecerán los episodios y videos cuando los publiquemos." })]));
  }

  // Noticias, suscripción, donaciones y canales de ayuda
  function pintarNoticias() {
    $("noticias").replaceChildren(...(noticias.length ? noticias.slice(0, 4).map(n => h("article", {}, imagenSegura(n.imagen) && h("img", { src: n.imagen, alt: "", loading: "lazy" }),
      h("h3", { textContent: n.titulo }), h("p", { textContent: n.texto }), seguro(n.enlace) && externo(n.enlace, "Leer más"), h("time", { dateTime: n.fecha, textContent: soloFecha(n.fecha) })))
      : [h("p", { className: "dato", textContent: "Todavía no hay noticias." })]));
  }
  $("form-suscripcion").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target, aviso = form.querySelector(".aviso"), boton = form.querySelector(".boton"), correo = v("s-correo"), nombre = v("s-nombre");
    if (A.prueba) {
      aviso.replaceChildren("Las suscripciones automáticas aún no están activas. ", externo(wa(`Hola, quiero suscribirme.${nombre ? ` Soy ${nombre}.` : ""} Mi correo es ${correo}`), "Suscribirme por WhatsApp"));
      return;
    }
    boton.disabled = true;
    try { await A.suscribir(correo, nombre); form.reset(); aviso.textContent = "Recibimos tu solicitud. Te escribiremos para completar el pago."; }
    catch { aviso.textContent = "No se pudo enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo."; }
    boton.disabled = false;
  };
  // Cuenta: la misma entrada sirve para suscriptoras y equipo. Lo que puede hacer cada una lo decide la base de datos.
  async function pintarCuenta() {
    let estado = "fuera";
    if (!A.prueba) try { estado = await A.sesion(); } catch {}
    $("form-cuenta").hidden = estado !== "fuera";
    $("cuenta-abierta").hidden = estado === "fuera";
    $("ir-panel").hidden = estado !== "equipo";
  }
  $("form-cuenta").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target, aviso = form.querySelector(".aviso"), boton = form.querySelector(".boton");
    if (A.prueba) { aviso.textContent = "Las cuentas se activarán cuando la web tenga su base de datos."; return; }
    boton.disabled = true; aviso.textContent = "";
    try { await A.entrar(v("i-correo"), $("i-clave").value); form.reset(); await pintarCuenta(); }
    catch (err) { aviso.textContent = err.code === "invalid_credentials" ? "El correo o la contraseña no son correctos." : "No se pudo entrar. Revisa tu conexión e inténtalo de nuevo."; }
    boton.disabled = false;
  };
  $("cerrar-sesion").onclick = async () => { await A.salir(); pintarCuenta(); };
  function pintarSuscripcion() {
    const d = ajustes.donaciones || [], t = textos();
    $("precio").textContent = t.precio || C.precio;
    $("texto-suscripcion").replaceChildren(t.suscripcion || hueco("qué incluye la suscripción") || "");
    $("donaciones").replaceChildren(...[d.length ? h("dl", {}, d.map(x => [h("dt", { textContent: x.metodo }), h("dd", { textContent: x.datos })])) : A.prueba && h("p", {}, hueco("cuenta de banco")),
      externo(wa("Hola, quiero hacer una donación a Entre Voces y Soluciones."), d.length ? "Avisar de mi donación" : "Pedir los datos para donar")].filter(Boolean));
  }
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

  async function cargar() {
    const tablas = ["transmisiones", "videos", "noticias", "fotos", "personas", "anuncios"];
    const [a, ...r] = await Promise.allSettled([A.ajustes(), ...tablas.map(t => A.listar(t))]);
    if (a.status === "fulfilled") ajustes = a.value || {};
    [transmisiones, videos, noticias, fotos, personas, anuncios] = r.map((x, i) => x.status === "fulfilled" ? x.value : [transmisiones, videos, noticias, fotos, personas, anuncios][i]);
    pintarContactos(); pintarInicio(); pintarProgramacion(); pintarNosotros(); pintarAsesorias(); pintarRedes(); pintarFotos(); pintarNoticias(); pintarSuscripcion();
    const temas = [...new Set(videos.map(x => x.tema).filter(Boolean))];
    temaVideo = "Todos";
    opciones($("temas-video"), temas.length > 1 ? ["Todos", ...temas] : [], t => { temaVideo = t; pintarVideos(); });
    pintarVideos();
    if (vista === "contacto") pintarMapa();
  }
  addEventListener("hashchange", navegar);
  navegar();
  cargar();
  // Quien tenga la página abierta ve el directo sin recargar.
  if (!A.prueba) setInterval(async () => {
    if (document.hidden || vista !== "inicio") return;
    try { ajustes = await A.ajustes() || {}; pintarInicio(); } catch {}
  }, 6e4);

  // Instalar como app
  let instalador;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); instalador = e; });
  if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) $("instalar").hidden = true;
  $("instalar").onclick = () => {
    const iphone = /iPhone|iPad/.test(navigator.userAgent);
    $("instalar-ya").hidden = !instalador;
    $("pasos-instalar").textContent = instalador ? "" : iphone ? "En Safari, pulsa el botón Compartir y elige «Añadir a pantalla de inicio»." : "En Chrome, abre el menú de los tres puntos y elige «Instalar aplicación» o «Añadir a pantalla de inicio».";
    $("hoja-instalar").showModal();
  };
  $("instalar-ya").onclick = async () => { $("hoja-instalar").close(); await instalador?.prompt(); instalador = null; };
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

  return { $, h, wa, externo, cargar, seguro, imagenSegura, idYoutube, cuando, claveDia, soloFecha };
})();
