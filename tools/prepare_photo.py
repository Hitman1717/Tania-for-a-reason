"""tania.png -> public/photo.jpg (colour) + public/mask.png (white = her). Shapes below are hand-fitted to this photo."""
import cv2, numpy as np
img = cv2.imread('tania.png'); h, w = img.shape[:2]
m = np.full((h, w), cv2.GC_BGD, np.uint8)
outer = np.array([[500,560],[500,300],[530,190],[600,115],[700,100],[790,130],[840,210],[865,340],[850,470],[830,540],[910,580],[1000,640],[1050,800],[1060,922],[270,922],[300,780],[340,660],[420,590]])
inner = np.array([[560,480],[540,320],[570,210],[640,150],[710,145],[770,180],[800,250],[812,360],[780,470],[770,530],[880,600],[970,650],[1010,800],[1015,922],[310,922],[350,720],[430,620],[560,550]])
cv2.fillPoly(m, [outer], cv2.GC_PR_FGD); cv2.fillPoly(m, [inner], cv2.GC_FGD)
cv2.grabCut(img, m, None, np.zeros((1,65)), np.zeros((1,65)), 6, cv2.GC_INIT_WITH_MASK)
fg = ((m == 1) | (m == 3)).astype(np.uint8) * 255
fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((7,7), np.uint8))
fg = cv2.GaussianBlur(fg, (0, 0), 3)
cv2.imwrite('public/mask.png', fg); cv2.imwrite('public/photo.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 92])
