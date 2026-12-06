// This channel carries only readable pixels between the two isolated page frames.
function presenterMedia(port, sources = new Map()) {
  const ids = new WeakMap();
  const lenses = new Map();
  const active = new Map();
  const failed = new WeakMap();
  let serial = 0;

  function stop(id) {
    const state = active.get(id);
    if (!state) return;
    active.delete(id);
    state.track?.stop();
    state.reader?.cancel().catch(() => {});
    if (state.callback) state.element.cancelVideoFrameCallback(state.callback);
  }

  function watch(id) {
    const element = sources.get(id);
    if (!element || active.has(id)) return;
    const state = {element, pending:false};
    active.set(id, state);

    function fallback() {
      if (active.get(id) !== state) return;
      failed.set(element, element.srcObject || element.currentSrc || '');
      stop(id);
    }
    state.fallback = fallback;
    async function sendPixels(source) {
      if (state.pending || active.get(id) !== state) return;
      state.pending = true;
      let bitmap;
      try {
        bitmap = await createImageBitmap(source);
        if (active.get(id) === state) port.postMessage({id, bitmap}, [bitmap]);
      } catch {
        fallback();
      } finally {
        bitmap?.close();
      }
    }

    state.sendPixels = sendPixels;
    if (element instanceof HTMLVideoElement) {
      const onFrame = () => {
        state.callback = element.requestVideoFrameCallback(onFrame);
        if (state.pending) state.missed = true;
        else sendPixels(element);
      };
      state.callback = element.requestVideoFrameCallback(onFrame);
      sendPixels(element); // Also paint a video that was already paused.
      return;
    }
    async function readCanvas() {
      try {
        // Captures after drawing and before WebGL discards its drawing buffer.
        state.track = element.captureStream().getVideoTracks()[0];
        state.reader = new MediaStreamTrackProcessor({track:state.track, maxBufferSize:1}).readable.getReader();
        while (active.get(id) === state) {
          const {value, done} = await state.reader.read();
          if (done) break;
          // Retain the most recent frame while the audience paints the previous one.
          state.latest?.close();
          state.latest = value;
          flushCanvas(state);
        }
      } catch {
        // Capture can end if the canvas becomes unreadable.
      } finally {
        state.latest?.close();
        state.latest = null;
        fallback();
      }
    }
    sendPixels(element); // A canvas painted before subscription may stay still.
    readCanvas();
  }

  function flushCanvas(state) {
    if (!state.latest || state.pending) return;
    const frame = state.latest;
    state.latest = null;
    state.sendPixels(frame).finally(() => frame.close());
  }

  port.onmessage = ({data}) => {
    const {id, type} = data;
    if (type === 'watch') watch(id);
    if (type === 'stop') stop(id);
    const state = active.get(id);
    if (type === 'fallback') state?.fallback();
    if (type === 'painted' && state) {
      state.pending = false;
      if (state.missed) {
        state.missed = false;
        // A paused or ended video may have no further frame callbacks.
        state.sendPixels(state.element);
      } else flushCanvas(state);
    }
  };
  return {
    attachLens(name, port) {
      lenses.get(name)?.close();
      if (port) lenses.set(name, presenterMedia(port, sources));
      else lenses.delete(name);
    },
    mark(element, clone) {
      if (failed.get(element) === (element.srcObject || element.currentSrc || '') || typeof createImageBitmap !== 'function') return false;
      if (element instanceof HTMLVideoElement) {
        if (!element.videoWidth || !element.requestVideoFrameCallback) return false;
        // Only the presenter's player should load and play the original source.
        clone.removeAttribute('src');
        clone.querySelectorAll('source').forEach(source => source.remove());
        clone.removeAttribute('autoplay');
      } else if (!element.width || !element.height || !element.captureStream ||
                 typeof MediaStreamTrackProcessor !== 'function') return false;
      if (!ids.has(element)) ids.set(element, ++serial);
      const id = ids.get(element);
      sources.set(id, element);
      clone.setAttribute('data-presentwin-media', id);
      return true;
    },
    prune() {
      for (const [id, element] of sources) {
        if (!element.isConnected) {
          stop(id);
          sources.delete(id);
        }
      }
    },
    close() {
      for (const lens of lenses.values()) lens.close();
      lenses.clear();
      for (const id of active.keys()) stop(id);
      port.close();
    }
  };
}

function audienceMedia(port) {
  let targets = new Map();
  function release(target) {
    if (target.stream) {
      target.stream.getTracks().forEach(track => track.stop());
      target.element.srcObject = null;
    } else if (target.context) {
      target.context.transferFromImageBitmap(null);
    }
  }
  port.onmessage = ({data:{id, bitmap}}) => {
    let response = 'painted';
    try {
      const target = targets.get(id);
      if (!target || !target.element.isConnected) return;
      const el = target.element;
      if (el instanceof HTMLVideoElement && !target.stream) {
        // Keep the video element, its natural aspect ratio, and the page's video CSS.
        target.canvas = document.createElement('canvas');
        target.canvas.width = bitmap.width;
        target.canvas.height = bitmap.height;
        target.stream = target.canvas.captureStream();
        el.muted = true;
        el.srcObject = target.stream;
        el.play().catch(() => {
          if (targets.get(id) === target) port.postMessage({type:'fallback', id});
        });
      }
      const canvas = target.canvas || el;
      if (target.canvas && (canvas.width !== bitmap.width || canvas.height !== bitmap.height)) {
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
      }
      target.context ??= canvas.getContext('bitmaprenderer');
      target.context.transferFromImageBitmap(bitmap);
    } catch {
      response = 'fallback';
    } finally {
      bitmap.close();
      port.postMessage({type:response, id});
    }
  };
  return {
    sync() {
      const next = new Map();
      for (const element of document.querySelectorAll('canvas[data-presentwin-media],video[data-presentwin-media]')) {
        const id = Number(element.getAttribute('data-presentwin-media'));
        const target = targets.get(id);
        const size = element instanceof HTMLCanvasElement ? element.width + 'x' + element.height : '';
        next.set(id, target?.element === element && target.size === size ? target : {element, size});
      }
      for (const [id, target] of targets) {
        if (next.get(id) !== target) {
          port.postMessage({type:'stop', id});
          release(target);
        }
      }
      for (const [id, target] of next) {
        if (targets.get(id) !== target) port.postMessage({type:'watch', id});
      }
      targets = next;
    },
    close() {
      targets.forEach(release);
      targets.clear();
      port.close();
    }
  };
}
