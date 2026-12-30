# CapsuleCorp Gaming

Tienda de cartas coleccionables: catálogo, pedidos, torneos con reparto de premios, colección y mazos de cada cliente.

- `src/`: la página (React y Vite). Los datos están en Supabase.
- `src/estilos/tokens.css`: colores, letra y espacios de toda la página.
- `server/`: servidor aparte que envía los correos.
- `supabase/migrations/`: historia de los cambios en la base de datos.

## Comandos

```
npm run dev                       # abrir la página en el computador
npm run build                     # preparar la versión para publicar
npm run lint                      # buscar errores de código
node --test src/lib/*.test.js     # pruebas de la página
cd server && npm test             # pruebas del servidor
```

La rama `main` se publica sola en Vercel.

## Recuperación de contraseña

En Supabase, configura **Authentication → URL Configuration** con la URL pública
de la aplicación como **Site URL** y agrega `https://TU-DOMINIO/restablecer-clave`
a **Redirect URLs**. Agrega también la URL local de desarrollo si necesitas probar
la recuperación localmente. Las rutas de la aplicación deben devolver `index.html`
para que funcione la ruta `/restablecer-clave`.
