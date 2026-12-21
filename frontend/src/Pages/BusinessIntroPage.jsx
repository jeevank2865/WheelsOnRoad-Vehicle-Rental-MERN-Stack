import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronsRight, MapPin, Pause, Play, Volume2, VolumeX } from "lucide-react";

const film = "rSqmRfKJEJk";

export function BusinessIntroPage({ onExploreWheelsOnRoad }) {
  const mount = useRef(null);
  const player = useRef(null);
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const host = mount.current;
    const previous = window.onYouTubeIframeAPIReady;
    let disposed = false;
    const create = () => {
      if (disposed || player.current || !window.YT?.Player) return;
      const target = document.createElement("div");
      host.appendChild(target);
      player.current = new window.YT.Player(target, {
        videoId: film,
        playerVars: { controls: 0, playsinline: 1, loop: 1, playlist: film, rel: 0, disablekb: 1 },
        events: {
          onReady: ({ target: video }) => {
            if (disposed) return;
            video.getIframe().tabIndex = -1;
            video.mute();
            setReady(true);
            if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) video.playVideo();
          },
          onStateChange: ({ data }) => {
            if (disposed) return;
            if (data === 1) setStarted(true);
            setPlaying(data === 1);
          },
          onError: () => {
            if (disposed) return;
            setReady(false);
            setStarted(false);
            setPlaying(false);
          }
        }
      });
    };
    const init = () => { previous?.(); create(); };
    if (window.YT?.Player) create();
    else {
      window.onYouTubeIframeAPIReady = init;
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(script);
      }
    }
    return () => {
      disposed = true;
      if (window.onYouTubeIframeAPIReady === init) window.onYouTubeIframeAPIReady = previous;
      player.current?.destroy();
      player.current = null;
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const video = player.current;
      const duration = video?.getDuration();
      if (duration) setProgress(Math.min(1, video.getCurrentTime() / duration));
    }, 500);
    return () => clearInterval(timer);
  }, [playing]);

  function toggleSound() {
    const video = player.current;
    if (muted) {
      video.setVolume(45);
      video.unMute();
      if (!playing) video.playVideo();
    } else video.mute();
    setMuted(video.isMuted());
  }

  return <main className="worIntro">
    <style>{styles}</style>
    <div className="wiBackdrop" aria-hidden="true">
      <div className={started ? "wiFilm visible" : "wiFilm"} ref={mount}/>
    </div>
    <header>
      <div className="wiLogo">
        <svg width="43" height="30" viewBox="0 0 46 30" aria-hidden="true"><path d="M1 3h8l4 15L22 3h7l2 15L39 3h7L32 28h-7l-2-14-9 14H7Z" fill="#ff782f"/></svg>
        Wheels<span>On</span>Road
      </div>
      <button className="wiSkip" onClick={onExploreWheelsOnRoad}>Skip intro <ChevronsRight size={17}/></button>
    </header>
    <section>
      <div className="wiCity"><MapPin size={16}/> Bengaluru, India</div>
      <h1>Your journey.<br/>Your <em>ride.</em></h1>
      <p>Rent cars, motorcycles and scooters in Bengaluru. Compare prices and pick your dates.</p>
      <button className="wiExplore" onClick={onExploreWheelsOnRoad}>Explore the fleet <ArrowRight size={21}/></button>
    </section>
    <footer>
      {ready && <>
        <button aria-label={playing ? "Pause video" : "Play video"} onClick={() => playing ? player.current.pauseVideo() : player.current.playVideo()}>
          {playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}
        </button>
        <div className="wiTrack" aria-hidden="true"><i style={{transform:"scaleX("+progress+")"}}/></div>
        <button onClick={toggleSound} aria-label={muted ? "Unmute video" : "Mute video"}>
          {muted ? <VolumeX size={19}/> : <Volume2 size={19}/>} Sound {muted ? "off" : "on"}
        </button>
      </>}
    </footer>
  </main>;
}

