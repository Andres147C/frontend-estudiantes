"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import {
  descargarPlantilla,
  importarEstudiantes,
  validarImportacion,
} from "@/services/estudiantes";
import { ApiError } from "@/services/api";
import { EstadoFilaImportada, ResultadoImportacion } from "@/types/estudiante";

/** Mismos límites que backend-estudiantes (importacion.service.ts). */
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_FILAS = 500;

/**
 * Rúbrica del archivo: lo mismo que la hoja «Instrucciones» de la plantilla,
 * resumido. Quien decide es el backend; esto es para que el docente sepa
 * cómo llenar el Excel antes de subirlo.
 */
const RUBRICA = [
  {
    columna: "Cédula",
    obligatoria: true,
    regla: "10 dígitos, cédula ecuatoriana válida. Sin guiones ni espacios.",
    ejemplo: "1300011119",
  },
  {
    columna: "Nombres",
    obligatoria: true,
    regla: "De 2 a 100 caracteres, solo letras (tildes, ñ y espacios sí).",
    ejemplo: "Ana María",
  },
  {
    columna: "Apellidos",
    obligatoria: true,
    regla: "De 2 a 100 caracteres, solo letras (tildes, ñ y espacios sí).",
    ejemplo: "Anchundia Loor",
  },
  {
    columna: "Correo",
    obligatoria: true,
    regla: "Institucional: e + su cédula @live.uleam.edu.ec. Con él inicia sesión.",
    ejemplo: "e1300011119@live.uleam.edu.ec",
  },
  {
    columna: "Teléfono",
    obligatoria: false,
    regla: "Celular 09XXXXXXXX o convencional 0[2-7]XXXXXXX.",
    ejemplo: "0991234567",
  },
  {
    columna: "Carrera",
    obligatoria: true,
    regla: "Elegida de la lista desplegable de la plantilla.",
    ejemplo: "Agropecuaria",
  },
];

const REGLAS_GENERALES = [
  "Una fila por estudiante desde la fila 2, sin cambiar los encabezados de la fila 1.",
  `Máximo ${MAX_FILAS} estudiantes por archivo y 2 MB. Solo archivos .xlsx.`,
  "Si alguna fila tiene errores no se registra a nadie: corrige el Excel y vuelve a subirlo.",
  "Quien ya existe con la misma cédula y el mismo correo se omite.",
  "Todos quedan como ESTUDIANTE, con su cédula como contraseña temporal.",
];

const ESTADO: Record<EstadoFilaImportada, { texto: string; clase: string }> = {
  NUEVO: { texto: "Nuevo", clase: "bg-secondary/20 text-leaf" },
  YA_REGISTRADO: { texto: "Ya registrado", clase: "bg-muted text-muted-foreground" },
  ERROR: { texto: "Con errores", clase: "bg-destructive/10 text-destructive" },
};

