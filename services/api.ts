export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3003";
export const LOGIN_URL = process.env.NEXT_PUBLIC_LOGIN_URL ?? "http://localhost:3000";
/** Único origen al que se escuchan/envían mensajes (el shell de frontend-login). */
export const LOGIN_ORIGIN = new URL(LOGIN_URL).origin;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// El token lo entrega el shell por postMessage y vive solo en memoria:
// no se guarda en localStorage ni viaja en la URL.
let tokenSesion: string | null = null;

export function establecerToken(token: string | null) {
  tokenSesion = token;
}

/** Avisa al shell (frontend-login) que la sesión ya no es válida; él cierra sesión. */
export function notificarSesionExpirada() {
  tokenSesion = null;
  if (typeof window !== "undefined" && window.parent !== window) {
    window.parent.postMessage({ type: "guanabana:sesion-expirada" }, LOGIN_ORIGIN);
  }
}

/** Hace la petición con el token y traduce los errores comunes. */
async function pedir(path: string, options: RequestInit): Promise<Response> {
  if (!tokenSesion) {
    notificarSesionExpirada();
    throw new ApiError("No hay sesión activa", 401);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        // Con FormData el navegador pone el Content-Type (con su boundary).
        ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        Authorization: `Bearer ${tokenSesion}`,
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError("No se pudo conectar con el servidor", 0);
  }

  if (response.status === 401) {
    notificarSesionExpirada();
    throw new ApiError("Tu sesión ha expirado", 401);
  }

  if (response.status === 403) {
    throw new ApiError("No tienes permisos para realizar esta acción", 403);
  }

  if (response.status === 413) {
    throw new ApiError("El archivo es demasiado grande", 413);
  }

  return response;
}

/** Descarga un archivo (p. ej. la plantilla de Excel). */
export async function apiDescargar(path: string): Promise<Blob> {
  const response = await pedir(path, {});
  if (!response.ok) throw new ApiError("No se pudo descargar el archivo", response.status);
  return response.blob();
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await pedir(path, options);

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const mensaje = data.message || "Ocurrió un error en el servidor";
    throw new ApiError(Array.isArray(mensaje) ? mensaje[0] : mensaje, response.status);
  }

  return data as T;
}
