import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { leerConfig } from '../src/config.js';
import { crearCliente, iniciarApp, SECRETO } from './ayudas/entorno.js';

const CLAVE = 'Clave12345';
const NUEVA = { nombre: 'Persona Nueva', email: 'nueva@correo.com', password: CLAVE };

async function administrador(entorno) {
  const cliente = crearCliente(entorno.base);
  const registro = await cliente.post('/api/auth/registro', { nombre: 'Admin', email: 'admin@correo.com', password: CLAVE });
  await entorno.repositorio.actualizar(registro.cuerpo.usuario.id, { rol: 'administrador' });
  return cliente;
}

describe('configuracion del registro', () => {
  test('por defecto el registro esta abierto y se cierra con REGISTRO_ABIERTO=false', () => {
    const base = { JWT_SECRET: SECRETO, DATABASE_URL: 'postgres://x' };

    assert.equal(leerConfig(base).registroAbierto, true);
    assert.equal(leerConfig({ ...base, REGISTRO_ABIERTO: 'false' }).registroAbierto, false);
    assert.equal(leerConfig({ ...base, REGISTRO_ABIERTO: 'true' }).registroAbierto, true);
  });
});

describe('registro cerrado', () => {
  let entorno;
  before(async () => {
    entorno = await iniciarApp({ env: { REGISTRO_ABIERTO: 'false' } });
  });
  after(() => entorno.cerrar());

  test('nadie puede crear su propia cuenta', async () => {
    const respuesta = await crearCliente(entorno.base).post('/api/auth/registro', NUEVA);

    assert.equal(respuesta.estado, 403);
    assert.equal(respuesta.cuerpo.codigo, 'REGISTRO_CERRADO');
    assert.equal(await entorno.repositorio.buscarPorEmail(NUEVA.email), null);
  });

  test('la configuracion publica lo anuncia sin pedir sesion', async () => {
    const respuesta = await crearCliente(entorno.base).get('/api/config');

    assert.equal(respuesta.estado, 200);
    assert.deepEqual(respuesta.cuerpo, { registroAbierto: false, demoHabilitada: false });
  });
});

describe('alta de cuentas por un administrador', () => {
  let entorno;
  let admin;
  before(async () => {
    entorno = await iniciarApp({ env: { REGISTRO_ABIERTO: 'false' } });
    const cliente = crearCliente(entorno.base);
    const creado = await entorno.servicio.asegurarAdministradorInicial({ email: 'admin@correo.com', password: CLAVE });
    assert.equal(creado, 'creado');
    await cliente.post('/api/auth/login', { email: 'admin@correo.com', password: CLAVE });
    admin = cliente;
  });
  after(() => entorno.cerrar());

  test('crea una cuenta de usuario que puede iniciar sesion', async () => {
    const respuesta = await admin.post('/api/usuarios', NUEVA);
    const login = await crearCliente(entorno.base).post('/api/auth/login', { email: NUEVA.email, password: CLAVE });

    assert.equal(respuesta.estado, 201);
    assert.equal(respuesta.cuerpo.usuario.rol, 'usuario');
    assert.equal(respuesta.cuerpo.usuario.passwordHash, undefined);
    assert.equal(login.estado, 200);
  });

  test('puede crearla directamente como administrador', async () => {
    const respuesta = await admin.post('/api/usuarios', { ...NUEVA, email: 'otra@correo.com', rol: 'administrador' });

    assert.equal(respuesta.estado, 201);
    assert.equal(respuesta.cuerpo.usuario.rol, 'administrador');
  });

  test('valida los datos, el rol y el correo repetido', async () => {
    const invalida = await admin.post('/api/usuarios', { nombre: '', email: 'x', password: 'corta', rol: 'demo' });
    const repetida = await admin.post('/api/usuarios', NUEVA);

    assert.equal(invalida.estado, 400);
    assert.deepEqual(Object.keys(invalida.cuerpo.campos).sort(), ['email', 'nombre', 'password', 'rol']);
    assert.equal(repetida.estado, 409);
  });

  test('solo un administrador puede crear cuentas', async () => {
    const usuario = crearCliente(entorno.base);
    await usuario.post('/api/auth/login', { email: NUEVA.email, password: CLAVE });

    assert.equal((await usuario.post('/api/usuarios', { ...NUEVA, email: 'x@correo.com' })).estado, 403);
    assert.equal((await crearCliente(entorno.base).post('/api/usuarios', { ...NUEVA, email: 'y@correo.com' })).estado, 401);
  });
});

describe('registro abierto', () => {
  let entorno;
  before(async () => {
    entorno = await iniciarApp();
  });
  after(() => entorno.cerrar());

  test('sigue funcionando igual que antes', async () => {
    const respuesta = await crearCliente(entorno.base).post('/api/auth/registro', NUEVA);
    const config = await crearCliente(entorno.base).get('/api/config');

    assert.equal(respuesta.estado, 201);
    assert.equal(config.cuerpo.registroAbierto, true);
  });

  test('un administrador de una instalacion con registro abierto tambien puede crear cuentas', async () => {
    const admin = await administrador(entorno);

    assert.equal((await admin.post('/api/usuarios', { ...NUEVA, email: 'otra@correo.com' })).estado, 201);
  });
});
