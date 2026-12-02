# Two Souls

Experiencia web romántica e interactiva controlada por el desplazamiento vertical (scroll). Dos siluetas comienzan separadas, caminan una hacia la otra, se toman de las manos, se abrazan y se besan en un movimiento continuo y minimalista.

## Estructura del proyecto

```text
Two-Souls/
│
├── index.html
│
├── css/
│   └── styles.css
│
├── js/
│   ├── main.js
│   ├── scroll-animation.js
│   └── image-manager.js
│
├── assets/
│   └── images/
│       ├── pose-01.png
│       ├── pose-02.png
│       ├── pose-03.png
│       ├── pose-04.png
│       ├── pose-05.png
│       ├── pose-06.png
│       ├── pose-07.png
│       ├── pose-08.png
│       ├── pose-09.png
│       ├── pose-10.png
│       ├── pose-11.png
│       └── pose-12.png
│
└── README.md
```

## Características principales

- **100% estático**: HTML5, CSS3, JavaScript ES6+ y Canvas HTML5 sin frameworks ni backend.
- **Animación continua controlada por scroll**: Progreso normalizado de `0` a `1` reversible al subir y bajar, con interpolación por `requestAnimationFrame` y soporte para `prefers-reduced-motion`.
- **Recursos normalizados**: Las 12 poses (`1280 × 1200 px`, PNG RGBA con fondo transparente) están limpiadas, optimizadas, centradas y alineadas en el suelo de referencia.
- **Transiciones limpias**: Alineación espacial independiente de las siluetas durante el acercamiento y mezcla compensada para evitar el efecto de doble silueta.
- **Diseño responsive**: Adaptado a computadoras, tablets y teléfonos móviles (scroll táctil nativo, `100dvh` y distancia inicial adaptativa en pantallas pequeñas).

## Personalización rápida

- **Cambiar el mensaje romántico final**: Edita directamente el texto del elemento `<p id="ending-message">` en [`index.html`](index.html).
- **Ajustar la duración del scroll**: Modifica la variable CSS `--story-height` en [`css/styles.css`](css/styles.css) (por defecto `520vh` en escritorio, `450vh` en tablet y `380dvh` en móvil).

## Ejecución local

1. Abre directamente `index.html` en tu navegador moderno preferido, **o**
2. Sirve la carpeta con cualquier servidor estático local (por ejemplo Laragon, Live Server o `npx serve .`).

## Publicación gratuita en GitHub Pages

1. Crea un repositorio nuevo en GitHub llamado `Two-Souls` (público o privado según tu plan).
2. Sube todos los archivos del proyecto manteniendo la estructura de carpetas:
   ```bash
   git init
   git add .
   git commit -m "Versión inicial de Two Souls"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/Two-Souls.git
   git push -u origin main
   ```
3. En GitHub, abre **Settings → Pages**.
4. En **Build and deployment → Source**, selecciona **Deploy from a branch**.
5. Elige la rama `main` y la carpeta `/ (root)`, y haz clic en **Save**.
6. En 1–2 minutos tu página estará disponible en `https://TU-USUARIO.github.io/Two-Souls/`.
