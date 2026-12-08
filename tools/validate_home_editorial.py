#!/usr/bin/env python3
"""Publication gate: one general-news feed, separate from company analyses.

Read-only. Uses the existing article and company indexes as source of truth.
Run before publishing GitHub Pages; fail rather than deploy a duplicated
or incorrectly classified homepage.
"""
from pathlib import Path
import re
from html import unescape

home = Path("index.html").read_text(encoding="utf-8")
script_loader = Path("script.js").read_text(encoding="utf-8")
script_core = Path("script-core.js").read_text(encoding="utf-8")
archive = Path("articulos/index.html").read_text(encoding="utf-8")
company_index = Path("analisis-de-empresas/index.html").read_text(encoding="utf-8")

def check(condition, message):
    if not condition:
        raise SystemExit("ERROR PORTADA EDITORIAL: " + message)

def block(html, start, end):
    check(start in html, "No se encuentra el bloque " + start)
    return html.split(start, 1)[1].split(end, 1)[0]

def links_from(html):
    return re.findall(r'<a\b[^>]*href="([^"]+)"', html)

def normalize(url):
    return url.removeprefix("../").strip("/")

# Every section must have one unique ID. No second Lo último hidden in the markup.
sections = re.findall(r'<section\b[^>]*>', home)
ids = re.findall(r'\bid="([^"]+)"', home)
check(len(ids) == len(set(ids)), "Hay IDs HTML duplicados")
check(sum('id="lo-ultimo"' in s for s in sections) == 1, "Debe existir exactamente una sección Lo último")
check(sum('data-editorial="latest-general"' in s for s in sections) == 1, "Hay más de un bloque de novedades generales")
check(len(re.findall(r'<h2\b[^>]*>\s*LO ÚLTIMO\.?\s*</h2>', home)) == 1, "El título Lo último está duplicado")
check(sum('id="analisis-empresas"' in s for s in sections) == 1, "Debe existir exactamente una sección Análisis de empresas")
check(sum('data-editorial="company-analysis"' in s for s in sections) == 1, "El módulo de empresas está duplicado")
check(sum('data-editorial="curated"' in s for s in sections) == 1, "El módulo Destacados no debe duplicarse")
# Catch the previous bug: a legacy JS module inserted a SECOND recent-feed
# after the hero. Static HTML tests alone incorrectly passed for months.
check('recentSection' not in script_core, "script-core.js no puede crear un segundo bloque Lo último")
check('data-recent-feed' not in script_core and 'recent-feed-title' not in script_core,
      "El antiguo feed JavaScript duplicado sigue cargándose")
check('insertAdjacentElement' not in script_core or 'recent-feed' not in script_core,
      "No insertar feeds de novedades adicionales desde script-core.js")
check('script-core.js?v=' in script_loader, "Falta versionado de script-core.js para invalidar cachés")
check('Lo último se alimenta del archivo' not in home and 'getElementById(\'latest-general-list\')' not in home,
      "Lo último debe existir solo en HTML: no reconstruirlo mediante JavaScript")
check('data-recent-feed' not in home, "Código legacy de duplicación dentro del HTML")
check('TE INVITAN A JUGAR CUANDO CASI TODO TIENE DUEÑO' in home, "No cambiar el protagonista fijo de la portada")

# The company index is the definitive catalogue, not a keyword/sector guess.
companies = block(company_index, '<div class="hub-grid" id="company-analysis-grid">', '</div>')
company_paths = {normalize(h) for h in links_from(companies)}
check(company_paths, "Índice de análisis de empresas vacío")

# Exactly five general articles in the static HTML, no business valuation.
recent = block(home, '<ol class="editorial-recent-list" id="latest-general-list">', '</ol>')
items = re.findall(r'<li class="editorial-recent-item">[\s\S]*?</li>', recent)
check(len(items) == 5, "Lo último debe contener cinco artículos generales")
current = []
for i, item in enumerate(items, start=1):
    hrefs = links_from(item)
    check(len(hrefs) == 1, "Cada novedad debe tener un enlace único")
    path = normalize(hrefs[0])
    check(path not in company_paths, "Análisis de empresa insertado en Lo último: " + path)
    check(path not in current, "Artículo duplicado dentro de Lo último: " + path)
    check(f'class="editorial-recent-number">{i:02d}</span>' in item, "Numeración incorrecta de novedades")
    current.append(path)
check(recent.count('class="editorial-recent-badge"') == 1, "MÁS RECIENTE debe aparecer una sola vez")
check('class="editorial-recent-badge"' in items[0], "La insignia MÁS RECIENTE debe estar solo en el primero")

# The archive supplies chronological order; analyses are excluded automatically.
catalogue = block(archive, '<div class="hub-grid" data-hub-grid>', '</div>')
entries = re.findall(r'<a\b[^>]*href="([^"]+)"[^>]*data-published="(\d{4}-\d{2}-\d{2})"[^>]*>', catalogue)
expected = [normalize(path) for path, date in sorted(entries, key=lambda x: x[1], reverse=True)
            if normalize(path) not in company_paths][:5]
check(current == expected,
      "Lo último no coincide con los cinco artículos generales recientes.\n"
      + "  esperado: " + repr(expected) + "\n  actual:   " + repr(current))

# A company belongs in the company module and index but not in Lo último.
company_home = block(home, '<section class="latest section" id="analisis-empresas"', '</section>')
featured = re.search(r'<article class="feature-card">[\s\S]*?</article>', company_home)
check(featured is not None, "Falta la empresa destacada en su módulo")
check(any(path in company_paths for path in (normalize(h) for h in links_from(featured.group(0)))),
      "La empresa destacada no figura en su archivo")

print("PASS: una sola sección Lo último, cinco novedades generales correctas, "
      "sin análisis de empresas ni duplicados, módulo de empresas independiente, "
      "portada principal preservada")
