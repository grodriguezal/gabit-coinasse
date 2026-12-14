# Gabit Coinasse — Flujo obligatorio de imágenes editoriales

**Estado:** procedimiento operativo permanente, actualizado a partir de la corrección comprobada de la portada de la corrida bancaria (1 de diciembre de 2026).

**Regla de cierre: una imagen NO está publicada porque exista un archivo, un commit o una URL que dé HTTP 200. Solo está publicada cuando los bytes de la web pública coinciden con el archivo final aprobado, el artículo la muestra correctamente y los metadatos apuntan a ella.**

Este documento complementa, y NO reemplaza, el `Gabit Coinasse — Visual Brand Book v1.0` y la `Brand & Editorial Bible v2.0`. Reutilizar el sistema visual del repositorio. Antes de generar, consultar las 8–10 portadas recientes y comparar especialmente las últimas 2–3.

## 0. No volver a comenzar de cero

Cuando se pida una imagen nueva o actualizar una publicada:
1. Abrir **este documento** y la guía de marca; revisar las portadas recientes y el artículo que se va a editar.
2. Identificar cuál es la **imagen final aprobada por el usuario**. No usar una versión anterior ni regenerar el concepto si lo único solicitado es subirla.
3. Inspeccionar qué rutas se utilizan hoy en `<img>`, `og:image`, `twitter:image`, JSON-LD, tarjetas de portada y cualquier otro componente.
4. Si el usuario pide solo reemplazar la imagen, mantener contenido, estructura de navegación, enlaces y selección editorial de la home intactos.

## 1. Calidad del archivo fuente

- Partir del **PNG/WebP ORIGINAL de alta resolución** generado o aprobado en la conversación. Para una portada horizontal estándar, **referencia mínima de calidad: 1536 × 1024 px (3:2)**, salvo una composición aprobada distinta. No degradar a 1200 × 800 ni convertir una miniatura a 1536 × 1024: aumenta los píxeles, no el detalle.
- Convertir a WebP de calidad editorial (**referencia: calidad 90–94**, ajustar por aspecto y peso, sin reducción de dimensiones). Utilizar el archivo final, no un enlace de previsualización, thumbnail de Canva o imagen de búsqueda.
- Antes de subir, inspeccionar visualmente nitidez en rostros, bordes, papel, textura y detalle al 100 %, y compararla con las últimas portadas de Gabit. La proporción, la resolución y el peso **no prueban por sí solos la calidad visual**.
- Validar con decodificador de imagen las dimensiones reales; registrar bytes y SHA-256 del WebP final. Si se toca el archivo después, recalcularlos. El archivo completo debe sobrevivir a la transferencia.

Ejemplo de referencia **aprobado y verificado**:
- Portada: `assets/corrida-bancaria-todos-retiran-dinero-20261130.webp`.
- Imagen definitiva: **1536 × 1024 px**, **620.944 bytes**, WebP de calidad 92.
- Reemplazo binario registrado en commit `0788060080a4ab9fc5916134387aaa08a245cc45`, luego corrección de caché y dimensiones en `a59a843bf4153f090e7affa5e5dc5117aa29e50e` y `8331c69910f8f4a6a7cc0e8d47a5a887b96ff82a`.
- Prueba de verificación pública: GitHub Actions `46658627336`. Reutilizar **las verificaciones**, no copiar ciegamente hashes, fechas ni parámetros de esta portada a otras.

## 2. Transferencia binaria real a GitHub — mecanismo que funcionó

Repositorio: `grodriguezal/gabit-coinasse`; rama principal: `main`.

**Ruta directa preferida:** subir los bytes del WebP final a GitHub mediante `create_blob` con `encoding: "base64"`, incorporarlos con `create_tree` (usando como base el árbol de `main`), `create_commit` y `update_ref`. Usar comprobación de cabeza actualizada para no pisar trabajo de terceros. No usar `create_file` de texto para un archivo binario.

**Vía directa comprobada en el análisis de Barrick (1 dic 2026; preferirla si Files está disponible):** generar un .txt temporal de base64 completo del WebP en `/mnt/data`, con líneas de aproximadamente 1.000 caracteres; cargarlo temporalmente mediante `files__manage_library` (`container_path`); recuperar su texto desde el mismo script `functions.exec` con `files__read` en rangos de líneas ordenados (por ejemplo 120), concatenar todas las partes y eliminar **todos los saltos de línea/espacios** del base64. Verificar la longitud total esperada y pasar el texto íntegro a `mcp__GitHub__create_blob({encoding:"base64"})`. **Comparar obligatoriamente el Git blob SHA con el del WebP original antes de añadirlo al árbol.** Después eliminar los dos archivos temporales de Library y conservar solo el WebP en `assets/`. Este procedimiento transfirió correctamente un WebP de 745.560 bytes (1536 × 1024) sin reducir resolución ni crear centenas de blobs de texto. Si Library/Files no está disponible, usar la alternativa por blobs de texto descrita debajo.