export function ImportarModal({
  onCerrar,
  onImportado,
}: {
  onCerrar: () => void;
  onImportado: (mensaje: string) => void;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [ocupado, setOcupado] = useState<"" | "plantilla" | "validando" | "importando">("");
  const [error, setError] = useState("");
  const [verReglas, setVerReglas] = useState(true);
  const [soloErrores, setSoloErrores] = useState(false);

  const bajarPlantilla = async () => {
    setOcupado("plantilla");
    setError("");
    try {
      const blob = await descargarPlantilla();
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = "plantilla-estudiantes.xlsx";
      enlace.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo descargar la plantilla");
    } finally {
      setOcupado("");
    }
  };

  const elegir = async (elegido: File | undefined) => {
    if (!elegido) return;
    setError("");
    setResultado(null);
    setSoloErrores(false);
    if (!/\.xlsx$/i.test(elegido.name)) {
      setError("El archivo debe ser un Excel .xlsx. Descarga la plantilla y llénala.");
      return;
    }
    if (elegido.size > MAX_BYTES) {
      setError("El archivo pesa más de 2 MB.");
      return;
    }
    setArchivo(elegido);
    setOcupado("validando");
    try {
      const datos = await validarImportacion(elegido);
      setResultado(datos);
      setVerReglas(false);
      setSoloErrores(datos.resumen.conErrores > 0);
    } catch (err) {
      setArchivo(null);
      setError(err instanceof ApiError ? err.message : "No se pudo revisar el archivo");
    } finally {
      setOcupado("");
    }
  };

  const importar = async () => {
    if (!archivo || !resultado) return;
    setOcupado("importando");
    setError("");
    try {
      const { registrados, omitidos } = await importarEstudiantes(archivo);
      const extra = omitidos ? ` ${omitidos} ya estaban registrados y se omitieron.` : "";
      onImportado(
        `Se registraron ${registrados} estudiantes.${extra} Su contraseña temporal es su número de cédula; se les pedirá cambiarla en su primer ingreso.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo importar el archivo");
    } finally {
      setOcupado("");
    }
  };

  const reiniciar = () => {
    setArchivo(null);
    setResultado(null);
    setError("");
    if (entrada.current) entrada.current.value = "";
  };

  const resumen = resultado?.resumen;
  const filas = resultado
    ? soloErrores
      ? resultado.filas.filter((f) => f.estado === "ERROR")
      : resultado.filas
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCerrar} />
      <div className="aparecer relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-border p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Importar estudiantes desde Excel</h2>
              <p className="text-xs text-muted-foreground">
                Descarga la plantilla, llénala siguiendo las reglas y súbela aquí.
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

        <div className="custom-scrollbar flex-1 space-y-4 overflow-y-auto p-5">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-sm font-medium text-destructive">
              <AlertCircle size={15} className="shrink-0" /> {error}
            </div>
          )}

          {/* 1. Plantilla y rúbrica */}
          <section className="overflow-hidden rounded-2xl border border-border">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-muted/30 p-4">
              <button
                onClick={() => setVerReglas((v) => !v)}
                className="flex items-center gap-2 text-sm font-bold text-foreground"
              >
                <ChevronDown size={16} className={`transition-transform ${verReglas ? "" : "-rotate-90"}`} />
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">1</span>
                Cómo debe ser el Excel
              </button>
              <button
                onClick={bajarPlantilla}
                disabled={ocupado !== ""}
                className="flex items-center gap-2 rounded-xl border border-primary/30 bg-card px-3.5 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 disabled:opacity-60"
              >
                {ocupado === "plantilla" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                Descargar plantilla
              </button>
            </div>
            {verReglas && (
              <div className="space-y-3 border-t border-border p-4">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead className="text-muted-foreground">
                      <tr>
                        <th className="py-1.5 pr-3 font-bold">Columna</th>
                        <th className="py-1.5 pr-3 font-bold">Obligatoria</th>
                        <th className="py-1.5 pr-3 font-bold">Regla</th>
                        <th className="py-1.5 font-bold">Ejemplo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {RUBRICA.map((r) => (
                        <tr key={r.columna}>
                          <td className="py-1.5 pr-3 font-bold text-foreground">{r.columna}</td>
                          <td className="py-1.5 pr-3">
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${r.obligatoria ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                              {r.obligatoria ? "Sí" : "No"}
                            </span>
                          </td>
                          <td className="py-1.5 pr-3 text-muted-foreground">{r.regla}</td>
                          <td className="py-1.5 font-mono text-foreground">{r.ejemplo}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
                  {REGLAS_GENERALES.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 2. Subir el archivo */}
          {!resultado && (
            <section>
              <p className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">2</span>
                Sube el archivo
              </p>
              <div
                role="button"
                tabIndex={0}
                onClick={() => ocupado === "" && entrada.current?.click()}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && ocupado === "") entrada.current?.click();
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setArrastrando(true);
                }}
                onDragLeave={() => setArrastrando(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setArrastrando(false);
                  if (ocupado === "") elegir(e.dataTransfer.files[0]);
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-12 text-center transition-colors ${
                  arrastrando
                    ? "border-secondary bg-secondary/10"
                    : "border-border hover:border-secondary hover:bg-accent/50"
                }`}
              >
                {ocupado === "validando" ? (
                  <>
                    <Loader2 size={26} className="animate-spin text-primary" />
                    <p className="text-sm font-medium text-foreground">Revisando {archivo?.name}…</p>
                  </>
                ) : (
                  <>
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary">
                      <Upload size={26} />
                    </span>
                    <p className="text-sm font-bold text-foreground">
                      Arrastra aquí el Excel o haz clic para buscarlo
                    </p>
                    <p className="text-xs text-muted-foreground">Archivo .xlsx de hasta 2 MB</p>
                  </>
                )}
              </div>
              <input
                ref={entrada}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(e) => elegir(e.target.files?.[0])}
              />
            </section>
          )}

          {/* 3. Revisión fila por fila */}
          {resultado && resumen && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">3</span>
                  Revisión de <span className="font-mono">{archivo?.name}</span>
                </p>
                <button
                  onClick={reiniciar}
                  disabled={ocupado !== ""}
                  className="flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline disabled:opacity-60"
                >
                  <RotateCcw size={13} /> Subir otro archivo
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-full bg-muted px-3 py-1.5 text-foreground">{resumen.total} filas</span>
                <span className="rounded-full bg-secondary/20 px-3 py-1.5 text-leaf">
                  {resumen.nuevos} nuevos
                </span>
                {resumen.yaRegistrados > 0 && (
                  <span className="rounded-full bg-muted px-3 py-1.5 text-muted-foreground">
                    {resumen.yaRegistrados} ya registrados
                  </span>
                )}
                {resumen.conErrores > 0 && (
                  <span className="rounded-full bg-destructive/10 px-3 py-1.5 text-destructive">
                    {resumen.conErrores} con errores
                  </span>
                )}
                {resumen.conErrores > 0 && (
                  <label className="ml-auto flex cursor-pointer items-center gap-2 font-medium text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={soloErrores}
                      onChange={(e) => setSoloErrores(e.target.checked)}
                      className="accent-primary"
                    />
                    Solo filas con errores
                  </label>
                )}
              </div>

              {resumen.conErrores > 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/10 p-3.5 text-sm font-medium text-destructive">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  Corrige en tu Excel las filas marcadas y vuelve a subirlo. Mientras haya errores no se
                  registra a ningún estudiante.
                </div>
              ) : resumen.nuevos === 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-border bg-muted/40 p-3.5 text-sm font-medium text-muted-foreground">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                  Todos los estudiantes del archivo ya están registrados: no hay nada que importar.
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded-xl border border-success/30 bg-success/10 p-3.5 text-sm font-medium text-success">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                  El archivo está correcto. Revisa los datos y confirma el registro.
                </div>
              )}

              <div className="overflow-x-auto rounded-2xl border border-border">
                <table className="w-full min-w-[720px] text-left text-xs">
                  <thead className="border-b border-border bg-muted/40 font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Fila</th>
                      <th className="px-3 py-2">Cédula</th>
                      <th className="px-3 py-2">Nombre</th>
                      <th className="px-3 py-2">Correo</th>
                      <th className="px-3 py-2">Carrera</th>
                      <th className="px-3 py-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filas.map((f) => (
                      <tr key={f.fila} className={f.estado === "ERROR" ? "bg-destructive/5" : ""}>
                        <td className="px-3 py-2 font-mono text-muted-foreground">{f.fila}</td>
                        <td className="px-3 py-2 font-mono text-foreground">{f.cedula || "—"}</td>
                        <td className="px-3 py-2 text-foreground">
                          {`${f.nombres} ${f.apellidos}`.trim() || "—"}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">{f.correo || "—"}</td>
                        <td className="px-3 py-2 text-muted-foreground">{f.carrera || "—"}</td>
                        <td className="px-3 py-2">
                          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${ESTADO[f.estado].clase}`}>
                            {ESTADO[f.estado].texto}
                          </span>
                          {f.errores.length > 0 && (
                            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-destructive">
                              {f.errores.map((e) => (
                                <li key={e}>{e}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border bg-muted/30 p-4">
          <button
            onClick={onCerrar}
            className="rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            Cancelar
          </button>
          {resultado && (
            <button
              onClick={importar}
              disabled={ocupado !== "" || !resumen || resumen.conErrores > 0 || resumen.nuevos === 0}
              className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {ocupado === "importando" && <Loader2 size={15} className="animate-spin" />}
              Registrar {resumen?.nuevos ?? 0} estudiantes
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
