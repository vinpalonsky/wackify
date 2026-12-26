import type { Drawing } from '../engine/drawing.ts';
import type { Picture } from '../engine/picture.ts';
import type { Reply, Request } from '../engine/renderer.ts';
import type { Settings } from '../filters/filter.ts';

/** Long side of the live pictures. Slow devices, such as many phones, get the second one. */
const LIVE_SIZES = [480, 320];
/** A drawing that takes longer than this, in milliseconds, is too slow to look alive. */
const SLOW = 60;
/** The picture that is kept is as big as any other. */
const PHOTO_SIZE = 800;

interface Options {
  newWorker: () => Worker;
  /** The filter and settings for the next frame. */
  subject: () => { filter: string; settings: Settings };
  show: (drawing: Drawing) => void;
  /** The camera went away by itself. */
  lost: () => void;
}

/** Draws what a camera sees, as fast as the device can. Nothing is recorded or sent anywhere. */
export class Camera {
  isOpen = false;
  private readonly options: Options;
  private readonly video = document.createElement('video');
  private stream: MediaStream | null = null;
  private worker: Worker | null = null;
  private busy = false;
  private sent = 0;
  private lastTime = -1;
  private request = 0;
  private size = LIVE_SIZES[0];
  private slowFrames = 0;

  constructor(options: Options) {
    this.options = options;
    this.video.muted = true;
    this.video.playsInline = true;
  }

  static get works() {
    return Boolean(navigator.mediaDevices?.getUserMedia);
  }

  /** Asks for the camera. It only starts if it is still wanted once the user has answered. */
  async open(isWanted: () => boolean, which: MediaTrackConstraints = { facingMode: 'user' }) {
    const stream = await navigator.mediaDevices.getUserMedia({
      // More frames would not look smoother, but they would warm up a phone.
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, ...which },
    });
    if (!isWanted()) {
      for (const track of stream.getTracks()) track.stop();
      return false;
    }
    this.release();
    this.stream = stream;
    stream.getVideoTracks()[0].addEventListener('ended', () => {
      if (this.stream === stream) this.options.lost();
    });
    this.video.srcObject = stream;
    this.isOpen = true;
    this.startWorker();
    this.request = requestAnimationFrame(this.look);
    // It fails when the camera is closed right away, and then nobody needs it.
    this.video.play().catch(() => {});
    return true;
  }

  async hasOthers() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter(({ kind }) => kind === 'videoinput').length > 1;
  }

  /** Changes between the front and the back of a phone, or to the next camera of a computer. */
  async openOther(isWanted: () => boolean) {
    const { facingMode, deviceId } = this.stream!.getVideoTracks()[0].getSettings();
    const devices = await navigator.mediaDevices.enumerateDevices();
    const cameras = devices.filter(({ kind }) => kind === 'videoinput');
    const at = cameras.findIndex((camera) => camera.deviceId === deviceId);
    const next = cameras[(at + 1) % cameras.length];
    // Many phones cannot open the second camera while the first one is on.
    this.release();
    return this.open(
      isWanted,
      facingMode
        ? { facingMode: facingMode === 'environment' ? 'user' : 'environment' }
        : { deviceId: { exact: next.deviceId } },
    );
  }

  /** What the camera sees now, or null while it is still starting. */
  take(): Picture | null {
    return this.isReady ? this.grab(PHOTO_SIZE) : null;
  }

  close() {
    this.isOpen = false;
    this.release();
  }

  private release() {
    cancelAnimationFrame(this.request);
    const { stream } = this;
    this.stream = null;
    this.video.srcObject = null;
    for (const track of stream?.getTracks() ?? []) track.stop();
    this.worker?.terminate();
    this.worker = null;
  }

  private get isReady() {
    return this.video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && this.video.videoWidth > 0;
  }

  private startWorker() {
    const worker = this.options.newWorker();
    this.worker = worker;
    this.busy = false;
    this.lastTime = -1;
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      this.busy = false;
      this.keepUp(performance.now() - this.sent);
      // The next frame starts before this one is painted, so both happen at the same time.
      this.send();
      if ('drawing' in data) this.options.show(data.drawing);
    };
  }

  private readonly look = () => {
    this.request = requestAnimationFrame(this.look);
    this.send();
  };

  private send() {
    // In another tab nobody sees it, and it would only use up the battery.
    if (document.hidden) return;
    if (this.busy || !this.worker || !this.isReady || this.video.currentTime === this.lastTime) return;
    this.lastTime = this.video.currentTime;
    this.busy = true;
    const frame = this.grab(this.size);
    this.sent = performance.now();
    const request: Request = { type: 'live', job: 0, frame, ...this.options.subject() };
    this.worker.postMessage(request, [frame.data.buffer]);
  }

  private keepUp(time: number) {
    this.slowFrames = time > SLOW ? this.slowFrames + 1 : 0;
    if (this.slowFrames < 10) return;
    this.size = LIVE_SIZES[1];
  }

  private grab(longSide: number): Picture {
    const { video } = this;
    const scale = longSide / Math.max(video.videoWidth, video.videoHeight);
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);
    const context = new OffscreenCanvas(width, height).getContext('2d', {
      willReadFrequently: true,
    })!;
    context.imageSmoothingQuality = 'high';
    // People know themselves from the mirror. Only the back of a phone looks at others.
    if (this.stream?.getVideoTracks()[0].getSettings().facingMode !== 'environment') {
      context.translate(width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, 0, 0, width, height);
    return { width, height, data: context.getImageData(0, 0, width, height).data };
  }
}
