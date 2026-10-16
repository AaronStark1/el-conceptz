"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { showreelCopy } from "@/content/copy";
import { sectionIds } from "@/content/navigation";
import { useReducedMotionSafe } from "@/hooks/useReducedMotionSafe";
import { cn } from "@/lib/utils";

/** Controls sit on the film in the slate of the before/after tags and warm to teal on hover. */
const control =
  "inline-flex h-11 items-center justify-center gap-2.5 rounded-full bg-[rgb(47_57_65/0.72)] backdrop-blur-sm transition-colors duration-300 ease-[var(--ease-out)] hover:bg-teal-deep focus-visible:bg-teal-deep";

type Choice = "auto" | "playing" | "paused";
type ReelCopy = typeof showreelCopy;

/**
 * A reel rendered from the site's own material (sources in showreel/ at the repo root): the
 * fifteen-second showreel by default, or the drawing reel near the end of the page.
 * It plays muted on a loop while at least half of it is on screen and pauses when it leaves;
 * under reduced motion it waits for the visitor. Sound restarts the reel from the top so the
 * music lands on its first beat, plays it through once, then returns to the quiet loop.
 */
export function Showreel({
  copy = showreelCopy,
  id = sectionIds.showreel,
  room = "room-stone",
}: {
  copy?: ReelCopy;
  id?: string;
  room?: string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotionSafe();
  const [inView, setInView] = useState(false);
  const [choice, setChoice] = useState<Choice>("auto");
  const [sound, setSound] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.5,
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const shouldPlay = inView && (choice === "playing" || (choice === "auto" && !reduce));

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !sound;
    if (shouldPlay) video.play().catch(() => setPlaying(false));
    else video.pause();
  }, [shouldPlay, sound]);

  const togglePlay = () => setChoice(playing ? "paused" : "playing");

  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    if (sound) {
      video.muted = true;
      setSound(false);
      return;
    }
    // Unmute inside the click so the browser treats it as the visitor's own gesture.
    video.muted = false;
    video.currentTime = 0;
    video.play().catch(() => setPlaying(false));
    setSound(true);
    setChoice("playing");
  };

  // With sound, the reel plays once; then it falls back to the muted loop.
  const onEnded = () => {
    const video = videoRef.current;
    if (!video) return;
    setSound(false);
    video.muted = true;
    video.currentTime = 0;
    if (shouldPlay) video.play().catch(() => setPlaying(false));
  };

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className={cn(room, "py-[clamp(5rem,12vh,9rem)]")}
    >
      <div className="wrap">
        <Reveal family="wipeBottom">
          <h2
            id={`${id}-heading`}
            className="heading-mark font-display text-[clamp(2.25rem,4.2vw,3.75rem)] leading-[1.02] text-slate"
          >
            {copy.heading}
          </h2>
        </Reveal>
        <Reveal family="fade" delay={0.15}>
          <p className="measure-narrow mt-5 text-[1.0625rem] text-slate-muted">{copy.intro}</p>
        </Reveal>

        <Reveal family="fade" delay={0.1} amount={0.2} className="mt-12 lg:mt-16">
          <div
            ref={frameRef}
            className="photo aspect-video w-full shadow-[0_30px_60px_-30px_rgb(var(--shadow-tint)/0.45)]"
          >
            <video
              ref={videoRef}
              className="absolute inset-0 h-full w-full object-cover"
              src={copy.video.src}
              poster={copy.video.poster}
              aria-label={copy.video.label}
              aria-describedby={`${id}-description`}
              muted
              loop={!sound}
              playsInline
              preload="metadata"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={onEnded}
            />

            {/* Colour lives on the children: the global button reset inherits colour. */}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-3 sm:p-5">
              <button
                type="button"
                onClick={toggleSound}
                aria-pressed={sound}
                className={cn(control, "w-11 sm:w-auto sm:px-5")}
              >
                {sound ? (
                  <VolumeX className="h-4 w-4 text-ivory" strokeWidth={1.75} aria-hidden />
                ) : (
                  <Volume2 className="h-4 w-4 text-ivory" strokeWidth={1.75} aria-hidden />
                )}
                {/* On phones the button is icon-only; the label stays as its accessible name. */}
                <span className="text-label sr-only text-ivory sm:not-sr-only">
                  {sound ? copy.soundOff : copy.soundOn}
                </span>
              </button>
              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? copy.pause : copy.play}
                className={cn(control, "w-11")}
              >
                {playing ? (
                  <Pause className="h-4 w-4 text-ivory" strokeWidth={1.75} aria-hidden />
                ) : (
                  <Play className="ml-0.5 h-4 w-4 text-ivory" strokeWidth={1.75} aria-hidden />
                )}
              </button>
            </div>
          </div>
        </Reveal>
        <p id={`${id}-description`} className="sr-only">
          {copy.description}
        </p>
      </div>
    </section>
  );
}
