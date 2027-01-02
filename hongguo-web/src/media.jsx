import React, { useEffect, useRef, useState } from 'react';

// Same-origin proxy path for an upstream stream (server checks the URL, see api/live.mjs).
export function streamHref(url, referer = '') { return `./api/live/stream?url=${encodeURIComponent(url)}${referer ? `&ref=${encodeURIComponent(referer)}` : ''}`; }

// hls.js drives HLS where MediaSource exists (Chrome 52+ on Android 6 has MSE); other media
// (MP4) and browsers without MSE use the native <video> element.
// hls.js is loaded on first playback so the start page does not carry it.
let hlsModule = null;
const loadHls = () => (hlsModule ||= import('hls.js/light').then(module => module.default));

// onFatal(): the stream could not be played; the parent may switch to another episode.
export function StreamPlayer({ url, referer = '', label = '视频', onFatal }) {
  const video = useRef(null);
  const [error, setError] = useState('');
  const fatalRef = useRef(onFatal);
  fatalRef.current = onFatal;
  const fail = message => {
    if (fatalRef.current) fatalRef.current(message); else setError(message);
  };
  useEffect(() => {
    const element = video.current;
    if (!element || !url) return undefined;
    setError('');
    const src = streamHref(url, referer);
    let hls = null;
    let alive = true;
    const start = async () => {
      const Hls = /\.mp4(?:$|\?)/i.test(url) ? null : await loadHls().catch(() => null);
      if (!alive) return;
      if (Hls && Hls.isSupported()) {
        hls = new Hls({ maxBufferLength: 30, maxMaxBufferLength: 60 });
        hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) fail(`${label}无法播放，可以换一个线路或稍后重试。`); });
        hls.loadSource(src);
        hls.attachMedia(element);
      } else {
        element.src = src;
      }
      const play = element.play && element.play();
      if (play && play.catch) play.catch(() => {});
    };
    start();
    return () => {
      alive = false;
      if (hls) hls.destroy();
      element.removeAttribute('src');
      element.load();
    };
  }, [url, referer]);
  return <div className="stream-player">
    <video ref={video} controls playsInline preload="metadata" referrerPolicy="no-referrer" onError={() => fail(`${label}加载失败，可以换一个线路或稍后重试。`)} />
    {error && <p className="stream-error" role="alert">{error}</p>}
  </div>;
}

// Whether this browser can decode H.265 (HEVC). Many TV browsers play the audio of an HEVC stream but
// show a black picture, so the page checks this before starting such a stream.
export function canDecodeHevc() {
  try {
    const element = document.createElement('video');
    return ['video/mp4; codecs="hvc1.1.6.L93.B0"', 'video/mp4; codecs="hev1.1.6.L93.B0"'].some(type => element.canPlayType(type) !== '');
  } catch { return true; }
}
