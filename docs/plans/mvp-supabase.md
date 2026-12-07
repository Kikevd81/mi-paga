# Plan de implementación MVP: Mi Paga (React PWA + Supabase)

## Arquitectura
- **Frontend:** React 18 + Vite + TypeScript + Tailwind CSS + `vite-plugin-pwa`.
- **Backend / BD:** Supabase (PostgreSQL + Auth + Row Level Security + Edge Functions).
- **Tests:** Vitest para reglas de negocio (cálculo de bonus, generación de periodos, transiciones de estado, racha).

## Estructura
- `supabase/migrations/001_initial_schema.sql`: Tablas, índices, funciones auxiliares y políticas RLS por `family_id`.
- `supabase/functions/redeem-invitation/index.ts`: Canje de código de 8 caracteres (hash SHA-256, caducidad 7 días, un uso).
- `supabase/functions/child-login/index.ts`: Login de hijo/a con `family_code` + `alias` + `pin` (con bloqueo tras 5 intentos fallidos).
- `supabase/functions/reset-child-pin/index.ts`: Restablecimiento de PIN por parte de un padre.
- `src/`:
  - `lib/allowance.ts`: Reglas puras de negocio (bonus, periodos, racha, formato `EUR`).
  - `lib/supabase.ts`: Cliente Supabase.
  - `pages/`: Landing, Login, Unirse, Dashboard Hija, Detalle Paga, Registrar Ahorro, Historial Hija, Panel Padres, Gestión de Pagas, Configuración, Historial Familiar, Familia/Invitaciones.
