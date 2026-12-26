// Panel de administración. Se abre en #panel. Los permisos los aplica la base de datos, no esta página.
(() => {
  const { $, h, cargar, seguro, imagenSegura, idYoutube, cuando, claveDia, soloFecha } = window.EVS, A = window.EVS_ALMACEN, C = window.EVS_CONFIG;
  const panel = $("v-panel");
  const REDES = ["Instagram", "YouTube", "Twitch", "TikTok", "Facebook", "Spotify"], CANALES = ["YouTube", "Twitch", "TikTok"];
  let pestana = "En vivo";
  const hoy = () => claveDia(Date.now());

  // Cada apartado editable: su tabla, sus campos y cómo se resume en la lista.
  const APARTADOS = {
    "Programación": {
      tabla: "transmisiones", uno: "transmisión", linea: cuando,
      campos: [
        ["titulo", "Título", { required: true, maxLength: 140 }],
        ["dia", "Fecha", { type: "date", required: true }],
        ["hora", "Hora de Venezuela", { type: "time", required: true, inicial: "19:00" }],
        ["duracion_min", "Duración en minutos", { type: "number", min: 5, max: 720, required: true, inicial: 60 }],
        ["plataforma", "Plataforma", { maxLength: 100, inicial: "YouTube, Twitch y TikTok" }],
        ["descripcion", "Descripción", { area: 3, maxLength: 1000 }],
        ["invitada", "Persona invitada (opcional)", { maxLength: 140 }],
        ["imagen", "Miniatura", { imagen: true }],
        ["enlace", "Enlace de la grabación (opcional)", { type: "url" }]
      ],
      abrir: (t) => ({ ...t, dia: claveDia(t.inicio), hora: new Date(t.inicio).toLocaleTimeString("en-GB", { timeZone: "America/Caracas", hour: "2-digit", minute: "2-digit" }) }),
      cerrar: ({ dia, hora, ...t }) => ({ ...t, inicio: `${dia}T${hora}:00-04:00` })
    },
    "Videos": {
      tabla: "videos", uno: "video", linea: (x) => [x.tema, soloFecha(x.fecha)].filter(Boolean).join(", "), nota: "Se ven en la Galería. El del círculo del inicio se cambia en «Textos y contacto».",
      campos: [["titulo", "Título", { required: true, maxLength: 140 }], ["enlace", "Enlace (YouTube, Instagram, TikTok…)", { type: "url", required: true }], ["tema", "Tema (sirve para filtrar)", { maxLength: 40 }], ["fecha", "Fecha", { type: "date", required: true, inicial: hoy }]]
    },
    "Noticias": {
      tabla: "noticias", uno: "noticia", linea: (x) => soloFecha(x.fecha), nota: "El tablón muestra las cuatro más recientes.",
      campos: [["titulo", "Título", { required: true, maxLength: 140 }], ["texto", "Texto", { area: 4, maxLength: 1000, required: true }], ["fecha", "Fecha", { type: "date", required: true, inicial: hoy }], ["enlace", "Enlace para leer más (opcional)", { type: "url" }], ["imagen", "Imagen (opcional)", { imagen: true }]]
    },
    "Fotos": {
      tabla: "fotos", uno: "foto", linea: (x) => `Posición ${x.orden}`, nota: "No subas fotos de mujeres atendidas sin su permiso por escrito.",
      campos: [["titulo", "Título", { required: true, maxLength: 140 }], ["imagen", "Foto", { imagen: true, obligatoria: true }], ["descripcion", "Descripción", { area: 4, maxLength: 1000 }], ["orden", "Posición", { type: "number", min: 1, max: 999, required: true, inicial: 1 }]]
    },
    "Equipo y asesorías": {
      tabla: "personas", uno: "persona", linea: (x) => [x.cargo, x.area && `sale en Asesorías, ${x.area.toLowerCase()}`].filter(Boolean).join(", "),
      campos: [["nombre", "Nombre", { required: true, maxLength: 100 }], ["cargo", "Cargo", { maxLength: 100 }], ["area", "Asesoría que ofrece", { opciones: [["", "Ninguna, solo es parte del equipo"], ...window.EVS_DATOS.areas.map(a => [a.nombre, a.nombre])] }], ["perfil", "Perfil profesional", { area: 6, maxLength: 3000 }], ["foto", "Foto", { imagen: true }], ["orden", "Posición", { type: "number", min: 1, max: 999, required: true, inicial: 1 }]]
    },
    "Publicidad": {
      tabla: "anuncios", uno: "anuncio", linea: (x) => `Espacio ${x.orden}`, nota: "Hay tres espacios en la página de Programación. El que esté libre invita a anunciarse.",
      campos: [["titulo", "Nombre del anunciante", { required: true, maxLength: 100 }], ["orden", "Espacio", { opciones: [1, 2, 3].map(n => [n, `Espacio ${n}`]), numero: true }], ["imagen", "Imagen (horizontal, el doble de ancha que de alta)", { imagen: true }], ["enlace", "Enlace (opcional)", { type: "url" }]]
    }
  };

  const campo = (id, etiqueta, props = {}, tipo = "input") => [h("label", { htmlFor: id, textContent: etiqueta }), h(tipo, { id, ...props })];
  const valor = (id) => $(id).value.trim();
  function comprobarEnlace(u) { if (u && !seguro(u)) throw new Error("El enlace debe empezar por https://"); return u; }

  function formulario(campos, texto, enviar) {
    const aviso = h("p", { className: "aviso", role: "status" }), boton = h("button", { className: "boton", textContent: texto });
    return h("form", { onsubmit: async (e) => {
      e.preventDefault(); boton.disabled = true; aviso.textContent = "Guardando…";
      try { await enviar(); aviso.textContent = "Guardado. Ya se ve en la web."; cargar(); }
      catch (err) { aviso.textContent = `No se guardó. ${err.message}`; }
      boton.disabled = false;
    } }, campos, h("div", { className: "botones" }, boton), aviso);
  }

  function dibujarCampo([nombre, etiqueta, { inicial, area, imagen, obligatoria, opciones, numero, ...props }], fila) {
    const id = `p-${nombre}`, actual = fila[nombre] ?? (typeof inicial === "function" ? inicial() : inicial) ?? "";
    if (imagen) return [h("label", { htmlFor: id, textContent: etiqueta }), h("input", { id, type: "file", accept: "image/*" }),
      imagenSegura(actual) && h("img", { className: "previa", src: actual, alt: "Imagen actual" }),
      imagenSegura(actual) && !obligatoria && h("label", { className: "casilla", htmlFor: `${id}-quitar` }, h("input", { id: `${id}-quitar`, type: "checkbox" }), h("span", { textContent: "Quitar esta imagen" }))];
    if (opciones) return [h("label", { htmlFor: id, textContent: etiqueta }), h("select", { id }, opciones.map(([v, t]) => h("option", { value: v, textContent: t, selected: v === actual })))];
    return campo(id, etiqueta, { ...props, ...(area && { rows: area }), value: actual }, area ? "textarea" : "input");
  }
  async function leerCampo([nombre, , op], fila) {
    const id = `p-${nombre}`;
    if (op.imagen) {
      const archivo = $(id).files[0];
      if (archivo) return A.subirImagen(archivo);
      if ($(`${id}-quitar`)?.checked) return "";
      if (op.obligatoria && !fila[nombre]) throw new Error("Elige una foto.");
      return fila[nombre] || "";
    }
    if (op.type === "url") return comprobarEnlace(valor(id));
    return op.type === "number" || op.numero ? Number(valor(id)) : valor(id);
  }

  async function vistaApartado({ tabla, uno, linea, nota, campos, abrir = (x) => x, cerrar = (x) => x }) {
    const filas = await A.listar(tabla), zona = h("div");
    const editar = (original) => {
      const fila = original ? abrir(original) : {};
      zona.replaceChildren(h("h3", { textContent: original ? `Editar ${uno}` : `Añadir ${uno}` }), formulario(campos.map(c => dibujarCampo(c, fila)), original ? "Guardar cambios" : "Añadir", async () => {
        const datos = {};
        for (const c of campos) datos[c[0]] = await leerCampo(c, fila);
        if (tabla === "anuncios" && filas.some(x => x.orden === datos.orden && x.id !== original?.id)) throw new Error("Ese espacio ya está ocupado.");
        await A.guardar(tabla, { ...(original && { id: original.id }), ...cerrar(datos) });
        await pintar();
      }));
      if (original) zona.scrollIntoView();
    };
    editar();
    return [nota && h("p", { className: "dato", textContent: nota }), zona, h("h3", { className: "separado", textContent: pestana }),
      ...(filas.length ? filas.map(f => fila(tabla, f, linea, editar)) : [h("p", { textContent: "Todavía no hay nada aquí." })])];
  }

  function botonBorrar(tabla, id, texto, seguroTexto) {
    const b = h("button", { type: "button", className: "menor peligro", textContent: texto, onclick: async () => {
      if (!b.dataset.seguro) { b.dataset.seguro = "1"; b.textContent = seguroTexto; return; }
      b.disabled = true;
      try { await A.borrar(tabla, id); cargar(); pintar(); } catch { b.textContent = "No se pudo eliminar"; }
    } });
    return b;
  }
  function fila(tabla, f, linea, editar) {
    const foto = f.imagen || f.foto;
    return h("div", { className: "fila" }, imagenSegura(foto) && h("img", { src: foto, alt: "" }),
      h("div", {}, h("strong", { textContent: f.titulo || f.nombre }), h("p", { className: "dato", textContent: linea(f) })),
      h("div", { className: "acciones" }, h("button", { type: "button", className: "menor", textContent: "Editar", onclick: () => editar(f) }), botonBorrar(tabla, f.id, "Eliminar", "Sí, eliminar")));
  }

  async function vistaVivo() {
    const a = await A.ajustes();
    return [h("h3", { textContent: a.en_vivo ? "La web muestra que están en vivo" : "Ahora no están en vivo" }),
      h("p", { textContent: "Empieza la transmisión, marca «Estamos en vivo» y guarda. YouTube y Twitch se ven dentro de la web; TikTok aparece como un enlace que abre el directo allí. Al terminar, desmarca la casilla." }),
      !a.redes?.TikTok && !C.tiktok && h("p", { className: "nota", textContent: "Falta el perfil de TikTok. Añádelo en «Donaciones y redes» para que salga su enlace." }),
      formulario([h("label", { className: "casilla", htmlFor: "p-vivo" }, h("input", { id: "p-vivo", type: "checkbox", checked: Boolean(a.en_vivo) }), h("strong", { textContent: "Estamos en vivo" })),
        h("p", { textContent: "Canales de esta transmisión:" }),
        CANALES.map(c => h("label", { className: "casilla", htmlFor: `p-canal-${c}` },
          h("input", { id: `p-canal-${c}`, type: "checkbox", checked: (a.canales_vivo || CANALES).includes(c) }), h("span", { textContent: c }))),
        campo("p-vivo-enlace", "Enlace de otra red o de un video concreto de YouTube (opcional)", { type: "url", value: a.enlace_vivo || "", placeholder: "https://" })],
      "Guardar", async () => {
        const enlace = comprobarEnlace(valor("p-vivo-enlace")), vivo = $("p-vivo").checked, canales = CANALES.filter(c => $(`p-canal-${c}`).checked);
        if (vivo && !canales.length && !enlace) throw new Error("Elige al menos un canal.");
        await A.guardarAjustes({ ...await A.ajustes(), en_vivo: vivo, canales_vivo: canales, enlace_vivo: enlace });
      })];
  }

  async function vistaTextos() {
    const t = (await A.ajustes()).textos || {};
    const largos = [["quienes", "¿Quiénes somos?"], ["mision", "Misión"], ["vision", "Visión"], ["objetivos", "Objetivos"], ["suscripcion", "Qué incluye la suscripción"]];
    return formulario([
      campo("p-portada", "Video de YouTube del círculo del inicio (vacío: se muestra el último de la galería)", { type: "url", value: t.portada ?? C.videoPortada }),
      largos.map(([k, e]) => campo(`p-${k}`, e, { rows: 4, maxLength: 3000, value: t[k] || "" }, "textarea")),
      campo("p-precio", "Precio de la suscripción", { maxLength: 40, value: t.precio || C.precio }),
      h("h3", { className: "separado", textContent: "Dirección y mapa" }),
      h("p", { textContent: "Será pública. Si atienden en persona, valoren poner solo la zona, porque un agresor también puede verla." }),
      campo("p-direccion", "Dirección", { maxLength: 200, value: t.direccion || "" }),
      campo("p-coordenadas", "Coordenadas (en Google Maps, mantén pulsado el lugar y cópialas)", { maxLength: 60, placeholder: "10.5061, -66.9146", value: t.latitud ? `${t.latitud}, ${t.longitud}` : "" })
    ], "Guardar", async () => {
      const c = valor("p-coordenadas"), m = c.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
      if (c && (!m || Math.abs(m[1]) > 90 || Math.abs(m[2]) > 180)) throw new Error("Escribe las coordenadas como 10.5061, -66.9146");
      if (valor("p-portada") && !idYoutube(valor("p-portada"))) throw new Error("El video de portada debe ser un enlace de YouTube.");
      await A.guardarAjustes({ ...await A.ajustes(), textos: { portada: valor("p-portada"), ...Object.fromEntries([...largos.map(([k]) => k), "precio", "direccion"].map(k => [k, valor(`p-${k}`)])), latitud: m?.[1] || "", longitud: m?.[2] || "" } });
    });
  }

  async function vistaAjustes() {
    const a = await A.ajustes(), d = a.donaciones || [], filas = [0, 1, 2, 3];
    return formulario([
      h("h3", { textContent: "Formas de donar" }),
      h("p", { textContent: "Estos datos serán públicos. Escribe solo cuentas de la organización." }),
      filas.map(i => [campo(`p-metodo-${i}`, `Método ${i + 1}`, { value: d[i]?.metodo || "", placeholder: "Cuenta de banco, pago móvil, Zelle…", maxLength: 60 }),
        campo(`p-datos-${i}`, `Datos del método ${i + 1}`, { value: d[i]?.datos || "", rows: 3, maxLength: 400 }, "textarea")]),
      h("h3", { className: "separado", textContent: "Redes sociales" }),
      REDES.map(r => campo(`p-red-${r}`, r, { type: "url", value: a.redes?.[r] || C[r.toLowerCase()] || "", placeholder: "https://" }))
    ], "Guardar", async () => A.guardarAjustes({ ...await A.ajustes(),
      donaciones: filas.map(i => ({ metodo: valor(`p-metodo-${i}`), datos: valor(`p-datos-${i}`) })).filter(x => x.metodo && x.datos),
      redes: Object.fromEntries(REDES.map(r => [r, comprobarEnlace(valor(`p-red-${r}`))]).filter(([, u]) => u)) }));
  }

  async function vistaSuscripciones() {
    const s = await A.listar("suscripciones"), aviso = h("p", { className: "aviso", role: "status" });
    return [h("h3", { textContent: s.length === 1 ? "1 solicitud de suscripción" : `${s.length} solicitudes de suscripción` }),
      h("p", { textContent: "Escríbeles para completar el pago. Son datos personales: si escribes a varias a la vez, pon las direcciones en copia oculta." }),
      s.length ? h("button", { type: "button", className: "menor", textContent: "Copiar todos los correos", onclick: async () => {
        try { await navigator.clipboard.writeText(s.map(x => x.correo).join(", ")); aviso.textContent = "Copiados."; }
        catch { aviso.textContent = "Tu navegador no permitió copiar. Selecciónalos en la lista."; }
      } }) : "", aviso,
      ...s.map(x => h("div", { className: "fila" }, h("div", {}, h("strong", { textContent: x.correo }), h("p", { className: "dato", textContent: x.nombre })), botonBorrar("suscripciones", x.id, "Dar de baja", "Sí, dar de baja")))];
  }

  // Entrada común de Administrador y Soporte técnico. En modo de prueba basta la clave provisional.
  function acceso(zona, alEntrar) {
    const aviso = h("p", { className: "aviso", role: "status" });
    return h("form", { onsubmit: async (e) => {
      e.preventDefault();
      try { await A.entrar(A.prueba ? "" : valor(`${zona}-correo`), $(`${zona}-clave`).value, zona); alEntrar(); }
      catch { aviso.textContent = A.prueba ? "La clave no es correcta." : "El correo o la contraseña no son correctos."; }
    } }, !A.prueba && campo(`${zona}-correo`, "Correo", { type: "email", required: true, autocomplete: "username" }),
      campo(`${zona}-clave`, A.prueba ? "Clave" : "Contraseña", { type: "password", required: true, autocomplete: "current-password" }),
      h("div", { className: "botones" }, h("button", { className: "boton", textContent: "Entrar" })), aviso);
  }
  const SIN_ACCESO = {
    error: "No hay conexión con la base de datos. Inténtalo en unos minutos.",
    "sin-permiso": "Tu cuenta existe, pero todavía no forma parte del equipo. Pide a quien administra la web que la añada."
  };

  async function pintar() {
    let estado;
    try { estado = await A.sesion(); }
    catch { estado = "error"; }
    const hoja = h("div", { className: "hoja" }), partes = [h("div", { className: "titular" }, h("h1", { textContent: "Administrador" }),
      estado !== "fuera" && h("button", { type: "button", className: "menor", textContent: "Cerrar sesión", onclick: async () => { await A.salir(); pintar(); } }))];
    if (A.prueba && estado === "equipo") partes.push(h("p", { className: "nota", textContent: "Modo de prueba: puedes probar todo, pero los cambios solo se ven en este navegador hasta que se conecte la base de datos." }));
    if (estado === "equipo") {
      const vistas = { "En vivo": vistaVivo, ...Object.fromEntries(Object.entries(APARTADOS).map(([n, a]) => [n, () => vistaApartado(a)])), "Textos y contacto": vistaTextos, "Donaciones y redes": vistaAjustes, "Suscripciones": vistaSuscripciones };
      partes.push(h("div", { className: "opciones", role: "group", "aria-label": "Secciones del panel" }, Object.keys(vistas).map(n => h("button", { type: "button", textContent: n, "aria-pressed": String(n === pestana), onclick: () => { pestana = n; pintar(); } }))));
      try { hoja.append(...[await vistas[pestana]()].flat().filter(Boolean)); }
      catch { hoja.append(h("p", { textContent: "No se pudo cargar. Revisa la conexión y vuelve a entrar." })); }
    } else if (estado === "fuera") {
      hoja.append(acceso("administrador", pintar));
    } else {
      hoja.append(h("p", { textContent: SIN_ACCESO[estado] }));
    }
    panel.replaceChildren(...partes, hoja);
  }

  const abrir = () => { if (location.hash === "#panel") pintar(); };
  addEventListener("hashchange", abrir);
  abrir();
  window.EVS_PANEL = { campo, valor, formulario, acceso, SIN_ACCESO };
})();
