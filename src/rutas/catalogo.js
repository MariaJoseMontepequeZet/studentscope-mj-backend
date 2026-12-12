import { Router } from 'express';
import { requiereAdministrador } from '../middleware/sesion.js';
import {
  validarCambiosCurso,
  validarCambiosPlan,
  validarCursoNuevo,
  validarIdCurso,
  validarNombrePlan,
  validarPlanNuevo
} from '../validacionCatalogo.js';

// Cursos y planes de la academia. Verlos requiere sesión; cambiarlos, ser administrador.
// La cuenta de demo no los cambia: la demo restaura estudiantes, no el catálogo.
export function crearRutasCatalogo({ servicio, requiereSesion }) {
  const rutas = Router();
  const soloAdmin = [requiereSesion, requiereAdministrador];

  rutas.get('/planes', requiereSesion, async (req, res) => {
    res.json({ planes: await servicio.listarPlanes() });
  });

  rutas.post('/planes', soloAdmin, async (req, res) => {
    res.status(201).json({ plan: await servicio.crearPlan(validarPlanNuevo(req.body)) });
  });

  rutas.patch('/planes/:nombre', soloAdmin, async (req, res) => {
    const nombre = validarNombrePlan(req.params.nombre);
    res.json({ plan: await servicio.actualizarPlan(nombre, validarCambiosPlan(req.body)) });
  });

  rutas.delete('/planes/:nombre', soloAdmin, async (req, res) => {
    await servicio.eliminarPlan(validarNombrePlan(req.params.nombre));
    res.status(204).end();
  });

  rutas.post('/cursos', soloAdmin, async (req, res) => {
    res.status(201).json({ curso: await servicio.crearCurso(validarCursoNuevo(req.body)) });
  });

  rutas.patch('/cursos/:id', soloAdmin, async (req, res) => {
    const id = validarIdCurso(req.params.id);
    res.json({ curso: await servicio.actualizarCurso(id, validarCambiosCurso(req.body)) });
  });

  rutas.delete('/cursos/:id', soloAdmin, async (req, res) => {
    await servicio.eliminarCurso(validarIdCurso(req.params.id));
    res.status(204).end();
  });

  return rutas;
}
