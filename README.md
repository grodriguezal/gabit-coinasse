# Gabit Coinasse

Economía para gente que tiene cosas mejores que hacer.

Primera versión funcional de la homepage de Gabit Coinasse, construida como sitio estático responsive y preparada para GitHub Pages.

## Dirección editorial

- Dinero, economía, mercados y poder como puertas principales.
- Bitcoin aparece cuando es editorialmente relevante, no como categoría dominante de entrada.
- Sistema visual basado en papel hueso, tinta negra, amarillo Gabit, collage y anotaciones.
- **Voz editorial:** nunca introducir el artículo con «En Gabit…», «Gabit cree/dice», «ya explicamos» o «hemos hablado de». Gabit Coinasse es la firma editorial, no un personaje ni un narrador autorreferencial. Enlazar otras piezas mediante la pregunta o el mecanismo, sin mencionar al medio en el cuerpo.
- **Separación editorial de la home — norma obligatoria:** «Lo último» muestra **solo los cinco artículos generales más recientes**; **no** incluye análisis de empresas, aunque sean la publicación más nueva. Los análisis se añaden a su **archivo propio** (`analisis-de-empresas/`) y al **módulo «Análisis de empresas» de la home**. También pertenecen a los índices `articulos/`, `mercados/` y al sitemap. No insertar una empresa en «Lo último» ni crear otra sección «Lo último».
- **Control de publicación obligatorio (HTML + navegador):** `python3 tools/validate_home_editorial.py` **y** `node tools/test_home_rendered.cjs` con Playwright deben pasar antes de publicar. «Lo último» se renderiza una sola vez en `index.html`; **ningún JavaScript puede generarlo o reconstruirlo**. Los tests comprueban cinco artículos generales, separación del catálogo de empresas y que en el DOM real, tras ejecutar los scripts, exista exactamente una sección y un encabezado «LO ÚLTIMO». GitHub Pages bloquea el despliegue si falla la prueba. No copiar código legacy `recent-feed`, `recentSection` ni crear otros feeds. La portada principal y «Destacados» siguen curados.


## Procedimiento obligatorio de imágenes editoriales

**Antes de generar, convertir, sustituir o publicar una imagen, leer [docs/flujo-imagenes-editoriales.md](docs/flujo-imagenes-editoriales.md).** Contiene el método verificado de transferencia binaria a GitHub, estándar de resolución y calidad, bust de caché, verificación mediante hashes del archivo desplegado y criterio estricto para declarar una imagen publicada. No sustituir el procedimiento por miniaturas ni dar por terminada una publicación solo por tener un commit.

## Desarrollo local

Abre `index.html` directamente o sirve la carpeta con cualquier servidor estático.

## SEO y publicación

El HTML fuente conserva los H1 editoriales y el diseño. La publicación ejecuta:

```sh
python3 tools/enhance_seo.py
python3 tools/prepare_seo.py
python3 tools/validate_seo.py
```

`tools/seo-metadata.json` contiene los títulos de búsqueda y descripciones revisados por URL. Actualizarlo cuando cambie la intención de un artículo. `enhance_seo.py` aplica esos metadatos y genera Open Graph, tarjetas sociales, JSON-LD, dimensiones de imágenes y un sitemap de páginas indexables. Es idempotente y no requiere paquetes externos. Las fechas de publicación se extraen únicamente de fechas completas visibles; no se inventan días para fechas que solo indican mes y año. Los `lastmod` se obtienen del historial Git mediante el proceso existente.

La validación impide publicar metadatos duplicados, canonicals incoherentes, recursos internos inexistentes, páginas huérfanas, JSON-LD inválido o un sitemap que difiera de las páginas indexables. No sustituye Search Console, Rich Results Test ni pruebas de navegador. Antes de publicar un artículo, enlazarlo desde su categoría y desde el archivo general. Conservar las fuentes primarias y añadir enlaces contextuales cuando ayuden al lector.

Los archivos generados por estos comandos son el resultado de publicación. Para editar la fuente, trabajar desde un checkout limpio y no regenerar contenido con los antiguos scripts de lanzamiento.
