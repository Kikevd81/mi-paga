# Memoria del proyecto: Mi Paga

## Estado actual
- **Fase:** Inicio de implementación del MVP (Opción B: React + Vite + TypeScript + Tailwind + PWA + Supabase).
- **Documentación base:** `Documentacion/Mi_Paga_Documento_de_Proyecto.docx` y 11 pantallas en `Documentacion/Interfaz/`.
- **Alojamiento previsto (0 €/mes):** Cloudflare Pages / Vercel (frontend PWA) + Supabase Free (PostgreSQL + Auth + RLS + Edge Functions).

## Decisiones tomadas
1. **Stack:** React + Vite + TypeScript + Tailwind CSS + `vite-plugin-pwa` + Supabase (descartado ASP.NET Core + Azure/Render para evitar despliegues Docker y cold starts).
2. **Login:** Padres con email y contraseña; hijos con código de familia + alias + PIN de 4-6 dígitos (sin email).
3. **Multi-tenant:** Aislamiento estricto por `family_id` mediante Row Level Security (RLS) en PostgreSQL para uso con amigos y otras familias.
4. **Método de pago:** Campo `payment_method` (`cash` | `bizum_transfer`) en `allowance_payments`.
5. **Bonus:** Se suma a la siguiente paga; el `%` de bonus se congela al confirmar el abono.
6. **Racha ("X seguidas"):** Indicador visual de ánimo calculado sobre periodos consecutivos con ahorro > 0, sin reglas punitivas.

## Próximos pasos
- Inicializar proyecto Vite + React + Tailwind + PWA.
- Crear migración SQL inicial de Supabase con RLS multi-tenant y Edge Functions.
- Implementar lógica de negocio, tests unitarios y pantallas mobile-first.
