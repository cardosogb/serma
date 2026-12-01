"""Converte as fotos originais (assets-originais/) em WebP otimizado para o site (public/img/).
Uso: python3 -I scripts/otimizar-imagens.py"""
from pathlib import Path
from PIL import Image, ImageOps

SRC = Path('assets-originais/uploads')
OUT = Path('public/img')
OUT.mkdir(parents=True, exist_ok=True)

# nome de saída -> arquivo original
FOTOS = {
    # guindastes
    'madal-md-300l': 'MADAL-MD-300-L.jpg',
    'luna-gt-35-30': 'LUNA-ALG-GT-35-30-BR.jpg',
    'zoomlion-zmc75': 'ZOOMLION-ZMC75.jpg',
    'xcmg-xct80': 'XCMG-XCT80_BR-scaled.jpg',
    'zoomlion-zmc85': 'ZOOMLION-ZMC85.jpg',
    'sany-stc1200t7': 'SANY-STC1200T7.jpg',
    'xcmg-xca160': 'g250.jpg',
    'xcmg-xca250': 'XCMG-XCA250_BRII.jpg',
    # guindautos
    'luna-ln-130tm': 'LUNA-ALG-LN-130TM-BR.jpg',
    'palfinger-pkb-15500': 'MADAL-PALFINGER-PKB-15500.jpg',
    'palfinger-pk-32080': 'MADAL-PALFINGER-PK-32080.jpg',
    'madal-md-45007': 'MADAL-PALFINGER-MD-45007-CAVALO.jpg',
    'palfinger-pk-38502': 'MADAL-PALFINGER-PK-38502-scaled.jpg',
    'palfinger-md-480': 'PALFINGER-MD-480.jpg',
    # empilhadeiras
    'hyundai-33d-7': 'HYUNDAI-33D-7-scaled.jpg',
    'hyundai-45ds-7': 'HYUNDAI-45DS-7-scaled.jpg',
    'hyundai-160d-7e': 'HYUNDAI-160D-7E.jpg',
    'zoomlion-fd160': 'ZOOMLION-FD160.jpg',
    # carretas
    'prancha-rebaixada-3-eixos': 'PRANCHA-REBAIXADA-3-EIXOS.jpg',
    'prancha-rebaixada-pescoco-4-eixos': 'PRANCHA-REBAIXADA-COM-PESCOCO-REMOVIVEL-4-EIXOS.jpg',
    'prancha-reta-3-eixos': 'PRANCHA-RETA-3-EIXOS.jpg',
    'prancha-reta-4-eixos': 'PRANCHA-RETA-4-EIXOS.jpg',
    'carga-seca-8m': 'CARGA-SECA-8-METROS.jpg',
    'carga-seca-12m': 'CARGA-SECA-12-METROS-scaled.jpg',
    'carga-seca-14m': 'CARGA-SECA-14-METROS.jpg',
    'extensiva': 'EXTENSIVA.jpg',
    'lagartixa': 'LAGARTIXA.jpg',
    # operação e institucional
    'icamento-conteiner': 'cta-foto.jpg',
    'operacao-estrada': 'aiaiuiui.jpg',
    'operacao-industrial': 'capasingle.png',
    'remocao-patio': 'remocao.png',
    'patio-aereo': 'banner2.jpg',
    'fachada': 'Fachada.png',
    'guindaste-retrato': 'qs2.jpg',
    'guindaste-retrato-2': 'oio.jpg',
    'rigging': 'Grupo-de-mascara-7.png',
}

def save(im, name, width, q=78):
    im = im.copy()
    if im.width > width:
        im.thumbnail((width, width * 4), Image.LANCZOS)
    im.save(OUT / f'{name}-{width}.webp', 'WEBP', quality=q, method=6)

total = 0
for name, src in FOTOS.items():
    im = ImageOps.exif_transpose(Image.open(SRC / src)).convert('RGB')
    for w in (800, 1600):
        save(im, name, w)
    total += 1

# logo dos clientes (mantém transparência)
marcas = Image.open(SRC / 'marcas.png').convert('RGBA')
marcas.save(OUT / 'clientes.webp', 'WEBP', quality=90, method=6)
print(total, 'fotos convertidas')
