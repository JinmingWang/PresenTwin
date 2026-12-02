// Script-created Web Animations live on the document timeline, outside the DOM.
// CSS animations and transitions already run from the mirrored stylesheets.
function presenterAnimations(changed) {
  const ids = new WeakMap();
  let serial = 0, request = 0, previous = '';
  function id(object) {
    if (!ids.has(object)) ids.set(object, ++serial);
    return ids.get(object);
  }
  function animations() {
    return document.getAnimations().filter(a => a.timeline === document.timeline &&
      a.effect instanceof KeyframeEffect && a.effect.target instanceof Element &&
      !(typeof CSSAnimation !== 'undefined' && a instanceof CSSAnimation) &&
      !(typeof CSSTransition !== 'undefined' && a instanceof CSSTransition));
  }
  function clock(a) {
    // The two browsing contexts have different time origins. A running effect
    // needs a shared start instant, even when a cached frame is replayed later.
    if (a.playState === 'running' && a.playbackRate !== 0 && a.startTime !== null && !a.pending)
      return {start:performance.timeOrigin + a.startTime};
    return {hold:a.currentTime};
  }
  function watch() {
    const state = JSON.stringify(animations().map(a => [id(a), id(a.effect), id(a.effect.target),
      a.playbackRate, clock(a)]));
    if (state !== previous) changed();
    previous = state;
    request = requestAnimationFrame(watch);
  }
  return {
    live(enabled) {
      if (!document.getAnimations) return;
      if (enabled && !request) request = requestAnimationFrame(watch);
      if (!enabled && request) {
        cancelAnimationFrame(request);
        request = 0;
        previous = '';
      }
    },
    capture() {
      const targets = new Map();
      const tracks = (document.getAnimations ? animations() : []).map(a => {
        const effect = a.effect, target = id(effect.target);
        targets.set(effect.target, target);
        return {id:id(a), target, keyframes:effect.getKeyframes(), timing:effect.getTiming(),
          composite:effect.composite, iterationComposite:effect.iterationComposite,
          pseudoElement:effect.pseudoElement, rate:a.playbackRate, ...clock(a)};
      });
      return {tracks, targets};
    }
  };
}

function audienceAnimations() {
  const playing = new Map();
  function remove(id) {
    playing.get(id).animation.cancel();
    playing.delete(id);
  }
  return function sync(tracks) {
    const seen = new Set();
    for (const track of tracks) {
      const target = document.querySelector('[data-presentwin-motion="' + track.target + '"]');
      if (!target) continue;
      const options = {...track.timing, composite:track.composite,
        iterationComposite:track.iterationComposite, pseudoElement:track.pseudoElement};
      const definition = JSON.stringify([track.keyframes, options]);
      let entry = playing.get(track.id);
      if (entry && (entry.target !== target || entry.definition !== definition)) {
        remove(track.id);
        entry = null;
      }
      try {
        if (!entry) {
          const effect = new KeyframeEffect(target, track.keyframes, options);
          entry = {target, definition, animation:new Animation(effect, document.timeline)};
          playing.set(track.id, entry);
        }
        const animation = entry.animation;
        if (animation.playbackRate !== track.rate) animation.playbackRate = track.rate;
        if (track.start !== undefined) {
          const start = track.start - performance.timeOrigin;
          if (animation.startTime !== start) animation.startTime = start;
        } else if (track.hold !== null) {
          if (animation.playState !== 'paused') animation.pause();
          animation.currentTime = track.hold;
        }
        seen.add(track.id);
      } catch {
        // One unsupported effect must not interrupt painting the page.
      }
    }
    for (const id of playing.keys()) if (!seen.has(id)) remove(id);
  };
}
