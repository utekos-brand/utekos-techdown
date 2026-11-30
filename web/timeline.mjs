import {AnimationMixer, LoopOnce} from 'three';

export class ProductTimeline {
  constructor(model, clips) {
    if (!clips.length) throw new Error('Missing product animation');
    this.duration = Math.max(...clips.map(clip => clip.duration));
    if (!(this.duration > 0)) throw new Error('Invalid product animation duration');
    this.mixer = new AnimationMixer(model);
    this.actions = clips.map(clip => {
      const action = this.mixer.clipAction(clip);
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
      action.play();
      action.paused = true;
      return action;
    });
    this.time = 0;
    this.playing = false;
    this.direction = 1;
    this.seek(0);
  }

  seek(time) {
    if (!Number.isFinite(time)) throw new Error('Invalid animation time');
    this.time = Math.max(0, Math.min(this.duration, time));
    for (const action of this.actions) {
      action.enabled = true;
      action.paused = true;
      action.time = Math.min(action.getClip().duration, this.time);
    }
    this.mixer.update(0);
  }

  play(direction = 1, until = direction === 1 ? this.duration : 0) {
    if (direction !== 1 && direction !== -1) throw new Error('Invalid playback direction');
    this.direction = direction;
    this.until = until;
    this.playing = direction === 1 ? this.time < until : this.time > until;
  }

  pause() { this.playing = false; }

  tick(delta) {
    if (!Number.isFinite(delta) || delta < 0) throw new Error('Invalid animation delta');
    if (!this.playing) return;
    const next = this.time + delta * this.direction;
    this.seek(this.direction === 1 ? Math.min(next, this.until) : Math.max(next, this.until));
    if (this.time === this.until) this.pause();
  }

  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.mixer.getRoot()); }
}

// The paired zippers have an opening/closing segment at each fixed length.
export function zipperSegment(time) {
  if (time <= 61 / 24) return {closed: 1 / 24, open: 49 / 24};
  if (time >= 205 / 24 && time <= 273 / 24) return {closed: 265 / 24, open: 217 / 24};
  return null;
}

export function stepLabel(time,reverse=false) {
  if (time >= 345/24) return 'Jakkelengde';
  if (time > 273/24) return reverse ? 'Forlenger ryggen' : 'Forkorter ryggen';
  if (time <= 0) return 'Langform';
  if (reverse && time < 265/24) {
    if (time >= 217/24) return 'Åpner glidelåsene';
    if (time >= 205/24) return 'Frigjør parkasformen';
    if (time >= 169/24) return 'Løsner snoren';
    if (time >= 157/24) return 'Snoren er løs';
    if (time >= 61/24) return 'Senker nederdelen';
    return 'Lukker glidelåsene';
  }
  if (time < 49/24) return 'Åpner glidelåsene';
  if (time < 61/24) return 'Glidelåsene er åpne';
  if (time < 157/24) return 'Løfter nederdelen på innsiden';
  if (time < 169/24) return 'Gjør klar snorstrammeren';
  if (time < 205/24) return 'Strammer snoren';
  if (time < 217/24) return 'Justerer parkasformen';
  if (time < 265/24) return 'Lukker glidelåsene';
  return 'Parkasmodus';
}
