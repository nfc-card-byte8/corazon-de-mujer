// Panel del equipo. Se abre en #panel. Los permisos los aplica la base de datos, no esta página.
(() => {
  const { $, h, cargar, seguro, cuando } = window.EVS, A = window.EVS_ALMACEN;
  const panel = $("panel"), web = $("web");
  const REDES = ["Instagram", "YouTube", "Twitch", "TikTok", "Facebook", "Spotify"];
  const CANALES = ["YouTube", "Twitch", "TikTok"];
  let pestana = "En vivo";

  async function ruta() {
    const dentro = location.hash === "#panel";
    const estaba = !panel.hidden;
    panel.hidden = !dentro; web.hidden = dentro; $("salir").hidden = dentro;
    if (dentro) { scrollTo(0, 0); await pintar(); }
    else if (estaba && location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }
  addEventListener("hashchange", ruta);

  const campo = (id, etiqueta, props = {}, tipo = "input") => [h("label", { htmlFor: id, textContent: etiqueta }), h(tipo, { id, ...props })];
  const valor = (id) => $(id).value.trim();

  function formulario(campos, texto, enviar) {
    const aviso = h("p", { className: "aviso", role: "status" }), boton = h("button", { className: "boton", textContent: texto });
    return h("form", { onsubmit: async (e) => {
      e.preventDefault(); boton.disabled = true; aviso.textContent = "Guardando…";
      try { await enviar(); aviso.textContent = "Guardado. Ya se ve en la web."; cargar(); }
      catch (err) { aviso.textContent = `No se guardó. ${err.message}`; }
      boton.disabled = false;
    } }, campos, h("div", { className: "botones" }, boton), aviso);
  }

  async function pintar() {
    let estado;
    try { estado = await A.sesion(); }
    catch { estado = "error"; }
    const caja = h("div", { className: "ancho" }), hoja = h("div", { className: "hoja" });
    caja.append(h("div", { className: "cabeza" }, h("h2", { textContent: "Panel del equipo" }),
      h("div", { className: "acciones" }, h("a", { className: "boton", href: "#inicio", textContent: "Ver la web" }),
        !A.prueba && estado !== "fuera" && h("button", { type: "button", className: "menor", textContent: "Cerrar sesión", onclick: async () => { await A.salir(); pintar(); } }))));
    if (A.prueba) caja.append(h("p", { className: "nota", textContent: "Modo de prueba: puedes probar todo, pero los cambios solo se ven en este navegador hasta que se conecte la base de datos." }));
    if (estado === "equipo") {
      const vistas = { "En vivo": vistaVivo, "Calendario": vistaCalendario, "Videos": vistaVideos, "Donaciones y redes": vistaAjustes, "Suscripciones": vistaSuscripciones };
      const botones = Object.keys(vistas).map(n => h("button", { type: "button", textContent: n, "aria-pressed": String(n === pestana), onclick: () => { pestana = n; pintar(); } }));
      caja.append(h("div", { className: "opciones", role: "group", "aria-label": "Secciones del panel" }, botones), hoja);
      try { hoja.append(...[await vistas[pestana]()].flat()); }
      catch { hoja.append(h("p", { textContent: "No se pudo cargar. Revisa la conexión y vuelve a entrar." })); }
    } else if (estado === "fuera") {
      const aviso = h("p", { className: "aviso", role: "status" });
      hoja.append(h("form", { onsubmit: async (e) => {
        e.preventDefault();
        try { await A.entrar(valor("p-correo"), $("p-clave").value); pintar(); }
        catch { aviso.textContent = "El correo o la contraseña no son correctos."; }
      } }, campo("p-correo", "Correo", { type: "email", required: true, autocomplete: "username" }),
        campo("p-clave", "Contraseña", { type: "password", required: true, autocomplete: "current-password" }),
        h("div", { className: "botones" }, h("button", { className: "boton", textContent: "Entrar" })), aviso));
      caja.append(hoja);
    } else {
      hoja.append(h("p", { textContent: estado === "error" ? "No hay conexión con la base de datos. Inténtalo en unos minutos."
        : "Tu cuenta existe, pero todavía no forma parte del equipo. Pide a quien administra la web que la añada." }));
      caja.append(hoja);
    }
    panel.replaceChildren(caja);
  }

  async function vistaVivo() {
    const a = await A.ajustes();
    return [h("h3", { textContent: a.en_vivo ? "La web muestra que están en vivo" : "Ahora no están en vivo" }),
      h("p", { textContent: "Empieza la transmisión, marca «Estamos en vivo» y guarda. YouTube y Twitch se ven dentro de la web; TikTok aparece como un botón que abre el directo allí. Al terminar, desmarca la casilla." }),
      !a.redes?.TikTok && !window.EVS_CONFIG.tiktok && h("p", { className: "nota", textContent: "Falta el perfil de TikTok. Añádelo en «Donaciones y redes» para que salga su botón." }),
      formulario([h("label", { className: "casilla", htmlFor: "p-vivo" }, h("input", { id: "p-vivo", type: "checkbox", checked: Boolean(a.en_vivo) }), h("strong", { textContent: "Estamos en vivo" })),
        h("p", { textContent: "Canales de esta transmisión:" }),
        CANALES.map(c => h("label", { className: "casilla", htmlFor: `p-canal-${c}` },
          h("input", { id: `p-canal-${c}`, type: "checkbox", checked: (a.canales_vivo || CANALES).includes(c) }), h("span", { textContent: c }))),
        campo("p-vivo-enlace", "Enlace de otra red o de un video concreto de YouTube (opcional)", { type: "url", value: a.enlace_vivo || "", placeholder: "https://" })],
      "Guardar", async () => {
        const enlace = valor("p-vivo-enlace"), vivo = $("p-vivo").checked, canales = CANALES.filter(c => $(`p-canal-${c}`).checked);
        if (enlace && !seguro(enlace)) throw new Error("El enlace debe empezar por https://");
        if (vivo && !canales.length && !enlace) throw new Error("Elige al menos un canal.");
        await A.guardarAjustes({ ...await A.ajustes(), en_vivo: vivo, canales_vivo: canales, enlace_vivo: enlace });
      })].filter(Boolean);
  }

  function lista(tabla, filas, linea, editar) {
    return filas.map(f => {
      const borrar = h("button", { type: "button", className: "menor peligro", textContent: "Eliminar", onclick: async () => {
        if (!borrar.dataset.seguro) { borrar.dataset.seguro = "1"; borrar.textContent = "Sí, eliminar"; return; }
        borrar.disabled = true;
        try { await A.borrar(tabla, f.id); cargar(); pintar(); } catch (e) { borrar.textContent = "No se pudo eliminar"; }
      } });
      return h("div", { className: "fila" }, h("div", {}, h("strong", { textContent: f.titulo }), h("p", { className: "dato", textContent: linea(f) })),
        h("div", { className: "acciones" }, h("button", { type: "button", className: "menor", textContent: "Editar", onclick: () => editar(f) }), borrar));
    });
  }

  async function vistaCalendario() {
    const filas = await A.transmisiones(), zona = h("div");
    const editar = (t = {}) => {
      const d = t.inicio && new Date(t.inicio);
      const hora = d ? d.toLocaleTimeString("en-GB", { timeZone: "America/Caracas", hour: "2-digit", minute: "2-digit" }) : "19:00";
      zona.replaceChildren(h("h3", { textContent: t.id ? "Editar transmisión" : "Nueva transmisión" }), formulario([
        campo("p-titulo", "Título", { required: true, maxLength: 140, value: t.titulo || "" }),
        campo("p-fecha", "Fecha", { type: "date", required: true, value: d ? window.EVS.claveDia(d) : "" }),
        campo("p-hora", "Hora de Venezuela", { type: "time", required: true, value: hora }),
        campo("p-dura", "Duración en minutos", { type: "number", min: 5, max: 720, required: true, value: t.duracion_min || 60 }),
        campo("p-invitada", "Persona invitada (opcional)", { maxLength: 140, value: t.invitada || "" }),
        campo("p-desc", "De qué se hablará (opcional)", { maxLength: 1000, rows: 3, value: t.descripcion || "" }, "textarea"),
        campo("p-enlace", "Enlace de la grabación (opcional)", { type: "url", value: t.enlace || "" })
      ], t.id ? "Guardar cambios" : "Añadir al calendario", async () => {
        const enlace = valor("p-enlace");
        if (enlace && !seguro(enlace)) throw new Error("El enlace debe empezar por https://");
        await A.guardar("transmisiones", { ...(t.id && { id: t.id }), titulo: valor("p-titulo"), descripcion: valor("p-desc"), invitada: valor("p-invitada"),
          inicio: `${valor("p-fecha")}T${valor("p-hora")}:00-04:00`, duracion_min: Number(valor("p-dura")), enlace });
        await pintar();
      }));
      if (t.id) zona.scrollIntoView();
    };
    editar();
    return [zona, h("h3", { className: "separado", textContent: "Transmisiones" }), ...(filas.length ? lista("transmisiones", filas, cuando, editar) : [h("p", { textContent: "Aún no hay ninguna. Añade la primera arriba." })])];
  }

  async function vistaVideos() {
    const filas = await A.videos(), zona = h("div");
    const editar = (v = {}) => {
      zona.replaceChildren(h("h3", { textContent: v.id ? "Editar video" : "Nuevo video" }), formulario([
        campo("p-titulo", "Título", { required: true, maxLength: 140, value: v.titulo || "" }),
        campo("p-enlace", "Enlace (YouTube, Instagram, TikTok…)", { type: "url", required: true, value: v.enlace || "" }),
        campo("p-tema", "Tema (sirve para filtrar)", { maxLength: 40, value: v.tema || "" }),
        campo("p-fecha", "Fecha", { type: "date", required: true, value: v.fecha || window.EVS.claveDia(Date.now()) })
      ], v.id ? "Guardar cambios" : "Añadir a la galería", async () => {
        if (!seguro(valor("p-enlace"))) throw new Error("El enlace debe empezar por https://");
        await A.guardar("videos", { ...(v.id && { id: v.id }), titulo: valor("p-titulo"), enlace: valor("p-enlace"), tema: valor("p-tema"), fecha: valor("p-fecha") });
        await pintar();
      }));
      if (v.id) zona.scrollIntoView();
    };
    editar();
    return [zona, h("h3", { className: "separado", textContent: "Videos" }), ...(filas.length ? lista("videos", filas, v => [v.tema, v.fecha].filter(Boolean).join(", "), editar) : [h("p", { textContent: "Aún no hay ninguno. Añade el primero arriba." })])];
  }

  async function vistaAjustes() {
    const a = await A.ajustes(), d = a.donaciones || [], filas = [0, 1, 2, 3];
    return formulario([
      h("h3", { textContent: "Formas de donar" }),
      h("p", { textContent: "Estos datos serán públicos. Escribe solo cuentas de la organización." }),
      filas.map(i => [campo(`p-metodo-${i}`, `Método ${i + 1}`, { value: d[i]?.metodo || "", placeholder: "Pago móvil, Zelle, PayPal…", maxLength: 60 }),
        campo(`p-datos-${i}`, `Datos del método ${i + 1}`, { value: d[i]?.datos || "", rows: 3, maxLength: 400 }, "textarea")]),
      h("h3", { className: "separado", textContent: "Redes sociales" }),
      REDES.map(r => campo(`p-red-${r}`, r, { type: "url", value: a.redes?.[r] || window.EVS_CONFIG[r.toLowerCase()] || "", placeholder: "https://" }))
    ], "Guardar", async () => A.guardarAjustes({ ...await A.ajustes(),
      donaciones: filas.map(i => ({ metodo: valor(`p-metodo-${i}`), datos: valor(`p-datos-${i}`) })).filter(x => x.metodo && x.datos),
      redes: Object.fromEntries(REDES.map(r => [r, valor(`p-red-${r}`)]).filter(([, u]) => u)) }));
  }

  async function vistaSuscripciones() {
    const s = await A.suscripciones(), aviso = h("p", { className: "aviso", role: "status" });
    return [h("h3", { textContent: s.length === 1 ? "1 persona suscrita" : `${s.length} personas suscritas` }),
      h("p", { textContent: "Son datos personales. Al escribirles, pon las direcciones en copia oculta." }),
      s.length ? h("button", { type: "button", className: "menor", textContent: "Copiar todos los correos", onclick: async () => {
        try { await navigator.clipboard.writeText(s.map(x => x.correo).join(", ")); aviso.textContent = "Copiados."; }
        catch { aviso.textContent = "Tu navegador no permitió copiar. Selecciónalos en la lista."; }
      } }) : "", aviso,
      ...s.map(x => {
        const baja = h("button", { type: "button", className: "menor peligro", textContent: "Dar de baja", onclick: async () => {
          if (!baja.dataset.seguro) { baja.dataset.seguro = "1"; baja.textContent = "Sí, dar de baja"; return; }
          try { await A.borrar("suscripciones", x.id); pintar(); } catch { baja.textContent = "No se pudo"; }
        } });
        return h("div", { className: "fila" }, h("div", {}, h("strong", { textContent: x.correo }), h("p", { className: "dato", textContent: x.nombre })), baja);
      })];
  }

  ruta();
})();
