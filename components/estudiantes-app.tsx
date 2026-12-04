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
  WifiOff,
  Users,
  UserCheck,
  UserX,
  Info,
  UserPen,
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
  return <p className="mt-1 text-xs font-medium text-destructive">{mensaje}</p>;
}

/** Iniciales para el avatar de cada usuario. */
const iniciales = (u: Estudiante) =>
  `${u.nombres.trim()[0] ?? ""}${u.apellidos.trim()[0] ?? ""}`.toUpperCase() || "U";

/** Avatar con iniciales; el color depende del rol. */
function Avatar({ usuario }: { usuario: Estudiante }) {
  const rol = usuario.rol?.nombre_rol;
  const color =
    rol === "ADMINISTRADOR"
      ? "bg-tertiary text-tertiary-foreground"
      : rol === "DOCENTE"
        ? "bg-primary text-primary-foreground"
        : "bg-secondary text-secondary-foreground";
  return (
    <span
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${color} ${
        usuario.activo ? "" : "opacity-50 grayscale"
      }`}
    >
      {iniciales(usuario)}
    </span>
  );
}

const ROL_LEGIBLE: Record<NombreRol, string> = {
  ADMINISTRADOR: "Administrador",
  DOCENTE: "Docente",
  ESTUDIANTE: "Estudiante",
};

/** Etiqueta del rol (y la carrera, si tiene). */
function EtiquetaRol({ usuario }: { usuario: Estudiante }) {
  const rol = usuario.rol?.nombre_rol;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {rol && (
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${ESTILO_ROL[rol]}`}>
          {ROL_LEGIBLE[rol]}
        </span>
      )}
      {usuario.carrera && <span className="text-xs text-muted-foreground">{usuario.carrera.nombre}</span>}
    </span>
  );
}

/** Correo del usuario con el ícono de verificado / sin verificar. */
function CorreoUsuario({ usuario }: { usuario: Estudiante }) {
  const verificado = !!usuario.correo_verificado;
  return (
    <p
      className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"
      title={verificado ? "Correo verificado" : "Correo sin verificar: se verifica en su primer ingreso"}
    >
      {verificado ? (
        <MailCheck size={13} className="shrink-0 text-success" aria-label="Correo verificado" />
      ) : (
        <MailWarning size={13} className="shrink-0 text-warning" aria-label="Correo sin verificar" />
      )}
      <span className="truncate">{usuario.correo}</span>
    </p>
  );
}

