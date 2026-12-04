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
    // Klippets varighet er lagret som float32 og kan ligge rett under et oppgitt sluttbilde.
    this.until = Math.max(0, Math.min(this.duration, until));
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

// Omstillingen (langform → parkas → jakke) går til bilde 345. I bilde 1–13 løftes hendene til hempene
// (glidelåsene står stille), og i 1–273 utfører hender og kropp bevegelsen. En modell med mannekeng har i tillegg
// oppjustert modus i bilde 400–520: hendene løfter nederdelen og strammer sidesnoren.
export const TRANSFORM_END = 345 / 24;
export const RAISED_START = 400 / 24;
export const RAISED_END = 520 / 24;
export const hasRaised = timeline => timeline.duration >= RAISED_END - 1e-6;
export const inRaised = time => time >= RAISED_START - 1e-6;
// Samme modell har livsstrammingen i langform i bilde 346–392: høyre hånd tar sidesnoren og trekker.
// Bilde 346 er langform, og i 392 er livet stramt og hånden tilbake.
export const WAIST_START = 346 / 24;
export const WAIST_END = 392 / 24;
export const inWaist = time => time >= WAIST_START - 1e-6 && time < RAISED_START - 1e-6;

function waistLabel(time, reverse) {
  const frame = time * 24;
  if (reverse) return frame > 378 ? 'Livet er stramt' : frame > 358 ? 'Slakker livet' : 'Langform';
  if (frame < 350) return 'Langform';
  if (frame < 358) return 'Finner sidesnoren';
  if (frame < 378) return 'Strammer livet';
  return 'Livet er stramt';
}

// The paired zippers have an opening/closing segment at each fixed length.
export function zipperSegment(time) {
  if (time <= 61 / 24) return {closed: 1 / 24, open: 49 / 24};
  if (time >= 205 / 24 && time <= 273 / 24) return {closed: 265 / 24, open: 217 / 24};
  return null;
}

// Parkas → jakke (bilde 273–345): hendene åpner glidelåsene (281–297), drar kanten høyere opp på
// innsiden (303–323) og lukker glidelåsene (327–339).
function jacketLabel(frame, reverse) {
  if (reverse) {
    if (frame > 339) return 'Tar glidelåshempene';
    if (frame > 327) return 'Åpner glidelåsene';
    if (frame > 303) return 'Forlenger ryggen';
    if (frame > 297) return 'Slipper kanten';
    return 'Lukker glidelåsene';
  }
  if (frame < 281) return 'Tar glidelåshempene';
  if (frame < 297) return 'Åpner glidelåsene';
  if (frame < 303) return 'Fører hendene inn';
  if (frame < 323) return 'Forkorter ryggen';
  if (frame < 327) return 'Slipper kanten';
  return 'Lukker glidelåsene';
}

function raisedLabel(time, reverse) {
  const frame = time * 24;
  if (reverse) {
    if (frame > 488) return 'Snoren er stram';
    if (frame > 468) return 'Slakker sidesnoren';
    if (frame > 415) return 'Senker nederdelen';
    return 'Langform';
  }
  if (frame < 404) return 'Langform';
  if (frame < 415) return 'Griper i sidene';
  if (frame < 455) return 'Løfter nederdelen';
  if (frame < 468) return 'Holder og finner sidesnoren';
  if (frame < 488) return 'Strammer sidesnoren';
  if (frame < 505) return 'Slipper taket';
  return 'Oppjustert';
}

// figure: modellen har mannekeng (bilde 1–520), og hender og kropp utfører omstillingen.
export function stepLabel(time,reverse=false,figure=false) {
  if (inRaised(time)) return raisedLabel(time, reverse);
  if (inWaist(time)) return waistLabel(time, reverse);
  if (time >= 345/24) return 'Jakkelengde';
  if (time > 273/24) return figure ? jacketLabel(time * 24, reverse) : reverse ? 'Forlenger ryggen' : 'Forkorter ryggen';
  if (time <= 0) return 'Langform';
  if (reverse && time < 265/24) {
    if (time >= 217/24) return 'Åpner glidelåsene';
    if (time >= 205/24) return 'Frigjør parkasformen';
    if (time >= 169/24) return 'Løsner snoren';
    if (time >= 157/24) return 'Snoren er løs';
    if (time >= 61/24) return 'Senker nederdelen';
    return 'Lukker glidelåsene';
  }
  if (figure && time < 13/24) return 'Tar glidelåshempene';
  if (time < 49/24) return 'Åpner glidelåsene';
  if (time < 61/24) return figure ? 'Fører hendene ned på innsiden' : 'Glidelåsene er åpne';
  if (time < 157/24) return 'Løfter nederdelen på innsiden';
  if (time < 169/24) return 'Gjør klar snorstrammeren';
  if (time < 205/24) return 'Strammer snoren';
  if (time < 217/24) return 'Justerer parkasformen';
  if (time < 265/24) return 'Lukker glidelåsene';
  return 'Parkasmodus';
}
