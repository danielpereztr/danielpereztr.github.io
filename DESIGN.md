# Design

- **Color:** sale de la foto de perfil. Azul cielo (`--sky`) para portada y contacto; teja (`--tile`) solo para acciones y para el artículo activo de la portada. Modo oscuro según el sistema.
- **Tipografía:** Schibsted Grotesk variable, autoalojada. Monoespaciada solo para código.
- **Pieza distintiva:** mapa de curvas de indiferencia en la portada (`assets/js/hero.js`). Cada curva es el título de un artículo y sale de la lista de publicaciones, así que se actualiza sola. Se puede pausar y queda quieta con movimiento reducido. Las curvas interiores son atenuadas a propósito: el lienzo es decorativo y el artículo activo está en texto real al lado.
- **Lente:** esfera de cristal que sigue al puntero (o a la curva activa) y refracta los títulos letra a letra. Las letras van en una sola orden WebGL (en 2D si no hay gráfica real); la lente y los contornos son capas aparte ya dibujadas. Nada con desenfoque debe quedar encima del lienzo en movimiento. En equipos lentos el hero pasa solo a modo ligero (`.lite`).
- **Degradados:** cielo → teja, siempre los dos colores de la foto. Cambian de intensidad por sección.
- **Cristal:** solo donde hay algo detrás: navegación y artículo activo. Opaco con `prefers-reduced-transparency`.
- **FORECAST:** panel oscuro propio; las curvas salen de `tools/curvas.py` (datos simulados, rotulados como tales).
- **Correo:** cifrado con AES-GCM en `_data/correo.yml` (se genera con `tools/correo.mjs`). La clave es la respuesta a la pregunta del pie. No escribirlo nunca en claro en el repositorio.
- **Privacidad:** no publicar DNI, dirección, teléfono, fecha de nacimiento, ciudad de residencia ni notas o contratos. Quitar metadatos a los archivos descargables.
- **Jerarquía:** publicaciones primero, después herramientas, materiales y trayectoria.
- **Estructura:** todo el catálogo en una página (herramientas, publicaciones con buscador, materiales, trayectoria). El CV y los artículos van aparte.
- **Evitar:** rejillas de tarjetas iguales, antetítulos, barras de progreso, insignias y sombras decorativas.