const styles = `
.worIntro,.worIntro *{box-sizing:border-box}
.worIntro{--accent:#ff7837;position:relative;isolation:isolate;display:flex;flex-direction:column;min-height:100vh;min-height:100svh;background:#101113;color:#fff;font:16px Inter,Arial,sans-serif;padding:0 max(6vw,24px)}
.worIntro .wiBackdrop,.worIntro .wiBackdrop:after,.worIntro .wiFilm{position:absolute;inset:0;pointer-events:none}
.worIntro .wiBackdrop{z-index:-1;overflow:hidden;background:radial-gradient(ellipse at 80% 60%,#814127,transparent 62%),#151619}
.worIntro .wiBackdrop:before{content:"";position:absolute;inset:0;background:url(https://i.ytimg.com/vi/rSqmRfKJEJk/maxresdefault.jpg) center/cover}
.worIntro .wiBackdrop:after{content:"";background:linear-gradient(90deg,rgba(6,7,9,.89),rgba(6,7,9,.55) 43%,transparent 85%),linear-gradient(0deg,#08090bf5,transparent 40%,#08090b10 70%,#08090bbd)}
.worIntro .wiFilm{opacity:0;transition:opacity .65s}
.worIntro .wiFilm.visible{opacity:1}
.worIntro iframe{position:absolute;border:0;left:50%;top:50%;transform:translate(-50%,-50%);width:max(100vw,177.78vh);height:max(56.25vw,100vh);min-height:100%}
.worIntro header,.worIntro footer,.worIntro button,.worIntro .wiLogo,.worIntro .wiCity{display:flex;align-items:center}
.worIntro header{min-height:clamp(82px,12vh,108px);justify-content:space-between;border-bottom:1px solid #ffffff35}
.worIntro .wiLogo{font-size:23px;letter-spacing:-1.15px;font-weight:800}
.worIntro .wiLogo svg{margin-right:9px}
.worIntro span,.worIntro em,.worIntro .wiCity svg{color:var(--accent)}
.worIntro button{font:600 14px Inter,Arial,sans-serif;gap:9px;justify-content:center;border:0;min-height:44px;color:inherit;background:transparent;padding:0;cursor:pointer}
.worIntro button:focus-visible{outline:3px solid white;outline-offset:5px}
.worIntro section{margin:auto 0;padding:clamp(52px,9vh,110px) 0}
.worIntro .wiCity{gap:9px;text-transform:uppercase;letter-spacing:.18em;font-size:12px;font-weight:700}
.worIntro h1{margin:24px 0 22px;font:800 clamp(56px,min(8.3vw,13vh),132px)/.98 Inter,Arial,sans-serif;letter-spacing:-.067em}
.worIntro p{max-width:420px;font-size:clamp(16px,1.3vw,19px);line-height:1.55;color:#e1e2e5;text-wrap:pretty}
.worIntro .wiExplore{margin-top:32px;gap:32px;background:var(--accent);color:#121214;border-radius:12px;padding:0 24px;min-height:58px;font-size:16px;font-weight:750}
.worIntro footer{min-height:90px;gap:20px;padding-bottom:env(safe-area-inset-bottom)}
.worIntro footer button:first-child{width:44px;border-radius:50%;border:1px solid #ffffff66}
.worIntro .wiTrack{height:3px;background:#ffffff42;flex:1;border-radius:3px;overflow:hidden}
.worIntro i{display:block;height:100%;background:var(--accent);transform-origin:left;transition:transform .5s linear}
@media(hover:hover){.worIntro button:hover{color:var(--accent)}.worIntro .wiExplore:hover{color:#111;background:#ff965f}.worIntro .wiExplore:hover svg{transform:translateX(4px)}}
@media(prefers-reduced-motion:no-preference){.worIntro section{animation:wiEnter .6s ease-out}.worIntro button,.worIntro svg{transition:all .2s ease}@keyframes wiEnter{from{opacity:0;transform:translateY(12px)}}}
@media(max-width:680px){
.worIntro{padding:0 5.5vw}
.worIntro .wiLogo{font-size:19px}.worIntro .wiLogo svg{width:32px;margin-right:6px}
.worIntro .wiSkip{font-size:13px;gap:3px}
.worIntro .wiBackdrop:after{background:linear-gradient(#08090bc9,transparent 23%,#08090bc9 54%,#08090b 100%)}
.worIntro section{margin:auto 0 0;padding:24vh 0 26px}
.worIntro h1{font-size:14vw;margin:18px 0}
.worIntro .wiExplore{width:100%;justify-content:space-between;margin-top:24px}
.worIntro footer{min-height:77px;gap:14px}
}
@media(max-height:540px){.worIntro header,.worIntro footer{min-height:58px}.worIntro section{padding:18px 0}.worIntro h1{font-size:44px;margin:10px 0}.worIntro .wiExplore{margin-top:14px;min-height:46px}}
`;
export default BusinessIntroPage;
