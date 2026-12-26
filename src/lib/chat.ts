// Chat en vivo con Tawk.to. Pega aquí el "Direct Chat Link" del panel de Tawk.to
// (Administration › Channels › Chat Widget), con la forma https://tawk.to/chat/<propiedad>/<widget>.
// No es secreto: es el mismo código que el sitio entrega a cada visitante. Vacío = sin chat.
export const TAWK_LINK = "https://tawk.to/chat/6b302d268bcf1f44436f6bfe/1kaq30ni7";

export function tawkSrc(link = TAWK_LINK): string | null {
  const m = link.trim().match(/^https:\/\/tawk\.to\/chat\/([a-z0-9]+)\/([a-z0-9]+)\/?$/i);
  return m ? `https://embed.tawk.to/${m[1]}/${m[2]}` : null;
}

// Orígenes que necesita el widget (se suman a la política de contenido solo si hay chat).
export const TAWK_CSP = {
  script: "https://*.tawk.to https://cdn.jsdelivr.net",
  style: "https://*.tawk.to https://fonts.googleapis.com",
  font: "https://*.tawk.to https://fonts.gstatic.com",
  connect: "https://*.tawk.to wss://*.tawk.to",
  frame: "https://*.tawk.to",
  media: "https://*.tawk.to",
};
