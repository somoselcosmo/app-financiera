# Mis Finanzas

App personal de finanzas en pesos colombianos. Se instala en el celular como una app y funciona sin internet.

## Qué hace

- **Movimientos:** gastos e ingresos con categoría, fecha y nota. Se pueden buscar y filtrar por mes.
- **Inicio:** saldo disponible, resumen del mes, gastos por categoría y gráfica de ingresos y gastos de los últimos 6 meses.
- **Presupuestos:** límite mensual por categoría, con avisos cuando te acercas al límite o lo pasas.
- **Metas y deudas:** metas de ahorro con aportes y fecha límite; deudas (lo que debes y lo que te deben) con sus pagos.
- **Ajustes:** categorías propias, copia de seguridad (descargar y restaurar) y exportación a CSV para Excel.

## Tus datos

Todo se guarda **solo en el navegador del dispositivo** (`localStorage`). No hay servidor ni cuenta.
Si borras los datos del navegador o desinstalas la app, se pierden: usa **Ajustes → Descargar copia** de vez en cuando.

## Instalar en Android

1. Abre la página de la app en Chrome o Brave.
2. Menú (⋮) → **Instalar app** o **Agregar a la pantalla principal**.

## Desarrollo

Son archivos estáticos sin dependencias ni compilación: `index.html`, `styles.css`, `app.js`, `sw.js` (modo sin conexión) y `manifest.webmanifest`.
Para probarla en el computador: `python3 -m http.server` y abre http://localhost:8000.

Al publicar cambios, sube el número de `CACHE` en `sw.js` para que el celular descargue la versión nueva.
