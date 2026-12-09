function numero(valor, porDefecto) {
  const convertido = Number(valor);
  return Number.isFinite(convertido) && valor !== undefined && valor !== '' ? convertido : porDefecto;
}

function leerBaseDatos(env) {
  if (env.DATABASE_URL) return { connectionString: env.DATABASE_URL };
  if (!env.DB_HOST) throw new Error('Falta DATABASE_URL o DB_HOST');

  return {
    host: env.DB_HOST,
    port: numero(env.DB_PORT, 5432),
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD
  };
}

export function leerConfig(env = process.env) {
  const jwtSecreto = env.JWT_SECRET ?? '';
  if (jwtSecreto.length < 32) {
    throw new Error('JWT_SECRET debe tener al menos 32 caracteres');
  }

  return {
    puerto: numero(env.PORT, 3100),
    produccion: env.NODE_ENV === 'production',
    basedatos: leerBaseDatos(env),
    jwtSecreto,
    sesionHoras: numero(env.SESION_HORAS, 8),
    costeBcrypt: numero(env.BCRYPT_COSTE, 12),
    adminEmail: env.ADMIN_EMAIL?.trim().toLowerCase() || null,
    adminPassword: env.ADMIN_PASSWORD || null,
    sembrarEjemplo: env.SEMBRAR_EJEMPLO === 'true',
    registroAbierto: env.REGISTRO_ABIERTO !== 'false',
    demoHabilitada: env.DEMO_HABILITADA === 'true',
    demoReinicioMinutos: Math.max(5, numero(env.DEMO_REINICIO_MINUTOS, 60)),
    demoMaxEstudiantes: Math.max(1, numero(env.DEMO_MAX_ESTUDIANTES, 100)),
    demoSesionHoras: 2,
    cabeceraIpCliente: env.CABECERA_IP_CLIENTE?.trim().toLowerCase() || null,
    loginMaxPorIp: Math.max(1, numero(env.LOGIN_MAX_POR_IP, 30)),
    loginMaxPorCuenta: Math.max(1, numero(env.LOGIN_MAX_POR_CUENTA, 50)),
    riesgoUrl: env.RIESGO_URL?.trim().replace(/\/+$/, '') || null
  };
}
