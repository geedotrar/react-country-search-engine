import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import countriesHandler from "./api/countries.js";

const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

function localApiProxyPlugin(mode) {
  const syncDevEnv = () => {
    const env = loadEnv(mode, process.cwd(), "");
    if (env.RESTCOUNTRIES_API_KEY) {
      process.env.RESTCOUNTRIES_API_KEY = env.RESTCOUNTRIES_API_KEY;
    }
  };

  syncDevEnv();

  return {
    name: "local-api-proxy",
    configureServer(server) {
      server.middlewares.use("/api/countries", (req, res, next) => {
        if (!req.url) return next();
        syncDevEnv();
        countriesHandler(req, res).catch(next);
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), localApiProxyPlugin(mode)],
  server: {
    port: 3000,
    headers: securityHeaders,
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "api/**"],
    },
  },
  preview: {
    headers: {
      ...securityHeaders,
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https://flags.restcountries.com https: data:; connect-src 'self'; font-src 'self' data:; base-uri 'self'; form-action 'self'; frame-ancestors 'none';",
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/setupTests.js",
  },
}));
