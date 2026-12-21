import { SEQUENCE, frameUrl, type Profile } from "@/data/sequence";
import { P_FILM_END } from "@/data/story";

/**
 * Scroll-driven image-sequence player.
 *  - compressed frames are fetched progressively (coarse strides first, so scrubbing works almost immediately)
 *  - only a window of frames is kept decoded (memory), everything is kept compressed (small)
 *  - the displayed index eases toward the scroll target, and two neighbouring frames are cross-faded
 */
const STRIDES = [48, 24, 12, 6, 3, 1];
const WINDOW = 9; // decoded frames kept either side of the playhead
const ANCHOR = 24; // plus every Nth frame, so a fast jump always has something close to show

export class FramePlayer {
  private blobs: (Blob | undefined)[];
  private bitmaps = new Map<number, ImageBitmap>();
  private decoding = new Set<number>();
  private failed = new Set<number>();
  private target = 0;
  private cur = 0;
  private raf = 0;
  private lastTick = 0;
  private paintKey = "";
  private dead = false;
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private loaded = 0;
  onFirstFrame?: () => void;
  onFailure?: () => void;
  firstDrawn = false;

  constructor(private canvas: HTMLCanvasElement, private profile: Profile) {
    this.blobs = new Array(SEQUENCE.count);
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("2d context unavailable");
    this.ctx = ctx;
    this.resize();
  }

  get loadedCount() {
    return this.loaded;
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    // Never upscale decoded source pixels into a larger backing buffer.
    const scale = Math.min(this.dpr, Math.max(SEQUENCE.width[this.profile] / r.width, SEQUENCE.height[this.profile] / r.height));
    this.canvas.width = Math.max(2, Math.round(r.width * scale));
    this.canvas.height = Math.max(2, Math.round(r.height * scale));
    this.paintKey = "";
    this.schedule();
  }

  setProgress(p: number) {
    this.target = Math.min(1, Math.max(0, p / P_FILM_END)) * (SEQUENCE.count - 1);
    this.schedule();
  }

  /** Jump without easing (route changes, first paint after a restore). */
  snap() {
    this.cur = this.target;
    this.schedule();
  }

  async start() {
    // Frame 1 first: it decides whether this browser can run the film at all.
    try {
      await this.fetchFrame(0);
      await this.decode(0);
      if (!this.bitmaps.has(0)) throw new Error("First frame could not be decoded");
    } catch {
      // A player torn down mid-load (unmount, or React's dev double-mount) did not fail: stay silent.
      if (!this.dead) this.onFailure?.();
      return;
    }
    this.draw();
    for (const stride of STRIDES) {
      const order: number[] = [];
      for (let i = 0; i < SEQUENCE.count; i += stride) if (!this.blobs[i]) order.push(i);
      // load nearest-to-playhead first inside each pass
      order.sort((a, b) => Math.abs(a - this.cur) - Math.abs(b - this.cur));
      await this.pool(order, 6);
      if (this.dead) return;
    }
  }

  private async pool(list: number[], n: number) {
    let k = 0;
    const worker = async () => {
      while (!this.dead && k < list.length) {
        const i = list[k++];
        try {
          await this.fetchFrame(i);
        } catch {
          /* a missing frame just means the neighbour is shown */
        }
      }
    };
    await Promise.all(Array.from({ length: n }, worker));
  }

  private async fetchFrame(i: number) {
    if (this.blobs[i] || this.failed.has(i)) return;
    const res = await fetch(frameUrl(this.profile, i + 1));
    if (!res.ok) {
      this.failed.add(i);
      throw new Error(String(res.status));
    }
    this.blobs[i] = await res.blob();
    this.loaded++;
    this.schedule();
  }

  private async decode(i: number) {
    if (this.dead || i < 0 || i >= SEQUENCE.count || this.decoding.size >= 2 || this.bitmaps.has(i) || this.decoding.has(i) || this.failed.has(i)) return;
    const blob = this.blobs[i];
    if (!blob) return;
    this.decoding.add(i);
    try {
      const bitmap = await createImageBitmap(blob);
      if (this.dead) bitmap.close();
      else this.bitmaps.set(i, bitmap);
    } catch {
      this.failed.add(i);
    } finally {
      this.decoding.delete(i);
    }
    if (!this.dead) this.schedule();
  }

  private prune(center: number) {
    for (const [i, bmp] of this.bitmaps) {
      if (Math.abs(i - center) > WINDOW + 2 && i % ANCHOR !== 0 && i !== 0 && i !== SEQUENCE.count - 1) {
        bmp.close();
        this.bitmaps.delete(i);
      }
    }
  }

  private nearest(i: number, dir: -1 | 1) {
    for (let k = 0; k < SEQUENCE.count; k++) {
      const j = i + dir * k;
      if (j < 0 || j >= SEQUENCE.count) return -1;
      if (this.bitmaps.has(j)) return j;
    }
    return -1;
  }

  private schedule() {
    if (this.dead || this.raf) return;
    this.raf = requestAnimationFrame((time) => {
      this.raf = 0;
      this.tick(time);
    });
  }

  private tick(time: number) {
    // Short, refresh-rate-independent easing; wheel input must not trail by ~20 frames.
    const dt = this.lastTick ? Math.min(64, time - this.lastTick) : 16.67;
    this.lastTick = time;
    const d = this.target - this.cur;
    this.cur = Math.abs(d) < 0.01 ? this.target : this.cur + d * (1 - Math.exp(-dt / 35));
    this.draw();
    if (this.cur !== this.target) this.schedule();
  }

  private blit(bmp: ImageBitmap, alpha: number) {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const s = Math.max(cw / bmp.width, ch / bmp.height);
    const w = bmp.width * s;
    const h = bmp.height * s;
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(bmp, (cw - w) / 2, (ch - h) / 2, w, h);
  }

  private draw() {
    const i0 = Math.floor(this.cur);
    const i1 = Math.min(SEQUENCE.count - 1, i0 + 1);
    const f = this.cur - i0;
    // keep decoding what the playhead is about to need
    const c = Math.round(this.cur);
    void this.decode(c);
    const direction = this.target >= this.cur ? 1 : -1;
    for (let k = 1; k <= WINDOW; k++) {
      void this.decode(c + k * direction);
      void this.decode(c - k * direction);
    }
    for (let a = 0; a < SEQUENCE.count; a += ANCHOR) this.decode(a);
    this.prune(c);

    const a = this.bitmaps.has(i0) ? i0 : this.nearest(i0, -1) >= 0 ? this.nearest(i0, -1) : this.nearest(i0, 1);
    if (a < 0) return;
    const b = this.bitmaps.has(i1) ? i1 : -1;
    const blend = b >= 0 && b !== a && f > 0.02 ? Math.round(f * 100) / 100 : 0;
    const key = `${a}:${blend ? b : a}:${blend}`;
    if (key === this.paintKey) return;
    this.paintKey = key;
    this.ctx.globalCompositeOperation = "source-over";
    this.blit(this.bitmaps.get(a)!, 1);
    if (blend) this.blit(this.bitmaps.get(b)!, blend);
    this.ctx.globalAlpha = 1;
    if (!this.firstDrawn) {
      this.firstDrawn = true;
      this.onFirstFrame?.();
    }
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.bitmaps.forEach((b) => b.close());
    this.bitmaps.clear();
  }
}
