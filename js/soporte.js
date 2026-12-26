// Soporte técnico. Se abre en #soporte: estado de la web, cambios técnicos y arreglos.
(() => {
  const { $, h, wa, externo, cargar } = window.EVS, A = window.EVS_ALMACEN, C = window.EVS_CONFIG;
  const { campo, valor, formulario, acceso, SIN_ACCESO } = window.EVS_PANEL;
  const panel = $("v-soporte");
  const TABLAS = { transmisiones: "Transmisiones", videos: "Videos", noticias: "Noticias", fotos: "Fotos", personas: "Personas", anuncios: "Anuncios" };
  let seccion = "Estado";

  const errores = [];
  const anotar = (texto) => { errores.unshift(`${new Date().toLocaleTimeString("es-VE")}: ${texto}`); errores.length = Math.min(errores.length, 10); };
  addEventListener("error", (e) => { if (e.message) anotar(e.message); });
  addEventListener("unhandledrejection", (e) => anotar(e.reason?.message || String(e.reason)));

  async function vistaEstado() {
    const cuentas = await Promise.allSettled(Object.keys(TABLAS).map(t => A.listar(t)));
    const falla = cuentas.some(c => c.status === "rejected");
    const sinRed = await navigator.serviceWorker?.getRegistration().catch(() => null);
    const datos = [
      ["Conexión a internet", navigator.onLine ? "Bien" : "Este equipo no tiene internet"],
      ["Base de datos", A.prueba ? "Sin conectar, la web está en modo de prueba" : falla ? "No responde bien" : "Conectada"],
      ["Uso sin conexión", sinRed?.active ? "Activo en este equipo" : "Todavía no está activo en este equipo"],
      ...Object.values(TABLAS).map((n, i) => [n, cuentas[i].status === "fulfilled" ? String(cuentas[i].value.length) : "No se pudo leer"])
    ];
    return [h("h3", { textContent: "Estado de la web" }), h("dl", { className: "estado" }, datos.map(([k, x]) => h("div", {}, h("dt", { textContent: k }), h("dd", { textContent: x })))),
      h("h3", { className: "separado", textContent: "Errores desde que abriste la página" }),
      errores.length ? h("ul", {}, errores.map(e => h("li", { textContent: e }))) : h("p", { textContent: "Ninguno." }),
      h("div", { className: "botones" }, h("button", { type: "button", className: "menor", textContent: "Comprobar de nuevo", onclick: pintar }))];
  }

  async function vistaContacto() {
    const c = (await A.ajustes()).contacto || {};
    return formulario([
      h("h3", { textContent: "Datos de contacto y canal" }),
      h("p", { textContent: "Se cambian a la vez en toda la web. Los enlaces de las redes están en Administrador, «Donaciones y redes»." }),
      campo("t-correo", "Correo", { type: "email", required: true, maxLength: 254, value: c.correo || C.correo }),
      campo("t-telefono", "Teléfono, como se muestra", { required: true, maxLength: 30, value: c.telefono || C.telefono }),
      campo("t-whatsapp", "WhatsApp, con el código del país y solo números", { inputMode: "numeric", required: true, maxLength: 15, value: c.whatsapp || C.whatsapp }),
      campo("t-canal", "Identificador del canal de YouTube para el directo (empieza por UC)", { required: true, maxLength: 24, value: c.youtubeCanalId || C.youtubeCanalId })
    ], "Guardar", async () => {
      const contacto = { correo: valor("t-correo"), telefono: valor("t-telefono"), whatsapp: valor("t-whatsapp"), youtubeCanalId: valor("t-canal") };
      if (!/^[1-9]\d{9,14}$/.test(contacto.whatsapp)) throw new Error("Escribe el WhatsApp solo con números, por ejemplo 584121234567.");
      if (!/^UC[\w-]{22}$/.test(contacto.youtubeCanalId)) throw new Error("El identificador del canal empieza por UC y tiene 24 caracteres.");
      await A.guardarAjustes({ ...await A.ajustes(), contacto });
    });
  }

  async function vistaAviso() {
    const a = (await A.ajustes()).aviso || {};
    return formulario([
      h("h3", { textContent: "Aviso en toda la web" }),
      h("p", { textContent: "Sirve para avisar de un arreglo o de una caída. Solo se ve mientras la casilla esté marcada." }),
      h("label", { className: "casilla", htmlFor: "t-activo" }, h("input", { id: "t-activo", type: "checkbox", checked: Boolean(a.activo) }), h("strong", { textContent: "Mostrar el aviso" })),
      campo("t-aviso", "Texto del aviso", { rows: 2, maxLength: 200, value: a.texto || "" }, "textarea")
    ], "Guardar", async () => {
      const aviso = { activo: $("t-activo").checked, texto: valor("t-aviso") };
      if (aviso.activo && !aviso.texto) throw new Error("Escribe el texto del aviso.");
      await A.guardarAjustes({ ...await A.ajustes(), aviso });
    });
  }

  async function limpiarCopia() {
    const r = await navigator.serviceWorker?.getRegistration().catch(() => null);
    await r?.unregister();
    if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
    location.reload();
  }
  async function descargarCopia() {
    const claves = Object.keys(TABLAS), listas = await Promise.all(claves.map(t => A.listar(t)));
    const copia = { ...Object.fromEntries(claves.map((t, i) => [t, listas[i]])), ajustes: await A.ajustes() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(copia, null, 2)], { type: "application/json" }));
    h("a", { href: url, download: `copia-entre-voces-${new Date().toISOString().slice(0, 10)}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1e4);
  }
  async function leerCopia(archivo) {
    let c;
    try { c = JSON.parse(await archivo.text()); } catch {}
    const lista = (x) => Array.isArray(x) && x.every(f => f && typeof f === "object" && f.id);
    if (!c || !Object.keys(TABLAS).every(t => lista(c[t])) || !c.ajustes || typeof c.ajustes !== "object") throw new Error("Ese archivo no es una copia de esta web.");
    return Object.fromEntries([...Object.keys(TABLAS), "ajustes"].map(k => [k, c[k]]));
  }

  function vistaArreglos() {
    const aviso = h("p", { className: "aviso", role: "status" });
    const accion = (titulo, texto, boton, hacer, confirmar) => {
      const b = h("button", { type: "button", className: confirmar ? "menor peligro" : "menor", textContent: boton, onclick: async () => {
        if (confirmar && !b.dataset.seguro) { b.dataset.seguro = "1"; b.textContent = confirmar; return; }
        aviso.textContent = "";
        try { await hacer(); } catch (err) { aviso.textContent = `No se pudo. ${err.message}`; }
        delete b.dataset.seguro; b.textContent = boton;
      } });
      return h("div", { className: "fila" }, h("div", {}, h("strong", { textContent: titulo }), h("p", { className: "dato", textContent: texto })), h("div", { className: "acciones" }, b));
    };
    const archivo = h("input", { type: "file", accept: "application/json,.json", hidden: true, onchange: async () => {
      const f = archivo.files[0]; archivo.value = "";
      if (!f) return;
      try { await A.restaurar(await leerCopia(f)); cargar(); aviso.textContent = "Copia recuperada. Ya se ve en la web."; }
      catch (err) { aviso.textContent = `No se recuperó. ${err.message}`; }
    } });
    return [h("h3", { textContent: "Arreglos" }),
      accion("La web se ve vieja o rota", "Borra lo que este equipo tenía guardado y vuelve a cargar la última versión. No toca el contenido.", "Actualizar este equipo", limpiarCopia),
      accion("Copia de seguridad", "Descarga el contenido y los ajustes en un archivo. No incluye las suscripciones, porque son datos personales.", "Descargar copia", descargarCopia),
      A.prueba && accion("Recuperar una copia", "Cambia el contenido de este navegador por el del archivo.", "Elegir archivo", async () => archivo.click(), "Sí, reemplazar el contenido"),
      A.prueba && accion("Volver a los ejemplos", "Borra los cambios hechos en este navegador.", "Borrar cambios", async () => { await A.reiniciar(); location.reload(); }, "Sí, borrar mis cambios"),
      A.prueba && archivo, aviso];
  }

  const vistaAccesos = () => [h("h3", { textContent: "Accesos" }),
    [["Contenido de la web", "Programación, videos, noticias, fotos, textos, donaciones y redes.", h("a", { href: "#panel", textContent: "Abrir Administrador" })],
      ["Código", "Para cambios de diseño o de funcionamiento. Lo que se guarda en la rama main sale en la web.", externo("https://github.com/nfc-card-byte8/corazon-de-mujer", "Abrir GitHub")],
      ["Publicación", "Historial de versiones. Desde ahí se puede volver a una versión anterior.", externo("https://vercel.com/dashboard", "Abrir Vercel")],
      ["Base de datos", "Usuarios y contenido, cuando esté conectada.", externo("https://supabase.com/dashboard", "Abrir Supabase")]
    ].map(([t, d, a]) => h("div", { className: "fila" }, h("div", {}, h("strong", { textContent: t }), h("p", { className: "dato", textContent: d })), h("div", { className: "acciones" }, a)))];

  async function pintar() {
    let estado;
    try { estado = await A.sesion("soporte"); }
    catch { estado = "error"; }
    const hoja = h("div", { className: "hoja" }), partes = [h("div", { className: "titular" }, h("h1", { textContent: "Soporte técnico" }),
      estado !== "fuera" && h("button", { type: "button", className: "menor", textContent: "Cerrar sesión", onclick: async () => { await A.salir(); pintar(); } }))];
    if (estado === "equipo") {
      if (A.prueba) partes.push(h("p", { className: "nota", textContent: "Modo de prueba: los cambios solo se ven en este navegador hasta que se conecte la base de datos." }));
      const vistas = { "Estado": vistaEstado, "Contacto y canal": vistaContacto, "Aviso": vistaAviso, "Arreglos": vistaArreglos, "Accesos": vistaAccesos };
      partes.push(h("div", { className: "opciones", role: "group", "aria-label": "Secciones de soporte" }, Object.keys(vistas).map(n => h("button", { type: "button", textContent: n, "aria-pressed": String(n === seccion), onclick: () => { seccion = n; pintar(); } }))));
      try { hoja.append(...[await vistas[seccion]()].flat(2).filter(Boolean)); }
      catch { hoja.append(h("p", { textContent: "No se pudo cargar. Revisa la conexión y vuelve a entrar." })); }
    } else if (estado === "fuera") {
      hoja.append(h("p", { textContent: "Zona del equipo técnico." }), acceso("soporte", pintar),
        h("p", {}, "¿Tienes un problema con la web? ", externo(wa("Hola, necesito soporte técnico con la web de Entre Voces y Soluciones."), "Escríbenos por WhatsApp")));
    } else hoja.append(h("p", { textContent: SIN_ACCESO[estado] }));
    panel.replaceChildren(...partes, hoja);
  }

  const abrir = () => { if (location.hash === "#soporte") pintar(); };
  addEventListener("hashchange", abrir);
  abrir();
})();
