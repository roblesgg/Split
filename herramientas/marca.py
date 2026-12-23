"""La marca de Split en cristal, y todos los iconos que salen de ella.

El dibujo parte del de docs/marca/original: dos monedas y lo que las separa. Aquí
está hecho con el vidrio de la app: la pieza, la barra ahumada y las monedas.

pip install playwright, y: python3 herramientas/marca.py
"""
import os
from playwright.sync_api import sync_playwright
def svg(n,extra=''):
    g=lambda i,a,b,x2=1,y2=1:f'<linearGradient id="{n}{i}" x1="0" y1="0" x2="{x2}" y2="{y2}">'+''.join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{p}"/>' for o,c,p in a)+'</linearGradient>'
    noche=n=='n'
    pared=[(0,'#f4f7f8',1),(.45,'#c6d0d7',1),(1,'#93a3af',1)] if not noche else [(0,'#4a545e',1),(.5,'#232a30',1),(1,'#0c0f12',1)]
    vidrio=[(0,'#ffffff',.86 if not noche else .34),(.5,'#ffffff',.30 if not noche else .10),(1,'#ffffff',.52 if not noche else .16)]
    filo=[(0,'#ffffff',1 if not noche else .85),(.42,'#ffffff',.18),(.6,'#ffffff',.10),(1,'#ffffff',.8 if not noche else .45)]
    tinta=[(0,'#5d6872',1),(.35,'#262c32',1),(1,'#0d1013',1)] if not noche else [(0,'#ffffff',1),(.5,'#e6ebef',1),(1,'#aeb9c2',1)]
    cobre=[(0,'#ffd2ae',1),(.4,'#dd8a55',1),(1,'#94481a',1)]
    d='<defs>'+g('p',pared,0,.8,1)+g('v',vidrio,0,.75,1)+g('f',filo,0,.7,1)+g('t',tinta,0,.7,1)+g('c',cobre,0,.7,1)+g('r',[(0,'#8d9ba6',.92),(.5,'#5e6d79',.80),(1,'#7f8e9a',.86)] if not noche else [(0,'#ffffff',.66),(.5,'#ffffff',.26),(1,'#ffffff',.44)],0,1,.4)+f'''
<radialGradient id="{n}l" cx=".34" cy=".26" r=".5"><stop stop-color="#fff" stop-opacity=".9"/><stop offset=".5" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="{n}k" cx=".7" cy=".86" r=".5"><stop stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<filter id="{n}s" x="-40%" y="-40%" width="180%" height="190%"><feGaussianBlur stdDeviation="11"/></filter>
<filter id="{n}b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7"/></filter>
<clipPath id="{n}q"><rect x="36" y="36" width="440" height="440" rx="138"/></clipPath>
<mask id="{n}m"><path d="M334 146 178 366" stroke="#fff" stroke-width="62" stroke-linecap="round"/></mask></defs>'''
    sombra='#1a2530' if not noche else '#000'
    def moneda(cx,cy,f): return f'''<ellipse cx="{cx+5}" cy="{cy+17}" rx="50" ry="46" fill="{sombra}" opacity="{.34 if not noche else .6}" filter="url(#{n}s)"/><circle cx="{cx}" cy="{cy}" r="52" fill="url(#{n}{f})"/><circle cx="{cx}" cy="{cy}" r="52" fill="url(#{n}k)"/><circle cx="{cx}" cy="{cy}" r="52" fill="url(#{n}l)"/><circle cx="{cx}" cy="{cy}" r="50.500" fill="none" stroke="url(#{n}f)" stroke-width="3"/>'''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{d}
