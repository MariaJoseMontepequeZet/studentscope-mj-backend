import { ErrorApi } from './errores.js';
import { ID_MAXIMO } from './validacion.js';

export const NIVELES = ['Básico', 'Intermedio', 'Avanzado'];
const PRECIO_MAXIMO = 999999.99;
const SEMANAS_MAXIMAS = 520;

function fallar(campos) {
  throw new ErrorApi(400, 'DATOS_INVALIDOS', 'Revisa los datos enviados', campos);
}

function reunir(errores) {
  const campos = {};
  Object.entries(errores).forEach(([campo, mensaje]) => {
    if (mensaje) campos[campo] = mensaje;
  });
  return campos;
}

function errorTexto(valor, etiqueta, maximo, { femenino = false } = {}) {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    return `${etiqueta} es obligatori${femenino ? 'a' : 'o'}`;
  }
  if (valor.trim().length > maximo) return `${etiqueta} no puede superar ${maximo} caracteres`;
  return null;
}

function errorPrecio(valor) {
  const esNumero = typeof valor === 'number' && Number.isFinite(valor);
  if (!esNumero || valor <= 0 || valor > PRECIO_MAXIMO) {
    return `El precio debe ser un número mayor que 0 y hasta ${PRECIO_MAXIMO}`;
  }
  if (Math.round(valor * 100) / 100 !== valor) return 'El precio admite como máximo dos decimales';
  return null;
}

function errorSemanas(valor) {
  const valido = typeof valor === 'number' && Number.isInteger(valor) && valor > 0 && valor <= SEMANAS_MAXIMAS;
  return valido ? null : `Las semanas deben ser un entero entre 1 y ${SEMANAS_MAXIMAS}`;
}

const VALIDADORES_CURSO = {
  nombre: (v) => errorTexto(v, 'El nombre', 120),
  categoria: (v) => errorTexto(v, 'La categoría', 20, { femenino: true }),
  nivel: (v) => (NIVELES.includes(v) ? null : `El nivel debe ser uno de: ${NIVELES.join(', ')}`),
  semanas: errorSemanas,
  plan: (v) => errorTexto(v, 'El plan', 20),
  instructor: (v) => errorTexto(v, 'El instructor', 100),
  descripcion: (v) => errorTexto(v, 'La descripción', 500, { femenino: true })
};

const VALIDADORES_PLAN = {
  nombre: (v) => errorTexto(v, 'El nombre', 20),
  precioUSD: errorPrecio
};

function normalizar(valor) {
  return typeof valor === 'string' ? valor.trim() : valor;
}

function validarCompleto(validadores, cuerpo = {}) {
  const campos = reunir(
    Object.fromEntries(Object.entries(validadores).map(([campo, validar]) => [campo, validar(cuerpo[campo])]))
  );
  if (Object.keys(campos).length > 0) fallar(campos);
  return Object.fromEntries(Object.keys(validadores).map((campo) => [campo, normalizar(cuerpo[campo])]));
}

function validarCambios(validadores, cuerpo = {}) {
  const presentes = Object.keys(validadores).filter((campo) => cuerpo[campo] !== undefined);
  if (presentes.length === 0) fallar({ general: 'No hay cambios que aplicar' });
  const campos = reunir(Object.fromEntries(presentes.map((campo) => [campo, validadores[campo](cuerpo[campo])])));
  if (Object.keys(campos).length > 0) fallar(campos);
  return Object.fromEntries(presentes.map((campo) => [campo, normalizar(cuerpo[campo])]));
}

export const validarCursoNuevo = (cuerpo) => validarCompleto(VALIDADORES_CURSO, cuerpo);
export const validarCambiosCurso = (cuerpo) => validarCambios(VALIDADORES_CURSO, cuerpo);
export const validarPlanNuevo = (cuerpo) => validarCompleto(VALIDADORES_PLAN, cuerpo);
export const validarCambiosPlan = (cuerpo) => validarCambios(VALIDADORES_PLAN, cuerpo);

export function validarIdCurso(valor) {
  const numero = /^\d+$/.test(String(valor)) ? Number(valor) : 0;
  if (!Number.isInteger(numero) || numero <= 0 || numero > ID_MAXIMO) {
    throw new ErrorApi(400, 'DATOS_INVALIDOS', 'El curso no es válido');
  }
  return numero;
}

export function validarNombrePlan(valor) {
  if (typeof valor !== 'string' || valor.trim().length === 0 || valor.length > 20) {
    throw new ErrorApi(404, 'PLAN_NO_ENCONTRADO', 'El plan no existe');
  }
  return valor;
}
