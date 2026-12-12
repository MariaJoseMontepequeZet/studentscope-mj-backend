import express from 'express';
import { ErrorApi } from './errores.js';
import { manejarErrores } from './middleware/errores.js';
import { crearLimiteIntentos } from './middleware/limiteIntentos.js';
import { sinCache, verificarOrigen } from './middleware/origen.js';
import { crearRequiereSesion } from './middleware/sesion.js';
import { crearRutasAuth } from './rutas/auth.js';
import { crearRutasCatalogo } from './rutas/catalogo.js';
import { crearRutasEstudiantes, crearRutasPanel } from './rutas/estudiantes.js';
import { crearRutasUsuarios } from './rutas/usuarios.js';
import { crearServicioCuentas } from './servicios/cuentas.js';
import { crearServicioEstudiantes } from './servicios/estudiantes.js';
import { crearClienteRiesgo } from './servicios/riesgo.js';

const SIN_REPOSITORIO_DE_ESTUDIANTES = new Proxy(
  {},
  {
    get() {
      return () => {
        throw new ErrorApi(503, 'NO_DISPONIBLE', 'El servicio de estudiantes no está disponible');
      };
    }
  }
);

export function crearApp({
  repositorio,
  repositorioEstudiantes = SIN_REPOSITORIO_DE_ESTUDIANTES,
  config,
  ahora = () => new Date(),
  comprobarSalud = async () => true,
  clienteRiesgo = crearClienteRiesgo({ url: config.riesgoUrl }),
  limiteLogin = crearLimiteIntentos(),
  limiteLoginIp = crearLimiteIntentos({ maximo: config.loginMaxPorIp }),
  limiteLoginCuenta = crearLimiteIntentos({ maximo: config.loginMaxPorCuenta }),
  registrarError = console.error
}) {
  const servicio = crearServicioCuentas({ repositorio, config });
  const servicioEstudiantes = crearServicioEstudiantes({ repositorio: repositorioEstudiantes });
  const requiereSesion = crearRequiereSesion({ repositorio, config });
  const app = express();

  app.disable('x-powered-by');
  app.use('/api', sinCache);
  app.use(express.json({ limit: '10kb' }));
  app.use(verificarOrigen);

  app.get('/api/health', async (req, res) => {
    const sano = await comprobarSalud().catch(() => false);
    res.status(sano ? 200 : 503).json({ estado: sano ? 'ok' : 'degradado' });
  });

  // Lo que la interfaz necesita saber antes de iniciar sesión
  app.get('/api/config', (req, res) => {
    res.json({ registroAbierto: config.registroAbierto, demoHabilitada: config.demoHabilitada });
  });

  app.use('/api/auth', crearRutasAuth({ servicio, requiereSesion, limiteLogin, limiteLoginIp, limiteLoginCuenta, config }));
  app.use('/api/usuarios', crearRutasUsuarios({ servicio, requiereSesion, config }));
  app.use('/api/estudiantes', crearRutasEstudiantes({ servicio: servicioEstudiantes, requiereSesion, ahora, config, clienteRiesgo }));
  app.use('/api', crearRutasPanel({ servicio: servicioEstudiantes, requiereSesion }));
  app.use('/api', crearRutasCatalogo({ servicio: servicioEstudiantes, requiereSesion }));

  app.use((req, res, next) => next(new ErrorApi(404, 'NO_ENCONTRADO', 'No encontrado')));
  app.use(manejarErrores(registrarError));

  return { app, servicio };
}