**Cuando el WebP local no sea directamente visible desde la herramienta de GitHub:** el procedimiento probado de transferencia es:

1. En el entorno que lee `/mnt/data/...`, codificar el WebP íntegro en base64, sin redimensionar, y registrar **longitud original, dimensiones, SHA-256 y Git blob SHA-1** (en Python: `hashlib.sha1(b"blob " + str(len(data)).encode() + b"\x00" + data).hexdigest()`, con `data` como bytes del archivo WebP).
2. Dividir **el texto base64** en bloques ordenados (aprox. 2.000 caracteres para límites de herramientas); crear cada bloque como *blob de texto UTF-8* con `create_blob`. No interpretarlos como imágenes ni convertirlos a archivos visuales.
3. Recuperar esos blobs de texto con `fetch_blob`, unir **en el mismo orden**, comprobar longitud e integridad y llamar **una sola vez** a `create_blob` con `encoding: "base64"` para producir el blob binario real.

**Alternativa de transferencia, comprobada el 1 de diciembre de 2026 y más eficiente para archivos grandes:** cuando los bytes del archivo WebP existen en `/mnt/data` pero las herramientas de GitHub no pueden leer el archivo directamente, crear un archivo de **texto base64** con saltos de línea cada 1.000 caracteres y subirlo temporalmente a Library con `files__manage_library({operations:[{operation:"upload",container_path:"/mnt/data/imagen.b64.txt",destination_path:"/GabitCoinasse/tmp-imagen.b64.txt"}]})`. Recuperar el `file_id`, leer el texto desde `functions.exec` mediante `tools.files__read` en ventanas de 20 líneas (`start_line`/`max_lines`, hasta 5 ventanas por llamada), unir las ventanas por número inicial, eliminar únicamente espacios/saltos de línea, comprobar que la longitud del base64 es la prevista y pasar **ese contenido íntegro** a `tools.mcp__GitHub__create_blob({encoding:"base64",content:...})`. El SHA del blob devuelto **debe coincidir** con el Git blob SHA calculado sobre el WebP local; si no coincide, abortar. Eliminar el archivo temporal de la Library al concluir. Este método evita copiar manualmente centenares de bloques y nunca redimensiona la imagen.

4. Comparar el Git blob SHA devuelto con el calculado a partir del WebP original. **Si no coinciden, abortar**. Incorporar el SHA binario con `create_tree` → `create_commit` → `update_ref` en la ruta exacta de `assets/`. No publicar fragments base64, SVG con una miniatura incrustada, AVIF temporales ni scripts de transporte como imagen final.
5. Leer de nuevo la ruta real en GitHub. Revisar extensión/formato, peso, dimensiones y que el objeto no sea un Git LFS pointer. Eliminar únicamente los ficheros temporales **creados para esta operación** después de confirmar el resultado.

Si una URL de un tercero devuelve solo un thumbnail, 403 o una versión reducida: **detener esa ruta**, no aceptar la miniatura ni inventar un enlace firmado. Volver a los bytes originales; no cambiar de generador, no usar Runway/Canva para una tarea de simple transferencia.

## 3. Integración en artículo y SEO

- Para sustituir una portada, conservar el nombre de archivo existente cuando corresponda para no romper rutas previas. Confirmar que el `<img src>` muestra la versión aprobada, con `width` y `height` iguales a los píxeles reales, `alt` correcto y sin deformación responsive.
- Verificar `og:image`, `twitter:image`, JSON-LD Article.image, HTML y, si aplica, tarjetas asociadas. **Todas** las referencias deben apuntar a la misma portada final.
- Cuando se reemplazan **los bytes de un archivo usando la misma URL**, hacer bust de caché deliberado (`?v=AAAAMMDD-descriptor` o nombre versionado) en el `src` y metadatos que corresponda. No asumir que actualizar GitHub invalida la caché del navegador o del crawler social.
- No modificar la home hero/portada principal por la mera publicación. Las noticias nuevas van a `Lo último` y a sus índices/hubs según criterio editorial; no duplicar módulos ni alterar `Destacados` sin motivo.
- Respetar el flujo SEO existente (`tools/enhance_seo.py`, `tools/prepare_seo.py`, `tools/validate_seo.py`) y no crear un sistema paralelo.

