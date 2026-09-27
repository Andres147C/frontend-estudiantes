import { apiFetch } from "./api";
import { PerfilUsuario } from "@/types/estudiante";

/** Valida el token recibido del shell y devuelve el perfil del usuario. */
export const obtenerPerfil = () => apiFetch<PerfilUsuario>("/auth/me");
