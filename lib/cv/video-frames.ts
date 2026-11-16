export type LoadedVideo = {
  fileName: string;
  durationS: number;
  width: number;
  height: number;
  release: () => void; // revokes the object URL
};

/** Plays a local file through an object URL: the video never leaves the device. */
export async function loadVideoFile(video: HTMLVideoElement, file: File): Promise<LoadedVideo> {
  const url = URL.createObjectURL(file);
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    // Register the listener before setting src so the event cannot be missed.
    const metadata = waitForEvent(video, "loadedmetadata");
    video.src = url;
    await metadata;
    // Seeking and grabbing need at least the current frame decoded.
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await waitForEvent(video, "loadeddata");
    }
    // MediaRecorder WebM files may report Infinity; handled when in-app recording lands.
    if (!Number.isFinite(video.duration) || video.duration <= 0) {
      throw new Error(`Unsupported video duration: ${video.duration}`);
    }
    return {
      fileName: file.name,
      durationS: video.duration,
      width: video.videoWidth,
      height: video.videoHeight,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

/** Seeks to `timeS` and returns the decoded frame as a transferable ImageBitmap. */
export async function grabFrameAt(video: HTMLVideoElement, timeS: number): Promise<ImageBitmap> {
  // Seeking to the current position fires no `seeked` in some browsers: skip it.
  if (video.currentTime !== timeS) {
    const seeked = waitForEvent(video, "seeked");
    video.currentTime = timeS;
    await seeked;
  }
  return createImageBitmap(video);
}

type VideoEvent = "loadedmetadata" | "loadeddata" | "seeked";

function waitForEvent(
  video: HTMLVideoElement,
  type: VideoEvent,
  timeoutMs = 10_000,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener(type, onDone);
      video.removeEventListener("error", onError);
    };
    const onDone = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error(video.error?.message || `Video error while waiting for ${type}`));
    };
    // A stuck decoder must not hang the analysis forever.
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timeout waiting for ${type}`));
    }, timeoutMs);
    video.addEventListener(type, onDone, { once: true });
    video.addEventListener("error", onError, { once: true });
  });
}
