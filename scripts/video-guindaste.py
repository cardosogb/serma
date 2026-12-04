"""Vídeo do guindaste para o hero (protótipo /?hero=video).

Do vídeo original (fundo branco) até o MP4 "empilhado" com transparência:

  1. quadros:   ffmpeg -i original.mp4 quadros/%03d.png
  2. máscaras:  rembg com o modelo birefnet-general, uma por quadro (only_mask=True)
                (o guindaste é branco num fundo branco: recorte por cor não funciona)
  3. este script:
       python3 scripts/video-guindaste.py quadros/ mascaras/ public/video/

Junta quadro + máscara em RGBA (borda "desmisturada" do branco e a sombra real do chão recuperada como
preto semitransparente), recorta pela área útil de todos os quadros e grava dois MP4 empilhados
(cor em cima, transparência embaixo; GOP curto para a rolagem conseguir buscar quadros rápido) e o
manifesto src/data/video-guindaste.json. Precisa de numpy, opencv-python-headless e ffmpeg.
"""
import json, os, subprocess, sys
import cv2
import numpy as np


def rgba(frame, mask):
    C = frame[..., ::-1].astype(np.float32) / 255
    m = mask.astype(np.float32) / 255
    L = C.mean(axis=2)
    # papel branco medido longe do guindaste
    far = cv2.dilate((m > 0.02).astype(np.uint8), np.ones((41, 41), np.uint8)) == 0
    bgL = np.percentile(L[far], 90)
    # sombra: quanto o chão está mais escuro que o papel, fora do guindaste
    d = np.clip((bgL - L) / bgL, 0, 1)
    s = cv2.GaussianBlur(np.clip((d - 0.10) / 0.40, 0, 1) * 0.85, (0, 0), 1.2) * (1 - m)
    # só perto do guindaste (a textura do piso nos cantos não é sombra) e esmaecendo nas bordas do
    # quadro, para a sombra não terminar numa linha reta
    near = cv2.GaussianBlur(cv2.dilate((m > 0.5).astype(np.uint8), np.ones((181, 181), np.uint8)).astype(np.float32), (0, 0), 30)
    h, w = m.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    edge = np.clip(np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]) / 60, 0, 1)
    s = s * near * edge
    # borda: F = (C - (1 - m)·fundo) / m
    F = np.clip((C - (1 - m[..., None]) * bgL) / np.maximum(m, 1e-3)[..., None], 0, 1)
    F = np.where(m[..., None] > 0.02, F, 0)
    A = m + (1 - m) * s
    col = np.where(A[..., None] > 1e-3, m[..., None] * F / np.maximum(A, 1e-3)[..., None], 0)
    return np.clip(col, 0, 1), np.clip(A, 0, 1)


def encode(frames, out, width, box, crf=24, poster=None):
    x0, y0, x1, y1 = box
    w = width - width % 2
    h = round((y1 - y0) * w / (x1 - x0) / 2) * 2
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h * 2}', '-r', '24', '-i', '-',
           '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-pix_fmt', 'yuv420p', '-g', '8', '-bf', '0',
           '-movflags', '+faststart', '-an', out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i, (col, A) in enumerate(frames()):
        c = cv2.resize(col[y0:y1, x0:x1], (w, h), interpolation=cv2.INTER_AREA)
        a = cv2.resize(A[y0:y1, x0:x1], (w, h), interpolation=cv2.INTER_AREA)
        if i == 0 and poster:
            # primeiro quadro como imagem com transparência: aparece na hora, enquanto o vídeo carrega
            rgba = (np.dstack([c, a]) * 255 + 0.5).astype(np.uint8)[..., [2, 1, 0, 3]]
            cv2.imwrite(poster, rgba, [cv2.IMWRITE_WEBP_QUALITY, 82])
        # sob o transparente vai a cor da borda do próprio guindaste (a compressão não mistura cor estranha)
        stack = np.vstack([c, np.repeat(a[..., None], 3, axis=2)])
        p.stdin.write((stack * 255 + 0.5).astype(np.uint8).tobytes())
    p.stdin.close(); p.wait()
    return w, h


def main():
    src, msk, out = sys.argv[1:4]
    os.makedirs(out, exist_ok=True)
    names = sorted(f for f in os.listdir(msk) if f.endswith('.png'))
    frames = lambda: (rgba(cv2.imread(os.path.join(src, n)), cv2.imread(os.path.join(msk, n), cv2.IMREAD_GRAYSCALE)) for n in names)
    union = None
    for _, A in frames():
        ys, xs = np.nonzero(A > 0.02)
        b = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
        union = b if union is None else (min(union[0], b[0]), min(union[1], b[1]), max(union[2], b[2]), max(union[3], b[3]))
    H, W = cv2.imread(os.path.join(src, names[0])).shape[:2]
    pad = 8
    box = (max(0, union[0] - pad), max(0, union[1] - pad), min(W, union[2] + pad), min(H, union[3] + pad))
    lg = encode(frames, os.path.join(out, 'guindaste-lg.mp4'), min(1280, box[2] - box[0]), box, 24, os.path.join(out, 'guindaste-lg.webp'))
    sm = encode(frames, os.path.join(out, 'guindaste-sm.mp4'), 720, box, 26, os.path.join(out, 'guindaste-sm.webp'))
    meta = {'w': int(lg[0]), 'h': int(lg[1]), 'dur': len(names) / 24, 'box': [int(v) for v in box],
            'files': {'lg': '/video/guindaste-lg.mp4', 'sm': '/video/guindaste-sm.mp4'},
            'poster': {'lg': '/video/guindaste-lg.webp', 'sm': '/video/guindaste-sm.webp'}}
    # o script do hero importa os dados direto (sem um pedido a mais na abertura)
    json.dump(meta, open(os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'video-guindaste.json'), 'w'))
    print(meta)


if __name__ == '__main__':
    main()
