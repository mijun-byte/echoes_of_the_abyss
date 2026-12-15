// Faux AudioContext pour tester le moteur sonore sans navigateur.
// Il enregistre le graphe et refuse, comme Web Audio, les valeurs non finies,
// les rampes exponentielles vers 0 et les sources démarrées deux fois.
'use strict';

class FakeParam {
  constructor(value = 0) {
    this.value = value;
    this.events = [];
  }
  check(v, t) {
    if (!Number.isFinite(v) || !Number.isFinite(t)) throw new TypeError('valeur non finie');
    if (t < 0) throw new RangeError('instant négatif');
  }
  setValueAtTime(v, t) {
    this.check(v, t);
    this.value = v;
    this.events.push(['set', v, t]);
    return this;
  }
  linearRampToValueAtTime(v, t) {
    this.check(v, t);
    this.value = v;
    this.events.push(['linear', v, t]);
    return this;
  }
  exponentialRampToValueAtTime(v, t) {
    this.check(v, t);
    if (v === 0) throw new RangeError('rampe exponentielle vers 0');
    this.value = v;
    this.events.push(['exp', v, t]);
    return this;
  }
  setTargetAtTime(v, t, c) {
    this.check(v, t);
    if (!(c >= 0)) throw new RangeError('constante de temps invalide');
    this.value = v;
    this.events.push(['target', v, t, c]);
    return this;
  }
  cancelScheduledValues(t) {
    this.check(0, t);
    this.events.push(['cancel', t]);
    return this;
  }
}

class FakeNode {
  constructor(ctx, nodeType, params = {}) {
    this.context = ctx;
    this.nodeType = nodeType;
    this.connections = [];
    for (const [k, v] of Object.entries(params)) this[k] = new FakeParam(v);
    ctx.created[nodeType] = (ctx.created[nodeType] || 0) + 1;
  }
  connect(target) {
    if (!target) throw new TypeError('connect sans cible');
    this.connections.push(target);
    return target;
  }
  disconnect() {
    this.connections = [];
  }
}

class FakeSource extends FakeNode {
  start(t = 0, offset = 0) {
    if (this.startedAt !== undefined) throw new Error('source démarrée deux fois');
    if (!Number.isFinite(t) || !Number.isFinite(offset)) throw new TypeError('start non fini');
    this.startedAt = t;
    this.context.sources.push(this);
  }
  stop(t = 0) {
    if (this.startedAt === undefined) throw new Error('stop avant start');
    if (!Number.isFinite(t)) throw new TypeError('stop non fini');
    this.stoppedAt = t;
  }
}

class FakeAudioContext {
  constructor() {
    this.created = {};
    this.sources = [];
    this.sampleRate = 48000;
    this.currentTime = 0;
    this.state = 'suspended';
    this.calls = { resume: 0, suspend: 0 };
    this.destination = new FakeNode(this, 'destination');
    FakeAudioContext.instances.push(this);
  }
  resume() {
    this.calls.resume++;
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.calls.suspend++;
    this.state = 'suspended';
    return Promise.resolve();
  }
  createGain() {
    return new FakeNode(this, 'gain', { gain: 1 });
  }
  createOscillator() {
    const o = new FakeSource(this, 'oscillator', { frequency: 440, detune: 0 });
    o.type = 'sine';
    return o;
  }
  createBufferSource() {
    const s = new FakeSource(this, 'bufferSource', { playbackRate: 1, detune: 0 });
    s.buffer = null;
    s.loop = false;
    return s;
  }
  createBiquadFilter() {
    const f = new FakeNode(this, 'biquad', { frequency: 350, Q: 1, gain: 0, detune: 0 });
    f.type = 'lowpass';
    return f;
  }
  createConvolver() {
    const c = new FakeNode(this, 'convolver');
    c.buffer = null;
    return c;
  }
  createDynamicsCompressor() {
    return new FakeNode(this, 'compressor', {
      threshold: -24,
      knee: 30,
      ratio: 12,
      attack: 0.003,
      release: 0.25,
    });
  }
  createStereoPanner() {
    return new FakeNode(this, 'panner', { pan: 0 });
  }
  createBuffer(channels, length, sampleRate) {
    if (!(length > 0) || !Number.isInteger(length)) throw new RangeError('longueur de buffer');
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      duration: length / sampleRate,
      getChannelData: c => data[c],
    };
  }
}
FakeAudioContext.instances = [];

module.exports = { FakeAudioContext, FakeParam };
