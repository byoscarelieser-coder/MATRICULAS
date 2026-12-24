# Modo LAN/offline de Matrículas

## Estado actual

El servidor LAN es todavía una base de desarrollo: usa SQLite, autentica cuentas locales y guarda registros de prueba. **Aún no está conectado a las pantallas del sistema ni sincroniza matrículas reales con Supabase.** Por eso, ejecutarlo ahora no hará que los equipos compartan matrículas offline. No lo active ni lo use con datos reales.

Los sitios de Vercel y Cloudflare siguen siendo independientes de este paquete. No se modifican ni se reemplazan al probarlo.

## Cómo debe funcionar la activación

- **Meta de instalación:** en la PC servidora se ejecutará un solo comando preparado para instalar/iniciar el servicio; no se pedirán comandos ni instalación de servidor en cada equipo cliente.
- El servicio se instalará y activará **una sola vez** en la PC servidora, que debe permanecer encendida y conectada a la red del trabajo.
- Las demás computadoras no instalarán ni activarán otro servidor: abrirán la dirección LAN de esa PC e iniciarán sesión con sus propias cuentas.
- La opción para activar o desactivar el modo LAN aparecerá únicamente a SUPERADMINISTRADOR y el servidor también comprobará ese permiso.
- Todos los módulos y permisos disponibles con internet deberán seguir funcionando con la base compartida local: autenticación, usuarios, matrículas, prematrículas, cursos y cupos, estudiantes, auditoría, paneles, reportes e impresión/exportación. Los cambios deberán sincronizarse con Supabase al recuperar internet.
- Para trabajar compartidamente sin internet, los equipos deberán entrar por la dirección LAN del servidor, no por los enlaces públicos de Vercel o Cloudflare.

## Requisitos

- Windows en la PC que se dejará encendida en el trabajo.
- Node.js 22 o 24 y npm.
- No requiere Visual Studio, Antigravity, Docker ni instalar SQLite por separado.
- Para habilitar acceso desde la red de INATEC, el servidor necesitará HTTPS autorizado y configurado por Informática de INATEC. No se debe exponer por HTTP ni abrirlo hacia internet.

## Paso 1: comprobar Node.js en la PC de trabajo

En PowerShell, ejecutar:

```powershell
node --version
npm --version
```

La primera orden debe mostrar `v22.x` o `v24.x`. No hace falta instalar otra versión si ya muestra una de esas.

## Paso 2: probar el paquete de desarrollo

Este paso se realiza en una copia del proyecto que contenga `lan-server`:

```powershell
Set-Location D:\MATRICULAS-2027\lan-server
npm ci
npm test
```

Las pruebas usan bases temporales y no cargan datos de matrículas.

## Paso 3: no activar todavía

Actualmente no hay un interruptor LAN en la aplicación. No ejecute `npm run bootstrap`, no configure `CLM_LAN_ENABLED=true` y no use `npm start` para atender equipos de la oficina. El servidor no comparte todavía los datos de las páginas existentes.

## Instalación que falta completar

Antes de dar instrucciones de activación para uso real, se debe:

1. Conectar todos los módulos y funciones del sistema con la base LAN compartida, conservando roles y permisos.
2. Implementar la sincronización durable e idempotente con Supabase al recuperar internet, sin duplicar ni perder datos.
3. Añadir el control de activación visible solo para SUPERADMINISTRADOR y verificar el permiso también en el servidor.
4. Preparar el inicio automático de Windows, los respaldos de SQLite y la configuración TLS.
5. Probar con dos o más equipos que todos los módulos funcionen offline y que, al volver internet, los registros, contadores y reportes queden sincronizados sin pérdida.

Cuando esos pasos estén terminados, se podrá instalar el servicio en la PC del trabajo, activarlo desde la cuenta Superadministradora y hacer la prueba de desconexión. La red de INATEC debe permitir la comunicación local entre los equipos; no se deben evadir sus controles.
