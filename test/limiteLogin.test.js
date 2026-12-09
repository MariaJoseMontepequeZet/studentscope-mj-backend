import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { crearCliente, iniciarApp, REGISTRO } from './ayudas/entorno.js';

const MAL = 'Incorrecta1';
const desde = (ip) => ({ 'x-ip-prueba': ip });

async function fallar(entorno, email, ip) {
  return crearCliente(entorno.base).post('/api/auth/login', { email, password: MAL }, desde(ip));
}

async function entrar(entorno, email, ip) {
  return crearCliente(entorno.base).post(
    '/api/auth/login',
    { email, password: REGISTRO.password },
    desde(ip)
  );
}

describe('limite de intentos de login', () => {
  let entorno;
  before(async () => {
    entorno = await iniciarApp({
      env: { CABECERA_IP_CLIENTE: 'X-IP-Prueba', LOGIN_MAX_POR_IP: '12', LOGIN_MAX_POR_CUENTA: '14' }
    });
    for (const email of ['ana@correo.com', 'luis@correo.com']) {
      await crearCliente(entorno.base).post('/api/auth/registro', { ...REGISTRO, email });
    }
  });
  after(() => entorno.cerrar());

  test('un tercero no puede bloquear la cuenta de otra persona desde su propia IP', async () => {
    for (let i = 0; i < 10; i += 1) await fallar(entorno, 'ana@correo.com', '203.0.113.7');

    assert.equal((await fallar(entorno, 'ana@correo.com', '203.0.113.7')).estado, 429);
    const duena = await entrar(entorno, 'ana@correo.com', '198.51.100.20');
    assert.equal(duena.estado, 200);
  });

  test('una IP que falla con muchos correos queda bloqueada', async () => {
    for (let i = 0; i < 12; i += 1) await fallar(entorno, `nadie${i}@correo.com`, '203.0.113.50');

    const bloqueada = await entrar(entorno, 'luis@correo.com', '203.0.113.50');
    assert.equal(bloqueada.estado, 429);
    assert.equal(bloqueada.cuerpo.codigo, 'DEMASIADOS_INTENTOS');
    assert.equal((await entrar(entorno, 'luis@correo.com', '198.51.100.21')).estado, 200);
  });

  test('muchos fallos contra una cuenta desde IPs distintas tambien la protegen', async () => {
    for (let i = 0; i < 14; i += 1) await fallar(entorno, 'luis@correo.com', `192.0.2.${i + 1}`);

    const respuesta = await entrar(entorno, 'luis@correo.com', '192.0.2.200');
    assert.equal(respuesta.estado, 429);
  });
});

describe('limite de login sin cabecera de IP configurada', () => {
  let entorno;
  before(async () => {
    entorno = await iniciarApp();
    await crearCliente(entorno.base).post('/api/auth/registro', REGISTRO);
  });
  after(() => entorno.cerrar());

  test('una cabecera inventada por el visitante no le da una IP nueva', async () => {
    for (let i = 0; i < 10; i += 1) await fallar(entorno, 'ana@correo.com', `10.0.0.${i}`);

    assert.equal((await entrar(entorno, 'ana@correo.com', '10.9.9.9')).estado, 429);
  });

  test('sin cabecera, los fallos de uno no bloquean el login de los demas', async () => {
    await crearCliente(entorno.base).post('/api/auth/registro', { ...REGISTRO, email: 'otra@correo.com' });
    for (let i = 0; i < 40; i += 1) await fallar(entorno, `nadie${i}@correo.com`, '10.1.1.1');

    assert.equal((await entrar(entorno, 'otra@correo.com', '10.1.1.1')).estado, 200);
  });
});
