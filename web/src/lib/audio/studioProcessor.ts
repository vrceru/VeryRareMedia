import { STUDIO_FREQUENCIES, stereoWidthGains } from "./studio";

type RoutableContext = AudioContext & { setSinkId?: (id: string) => Promise<void> };

export interface StudioTone {
  gains: readonly number[];
  bass: number;
  width: number;
}

export class StudioProcessor {
  private readonly inputs = new Map<HTMLAudioElement, { source: MediaElementAudioSourceNode; level: GainNode }>();
  private readonly input: GainNode;
  private readonly dry: GainNode;
  private readonly wet: GainNode;
  private readonly filters: BiquadFilterNode[];
  private readonly bass: BiquadFilterNode;
  private readonly direct: GainNode[];
  private readonly cross: GainNode[];

  constructor(private readonly context: RoutableContext) {
    this.input = context.createGain();
    this.dry = context.createGain();
    this.wet = context.createGain();
    this.wet.gain.value = 0;
    this.input.connect(this.dry).connect(context.destination);

    this.filters = STUDIO_FREQUENCIES.map((hz) => {
      const filter = context.createBiquadFilter();
      filter.type = "peaking";
      filter.frequency.value = Math.min(hz, context.sampleRate * 0.47);
      filter.Q.value = 1.25;
      return filter;
    });
    let tail: AudioNode = this.input;
    for (const filter of this.filters) tail = tail.connect(filter);

    this.bass = context.createBiquadFilter();
    this.bass.type = "lowshelf";
    this.bass.frequency.value = 125;
    tail.connect(this.bass);

    const stereo = context.createGain();
    stereo.channelCount = 2;
    stereo.channelCountMode = "explicit";
    const splitter = context.createChannelSplitter(2);
    const merger = context.createChannelMerger(2);
    this.bass.connect(stereo).connect(splitter);
    this.direct = [0, 1].map((channel) => {
      const gain = context.createGain();
      splitter.connect(gain, channel);
      gain.connect(merger, 0, channel);
      return gain;
    });
    this.cross = [0, 1].map((channel) => {
      const gain = context.createGain();
      gain.gain.value = 0;
      splitter.connect(gain, channel);
      gain.connect(merger, 0, 1 - channel);
      return gain;
    });

    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    merger.connect(limiter).connect(this.wet).connect(context.destination);
  }

  has(audio: HTMLAudioElement) {
    return this.inputs.has(audio);
  }

  attach(audio: HTMLAudioElement) {
    if (this.has(audio) || this.context.state !== "running") return;
    const source = this.context.createMediaElementSource(audio);
    const level = this.context.createGain();
    level.gain.value = audio.muted ? 0 : audio.volume;
    source.connect(level).connect(this.input);
    this.inputs.set(audio, { source, level });
  }

  setLevel(audio: HTMLAudioElement, level: number, muted: boolean): boolean {
    const input = this.inputs.get(audio);
    if (!input) return false;
    input.level.gain.value = muted ? 0 : level;
    if (audio.volume !== 1) audio.volume = 1;
    if (audio.muted) audio.muted = false;
    return true;
  }

  retain(active: HTMLAudioElement | null, upcoming?: HTMLAudioElement) {
    for (const [audio, { source, level }] of this.inputs) {
      if (audio === active || audio === upcoming) continue;
      source.disconnect();
      level.disconnect();
      this.inputs.delete(audio);
    }
  }

  update(tone: StudioTone, enabled: boolean) {
    const schedule = (param: AudioParam, value: number) => {
      param.setTargetAtTime(value, this.context.currentTime, 0.025);
    };
    this.filters.forEach((filter, index) => schedule(filter.gain, tone.gains[index] ?? 0));
    schedule(this.bass.gain, tone.bass / 100 * 8);
    const { direct, cross } = stereoWidthGains(tone.width);
    this.direct.forEach((gain) => schedule(gain.gain, direct));
    this.cross.forEach((gain) => schedule(gain.gain, cross));
    const hasProcessing = enabled && (tone.bass > 0 || tone.width > 0 || tone.gains.some(Boolean));
    schedule(this.dry.gain, hasProcessing ? 0 : 1);
    schedule(this.wet.gain, hasProcessing ? 1 : 0);
  }

  async setOutput(id: string) {
    if (this.context.setSinkId) await this.context.setSinkId(id);
    else if (id && id !== "default") throw new Error("This browser cannot route Studio to that output.");
  }

  resume() {
    return this.context.resume();
  }

  close() {
    this.retain(null);
    void this.context.close().catch(() => {});
  }
}
