# ♟️ Ajedrez en Familia — Aprender y Jugar (Mobile PWA)

Aplicación web **100% mobile** pensada para aprender los principios básicos del ajedrez, reducir errores típicos de principiantes (piezas colgadas, malos cambios, mates perdidos) y **jugar online entre 3 cuentas familiares** desde el celular.

## ✨ ¿Qué incluye?

- **🛡️ Coach Anti-Errores en vivo**: Detecta si estás por colgar una pieza o perder un Jaque Mate en 1 y te frena con un aviso amigable (*"¡Pará un segundo!"*) para que puedas probar otra jugada. Se puede activar en **Modo Práctica** o desactivar en **Modo Torneo**.
- **🤖 Práctica vs Bot (3 niveles) + 2 Jugadores en el mismo celu**: Principiante, Intermedio y Desafío.
- **📚 7 Lecciones Interactivas de Principios Básicos**: Control del centro, desarrollo, enroque, no colgar piezas, valor de piezas, horquilla y jaque mate básico.
- **🧩 12 Puzzles Tácticos**: Fácil, Medio y Difícil con pistas, explicaciones y puntos XP.
- **⚔️ Partidas Online (Tiempo Real + Por Turnos)**: Jugá en vivo (5, 10 o 15 min) o por turnos tranquilos desde cada celular, con sincronización instantánea y **Tabla Familiar**.
- **📊 Detector de Errores**: En el perfil se muestra qué tipo de errores cometés más seguido para saber exactamente qué repasar.

---

## 🚀 Cómo ponerla online gratis (Supabase + Vercel)

### 1. Crear proyecto en Supabase (Gratis)
1. Entrá a [supabase.com](https://supabase.com) y creá un proyecto nuevo.
2. En el menú izquierdo, abrí **SQL Editor**, pegá todo el contenido de `supabase/schema.sql` y tocá **Run**.
3. *(Recomendado para familia)* Andá a **Authentication → Providers → Email** y desactivá **Confirm email**, así los 3 pueden crear su cuenta al instante sin esperar correos.
4. Andá a **Project Settings → API** y copiá:
   - `Project URL` (`NEXT_PUBLIC_SUPABASE_URL`)
   - `anon public` key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)

### 2. Subir a Vercel (Gratis)
1. Entrá a [vercel.com](https://vercel.com) e importá el repositorio `GabrielAcu/ajedrez`.
2. En **Environment Variables**, agregá `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Tocá **Deploy**. ¡Listo!

### 3. Instalar en el celular como App (PWA)
- **Android (Chrome)**: Abrí el link de Vercel → Menú `⋮` → **Agregar a la pantalla principal**.
- **iPhone (Safari)**: Abrí el link → Botón Compartir → **Agregar a inicio**.

---

## 💻 Desarrollo local

```bash
npm install
cp .env.example .env.local
# Completá tus claves de Supabase en .env.local (opcional: sin claves igual funciona el modo práctica, lecciones y puzzles)
npm run dev
```