## 4. Prueba real de producción — BLOQUEANTE

**No declarar “hecho”, “subido” o “publicado” sin cerrar todos estos puntos:**

- [ ] Archivo WebP final aprobado, a resolución íntegra, revisado visualmente contra portadas recientes.
- [ ] Archivo en GitHub en `assets/` correcto; **Git blob SHA de destino = SHA calculado del archivo original**.
- [ ] URL pública de la imagen da HTTP 200, devuelve WebP y **SHA-256 de los bytes servidos = SHA-256 del original**. Una respuesta 200 con una imagen antigua **NO pasa**.
- [ ] Imagen visible en el artículo, correcta en desktop y móvil, sin recortes/deformaciones no deseadas; `width/height` reales; `alt` adecuado.
- [ ] Metadatos de imagen `og:image`, `twitter:image` y JSON-LD apuntan a la versión vigente; caché actualizado deliberadamente.
- [ ] URL pública del artículo responde y renderiza correctamente.
- [ ] Home/Lo último, Todos los artículos, hub territorial, sitemap y enlaces entrantes/salientes coherentes si la operación incluyó una publicación.
- [ ] Despliegue de GitHub Pages **terminado con éxito** para el commit vigente. Un commit o job en cola **NO prueba** publicación.
- [ ] Confirmada limpieza de scripts/archivos de transporte temporales creados en la operación.

Para verificar las URL públicas, si el entorno local no tiene red, ejecutar un **smoke test temporal en GitHub Actions** que descargue el WebP publicado, compruebe su cabecera y calcule SHA-256, compare contra el hash local registrado y compruebe HTML, OG/Twitter, home, índices y sitemap. Consultar el resultado del job **hasta completarse**; retirar únicamente ese workflow temporal al terminar. No declarar éxito si falló o aún está pendiente.

## 5. Errores que NO se repiten

- Comprimir a 1200 × 800 por comodidad cuando el original aprobado es 1536 × 1024.
- Usar thumbnails o enlaces expiran antes de transferir el original.
- Crear imágenes alternativas, miniaturas SVG o imágenes inventadas para ocultar que el binario no llegó.
- Confundir `create_file` de texto con la subida de un WebP binario.
- Cambiar portada editorial fija o estilos globales para resolver un problema de imagen.
- Verificar solo dimensiones, solo commit, solo HTTP 200 o solo presencia de la imagen en el HTML.
- Decir que no tenemos herramientas para publicar sin comprobar las herramientas conectadas al repositorio.

**Criterio final:** el lector recibe exactamente la portada aprobada en calidad editorial, en todas las rutas donde se usa, con despliegue y verificación pública probados.

## 6. Confirmación operativa — Costco, 10 diciembre 2026

En cada chat nuevo, abrir este documento **antes de intentar publicar**. No depender de una clonación local: si no hay DNS/red, usar directamente el conector GitHub. La transferencia Library → files__read → create_blob base64 funcionó nuevamente con Costco. Convertir el original a WebP calidad 92, 1536 × 1024, codificar en líneas de 1.000 caracteres, subir temporalmente el texto a Library, leer ventanas de 20 líneas en lotes de cinco, concatenar en orden, verificar longitud y comparar Git blob SHA con el original. Obtener la cabeza y árbol de main mediante GitHub GET git/ref/heads/main y git/commits/{sha}; crear árbol sobre esa base, commit y update_ref con expected_sha. Leer de nuevo el blob publicado, eliminar el transporte temporal y verificar el despliegue. Para sustituciones visuales usar nombre versionado y actualizar todas las referencias sin alterar el artículo ni otros módulos. La claridad narrativa prima sobre el minimalismo: conservar los elementos que explican el modelo (en Costco, tarjeta reconocible, almacén, carrito y recibo); no eliminar información visual útil por simplificar.

## 7. Portada original obligatoria para cada publicación — 14 diciembre 2026

Cada artículo nuevo debe tener una portada editorial nueva y específica de su tesis. No reutilizar la portada de otro artículo como solución temporal, ni publicar antes de transferir el original. Si la imagen ya se generó en el chat, usar ese archivo íntegro mediante el puente Library descrito arriba; no regenerar ni detenerse alegando falta de acceso sin intentar ese procedimiento. Solo reutilizar una portada existente si el usuario lo solicita expresamente. En sustituciones, conservar el resto del contenido y actualizar todas las referencias de imagen.
