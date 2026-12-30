# Looks at the finished film: size, length, and a sheet of small frames with Apple's safe area drawn in.
# usage: py -I sheet.py <film.mp4> <sheet.jpg> [every N frames] [columns]
import sys, cv2, numpy as np
src, out = sys.argv[1], sys.argv[2]; every = int(sys.argv[3]) if len(sys.argv) > 3 else 45; cols = int(sys.argv[4]) if len(sys.argv) > 4 else 3
v = cv2.VideoCapture(src); w, h, fps, n = int(v.get(3)), int(v.get(4)), v.get(5), int(v.get(7))
tw = 640; th = round(tw * h / w); frames = []; i = 0; got = 0; dark = 0; prev = None; jump = []
while True:
    ok, f = v.read()
    if not ok: break
    small = cv2.resize(f, (160, round(160 * h / w)), interpolation=cv2.INTER_AREA)
    if small.mean() < 4: dark += 1
    if prev is not None: jump.append(float(np.abs(small.astype(np.int16) - prev.astype(np.int16)).mean()))
    prev = small
    if i == 0: first = small
    if i % every == every // 2 or i == 0:
        t = cv2.resize(f, (tw, th), interpolation=cv2.INTER_AREA)
        sx, sy = tw / w, th / h
        cv2.rectangle(t, (round(1097 * sx), round(493 * sy)), (round(2743 * sx), round(1154 * sy)), (255, 255, 255), 1)
        cv2.putText(t, '%d  %.1fs' % (i, i / fps), (8, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 3); cv2.putText(t, '%d  %.1fs' % (i, i / fps), (8, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1)
        frames.append(t)
    i += 1
rows = (len(frames) + cols - 1) // cols
sheet = np.full((rows * (th + 6) + 6, cols * (tw + 6) + 6, 3), 30, np.uint8)
for k, t in enumerate(frames): y, x = 6 + (k // cols) * (th + 6), 6 + (k % cols) * (tw + 6); sheet[y:y + th, x:x + tw] = t
cv2.imwrite(out, sheet, [cv2.IMWRITE_JPEG_QUALITY, 86])
big = sorted(((d, k + 1) for k, d in enumerate(jump)), reverse=True)[:6]
print('%dx%d, %.2f fps, header says %d frames, read %d, %.2f s; dark frames: %d' % (w, h, fps, n, i, i / fps if fps else 0, dark))
print('largest changes from one frame to the next (mean of 255, at frame):', ', '.join('%.1f@%d' % b for b in big))
print('last frame against the first (the loop seam), mean change: %.2f; for comparison, typical change between neighbours in the title: %.2f' % (float(np.abs(prev.astype(np.int16) - first.astype(np.int16)).mean()), float(np.mean(jump[:60]))))
