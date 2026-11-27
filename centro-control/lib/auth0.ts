import { Auth0Client } from "@auth0/nextjs-auth0/server";

// Lee AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CLIENT_SECRET, AUTH0_SECRET y
// APP_BASE_URL del entorno. Rutas automáticas: /auth/login, /auth/logout,
// /auth/callback, /auth/profile.
export const auth0 = new Auth0Client({
  authorizationParameters: { scope: "openid profile email" },
  session: {
    rolling: true,
    inactivityDuration: 60 * 60 * 8, // un turno de trabajo
    absoluteDuration: 60 * 60 * 24,
  },
});
