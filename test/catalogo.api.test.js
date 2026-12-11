import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { crearPool } from '../src/db/pool.js';
import { sembrarEstudiantesDeEjemplo } from '../src/db/sembrar.js';
import { crearRepositorioEstudiantesPg } from '../src/repositorios/estudiantesPg.js';
import { reiniciarEsquema } from './ayudas/baseDatos.js';
import { crearCliente, iniciarApp } from './ayudas/entorno.js';

const urlPruebas = process.env.TEST_DATABASE_URL;

if (!urlPruebas) {
  test('API del catálogo: omitida porque falta TEST_DATABASE_URL', { skip: true }, () => {});
} else {
  const CLAVE = 'Clave12345';
  const CURSO = {
    nombre: 'Repostería Básica',
    categoria: 'cocina',
    nivel: 'Básico',
    semanas: 6,
    plan: 'Básico',
    instructor: 'Lucía Ramírez',
    descripcion: 'Masas, cremas y decoración para empezar.'
  };

  const pool = crearPool({ connectionString: urlPruebas });
  let entorno;
  let admin;
  let usuario;
  let demo;

  async function iniciarSesion(correo, rol) {
    const cliente = crearCliente(entorno.base);
    const respuesta = await cliente.post('/api/auth/registro', { nombre: 'Persona', email: correo, password: CLAVE });
    if (rol === 'administrador') await entorno.repositorio.actualizar(respuesta.cuerpo.usuario.id, { rol });
    return cliente;
  }

  before(async () => {
    entorno = await iniciarApp({
      repositorioEstudiantes: crearRepositorioEstudiantesPg(pool),
      env: { DEMO_HABILITADA: 'true' }
    });
    admin = await iniciarSesion('admin@correo.com', 'administrador');
    usuario = await iniciarSesion('usuario@correo.com', 'usuario');
    await entorno.servicio.asegurarUsuarioDemo();
    demo = crearCliente(entorno.base);
    await demo.post('/api/auth/demo');
  });
  beforeEach(async () => {
    await reiniciarEsquema(pool);
    await sembrarEstudiantesDeEjemplo(pool);
  });
  after(async () => {
    await entorno.cerrar();
    await pool.end();
  });

  describe('permisos', () => {
    test('cualquiera con sesión ve los planes; sin sesión, no', async () => {
      assert.equal((await usuario.get('/api/planes')).estado, 200);
      assert.equal((await crearCliente(entorno.base).get('/api/planes')).estado, 401);
    });

    test('solo el administrador cambia cursos y planes; la demo y un usuario normal no', async () => {
      for (const cliente of [usuario, demo]) {
        assert.equal((await cliente.post('/api/cursos', CURSO)).estado, 403);
        assert.equal((await cliente.patch('/api/cursos/1', { semanas: 2 })).estado, 403);
        assert.equal((await cliente.delete('/api/cursos/1')).estado, 403);
        assert.equal((await cliente.post('/api/planes', { nombre: 'Oro', precioUSD: 10 })).estado, 403);
        assert.equal((await cliente.patch('/api/planes/Básico', { precioUSD: 1 })).estado, 403);
        assert.equal((await cliente.delete('/api/planes/Básico')).estado, 403);
      }
    });
  });

  describe('cursos', () => {
    test('crea un curso con una categoría propia y aparece en el catálogo', async () => {
      const { estado, cuerpo } = await admin.post('/api/cursos', { ...CURSO, nombre: '  Repostería Básica ' });

      assert.equal(estado, 201);
      assert.equal(cuerpo.curso.nombre, 'Repostería Básica');
      assert.equal(cuerpo.curso.categoria, 'cocina');
      assert.equal(cuerpo.curso.precioUSD, 29.99);
      assert.equal(cuerpo.curso.inscritos, 0);
      const { cursos } = (await admin.get('/api/cursos')).cuerpo;
      assert.ok(cursos.some((c) => c.id === cuerpo.curso.id));
    });

    test('rechaza datos incompletos con el error junto a cada campo', async () => {
      const { estado, cuerpo } = await admin.post('/api/cursos', { nombre: '', nivel: 'Experto', semanas: 0 });

      assert.equal(estado, 400);
      assert.deepEqual(Object.keys(cuerpo.campos).sort(), [
        'categoria', 'descripcion', 'instructor', 'nivel', 'nombre', 'plan', 'semanas'
      ]);
    });

    test('rechaza un nombre repetido sin distinguir mayúsculas y un plan que no existe', async () => {
      const repetido = await admin.post('/api/cursos', { ...CURSO, nombre: 'desarrollo web' });
      assert.equal(repetido.estado, 409);
      assert.ok(repetido.cuerpo.campos.nombre);

      const sinPlan = await admin.post('/api/cursos', { ...CURSO, plan: 'Platino' });
      assert.equal(sinPlan.estado, 400);
      assert.equal(sinPlan.cuerpo.campos.plan, 'El plan no existe');
    });

    test('edita solo los campos enviados', async () => {
      const { estado, cuerpo } = await admin.patch('/api/cursos/1', { semanas: 20, instructor: 'Nueva Persona' });

      assert.equal(estado, 200);
      assert.equal(cuerpo.curso.semanas, 20);
      assert.equal(cuerpo.curso.instructor, 'Nueva Persona');
      assert.equal(cuerpo.curso.nombre, 'Desarrollo Web');
    });

    test('editar o borrar un curso que no existe responde 404, y un id mal formado 400', async () => {
      assert.equal((await admin.patch('/api/cursos/99999', { semanas: 2 })).estado, 404);
      assert.equal((await admin.delete('/api/cursos/99999')).estado, 404);
      assert.equal((await admin.delete('/api/cursos/abc')).estado, 400);
    });

    test('no borra un curso con estudiantes, pero sí uno vacío', async () => {
      const enUso = await admin.delete('/api/cursos/1');
      assert.equal(enUso.estado, 409);
      assert.equal(enUso.cuerpo.codigo, 'CURSO_EN_USO');

      const nuevo = (await admin.post('/api/cursos', CURSO)).cuerpo.curso;
      assert.equal((await admin.delete(`/api/cursos/${nuevo.id}`)).estado, 204);
    });

    test('un estudiante se puede inscribir en un curso nuevo', async () => {
      const curso = (await admin.post('/api/cursos', CURSO)).cuerpo.curso;
      const { estado, cuerpo } = await admin.post('/api/estudiantes', {
        nombre: 'Rosa',
        apellido: 'Mejía',
        email: 'rosa@correo.com',
        ciudad: 'Antigua',
        cursoId: curso.id,
        plan: 'Básico',
        progreso: 10,
        fechaInscripcion: '2024-05-01'
      });

      assert.equal(estado, 201);
      assert.equal(cuerpo.estudiante.curso.nombre, 'Repostería Básica');
    });
  });

  describe('planes', () => {
    test('lista los planes con cuántos cursos y estudiantes usan cada uno', async () => {
      const { planes } = (await admin.get('/api/planes')).cuerpo;

      assert.deepEqual(planes.map((p) => p.nombre), ['Básico', 'Estándar', 'Premium']);
      assert.ok(planes.every((p) => p.cursos > 0 && p.estudiantes > 0 && p.precioUSD > 0));
    });

    test('crea un plan, lo usa un estudiante y entra en los ingresos', async () => {
      const creado = await admin.post('/api/planes', { nombre: 'Mensual', precioUSD: 15.5 });
      assert.equal(creado.estado, 201);
      assert.deepEqual(creado.cuerpo.plan, { nombre: 'Mensual', precioUSD: 15.5, cursos: 0, estudiantes: 0 });

      const antes = (await admin.get('/api/reportes')).cuerpo.ingresosUSD;
      const alta = await admin.post('/api/estudiantes', {
        nombre: 'Luis',
        apellido: 'Paz',
        email: 'luis@correo.com',
        ciudad: 'Xela',
        cursoId: 1,
        plan: 'Mensual',
        progreso: 0,
        fechaInscripcion: '2024-05-01'
      });
      assert.equal(alta.estado, 201);
      assert.equal(alta.cuerpo.estudiante.montoUSD, 15.5);
      const despues = (await admin.get('/api/reportes')).cuerpo.ingresosUSD;
      assert.equal(Math.round((despues - antes) * 100) / 100, 15.5);
    });

    test('un estudiante con un plan que no existe recibe el error en el campo plan', async () => {
      const { estado, cuerpo } = await admin.patch('/api/estudiantes/1', { plan: 'Platino' });

      assert.equal(estado, 400);
      assert.equal(cuerpo.campos.plan, 'El plan no existe');
    });

    test('rechaza un precio inválido y un nombre repetido', async () => {
      for (const precioUSD of [0, -1, 'diez', 1.234]) {
        const { estado, cuerpo } = await admin.post('/api/planes', { nombre: 'Raro', precioUSD });
        assert.equal(estado, 400, String(precioUSD));
        assert.ok(cuerpo.campos.precioUSD);
      }
      const repetido = await admin.post('/api/planes', { nombre: 'premium', precioUSD: 5 });
      assert.equal(repetido.estado, 409);
    });

    test('cambiar el nombre de un plan lo cambia en sus cursos y estudiantes', async () => {
      const antes = (await admin.get('/api/estudiantes?plan=Premium')).cuerpo.total;
      const { estado, cuerpo } = await admin.patch(`/api/planes/${encodeURIComponent('Premium')}`, {
        nombre: 'Oro',
        precioUSD: 120
      });

      assert.equal(estado, 200);
      assert.equal(cuerpo.plan.nombre, 'Oro');
      assert.equal(cuerpo.plan.precioUSD, 120);
      assert.equal((await admin.get('/api/estudiantes?plan=Oro')).cuerpo.total, antes);
      const { cursos } = (await admin.get('/api/cursos')).cuerpo;
      assert.ok(cursos.some((c) => c.plan === 'Oro' && c.precioUSD === 120));
      assert.ok(!cursos.some((c) => c.plan === 'Premium'));
    });

    test('no borra un plan en uso, pero sí uno libre', async () => {
      const enUso = await admin.delete(`/api/planes/${encodeURIComponent('Básico')}`);
      assert.equal(enUso.estado, 409);
      assert.equal(enUso.cuerpo.codigo, 'PLAN_EN_USO');

      await admin.post('/api/planes', { nombre: 'Temporal', precioUSD: 1 });
      assert.equal((await admin.delete('/api/planes/Temporal')).estado, 204);
      assert.equal((await admin.delete('/api/planes/Temporal')).estado, 404);
    });
  });
}
