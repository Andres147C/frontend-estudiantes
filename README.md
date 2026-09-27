# frontend-estudiantes

Interfaz para registrar y administrar estudiantes. **No tiene menú ni login
propios**: se muestra incrustada (iframe) dentro de `frontend-login`, en la
ruta `/dashboard/usuarios`, así que el menú lateral principal se queda fijo
mientras navegas.

## Instalación

```bash
yarn install
cp .env.local.example .env.local
yarn dev
```

Corre en `http://localhost:3002`. Necesita `backend-estudiantes`
(`http://localhost:3003`) y a `frontend-login` corriendo.

Si abres `http://localhost:3002` directamente, te redirige a
`NEXT_PUBLIC_LOGIN_URL/dashboard/usuarios`. Además, `next.config.ts` envía
`Content-Security-Policy: frame-ancestors <NEXT_PUBLIC_LOGIN_URL>` para que
solo el sistema principal pueda incrustarlo.

## Cómo funciona la sesión compartida

El token **no viaja en la URL**. Se intercambia por `postMessage`, verificando
el origen en ambos lados:

1. Al cargar, este módulo envía `guanabana:listo` a la ventana padre.
2. `frontend-login` responde con `guanabana:sesion` (el token) y
   `guanabana:tema` (claro/oscuro). El token solo se guarda en memoria.
3. El módulo valida el token con `GET /auth/me` de `backend-estudiantes`
   y muestra la tabla si el rol es `ADMINISTRADOR`.
4. Si alguna petición devuelve 401, el módulo envía
   `guanabana:sesion-expirada` y `frontend-login` cierra la sesión.
5. Al cambiar el tema desde el menú principal, se replica aquí.

El cierre de sesión se hace siempre desde el menú principal.

## Permisos

Todas las operaciones del CRUD requieren rol `ADMINISTRADOR` (lo valida
`backend-estudiantes` en cada petición, no solo esta interfaz).
