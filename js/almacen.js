// Guarda y lee calendario, videos, ajustes y suscripciones.
// Con Supabase configurado usa la base de datos; sin él, ejemplos y el almacenamiento del navegador.
window.EVS_ALMACEN = (() => {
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
      transmisiones: () => pedir(b => b.from("transmisiones").select().order("inicio")),
      videos: () => pedir(b => b.from("videos").select().order("fecha", { ascending: false })),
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
      suscripciones: () => pedir(b => b.from("suscripciones").select().order("creada", { ascending: false })),
      async sesion() {
        const b = await base();
        const { data } = await b.auth.getSession();
        if (!data.session) return "fuera";
        return (await pedir(c => c.from("equipo").select("usuario"))).length ? "equipo" : "sin-permiso";
      },
      async entrar(email, password) {
        const { error } = await (await base()).auth.signInWithPassword({ email, password });
        if (error) throw error;
      },
      async salir() { await (await base()).auth.signOut(); }
    };
  }

  function almacenDePrueba() {
    const CLAVE = "evs-prueba";
    const dia = (n, hora) => {
      const f = new Date(Date.now() + n * 864e5).toLocaleDateString("en-CA", { timeZone: "America/Caracas" });
      return `${f}T${hora}:00-04:00`;
    };
    let datos = {
      transmisiones: [
        { id: "t1", titulo: "Violencia psicológica: cómo reconocerla", descripcion: "Señales que solemos normalizar y qué dice la ley.", invitada: "", inicio: dia(4, "19:00"), duracion_min: 60, enlace: "", ejemplo: true },
        { id: "t2", titulo: "Cómo se pide una medida de protección", descripcion: "El paso a paso, desde la denuncia hasta la medida.", invitada: "", inicio: dia(11, "19:00"), duracion_min: 60, enlace: "", ejemplo: true },
        { id: "t3", titulo: "Embarazo y trabajo: tus derechos", descripcion: "Despido, permisos y descanso pre y postnatal.", invitada: "", inicio: dia(18, "19:00"), duracion_min: 60, enlace: "", ejemplo: true }
      ],
      videos: [
        { id: "v1", titulo: "Aquí irá su video más reciente", tema: "Podcast", enlace: "", fecha: dia(-3, "00:00").slice(0, 10), ejemplo: true },
        { id: "v2", titulo: "Un episodio sobre leyes", tema: "Leyes", enlace: "", fecha: dia(-10, "00:00").slice(0, 10), ejemplo: true },
        { id: "v3", titulo: "Una entrevista", tema: "Entrevistas", enlace: "", fecha: dia(-17, "00:00").slice(0, 10), ejemplo: true }
      ],
      ajustes: {}
    };
    try { datos = JSON.parse(localStorage.getItem(CLAVE)) || datos; } catch {}
    const fijar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch {} };
    return {
      prueba,
      transmisiones: async () => [...datos.transmisiones].sort((a, b) => new Date(a.inicio) - new Date(b.inicio)),
      videos: async () => [...datos.videos].sort((a, b) => b.fecha.localeCompare(a.fecha)),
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
      suscripciones: async () => [],
      sesion: async () => "equipo",
      salir: async () => {}
    };
  }
})();
