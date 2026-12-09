import { Router } from 'express';
import { ErrorApi } from '../errores.js';
import { emitirCookie, limpiarCookie } from '../middleware/sesion.js';
import { aPublico } from '../servicios/cuentas.js';
import { firmarToken } from '../seguridad/token.js';
import { validarCambiosPerfil, validarLogin, validarRegistro } from '../validacion.js';

// IP del visitante, o null si no se sabe con certeza. Detras de un proxy la del socket es la del
// proxy y seria la misma para todos: por eso solo se usa si el operador indica en
// CABECERA_IP_CLIENTE la cabecera de confianza (por ejemplo cf-connecting-ip).
export function ipDe(req, config) {
  if (!config.cabeceraIpCliente) return null;
  return (req.get(config.cabeceraIpCliente)?.trim() || req.socket.remoteAddress || 'desconocida').slice(0, 64);
}

export function crearRutasAuth({ servicio, requiereSesion, limiteLogin, limiteLoginIp, limiteLoginCuenta, config }) {
  const rutas = Router();

  function abrirSesion(res, usuario) {
    emitirCookie(res, firmarToken(usuario.id, config.jwtSecreto, config.sesionHoras), config);
  }

  rutas.post('/registro', async (req, res) => {
    if (!config.registroAbierto) {
      throw new ErrorApi(403, 'REGISTRO_CERRADO', 'Las cuentas nuevas las crea un administrador');
    }
    const usuario = await servicio.registrar(validarRegistro(req.body));
    abrirSesion(res, usuario);
    res.status(201).json({ usuario });
  });

  rutas.post('/login', async (req, res) => {
    const { email, password } = validarLogin(req.body);

    const ip = ipDe(req, config);
    const clavePar = ip ? `${email}|${ip}` : email;

    if ((ip !== null && limiteLoginIp.bloqueado(ip)) || limiteLoginCuenta.bloqueado(email) || limiteLogin.bloqueado(clavePar)) {
      throw new ErrorApi(
        429,
        'DEMASIADOS_INTENTOS',
        'Demasiados intentos fallidos. Inténtalo de nuevo en unos minutos'
      );
    }

    try {
      const usuario = await servicio.iniciarSesion({ email, password });
      limiteLogin.limpiar(clavePar);
      abrirSesion(res, usuario);
      res.json({ usuario });
    } catch (error) {
      if (error instanceof ErrorApi && error.codigo === 'CREDENCIALES_INVALIDAS') {
        limiteLogin.registrarFallo(clavePar);
        if (ip !== null) limiteLoginIp.registrarFallo(ip);
        limiteLoginCuenta.registrarFallo(email);
      }
      throw error;
    }
  });

  rutas.post('/logout', (req, res) => {
    limpiarCookie(res, config);
    res.status(204).end();
  });

  rutas.post('/demo', async (req, res) => {
    if (!config.demoHabilitada) {
      throw new ErrorApi(404, 'DEMO_NO_DISPONIBLE', 'La demo no está disponible');
    }
    const usuario = await servicio.iniciarSesionDemo();
    const token = firmarToken(usuario.id, config.jwtSecreto, config.demoSesionHoras);
    emitirCookie(res, token, config, config.demoSesionHoras);
    res.json({ usuario });
  });

  rutas.get('/yo', requiereSesion, (req, res) => {
    res.json({ usuario: aPublico(req.usuario) });
  });

  rutas.patch('/yo', requiereSesion, async (req, res) => {
    if (req.usuario.rol === 'demo') {
      throw new ErrorApi(403, 'SIN_PERMISO', 'La cuenta de demostración no se puede modificar');
    }
    const cambios = validarCambiosPerfil(req.body);
    const usuario = await servicio.actualizarPerfil(req.usuario.id, cambios);
    if (cambios.passwordNueva !== undefined) abrirSesion(res, usuario);
    res.json({ usuario });
  });

  return rutas;
}
