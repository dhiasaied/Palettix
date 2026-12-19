import cv2, sys, glob, os
S = sys.argv[1]; T = []
for f in sorted(glob.glob(S + '/cover-*.png')):
    i = cv2.imread(f); n = os.path.basename(f)[6:-4]
    cv2.imwrite(f'covers/{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 86]); T.append(cv2.resize(i, (720, 450), interpolation=cv2.INTER_AREA))
cv2.imwrite(S + '/sheet.png', cv2.vconcat([cv2.hconcat(T[k:k + 2]) for k in range(0, 8, 2)]))
