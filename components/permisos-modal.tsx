"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, KeyRound, Loader2, X } from "lucide-react";
import { asignarPermisos, obtenerPermisos } from "@/services/estudiantes";
import { ApiError } from "@/services/api";
import { Estudiante, Permiso, PermisosUsuario } from "@/types/estudiante";

const ETIQUETA_ORIGEN = { ROL: "Por su rol", CARRERA: "Por su carrera" } as const;

/**
 * Asignación de permisos delegados a un usuario.
 *
 * Cada permiso del catálogo aparece en uno de estos estados:
 *  - Lo tiene por su rol o su carrera → marcado y bloqueado.
 *  - Delegado por otra persona que el usuario actual no puede quitar → bloqueado.
 *  - Delegable por el usuario actual → casilla libre.
 *  - No delegable (un docente no lo tiene) → desmarcado y bloqueado.
 */
export function PermisosModal({
  usuario,
  catalogo,
  onCerrar,
  onGuardado,
}: {
  usuario: Estudiante;
  catalogo: Permiso[];
  onCerrar: () => void;
  onGuardado: (mensaje: string) => void;
}) {
  const [datos, setDatos] = useState<PermisosUsuario | null>(null);
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    obtenerPermisos(usuario.id)
      .then((d) => {
        setDatos(d);
        setSeleccion(new Set(d.delegados.map((x) => x.codigo)));
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "No se pudieron cargar los permisos")
      );
  }, [usuario.id]);

  const porModulo = useMemo(
    () =>
      catalogo.reduce<Record<string, Permiso[]>>((acc, p) => {
        (acc[p.modulo] ??= []).push(p);
        return acc;
      }, {}),
    [catalogo]
  );

  const alternar = (codigo: string) =>
    setSeleccion((prev) => {
      const nueva = new Set(prev);
      if (nueva.has(codigo)) nueva.delete(codigo);
      else nueva.add(codigo);
      return nueva;
    });

  const guardar = async () => {
    setGuardando(true);
    setError("");
    try {
      await asignarPermisos(usuario.id, [...seleccion]);
      onGuardado(`Permisos de ${usuario.nombres} ${usuario.apellidos} actualizados`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudieron guardar los permisos");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCerrar} />
      <div className="aparecer relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-border p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <KeyRound size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Permisos</h2>
              <p className="text-xs text-muted-foreground">
                {usuario.nombres} {usuario.apellidos} · {usuario.rol?.nombre_rol}
                {usuario.carrera ? ` · ${usuario.carrera.nombre}` : ""}
              </p>
            </div>
          </div>
          <button
            onClick={onCerrar}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X size={18} />
          </button>
        </div>

        <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto p-5">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm font-medium text-destructive">
              <AlertCircle size={15} /> {error}
            </div>
          )}

          {!datos && !error && (
            <div className="flex justify-center py-10">
              <Loader2 className="animate-spin text-primary" size={22} />
            </div>
          )}

          {datos &&
            Object.entries(porModulo).map(([modulo, permisos]) => (
              <section key={modulo}>
                <h3 className="mb-2 text-xs font-bold tracking-wide text-leaf uppercase">
                  {modulo}
                </h3>
                <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                  {permisos.map((p) => {
                    const base = datos.base.find((b) => b.codigo === p.codigo);
                    const delegado = datos.delegados.find((d) => d.codigo === p.codigo);
                    const asignable = datos.asignables.includes(p.codigo);

                    const marcado = !!base || seleccion.has(p.codigo);
                    const bloqueado =
                      !!base || (delegado ? !delegado.puede_quitar : !asignable);
                    const nota = base
                      ? ETIQUETA_ORIGEN[base.origen]
                      : delegado
                        ? `Delegado por ${delegado.otorgado_por?.nombre ?? "—"}`
                        : !asignable
                          ? "No lo tienes para delegar"
                          : null;

                    return (
                      <li key={p.codigo}>
                        <label
                          className={`flex items-start gap-3 px-4 py-3 transition-colors ${
                            bloqueado ? "cursor-not-allowed opacity-70" : "cursor-pointer hover:bg-muted/40"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={marcado}
                            disabled={bloqueado}
                            onChange={() => alternar(p.codigo)}
                            className="mt-0.5 h-4 w-4 rounded accent-[var(--primary)]"
                          />
                          <span className="flex-1">
                            <span className="block text-sm font-semibold text-foreground">
                              {p.nombre}
                            </span>
                            {p.descripcion && (
                              <span className="block text-xs text-muted-foreground">
                                {p.descripcion}
                              </span>
                            )}
                          </span>
                          {nota && (
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                base
                                  ? "bg-primary/10 text-primary"
                                  : delegado
                                    ? "bg-tertiary/10 text-tertiary"
                                    : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {nota}
                            </span>
                          )}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
        </div>

        <div className="flex justify-end gap-2 border-t border-border bg-muted/30 p-4">
          <button
            type="button"
            onClick={onCerrar}
            className="rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={guardar}
            disabled={!datos || guardando}
            className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {guardando && <Loader2 size={15} className="animate-spin" />}
            Guardar permisos
          </button>
        </div>
      </div>
    </div>
  );
}
