// Mismas reglas que los DTOs de backend-estudiantes (el backend es quien
// decide; esto solo da retroalimentación inmediata en el formulario).

const COEFICIENTES = [2, 1, 2, 1, 2, 1, 2, 1, 2];

/** Cédula ecuatoriana: provincia 01–24 o 30, tercer dígito < 6 y verificador módulo 10. */
export function validarCedula(cedula: string): string | null {
  if (!/^\d{10}$/.test(cedula)) return "Debe tener 10 dígitos";

  const provincia = Number(cedula.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30)) {
    return "Código de provincia inválido (01–24 o 30)";
  }
  if (Number(cedula[2]) >= 6) return "Tercer dígito inválido";

  const suma = COEFICIENTES.reduce((acc, coef, i) => {
    const producto = Number(cedula[i]) * coef;
    return acc + (producto > 9 ? producto - 9 : producto);
  }, 0);
  if ((10 - (suma % 10)) % 10 !== Number(cedula[9])) return "Dígito verificador incorrecto";

  return null;
}

const SOLO_LETRAS = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ]+$/;

export function validarNombre(valor: string): string | null {
  const limpio = valor.trim();
  if (limpio.length < 2) return "Mínimo 2 caracteres";
  if (!SOLO_LETRAS.test(limpio)) return "Solo se permiten letras";
  return null;
}

/** Celular 09XXXXXXXX o convencional 0[2-7]XXXXXXX. Vacío = válido (es opcional). */
export function validarTelefono(telefono: string): string | null {
  if (!telefono) return null;
  return /^(09\d{8}|0[2-7]\d{7})$/.test(telefono)
    ? null
    : "Celular 09XXXXXXXX o convencional 0[2-7]XXXXXXX";
}

export function validarCorreo(correo: string): string | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim()) ? null : "Correo inválido";
}

/** Formato del correo institucional de la ULEAM según el rol. */
export const FORMATO_CORREO: Record<string, string> = {
  ESTUDIANTE: "e + cédula @live.uleam.edu.ec",
  DOCENTE: "nombre.apellido@uleam.edu.ec",
  ADMINISTRADOR: "nombre.apellido@uleam.edu.ec",
};

/**
 * Estudiante: e + su cédula @live.uleam.edu.ec. Docente y administrador:
 * nombre.apellido@uleam.edu.ec (más partes y números al final permitidos).
 * Igual que common/validators/correo-institucional.ts de backend-estudiantes.
 */
export function validarCorreoInstitucional(correo: string, rol: string, cedula: string): string | null {
  const limpio = correo.trim().toLowerCase();
  if (rol === "ESTUDIANTE") {
    const coincide = /^e(\d{10})@live\.uleam\.edu\.ec$/.exec(limpio);
    if (!coincide) return `Debe ser ${FORMATO_CORREO.ESTUDIANTE}`;
    if (/^\d{10}$/.test(cedula) && coincide[1] !== cedula) return `Debe llevar su cédula: e${cedula}@live.uleam.edu.ec`;
    return null;
  }
  return /^[a-z]+(\.[a-z]+)+\d*@uleam\.edu\.ec$/.test(limpio) ? null : `Debe ser ${FORMATO_CORREO.DOCENTE}`;
}
