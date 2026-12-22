# danielpereztr.github.io

Web personal de Daniel Pérez Troncoso, economista de la salud. Hecha con Jekyll, sin tema externo.

## Dónde se cambia cada cosa

| Quiero… | Archivo |
|---|---|
| Añadir una publicación (sale en la portada y en el CV, en ES y EN) | `_data/publications.yml` |
| Añadir una herramienta | `_data/tools.yml` |
| Añadir código, datos o docencia | `_data/materials.yml` |
| Cambiar puestos, estudios o competencias | `_data/cv.yml` |
| Cambiar la biografía | `_includes/bio-es.md` y `_includes/bio-en.md` |
| Cambiar cualquier otro texto | `_data/ui.yml` |
| Congresos, proyectos y cursos del CV | `_data/talks.yml`, `_data/cv.yml` |
| Escribir un artículo | `_posts/AAAA-MM-DD-Nombre.md` (`lang: en` si es en inglés) y enlázalo desde la portada |

Al subir a `main`, GitHub Actions construye la web y la publica en `gh-pages`.
**No subas archivos directamente a `gh-pages`:** el siguiente despliegue los borra. Ponlos en `main`.

## Verla en local

```sh
bundle install
bundle exec jekyll serve
```

## Web anterior

- `backup/web-anterior-fuente`: el código (Jekyll con el tema Chirpy).
- `backup/web-anterior-publicada`: el HTML tal como estaba publicado.

La tipografía es Schibsted Grotesk (licencia SIL OFL, en `assets/fonts/OFL.txt`).
