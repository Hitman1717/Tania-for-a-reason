"""Cuts the person out of a photo for the portrait. Shapes are hand-fitted per photo.
usage: python tools/prepare_photo.py <name>     (reads <name>.png)
Private photos are described in tools/photos.local.json and written to public/local/.
Both are git-ignored; the app uses public/local/ first when it is there."""
import sys, os, json, cv2, numpy as np

PHOTOS = {
    'tania': dict(out='public', scale=1, smile=[.502, .445], face=.46,
        stops=[[0.466, 0.334], [0.396, 0.45], [0.472, 0.6], [0.43, 0.22], [0.502, 0.445], [0.539, 0.33]],
        outer=[[500,560],[500,300],[530,190],[600,115],[700,100],[790,130],[840,210],[865,340],[850,470],[830,540],[910,580],[1000,640],[1050,800],[1060,922],[270,922],[300,780],[340,660],[420,590]],
        inner=[[560,480],[540,320],[570,210],[640,150],[710,145],[770,180],[800,250],[812,360],[780,470],[770,530],[880,600],[970,650],[1010,800],[1015,922],[310,922],[350,720],[430,620],[560,550]]),
}
if os.path.exists('tools/photos.local.json'):  # private photos, git-ignored
    PHOTOS.update(json.load(open('tools/photos.local.json')))

name = sys.argv[1]
p = PHOTOS[name]
img = cv2.imread(f'{name}.png')
k = p['scale']
if k > 1:
    img = cv2.fastNlMeansDenoisingColored(img, None, 3, 3, 5, 15)
    img = cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)
    img = cv2.addWeighted(img, 1.6, cv2.GaussianBlur(img, (0, 0), k * .9), -.6, 0)
h, w = img.shape[:2]
m = np.full((h, w), cv2.GC_BGD, np.uint8)
cv2.fillPoly(m, [np.array(p['outer']) * k], cv2.GC_PR_FGD)
cv2.fillPoly(m, [np.array(p['inner']) * k], cv2.GC_FGD)
cv2.grabCut(img, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
fg = ((m == 1) | (m == 3)).astype(np.uint8) * 255
fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
fg = cv2.GaussianBlur(fg, (0, 0), 3 if k == 1 else 5)
os.makedirs(p['out'], exist_ok=True)
cv2.imwrite(f"{p['out']}/mask.png", fg)
cv2.imwrite(f"{p['out']}/photo.jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 92])
json.dump({'smile': p['smile'], 'face': p['face'], 'stops': p['stops']}, open(f"{p['out']}/photo.json", 'w'))
