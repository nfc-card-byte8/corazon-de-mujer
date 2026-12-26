// Guarda y lee todo lo que el equipo edita: programación, videos, noticias, fotos, personas, publicidad, ajustes y suscripciones.
// Con Supabase configurado usa la base de datos; sin él, ejemplos y el almacenamiento del navegador.
window.EVS_ALMACEN = (() => {
  // Columna por la que se ordena cada tabla y si va de mayor a menor.
  const ORDEN = { transmisiones: ["inicio", false], videos: ["fecha", true], noticias: ["fecha", true], fotos: ["orden", false], personas: ["orden", false], anuncios: ["orden", false], suscripciones: ["creada", true] };

  // Reduce la foto antes de guardarla para que la web cargue rápido con datos móviles.
  async function reducir(archivo, lado, calidad) {
    const foto = await createImageBitmap(archivo).catch(() => { throw new Error("Ese archivo no es una imagen válida. Usa JPG o PNG."); });
    const e = Math.min(1, lado / Math.max(foto.width, foto.height)), lienzo = document.createElement("canvas");
    lienzo.width = Math.round(foto.width * e); lienzo.height = Math.round(foto.height * e);
    const c = lienzo.getContext("2d");
    c.fillStyle = "#fff"; c.fillRect(0, 0, lienzo.width, lienzo.height);
    c.drawImage(foto, 0, 0, lienzo.width, lienzo.height);
    return { lienzo, calidad };
  }

  const { supabaseUrl, supabaseAnonKey } = window.EVS_CONFIG;
  const prueba = !(supabaseUrl && supabaseAnonKey);
  return prueba ? almacenDePrueba() : almacenReal();

  function almacenReal() {
    let cliente;
    const base = () => cliente ??= new Promise((ok, mal) => {
      const s = document.createElement("script");
      s.src = "js/vendor/supabase.js";
      s.onload = () => ok(window.supabase.createClient(supabaseUrl, supabaseAnonKey));
      s.onerror = () => mal(new Error("No se pudo cargar la conexión"));
      document.head.append(s);
    });
    const pedir = async (hacer) => {
      const { data, error } = await hacer(await base());
      if (error) throw error;
      return data;
    };
    // Una edición que las reglas no permiten no da error: simplemente no cambia ninguna fila.
    const cambiar = async (hacer) => {
      const filas = await pedir(hacer);
      if (!filas.length) throw new Error("Sin permiso para hacer este cambio");
    };
    return {
      prueba,
      listar: (tabla) => pedir(b => b.from(tabla).select().order(ORDEN[tabla][0], { ascending: !ORDEN[tabla][1] })),
      ajustes: async () => (await pedir(b => b.from("ajustes").select("datos").eq("id", 1).single())).datos,
      guardar: (tabla, { id, ...datos }) => cambiar(b => id
        ? b.from(tabla).update(datos).eq("id", id).select("id")
        : b.from(tabla).insert(datos).select("id")),
      borrar: (tabla, id) => cambiar(b => b.from(tabla).delete().eq("id", id).select("id")),
      guardarAjustes: (datos) => cambiar(b => b.from("ajustes").update({ datos }).eq("id", 1).select("id")),
      suscribir: async (correo, nombre) => {
        const { error } = await (await base()).rpc("suscribir", { correo, nombre });
        if (error) throw error;
      },
      async subirImagen(archivo) {
        const { lienzo, calidad } = await reducir(archivo, 1600, .82);
        const blob = await new Promise(ok => lienzo.toBlob(ok, "image/jpeg", calidad)), nombre = `${crypto.randomUUID()}.jpg`;
        const deposito = (await base()).storage.from("imagenes"), { error } = await deposito.upload(nombre, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (error) throw error;
        return deposito.getPublicUrl(nombre).data.publicUrl;
      },
      async sesion(zona = "administrador") {
        const b = await base();
        const { data } = await b.auth.getSession();
        if (!data.session) return "fuera";
        const [persona] = await pedir(c => c.from("equipo").select("soporte"));
        return persona && (zona !== "soporte" || persona.soporte) ? "equipo" : "sin-permiso";
      },
      async entrar(email, password) {
        const { error } = await (await base()).auth.signInWithPassword({ email, password });
        if (error) throw error;
      },
      async salir() { await (await base()).auth.signOut(); }
    };
  }

  function almacenDePrueba() {
    const CLAVE = "evs-prueba-2", PASE = "evs-panel-abierto";
    let abierto = ""; // "administrador" o "soporte"; dura hasta cerrar la pestaña. Soporte abre los dos paneles.
    const dia = (n, hora) => {
      const f = new Date(Date.now() + n * 864e5).toLocaleDateString("en-CA", { timeZone: "America/Caracas" });
      return `${f}T${hora}:00-04:00`;
    };
    let datos = {
      transmisiones: [
        { id: "t1", titulo: "Violencia psicológica: cómo reconocerla", descripcion: "Señales que solemos normalizar y qué dice la ley.", inicio: dia(4, "19:00"), ejemplo: true },
        { id: "t2", titulo: "Cómo se pide una medida de protección", descripcion: "El paso a paso, desde la denuncia hasta la medida.", inicio: dia(11, "19:00"), ejemplo: true },
        { id: "t3", titulo: "Embarazo y trabajo: tus derechos", descripcion: "Despido, permisos y descanso pre y postnatal.", inicio: dia(18, "19:00"), ejemplo: true }
      ].map(t => ({ invitada: "", duracion_min: 60, plataforma: "YouTube, Twitch y TikTok", imagen: "", enlace: "", ...t })),
      videos: [
        { id: "v1", titulo: "Aquí irá el título del video", tema: "Podcast", enlace: "", fecha: dia(-3, "00:00").slice(0, 10), ejemplo: true },
        { id: "v2", titulo: "Un episodio sobre leyes", tema: "Leyes", enlace: "", fecha: dia(-10, "00:00").slice(0, 10), ejemplo: true },
        { id: "v3", titulo: "Una entrevista", tema: "Entrevistas", enlace: "", fecha: dia(-17, "00:00").slice(0, 10), ejemplo: true }
      ],
      noticias: window.EVS_DATOS.noticias,
      fotos: [],
      personas: [{ id: "p1", nombre: "Yasmar Nuñez", cargo: "Asesoría legal", area: "Legal", perfil: "", foto: "", orden: 1 }],
      anuncios: [],
      suscripciones: [],
      ajustes: {}
    };
    try { datos = JSON.parse(localStorage.getItem(CLAVE)) || datos; } catch {}
    const fijar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch {} };
    return {
      prueba,
      async listar(tabla) {
        const [col, baja] = ORDEN[tabla], valor = (x) => col === "orden" ? x[col] : new Date(x[col]).getTime();
        return [...datos[tabla]].sort((a, b) => (valor(a) - valor(b)) * (baja ? -1 : 1));
      },
      async subirImagen(archivo) {
        const { lienzo, calidad } = await reducir(archivo, 1000, .7);
        return lienzo.toDataURL("image/jpeg", calidad);
      },
      ajustes: async () => datos.ajustes,
      async guardar(tabla, fila) {
        const { ejemplo, ...limpia } = fila;
        const i = datos[tabla].findIndex(x => x.id === fila.id);
        if (i >= 0) datos[tabla][i] = limpia;
        else datos[tabla].push({ ...limpia, id: "n" + Date.now() });
        fijar();
      },
      async borrar(tabla, id) { datos[tabla] = datos[tabla].filter(x => x.id !== id); fijar(); },
      async guardarAjustes(a) { datos.ajustes = a; fijar(); },
      async sesion(zona = "administrador") {
        if (!window.EVS_CONFIG.clavesPrueba) return "equipo";
        try { abierto = sessionStorage.getItem(PASE) || ""; } catch {}
        return abierto === "soporte" || abierto === zona ? "equipo" : "fuera";
      },
      async entrar(_, clave, zona = "administrador") {
        const claves = window.EVS_CONFIG.clavesPrueba, vale = [zona, "soporte"].find(z => claves[z] === clave);
        if (!vale) throw Object.assign(new Error("Clave incorrecta"), { code: "invalid_credentials" });
        abierto = vale;
        try { sessionStorage.setItem(PASE, vale); } catch {}
      },
      async restaurar(copia) { datos = { ...datos, ...copia }; fijar(); },
      async reiniciar() { try { localStorage.removeItem(CLAVE); } catch {} },
      async salir() { abierto = ""; try { sessionStorage.removeItem(PASE); } catch {} }
    };
  }
})();
