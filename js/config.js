// Datos de contacto y conexión. Es lo único que hay que tocar para poner la web en marcha.
window.EVS_CONFIG = {
  correo: "entrevocesysoluciones.tv@gmail.com",
  telefono: "0412-9163080",
  whatsapp: "584129163080", // formato internacional, sin + ni guiones
  youtube: "https://www.youtube.com/channel/UCIV1sDaE-mt_y2GTwgrqyBQ",
  youtubeCanalId: "UCW42l-RURFzTrYEIhkMQAvA", // canal desde el que se transmite (@EntreVocesSoluciones); puede ser distinto del botón de YouTube
  twitch: "https://www.twitch.tv/entrevocesysolucionestv",
  tiktok: "https://www.tiktok.com/@entre.voces.soluc",

  precio: "2,99 $ al mes",
  videoPortada: "https://www.youtube.com/shorts/rEWa6P7uDV0", // se ve dentro del círculo del inicio; el equipo puede cambiarlo en el panel

  // Se copian de Supabase (Project Settings, API Keys). La clave pública (sb_publishable_… o "anon") puede verse sin riesgo.
  // NUNCA pongas aquí la clave secreta (sb_secret_… o "service_role").
  // Mientras estén vacías, la web funciona en modo de prueba con ejemplos.
  supabaseUrl: "https://aeoxmctckbjkkhbfrvyg.supabase.co",
  supabaseAnonKey: "sb_publishable_6ouAdMFo5_8FD-nYdrCWvA_g85f_ZNe"
};
