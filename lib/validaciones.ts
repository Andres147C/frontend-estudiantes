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
