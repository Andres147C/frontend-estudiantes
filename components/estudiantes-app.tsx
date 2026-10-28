"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  UserPlus,
  Search,
  Loader2,
  Pencil,
  Power,
  X,
  AlertCircle,
  CheckCircle2,
  ShieldOff,
  KeyRound,
  FileSpreadsheet,
  MailCheck,
  MailWarning,
} from "lucide-react";
import {
  obtenerCatalogos,
  listarEstudiantes,
  crearEstudiante,
  actualizarEstudiante,
  cambiarEstadoEstudiante,
} from "@/services/estudiantes";
import { obtenerPerfil } from "@/services/auth";
import { LOGIN_URL, LOGIN_ORIGIN, ApiError, establecerToken } from "@/services/api";
import {
  Catalogos,
  Estudiante,
  CrearEstudianteInput,
  NombreRol,
  PerfilUsuario,
} from "@/types/estudiante";
import {
  validarCedula,
  validarNombre,
  validarTelefono,
  validarCorreo,
  validarCorreoInstitucional,
  FORMATO_CORREO,
} from "@/lib/validaciones";
import { PermisosModal } from "@/components/permisos-modal";
import { ImportarModal } from "@/components/importar-modal";

/** Mensaje de error bajo un campo del formulario. */
function CampoError({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null;
  return <p className="mt-1 text-[11px] font-medium text-destructive">{mensaje}</p>;
}

const soloDigitos = (valor: string, max: number) => valor.replace(/\D/g, "").slice(0, max);

const FORM_VACIO: CrearEstudianteInput = {
  cedula: "",
  nombres: "",
  apellidos: "",
  telefono: "",
  correo: "",
  rol_id: 0,
  carrera_id: null,
};

const ESTILO_ROL: Record<NombreRol, string> = {
  ADMINISTRADOR: "bg-destructive/10 text-destructive",
  DOCENTE: "bg-primary/10 text-primary",
  ESTUDIANTE: "bg-muted text-muted-foreground",
};

const INPUT =
  "mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10";

// --- PUERTA DE ACCESO ---
// Este módulo no tiene menú ni login propios: vive incrustado (iframe) en
// /dashboard/usuarios de frontend-login, que le entrega la sesión y el tema
// por postMessage. Ver components/modulo-embebido.tsx en frontend-login.
export default function EstudiantesApp() {
  const [estado, setEstado] = useState<"cargando" | "sin-permiso" | "sin-conexion" | "listo">("cargando");
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const { setTheme } = useTheme();

  useEffect(() => {
    // Abierto directamente (fuera del shell): se envía al sistema principal.
    if (window.parent === window) {
      window.location.replace(`${LOGIN_URL}/dashboard/usuarios`);
      return;
    }

    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== LOGIN_ORIGIN || event.source !== window.parent) return;

      switch (event.data?.type) {
        case "guanabana:tema":
          if (event.data.tema) setTheme(event.data.tema);
          break;
        case "guanabana:sesion":
          establecerToken(event.data.token ?? null);
          try {
            const datos = await obtenerPerfil();
            setPerfil(datos);
            // Administradores y docentes gestionan usuarios; el backend
            // decide qué puede hacer cada uno.
            setEstado(["ADMINISTRADOR", "DOCENTE"].includes(datos.rol) ? "listo" : "sin-permiso");
          } catch (err) {
            // 401: apiFetch ya avisó al shell, que cierra la sesión.
            // 0: este backend no responde; 503: no responde el servicio de autenticación.
            const sinConexion = err instanceof ApiError && (err.status === 0 || err.status === 503);
            setEstado(sinConexion ? "sin-conexion" : "sin-permiso");
          }
          break;
      }
    };

    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "guanabana:listo" }, LOGIN_ORIGIN);
    return () => window.removeEventListener("message", onMessage);
  }, [setTheme]);

  if (estado === "cargando") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="animate-spin text-primary" size={28} />
      </main>
    );
  }

  if (estado === "sin-permiso" || estado === "sin-conexion" || !perfil) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-border bg-card text-destructive">
          <ShieldOff size={26} />
        </div>
        <div>
          <h1 className="text-lg font-bold text-foreground">
            {estado === "sin-conexion" ? "Servidor no disponible" : "Acceso no autorizado"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {estado === "sin-conexion"
              ? "No se pudo conectar con el servidor de usuarios o con el de autenticación. Intenta de nuevo en un momento."
              : "Solo administradores y docentes pueden gestionar usuarios."}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background p-2 lg:p-4">
      <UsuariosTable perfil={perfil} />
    </main>
  );
}

