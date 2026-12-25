# 3DMATRIX OFICIAL

Sitio estático de solicitud de presupuestos de impresión 3D, listo para GitHub Pages (sin paso de compilación).

## Publicación

1. Sube todos estos archivos a un repositorio GitHub.
2. En GitHub Pages, activa Pages desde la rama principal y la carpeta raíz.
3. Revisa y completa `privacy.html` antes de publicar.

Los recursos usan rutas relativas (`style.css`, `script.js`, `config.js`, `logo.jpg`).

## Configuración

1. Abre `config.js`.
2. Pega la URL de un webhook **nuevo** de Discord.
3. No publiques un webhook antiguo o compartido: cualquiera que inspeccione el sitio podrá verlo.

GitHub Pages es estático. Si el envío falla por CORS o quieres ocultar el webhook, hace falta un intermediario de servidor (por ejemplo `worker.js` en Cloudflare).

## Formulario

- Obligatorios: nombre, teléfono, descripción y consentimiento.
- Opcionales: medidas, color, enlace al archivo 3D y hasta 3 fotografías (máximo 8 MB cada una).
- La descripción viaja en `embed.description` de Discord para no recortarla a 1024 caracteres.

## Música y fondo

- Reproductor `3DMATRIX MUSIC` con el embed de YouTube `AmBBSd6CWcs`.
- El fondo incluye una rejilla futurista y copos de nieve luminosos.
- En el móvil, los copos reaccionan al sensor de inclinación/gravedad. En iPhone puede hacer falta pulsar **Activar sensor 3D**.
- En escritorio, el ratón genera un viento/parallax suave.
