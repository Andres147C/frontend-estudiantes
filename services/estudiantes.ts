import { apiFetch } from "./api";
import {
  Catalogos,
  Estudiante,
  CrearEstudianteInput,
  PermisosUsuario,
} from "@/types/estudiante";

export const obtenerCatalogos = () => apiFetch<Catalogos>("/estudiantes/catalogos");

export const listarEstudiantes = (busqueda?: string) => {
  const query = busqueda ? `?busqueda=${encodeURIComponent(busqueda)}` : "";
  return apiFetch<Estudiante[]>(`/estudiantes${query}`);
};

export const crearEstudiante = (input: CrearEstudianteInput) =>
  apiFetch<Estudiante>("/estudiantes", {
    method: "POST",
    body: JSON.stringify(input),
  });

export const actualizarEstudiante = (id: number, input: Partial<CrearEstudianteInput>) =>
  apiFetch<Estudiante>(`/estudiantes/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });

export const cambiarEstadoEstudiante = (id: number, activo: boolean) =>
  apiFetch<Estudiante>(`/estudiantes/${id}/estado`, {
    method: "PATCH",
    body: JSON.stringify({ activo }),
  });

export const obtenerPermisos = (id: number) =>
  apiFetch<PermisosUsuario>(`/estudiantes/${id}/permisos`);

/** Reemplaza el conjunto de permisos delegados del usuario. */
export const asignarPermisos = (id: number, permisos: string[]) =>
  apiFetch<PermisosUsuario>(`/estudiantes/${id}/permisos`, {
    method: "PUT",
    body: JSON.stringify({ permisos }),
  });
