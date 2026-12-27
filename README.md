# ♟️ Ajedrez en Familia — Aprender y Jugar (Mobile PWA)

Aplicación web **100% mobile** construida con **Next.js + Neon Postgres** pensada para aprender los principios básicos del ajedrez, reducir errores típicos de principiantes (piezas colgadas, malos cambios, mates perdidos) y **jugar online entre 3 cuentas familiares** desde el celular.

## ✨ ¿Qué incluye?

- **🛡️ Coach Anti-Errores en vivo**: Detecta si estás por colgar una pieza o perder un Jaque Mate en 1 y te frena con un aviso amigable (*"¡Pará un segundo!"*) para que puedas probar otra jugada. Se puede activar en **Modo Práctica** o desactivar en **Modo Torneo**.
- **🤖 Práctica vs Bot (3 niveles) + 2 Jugadores en el mismo celu**: Principiante, Intermedio y Desafío.
- **📚 7 Lecciones Interactivas de Principios Básicos**: Control del centro, desarrollo, enroque, no colgar piezas, valor de piezas, horquilla y jaque mate básico.
- **🧩 12 Puzzles Tácticos**: Fácil, Medio y Difícil con pistas, explicaciones y puntos XP.
- **⚔️ Partidas Online en Neon Postgres (Tiempo Real + Por Turnos)**: Cuentas simples con **usuario + contraseña** (sin necesitar emails), partidas en vivo (5, 10 o 15 min) o por turnos, y **Tabla Familiar**.
- **📊 Detector de Errores**: En el perfil se muestra qué tipo de errores cometés más seguido para saber exactamente qué repasar.

---

## 🚀 Cómo ponerla online gratis (Vercel + Neon en 1 minuto)

1. Entrá a [vercel.com](https://vercel.com) e importá el repositorio `GabrielAcu/ajedrez`.
2. En tu proyecto de Vercel, andá a **Storage → Create Database → Neon (Serverless Postgres)** y conectalo al proyecto.
   - Vercel agrega automáticamente la variable `DATABASE_URL`.
   - *(Opcional)* También podés crear tu base gratis en [neon.tech](https://neon.tech) y pegar `DATABASE_URL` en Vercel → Settings → Environment Variables.
3. Hacé **Deploy**.
   - **¡Las tablas `users` y `games` se crean automáticamente** en el primer uso! (Si preferís crearlas a mano, el SQL está en `db/schema.sql`).
4. **Instalar en los celulares como App (PWA)**:
   - **Android (Chrome)**: Abrí el link de Vercel → Menú `⋮` → **Agregar a la pantalla principal**.
   - **iPhone (Safari)**: Abrí el link → Botón Compartir → **Agregar a inicio**.

---

## 💻 Desarrollo local

```bash
npm install
cp .env.example .env.local
# Pegá tu DATABASE_URL de Neon en .env.local (opcional: sin DB igual funcionan práctica, lecciones y puzzles)
npm run dev
```
