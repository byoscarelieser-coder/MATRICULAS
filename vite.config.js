import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  root: resolve(process.cwd(), 'frontend'),
  envDir: process.cwd(),
  plugins: [
    {
      name: 'strip-classic-fallback-on-build',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace(/\s*<script[^>]*data-classic-fallback[^>]*><\/script>\s*/g, '\n');
      },
    },
  ],
  build: {
    outDir: resolve(process.cwd(), 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        portal: resolve(process.cwd(), 'frontend/index.html'),
        legal: resolve(process.cwd(), 'frontend/legal.html'),
        dashboard: resolve(process.cwd(), 'frontend/panel.html'),
        login: resolve(process.cwd(), 'frontend/login.html'),
        recovery: resolve(process.cwd(), 'frontend/recuperar.html'),
        students: resolve(process.cwd(), 'frontend/estudiantes.html'),
        matriculas: resolve(process.cwd(), 'frontend/matriculas.html'),
        prematriculas: resolve(process.cwd(), 'frontend/prematriculas.html'),
        prematriculaFicha: resolve(process.cwd(), 'frontend/prematricula-ficha.html'),
        prematriculaDashboard: resolve(process.cwd(), 'frontend/prematricula-dashboard.html'),
        prematriculaControl: resolve(process.cwd(), 'frontend/prematricula-control.html'),
        prematriculaRegistro: resolve(process.cwd(), 'frontend/prematricula-registro.html'),
        prematriculaAnulaciones: resolve(process.cwd(), 'frontend/prematricula-anulaciones.html'),
        guiaUso: resolve(process.cwd(), 'frontend/guia-uso.html'),
        cursos: resolve(process.cwd(), 'frontend/cursos.html'),
        reports: resolve(process.cwd(), 'frontend/reportes.html'),
        audit: resolve(process.cwd(), 'frontend/auditoria.html'),
        users: resolve(process.cwd(), 'frontend/usuarios.html'),
        permisos: resolve(process.cwd(), 'frontend/permisos.html'),
      },
    },
  },
});
