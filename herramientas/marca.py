"""Los iconos de la app, a partir de docs/marca/icon.svg.

pip install playwright, y: python3 herramientas/marca.py
"""
# Saca todos los tamaños del SVG, que es la fuente. Los PNG del paquete traen
# la barra con las puntas cuadradas y la moneda sin degradado.
import re,os,glob
from playwright.sync_api import sync_playwright
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..',''); res=R+'packaging/android/app/src/main/res/'
svg=open(R+'docs/marca/icon.svg').read()
defs=re.search(r'<defs>.*?</defs>',svg,re.S).group(0)
marca=svg[svg.index('<path d="M340'):svg.index('</svg>')]
brillo='<ellipse cx="198" cy="112" rx="72" ry="22" fill="#fff" opacity=".72"/>'

def W(v,x,op=''): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{v}" {op}>{defs}{x}</svg>'
FULL=W('30 34 452 452',svg[svg.index('<rect'):svg.index('</svg>')])       # ceñido, con su sombra
FONDO=W('0 0 512 512','<rect width="512" height="512" fill="url(#cer)"/>')

FRENTE=W('0 0 512 512',f'<g transform="translate(256 256) scale(.74) translate(-256 -256)">{marca}</g>')
with sync_playwright() as pw:
    b=pw.chromium.launch(); p=b.new_page()
    def png(x,w,h,f,bg='transparent',icon=None):
        p.set_viewport_size({'width':w,'height':h}); iw=icon or w
        p.set_content(f'<style>*{{margin:0}}body{{width:{w}px;height:{h}px;display:grid;place-items:center;background:{bg}}}svg{{display:block;width:{iw}px;height:{iw}px}}</style>'+x); os.makedirs(os.path.dirname(f),exist_ok=True); p.screenshot(path=f,omit_background=bg=='transparent')
    for d,e in dict(ldpi=.75,mdpi=1,hdpi=1.5,xhdpi=2,xxhdpi=3,xxxhdpi=4).items():
        n=round(48*e); a=round(108*e)
        for q in ['ic_launcher','ic_launcher_round']: png(FULL,n,n,res+f'mipmap-{d}/{q}.png')
        png(FONDO,a,a,res+f'mipmap-{d}/ic_launcher_background.png'); png(FRENTE,a,a,res+f'mipmap-{d}/ic_launcher_foreground.png')
    png(FULL,1024,1024,R+'packaging/assets/icon.png'); png(FONDO,1024,1024,R+'packaging/assets/icon-background.png'); png(FRENTE,1024,1024,R+'packaging/assets/icon-foreground.png')
    for n,c in [('splash','#dce2e6'),('splash-dark','#14181c')]: png(FULL,2732,2732,R+f'packaging/assets/{n}.png',c,560)
    png(FULL,512,512,res+'drawable-nodpi/splash_icono.png')
    b.close()