/** Estado activo/inactivo con un punto de color. */
function EtiquetaEstado({ activo }: { activo: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        activo ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${activo ? "bg-success" : "bg-muted-foreground"}`} />
      {activo ? "Activo" : "Inactivo"}
    </span>
  );
}

/** Botón redondo de acción (editar, permisos, activar). */
function BotonAccion({
  onClick,
  titulo,
  tono,
  children,
}: {
  onClick: () => void;
  titulo: string;
  tono: "tertiary" | "primary" | "peligro" | "exito";
  children: React.ReactNode;
}) {
  const estilo = {
    tertiary: "hover:bg-tertiary hover:text-tertiary-foreground",
    primary: "hover:bg-primary hover:text-primary-foreground",
    peligro: "hover:bg-destructive hover:text-white",
    exito: "hover:bg-success hover:text-white",
  }[tono];
  return (
    <button
      onClick={onClick}
      title={titulo}
      aria-label={titulo}
      className={`flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors ${estilo}`}
    >
      {children}
    </button>
  );
}

/** Ventana de confirmación (reemplaza al confirm() del navegador). */
function Confirmacion({
  titulo,
  mensaje,
  textoBoton,
  peligro,
  onConfirmar,
  onCancelar,
}: {
  titulo: string;
  mensaje: string;
  textoBoton: string;
  peligro: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancelar} />
      <div className="aparecer relative w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-2xl">
        <div
          className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${
            peligro ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"
          }`}
        >
          <Power size={24} />
        </div>
        <h2 className="text-lg font-bold text-foreground">{titulo}</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">{mensaje}</p>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button onClick={onCancelar} className={BOTON_SECUNDARIO}>
            Cancelar
          </button>
          <button
            onClick={onConfirmar}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 ${
              peligro ? "bg-destructive" : "bg-success"
            }`}
          >
            {textoBoton}
          </button>
        </div>
      </div>
    </div>
  );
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
  ADMINISTRADOR: "bg-tertiary/10 text-tertiary",
  DOCENTE: "bg-primary/10 text-primary",
  ESTUDIANTE: "bg-secondary/20 text-leaf",
};

const INPUT =
  "mt-1.5 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm outline-none transition-all placeholder:text-muted-foreground/70 focus:border-secondary focus:ring-4 focus:ring-secondary/20";

const ETIQUETA_CAMPO = "text-sm font-semibold text-foreground";

const BOTON_PRIMARIO =
  "flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-50";

const BOTON_SECUNDARIO =
  "rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted";

/** Pantalla centrada para los estados de carga, sin permiso o sin conexión. */
function PantallaEstado({ icono, titulo, mensaje }: { icono: React.ReactNode; titulo: string; mensaje: string }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <div className="aparecer flex flex-col items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-card text-tertiary shadow-sm ring-1 ring-border">
          {icono}
        </div>
        <div>
          <h1 className="text-lg font-bold text-foreground">{titulo}</h1>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">{mensaje}</p>
        </div>
      </div>
    </main>
  );
}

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

    let sesionRecibida = false;
    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== LOGIN_ORIGIN || event.source !== window.parent) return;

      switch (event.data?.type) {
        case "guanabana:tema":
          if (event.data.tema) setTheme(event.data.tema);
          break;
        case "guanabana:sesion":
          // Llega una vez por cada «listo» repetido: solo se atiende la primera.
          if (sesionRecibida) return;
          sesionRecibida = true;
          clearInterval(repetir);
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
    // El shell incluye el iframe en su HTML, así que este módulo puede cargar antes de que el
    // shell escuche: un único «listo» se perdía y salía «No se pudo cargar el módulo» a los 15 s.
    // Se repite cada segundo (máximo 30) hasta recibir la sesión.
    const avisar = () => window.parent.postMessage({ type: "guanabana:listo" }, LOGIN_ORIGIN);
    let intentos = 1;
    avisar();
    const repetir = setInterval(() => {
      if (++intentos > 30) clearInterval(repetir);
      else avisar();
    }, 1000);
    return () => {
      clearInterval(repetir);
      window.removeEventListener("message", onMessage);
    };
  }, [setTheme]);

  if (estado === "cargando") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="animate-spin text-primary" size={28} />
      </main>
    );
  }

  if (estado === "sin-conexion") {
    return (
      <PantallaEstado
        icono={<WifiOff size={28} />}
        titulo="Servidor no disponible"
        mensaje="No se pudo conectar con el servidor de usuarios o con el de autenticación. Intenta de nuevo en un momento."
      />
    );
  }

  if (estado === "sin-permiso" || !perfil) {
    return (
      <PantallaEstado
        icono={<ShieldOff size={28} />}
        titulo="Acceso no autorizado"
        mensaje="Solo administradores y docentes pueden gestionar usuarios."
      />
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

  /** Usuario al que se le va a cambiar el estado (pendiente de confirmar). */
  const [cambiandoEstado, setCambiandoEstado] = useState<Estudiante | null>(null);

  const toggleEstado = async (usuario: Estudiante) => {
    setCambiandoEstado(null);
    try {
      await cambiarEstadoEstudiante(usuario.id, !usuario.activo);
      recargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo cambiar el estado");
    }
  };

  const visibles = filtroRol ? usuarios.filter((u) => u.rol?.nombre_rol === filtroRol) : usuarios;

  const resumen = [
    { label: esAdmin ? "Usuarios" : "Estudiantes", valor: usuarios.length, icon: Users, color: "bg-primary/10 text-primary" },
    { label: "Activos", valor: usuarios.filter((u) => u.activo).length, icon: UserCheck, color: "bg-success/10 text-success" },
    { label: "Inactivos", valor: usuarios.filter((u) => !u.activo).length, icon: UserX, color: "bg-tertiary/10 text-tertiary" },
  ];

  const FILTROS: { valor: "" | NombreRol; label: string }[] = [
    { valor: "", label: "Todos" },
    { valor: "ADMINISTRADOR", label: "Administradores" },
    { valor: "DOCENTE", label: "Docentes" },
    { valor: "ESTUDIANTE", label: "Estudiantes" },
  ];

  /** Botones de acción de una fila (los mismos en la tabla y en las tarjetas). */
  const acciones = (u: Estudiante) => {
    const rol = u.rol?.nombre_rol;
    const esYo = u.id === perfil.sub;
    return (
      <div className="flex justify-end gap-1.5">
        <BotonAccion onClick={() => abrirEditar(u)} titulo="Editar" tono="tertiary">
          <Pencil size={15} />
        </BotonAccion>
        {rol !== "ADMINISTRADOR" && (
          <BotonAccion onClick={() => setPermisosDe(u)} titulo="Permisos" tono="primary">
            <KeyRound size={15} />
          </BotonAccion>
        )}
        {!esYo && (
          <BotonAccion
            onClick={() => setCambiandoEstado(u)}
            titulo={u.activo ? "Desactivar" : "Activar"}
            tono={u.activo ? "peligro" : "exito"}
          >
            <Power size={15} />
          </BotonAccion>
        )}
      </div>
    );
  };

  return (
    <div className="aparecer mx-auto max-w-[1400px] space-y-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {esAdmin ? "Usuarios" : "Mis estudiantes"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {esAdmin
              ? "Administradores, docentes y estudiantes del sistema, con sus permisos."
              : "Registra estudiantes y delega los permisos que tú tienes."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setImportando(true)} className={`${BOTON_SECUNDARIO} flex items-center gap-2`}>
            <FileSpreadsheet size={17} className="text-leaf" />
            Importar estudiantes
          </button>
          <button onClick={abrirCrear} disabled={!catalogos} className={BOTON_PRIMARIO}>
            <UserPlus size={17} />
            {esAdmin ? "Nuevo usuario" : "Nuevo estudiante"}
          </button>
        </div>
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-3 gap-3">
        {resumen.map(({ label, valor, icon: Icon, color }) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
            <span className={`hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl sm:flex ${color}`}>
              <Icon size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-2xl font-bold tracking-tight text-foreground">{loading ? "—" : valor}</p>
              <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {aviso && (
        <div className="aparecer flex items-start justify-between gap-3 rounded-xl border border-success/30 bg-success/10 p-3.5 text-sm font-medium text-success">
          <span className="flex items-start gap-2">
            <CheckCircle2 size={17} className="mt-px shrink-0" /> {aviso}
          </span>
          <button onClick={() => setAviso("")} aria-label="Cerrar aviso">
            <X size={16} />
          </button>
        </div>
      )}
      {error && (
        <div className="aparecer flex items-start justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/10 p-3.5 text-sm font-medium text-destructive">
          <span className="flex items-start gap-2">
            <AlertCircle size={17} className="mt-px shrink-0" /> {error}
          </span>
          <button onClick={() => setError("")} aria-label="Cerrar error">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative w-full sm:max-w-sm">
            <Search
              size={18}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, cédula o correo…"
              className="w-full rounded-xl border border-input bg-muted/60 py-2.5 pr-3 pl-10 text-sm outline-none transition-all focus:border-secondary focus:bg-card focus:ring-4 focus:ring-secondary/20"
            />
          </div>
          {esAdmin && (
            <div className="flex flex-wrap gap-1.5 rounded-xl bg-muted/60 p-1">
              {FILTROS.map(({ valor, label }) => (
                <button
                  key={label}
                  onClick={() => setFiltroRol(valor)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    filtroRol === valor
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-primary" size={24} />
          </div>
        ) : visibles.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Users size={22} />
            </span>
            <p className="text-sm font-semibold text-foreground">No hay usuarios para mostrar</p>
            <p className="text-xs text-muted-foreground">
              {busqueda ? "Prueba con otra búsqueda." : "Registra el primero con el botón de arriba."}
            </p>
          </div>
        ) : (
          <>
            {/* Escritorio: tabla */}
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="text-xs font-semibold text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-5 py-3">Usuario</th>
                  <th className="px-5 py-3">Cédula</th>
                  <th className="px-5 py-3">Rol / carrera</th>
                  <th className="px-5 py-3">Estado</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibles.map((u) => (
                  <tr key={u.id} className="transition-colors hover:bg-muted/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar usuario={u} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">
                            {u.nombres} {u.apellidos}
                            {u.id === perfil.sub && (
                              <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                Tú
                              </span>
                            )}
                          </p>
                          <CorreoUsuario usuario={u} />
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 font-medium text-foreground tabular-nums">{u.cedula}</td>
                    <td className="px-5 py-3">
                      <EtiquetaRol usuario={u} />
                    </td>
                    <td className="px-5 py-3">
                      <EtiquetaEstado activo={u.activo} />
                    </td>
                    <td className="px-5 py-3">{acciones(u)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pantallas angostas: tarjetas */}
            <ul className="divide-y divide-border md:hidden">
              {visibles.map((u) => (
                <li key={u.id} className="space-y-3 p-4">
                  <div className="flex items-center gap-3">
                    <Avatar usuario={u} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-foreground">
                        {u.nombres} {u.apellidos}
                        {u.id === perfil.sub && <span className="ml-1.5 text-xs text-muted-foreground">(tú)</span>}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{u.cedula}</p>
                      <CorreoUsuario usuario={u} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-2">
                      <EtiquetaRol usuario={u} />
                      <EtiquetaEstado activo={u.activo} />
                    </span>
                    {acciones(u)}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {cambiandoEstado && (
        <Confirmacion
          titulo={cambiandoEstado.activo ? "¿Desactivar usuario?" : "¿Activar usuario?"}
          mensaje={
            cambiandoEstado.activo
              ? `${cambiandoEstado.nombres} ${cambiandoEstado.apellidos}: se cerrarán sus sesiones y no podrá ingresar al sistema.`
              : `${cambiandoEstado.nombres} ${cambiandoEstado.apellidos} podrá volver a ingresar al sistema.`
          }
          textoBoton={cambiandoEstado.activo ? "Desactivar" : "Activar"}
          peligro={cambiandoEstado.activo}
          onConfirmar={() => toggleEstado(cambiandoEstado)}
          onCancelar={() => setCambiandoEstado(null)}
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

      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setModalAbierto(false)} />
          <div className="aparecer relative max-h-[95vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-border p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  {editando ? <UserPen size={20} /> : <UserPlus size={20} />}
                </span>
                <div>
                  <h2 className="text-lg font-bold text-foreground">
                    {editando ? "Editar usuario" : esAdmin ? "Nuevo usuario" : "Nuevo estudiante"}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {editando ? `${editando.nombres} ${editando.apellidos}` : "Completa los datos de la persona"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalAbierto(false)}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={guardar} noValidate className="space-y-4 p-5">
              {errorModal && (
                <div className="flex items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm font-medium text-destructive">
                  <AlertCircle size={16} className="shrink-0" /> {errorModal}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={ETIQUETA_CAMPO}>Rol</label>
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
                        {ROL_LEGIBLE[r.nombre_rol] ?? r.nombre_rol}
                      </option>
                    ))}
                  </select>
                  {editandoseASiMismo && (
                    <p className="mt-1 text-xs text-muted-foreground">No puedes cambiar tu propio rol.</p>
                  )}
                </div>
                {esEstudiante && (
                  <div>
                    <label className={ETIQUETA_CAMPO}>Carrera</label>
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

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={ETIQUETA_CAMPO}>Cédula</label>
                  <input
                    required
                    inputMode="numeric"
                    placeholder="10 dígitos"
                    value={form.cedula}
                    onChange={(e) => setForm({ ...form, cedula: soloDigitos(e.target.value, 10) })}
                    className={INPUT}
                  />
                  <CampoError mensaje={mostrar("cedula")} />
                </div>
                <div>
                  <label className={ETIQUETA_CAMPO}>Teléfono</label>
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

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={ETIQUETA_CAMPO}>Nombres</label>
                  <input
                    required
                    value={form.nombres}
                    onChange={(e) => setForm({ ...form, nombres: e.target.value })}
                    className={INPUT}
                  />
                  <CampoError mensaje={mostrar("nombres")} />
                </div>
                <div>
                  <label className={ETIQUETA_CAMPO}>Apellidos</label>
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
                <label className={ETIQUETA_CAMPO}>Correo electrónico</label>
                <input
                  required
                  type="email"
                  placeholder={rolSeleccionado ? FORMATO_CORREO[rolSeleccionado] : "usuario@uleam.edu.ec"}
                  value={form.correo}
                  onChange={(e) => setForm({ ...form, correo: e.target.value })}
                  className={INPUT}
                />
                <CampoError mensaje={mostrar("correo")} />
              </div>

              {!editando && (
                <div className="flex gap-2.5 rounded-xl bg-accent p-3.5 text-xs leading-relaxed text-accent-foreground">
                  <Info size={16} className="mt-px shrink-0" />
                  <p>
                    La contraseña temporal será su número de cédula. Se le pedirá cambiarla en su primer
                    ingreso. Los permisos se asignan después, con el botón de la llave.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setModalAbierto(false)} className={BOTON_SECUNDARIO}>
                  Cancelar
                </button>
                <button type="submit" disabled={guardando || !formValido} className={BOTON_PRIMARIO}>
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
