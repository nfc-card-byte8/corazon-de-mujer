// Datos de contacto y conexión. Es lo único que hay que tocar para poner la web en marcha.
window.EVS_CONFIG = {
  correo: "entrevocesysoluciones.tv@gmail.com",
  telefono: "0412-9163080",
  whatsapp: "584129163080", // formato internacional, sin + ni guiones
  youtube: "https://www.youtube.com/channel/UCIV1sDaE-mt_y2GTwgrqyBQ",
  youtubeCanalId: "UCIV1sDaE-mt_y2GTwgrqyBQ", // permite mostrar el directo del canal sin pegar enlace
  twitch: "https://www.twitch.tv/entrevocesysolucionestv",
  tiktok: "https://www.tiktok.com/@entre.voces.soluc",

  precio: "2,99 $",
  videoPortada: "https://www.youtube.com/shorts/rEWa6P7uDV0", // se ve dentro del círculo del inicio; el equipo puede cambiarlo en el panel

  // Claves provisionales de los paneles, solo para el modo de prueba. Este archivo es público: no protegen datos reales.
  // Al conectar Supabase dejan de usarse y cada persona del equipo entra con su correo y contraseña.
  clavesPrueba: { administrador: "1111", soporte: "123Pb" },

  // Se copian de Supabase (Project Settings, API Keys). La clave pública (sb_publishable_… o "anon") puede verse sin riesgo.
  // NUNCA pongas aquí la clave secreta (sb_secret_… o "service_role").
  // Mientras estén vacías, la web funciona en modo de prueba con ejemplos.
  supabaseUrl: "",
  supabaseAnonKey: ""
};