// --- CONTENIDO: tabla, formulario y permisos ---
function UsuariosTable({ perfil }: { perfil: PerfilUsuario }) {
  const esAdmin = perfil.rol === "ADMINISTRADOR";

  const [usuarios, setUsuarios] = useState<Estudiante[]>([]);
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroRol, setFiltroRol] = useState<"" | NombreRol>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<Estudiante | null>(null);
  const [form, setForm] = useState<CrearEstudianteInput>(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [errorModal, setErrorModal] = useState("");
  const [permisosDe, setPermisosDe] = useState<Estudiante | null>(null);
  const [importando, setImportando] = useState(false);
  /** Se incrementa para volver a pedir la lista (después de guardar, etc.). */
  const [recarga, setRecarga] = useState(0);
  const recargar = () => setRecarga((n) => n + 1);

  const roles = catalogos?.roles ?? [];
  const rolSeleccionado = roles.find((r) => r.id === form.rol_id)?.nombre_rol;
  const esEstudiante = rolSeleccionado === "ESTUDIANTE";
  const editandoseASiMismo = editando?.id === perfil.sub;

  // Al editar, la cédula solo se valida si cambió: así se puede editar a
  // usuarios antiguos cuya cédula no cumple la validación actual.
  const cedulaCambio = !editando || form.cedula !== editando.cedula;
  // El correo institucional se exige al crear o si cambia el correo, la
  // cédula o el rol (igual que el backend).
  const exigirInstitucional =
    !!rolSeleccionado &&
    (!editando || cedulaCambio || form.correo !== editando.correo || form.rol_id !== editando.rol?.id);
  const errores = {
    cedula: cedulaCambio ? validarCedula(form.cedula) : null,
    nombres: validarNombre(form.nombres),
    apellidos: validarNombre(form.apellidos),
    telefono: validarTelefono(form.telefono ?? ""),
    correo:
      validarCorreo(form.correo) ??
      (exigirInstitucional ? validarCorreoInstitucional(form.correo, rolSeleccionado ?? "", form.cedula) : null),
    rol_id: form.rol_id ? null : "Selecciona un rol",
    carrera_id: esEstudiante && !form.carrera_id ? "Selecciona la carrera" : null,
  };
  const formValido = Object.values(errores).every((e) => e === null);
  /** Solo se muestran errores de campos que el usuario ya llenó. */
  const mostrar = (campo: keyof typeof errores) => (form[campo] ? errores[campo] : null);

  // Los catálogos no dependen de la búsqueda: se piden una sola vez.
  useEffect(() => {
    obtenerCatalogos()
      .then(setCatalogos)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Error al cargar los catálogos")
      );
  }, []);

  // La lista se pide 300 ms después de la última tecla, y una respuesta que
  // llega tarde (de una búsqueda anterior) se descarta.
  useEffect(() => {
    let vigente = true;
    const timer = setTimeout(
      async () => {
        setLoading(true);
        setError("");
        try {
          const datos = await listarEstudiantes(busqueda.trim());
          if (vigente) setUsuarios(datos);
        } catch (err) {
          if (vigente) setError(err instanceof ApiError ? err.message : "Error al cargar los datos");
        } finally {
          if (vigente) setLoading(false);
        }
      },
      busqueda ? 300 : 0
    );
    return () => {
      vigente = false;
      clearTimeout(timer);
    };
  }, [busqueda, recarga]);

  const abrirCrear = () => {
    setEditando(null);
    // Un docente solo puede crear estudiantes: el rol queda preseleccionado.
    setForm({ ...FORM_VACIO, rol_id: roles.length === 1 ? roles[0].id : 0 });
    setErrorModal("");
    setModalAbierto(true);
  };

  const abrirEditar = (usuario: Estudiante) => {
    setEditando(usuario);
    setForm({
      cedula: usuario.cedula,
      nombres: usuario.nombres,
      apellidos: usuario.apellidos,
      telefono: usuario.telefono ?? "",
      correo: usuario.correo,
      rol_id: usuario.rol?.id ?? 0,
      carrera_id: usuario.carrera?.id ?? null,
    });
    setErrorModal("");
    setModalAbierto(true);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formValido) return;
    setGuardando(true);
    setErrorModal("");
    // La carrera solo aplica a estudiantes.
    const datos = { ...form, carrera_id: esEstudiante ? form.carrera_id : null };
    try {
      if (editando) {
        // Solo se envían los campos que cambiaron.
        const original: CrearEstudianteInput = {
          cedula: editando.cedula,
          nombres: editando.nombres,
          apellidos: editando.apellidos,
          telefono: editando.telefono ?? "",
          correo: editando.correo,
          rol_id: editando.rol?.id ?? 0,
          carrera_id: editando.carrera?.id ?? null,
        };
        const cambios = Object.fromEntries(
          Object.entries(datos).filter(
            ([campo, valor]) => valor !== original[campo as keyof CrearEstudianteInput]
          )
        ) as Partial<CrearEstudianteInput>;

        if (Object.keys(cambios).length > 0) {
          await actualizarEstudiante(editando.id, cambios);
        }
        setAviso("Usuario actualizado correctamente");
      } else {
        await crearEstudiante(datos);
        setAviso(
          `Usuario registrado. Su contraseña temporal es su número de cédula (${form.cedula}); se le pedirá cambiarla en su primer ingreso.`
        );
      }
      setModalAbierto(false);
      recargar();
    } catch (err) {
      setErrorModal(err instanceof ApiError ? err.message : "No se pudo guardar el usuario");
    } finally {
      setGuardando(false);
    }
  };

  const toggleEstado = async (usuario: Estudiante) => {
    const nombre = `${usuario.nombres} ${usuario.apellidos}`;
    const pregunta = usuario.activo
      ? `¿Desactivar a ${nombre}? Se cerrarán sus sesiones y no podrá ingresar al sistema.`
      : `¿Activar a ${nombre}? Podrá volver a ingresar al sistema.`;
    if (!window.confirm(pregunta)) return;
    try {
      await cambiarEstadoEstudiante(usuario.id, !usuario.activo);
      recargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo cambiar el estado");
    }
  };

  const visibles = filtroRol ? usuarios.filter((u) => u.rol?.nombre_rol === filtroRol) : usuarios;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground">
            {esAdmin ? "Usuarios" : "Mis estudiantes"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {esAdmin
              ? "Administradores, docentes y estudiantes del sistema, con sus permisos."
              : "Registra estudiantes y delega los permisos que tú tienes."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setImportando(true)}
            className="flex items-center gap-2 rounded-md border border-primary/40 bg-card px-4 py-2.5 text-sm font-bold text-primary shadow-sm hover:bg-primary/10"
          >
            <FileSpreadsheet size={16} />
            Importar estudiantes
          </button>
          <button
            onClick={abrirCrear}
            disabled={!catalogos}
            className="flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-sm hover:bg-primary/90 disabled:opacity-60"
          >
            <UserPlus size={16} />
            {esAdmin ? "Nuevo usuario" : "Nuevo estudiante"}
          </button>
        </div>
      </div>

      {aviso && (
        <div className="mb-4 flex items-start justify-between gap-3 rounded-md border border-success/30 bg-success/10 p-3 text-sm font-medium text-success">
          <span className="flex items-center gap-2">
            <CheckCircle2 size={16} /> {aviso}
          </span>
          <button onClick={() => setAviso("")}>
            <X size={15} />
          </button>
        </div>
      )}
      {error && (
        <div className="mb-4 flex items-start justify-between gap-3 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm font-medium text-destructive">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </span>
          <button onClick={() => setError("")}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, cédula o correo..."
            className="w-full rounded-md border border-input bg-card py-2.5 pr-3 pl-9 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
        </div>
        {esAdmin && (
          <select
            value={filtroRol}
            onChange={(e) => setFiltroRol(e.target.value as "" | NombreRol)}
            className="rounded-md border border-input bg-card px-3 py-2.5 text-sm outline-none focus:border-primary"
          >
            <option value="">Todos los roles</option>
            <option value="ADMINISTRADOR">Administradores</option>
            <option value="DOCENTE">Docentes</option>
            <option value="ESTUDIANTE">Estudiantes</option>
          </select>
        )}
      </div>

      <div className="overflow-x-auto rounded-md border border-border bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs font-bold text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-3">Cédula</th>
              <th className="px-4 py-3">Nombre completo</th>
              <th className="px-4 py-3">Rol / carrera</th>
              <th className="px-4 py-3">Correo</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center">
                  <Loader2 className="mx-auto animate-spin text-primary" size={20} />
                </td>
              </tr>
            ) : visibles.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  No hay usuarios para mostrar.
                </td>
              </tr>
            ) : (
              visibles.map((u) => {
                const rol = u.rol?.nombre_rol;
                const esYo = u.id === perfil.sub;
                return (
                  <tr key={u.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-medium text-foreground">{u.cedula}</td>
                    <td className="px-4 py-3 text-foreground">
                      {u.nombres} {u.apellidos}
                      {esYo && <span className="ml-2 text-xs text-muted-foreground">(tú)</span>}
                    </td>
                    <td className="px-4 py-3">
                      {rol && (
                        <span className={`rounded-md px-2 py-1 text-xs font-bold ${ESTILO_ROL[rol]}`}>
                          {rol}
                        </span>
                      )}
                      {u.carrera && (
                        <span className="ml-2 text-xs text-muted-foreground">{u.carrera.nombre}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        {u.correo_verificado ? (
                          <MailCheck size={14} className="shrink-0 text-success" aria-label="Correo verificado" />
                        ) : (
                          <MailWarning size={14} className="shrink-0 text-warning" aria-label="Correo sin verificar" />
                        )}
                        <span title={u.correo_verificado ? "Correo verificado" : "Correo sin verificar: se verifica en su primer ingreso"}>
                          {u.correo}
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-1 text-xs font-bold ${
                          u.activo ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                        }`}
                      >
                        {u.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => abrirEditar(u)}
                          className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-primary"
                          title="Editar"
                        >
                          <Pencil size={15} />
                        </button>
                        {rol !== "ADMINISTRADOR" && (
                          <button
                            onClick={() => setPermisosDe(u)}
                            className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-primary"
                            title="Permisos"
                          >
                            <KeyRound size={15} />
                          </button>
                        )}
                        {!esYo && (
                          <button
                            onClick={() => toggleEstado(u)}
                            className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-primary"
                            title={u.activo ? "Desactivar" : "Activar"}
                          >
                            <Power size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {permisosDe && catalogos && (
        <PermisosModal
          usuario={permisosDe}
          catalogo={catalogos.permisos}
          onCerrar={() => setPermisosDe(null)}
          onGuardado={(mensaje) => {
            setPermisosDe(null);
            setAviso(mensaje);
          }}
        />
      )}

      {importando && (
        <ImportarModal
          onCerrar={() => setImportando(false)}
          onImportado={(mensaje) => {
            setImportando(false);
            setAviso(mensaje);
            recargar();
          }}
        />
      )}

      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
            onClick={() => setModalAbierto(false)}
          />
          <div className="relative max-h-[95vh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">
                {editando ? "Editar usuario" : esAdmin ? "Nuevo usuario" : "Nuevo estudiante"}
              </h2>
              <button
                onClick={() => setModalAbierto(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X size={18} />
              </button>
            </div>

            {errorModal && (
              <div className="mb-3 flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs font-semibold text-destructive">
                <AlertCircle size={15} /> {errorModal}
              </div>
            )}

            <form onSubmit={guardar} noValidate className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-foreground">Rol</label>
                  <select
                    value={form.rol_id || ""}
                    disabled={roles.length === 1 || editandoseASiMismo}
                    onChange={(e) => setForm({ ...form, rol_id: Number(e.target.value) })}
                    className={`${INPUT} disabled:opacity-70`}
                  >
                    <option value="" disabled>
                      Selecciona un rol
                    </option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nombre_rol}
                      </option>
                    ))}
                  </select>
                  {editandoseASiMismo && (
                    <p className="mt-1 text-[11px] text-muted-foreground">No puedes cambiar tu propio rol.</p>
                  )}
                </div>
                {esEstudiante && (
                  <div>
                    <label className="text-xs font-bold text-foreground">Carrera</label>
                    <select
                      value={form.carrera_id ?? ""}
                      onChange={(e) =>
                        setForm({ ...form, carrera_id: e.target.value ? Number(e.target.value) : null })
                      }
                      className={INPUT}
                    >
                      <option value="">Selecciona</option>
                      {catalogos?.carreras.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre}
                        </option>
                      ))}
                    </select>
                    <CampoError mensaje={form.rol_id ? errores.carrera_id : null} />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-foreground">Cédula</label>
                  <input
                    required
                    inputMode="numeric"
                    value={form.cedula}
                    onChange={(e) => setForm({ ...form, cedula: soloDigitos(e.target.value, 10) })}
                    className={INPUT}
                  />
                  <CampoError mensaje={mostrar("cedula")} />
                </div>
                <div>
                  <label className="text-xs font-bold text-foreground">Teléfono</label>
                  <input
                    inputMode="numeric"
                    placeholder="Opcional"
                    value={form.telefono}
                    onChange={(e) => setForm({ ...form, telefono: soloDigitos(e.target.value, 10) })}
                    className={INPUT}
                  />
                  <CampoError mensaje={mostrar("telefono")} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-foreground">Nombres</label>
                  <input
                    required
                    value={form.nombres}
                    onChange={(e) => setForm({ ...form, nombres: e.target.value })}
                    className={INPUT}
                  />
                  <CampoError mensaje={mostrar("nombres")} />
                </div>
                <div>
                  <label className="text-xs font-bold text-foreground">Apellidos</label>
                  <input
                    required
                    value={form.apellidos}
                    onChange={(e) => setForm({ ...form, apellidos: e.target.value })}
                    className={INPUT}
                  />
                  <CampoError mensaje={mostrar("apellidos")} />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-foreground">Correo electrónico</label>
                <input
                  required
                  type="email"
                  placeholder={rolSeleccionado ? FORMATO_CORREO[rolSeleccionado] : ""}
                  value={form.correo}
                  onChange={(e) => setForm({ ...form, correo: e.target.value })}
                  className={INPUT}
                />
                <CampoError mensaje={mostrar("correo")} />
              </div>

              {!editando && (
                <p className="text-xs text-muted-foreground">
                  La contraseña temporal será su número de cédula. Se le pedirá cambiarla en su
                  primer ingreso. Los permisos se asignan después, con el botón de la llave.
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="rounded-md border border-border px-4 py-2.5 text-sm font-bold text-foreground hover:bg-accent"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando || !formValido}
                  className="flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                >
                  {guardando && <Loader2 size={15} className="animate-spin" />}
                  {editando ? "Guardar cambios" : "Registrar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
