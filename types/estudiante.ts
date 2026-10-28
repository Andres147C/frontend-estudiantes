export interface PerfilUsuario {
  sub: number;
  cedula: string;
  correo: string;
  nombres: string;
  apellidos: string;
  rol: string;
}

export type NombreRol = "ADMINISTRADOR" | "DOCENTE" | "ESTUDIANTE";

export interface Rol {
  id: number;
  nombre_rol: NombreRol;
}

export interface Carrera {
  id: number;
  codigo: string;
  nombre: string;
}

export interface Permiso {
  id: number;
  codigo: string;
  modulo: string;
  nombre: string;
  descripcion: string | null;
}

/** GET /estudiantes/catalogos */
export interface Catalogos {
  /** Solo los roles que el usuario actual puede asignar. */
  roles: Rol[];
  carreras: Carrera[];
  permisos: Permiso[];
  misPermisos: string[];
}

export interface Estudiante {
  id: number;
  cedula: string;
  nombres: string;
  apellidos: string;
  telefono?: string | null;
  correo: string;
  activo: boolean;
  /** true si probó que el correo es suyo (código del primer ingreso o recuperación). */
  correo_verificado?: boolean;
  rol: Rol | null;
  carrera: Carrera | null;
  creado_por: number | null;
}

export interface CrearEstudianteInput {
  cedula: string;
  nombres: string;
  apellidos: string;
  telefono?: string;
  correo: string;
  rol_id: number;
  /** Obligatoria solo para ESTUDIANTE. */
  carrera_id: number | null;
}

/** GET /estudiantes/:id/permisos */
export interface PermisosUsuario {
  usuario: Estudiante;
  /** Permisos que ya tiene por su rol o su carrera (no se delegan). */
  base: { codigo: string; origen: "ROL" | "CARRERA" }[];
  delegados: {
    codigo: string;
    otorgado_por: { id: number; nombre: string } | null;
    otorgado_at: string;
    puede_quitar: boolean;
  }[];
  /** Permisos que el usuario actual puede delegarle. */
  asignables: string[];
}

export type EstadoFilaImportada = "NUEVO" | "YA_REGISTRADO" | "ERROR";

/** POST /estudiantes/importar/validar */
export interface ResultadoImportacion {
  filas: {
    /** Número de fila en el Excel (la 1 es el encabezado). */
    fila: number;
    cedula: string;
    nombres: string;
    apellidos: string;
    correo: string;
    telefono: string;
    carrera: string;
    estado: EstadoFilaImportada;
    errores: string[];
  }[];
  resumen: { total: number; nuevos: number; yaRegistrados: number; conErrores: number };
}
