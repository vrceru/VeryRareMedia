(() => {
  let current;
  let serial = 0;
  const offered = new WeakMap();
  function eligible(video) {
    return video instanceof HTMLVideoElement && location.pathname.startsWith("/watch/") &&
      !new URLSearchParams(location.search).has("party") && video.currentSrc &&
      !Array.from(video.textTracks).some(t => t.mode === "showing");
  }
  document.addEventListener("playing", event => {
    const video = event.target;
    if (!eligible(video) || offered.get(video) === video.currentSrc) return;
    const source = new URL(video.currentSrc);
    if (source.origin !== location.origin || !source.pathname.startsWith("/api/jellyfin/stream/")) return;
    offered.set(video, video.currentSrc);
    const id = String(++serial);
    current = {id, video, path:location.pathname, url:video.currentSrc};
    window.webkit.messageHandlers.vrm.postMessage({id, url:video.currentSrc, seconds:video.currentTime || 0});
  }, true);

  function valid(id) {
    return current?.id === id && current.video.isConnected && current.path === location.pathname &&
      current.video.currentSrc === current.url;
  }

  window.vrmVideo = {
    take(id) {
      if (!valid(id) || current.video.paused || !eligible(current.video)) return false;
      current.video.pause();
      return true;
    },
    update(id, action, seconds) {
      if (!valid(id)) return;
      const {video, path} = current;
      if (action === "progress" || action === "ended") {
        const body = JSON.stringify({itemId:path.split("/").pop(), event:action === "ended" ? "stop" : "progress",
          positionTicks:Math.round(seconds * 10000000), isPaused:false});
        fetch("/api/jellyfin/playback/progress", {method:"POST", headers:{"Content-Type":"application/json"}, body}).catch(()=>{});
      }
      if (action === "progress") return;
      current = undefined;
      if (action === "fallback") { video.play().catch(()=>{}); return; }
      if (Number.isFinite(video.duration) && seconds > 0) video.currentTime = Math.min(seconds, video.duration);
      if (action === "ended") {
        const notify = () => {
          if (video.isConnected && location.pathname === path && video.paused) video.dispatchEvent(new Event("ended"));
        };
        if (video.seeking) video.addEventListener("seeked", notify, {once:true});
        else notify();
      }
    }
  };
})();