<rect class="pieza" x="36" y="36" width="440" height="440" rx="138" fill="url(#{n}p)"/>
<g clip-path="url(#{n}q)"><ellipse cx="400" cy="210" rx="190" ry="120" fill="{'#8b9ba8' if not noche else '#5f7182'}" opacity="{.42 if not noche else .34}" filter="url(#{n}s)" transform="rotate(-24 400 210)"/><ellipse cx="110" cy="430" rx="190" ry="90" fill="{'#ffffff' if not noche else '#3b4650'}" opacity=".55" filter="url(#{n}s)"/></g>
<rect class="pieza" x="36" y="36" width="440" height="440" rx="138" fill="url(#{n}v)"/>
<rect class="pieza" x="47" y="47" width="418" height="418" rx="127" fill="none" stroke="#fff" stroke-opacity="{.55 if not noche else .16}" stroke-width="14" filter="url(#{n}b)"/>
<rect class="pieza" x="38.500" y="38.500" width="435" height="435" rx="135.500" fill="none" stroke="url(#{n}f)" stroke-width="5"/>
<path d="M340 164 184 384" stroke="{sombra}" stroke-width="58" stroke-linecap="round" opacity="{.26 if not noche else .55}" filter="url(#{n}s)"/>
<path d="M334 146 178 366" stroke="url(#{n}r)" stroke-width="62" stroke-linecap="round"/>
<g mask="url(#{n}m)"><path d="M311 130 155 350" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity="{.95 if not noche else .7}"/><path d="M358 163 202 383" stroke="{'#5c6b78' if not noche else '#000'}" stroke-width="14" stroke-linecap="round" opacity=".28" filter="url(#{n}b)"/></g>
{moneda(150,152,'t')}{moneda(362,360,'c')}{extra}</svg>'''


R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '')
RES = R + 'packaging/android/app/src/main/res/'

if __name__ == '__main__':
    for n, f in [('d', 'claro'), ('n', 'oscuro')]:
        open(R + 'docs/marca/icono-' + f + '.svg', 'w').write(svg(n))
    todo = svg('d')
    corte = todo.index('<path d="M340 164')
    ini = todo.index('</defs>') + 7
    abre, fin = todo[:ini], '</svg>'
    # El fondo del icono adaptable va a sangre: cada móvil lo recorta a su forma.
    fondo = abre + '<rect width="512" height="512" fill="url(#dp)"/><ellipse cx="400" cy="190" rx="230" ry="130" fill="#8b9ba8" opacity=".4" filter="url(#ds)" transform="rotate(-24 400 190)"/><ellipse cx="90" cy="450" rx="230" ry="110" fill="#fff" opacity=".55" filter="url(#ds)"/><rect width="512" height="512" fill="url(#dv)"/>' + fin
    frente = abre + '<g transform="translate(256 256) scale(.72) translate(-256 -256)">' + todo[corte:-6] + '</g>' + fin
    entero = todo.replace('viewBox="0 0 512 512"', 'viewBox="24 24 464 464"')
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_page()

        def png(x, w, h, f, bg='transparent', lado=None):
            lado = lado or w
            p.set_viewport_size({'width': w, 'height': h})
            p.set_content(f'<style>*{{margin:0}}body{{width:{w}px;height:{h}px;display:grid;place-items:center;'
                          f'background:{bg}}}svg{{display:block;width:{lado}px;height:{lado}px}}</style>' + x)
            os.makedirs(os.path.dirname(f), exist_ok=True)
            p.screenshot(path=f, omit_background=bg == 'transparent')

        for d, e in dict(ldpi=.75, mdpi=1, hdpi=1.5, xhdpi=2, xxhdpi=3, xxxhdpi=4).items():
            n, a = round(48 * e), round(108 * e)
            for q in ['ic_launcher', 'ic_launcher_round']:
                png(entero, n, n, RES + f'mipmap-{d}/{q}.png')
            png(fondo, a, a, RES + f'mipmap-{d}/ic_launcher_background.png')
            png(frente, a, a, RES + f'mipmap-{d}/ic_launcher_foreground.png')
        png(entero, 1024, 1024, R + 'packaging/assets/icon.png')
        png(fondo, 1024, 1024, R + 'packaging/assets/icon-background.png')
        png(frente, 1024, 1024, R + 'packaging/assets/icon-foreground.png')
        for n, c in [('splash', '#dce2e6'), ('splash-dark', '#14181c')]:
            png(entero, 2732, 2732, R + f'packaging/assets/{n}.png', c, 560)
        png(entero, 512, 512, RES + 'drawable-nodpi/splash_icono.png')
        oscuro = svg('n').replace('viewBox="0 0 512 512"', 'viewBox="24 24 464 464"')
        png(oscuro, 512, 512, RES + 'drawable-night-nodpi/splash_icono.png')
        # La app los lleva ya dibujados: los desenfoques del SVG los tendría que
        # calcular el móvil en cada arranque.
        png(entero, 288, 288, R + 'img/marca-claro.png')
        png(oscuro, 288, 288, R + 'img/marca-oscuro.png')
        b.close()
