import { Image } from "@/components/ui/image";

/** Live 9:16 preview of the clip inside the editor. */
export function ShortPreview({ short, poster }) {
  const videoUrl = short?.video_file ?? "";
  const isMp4 = /\.mp4($|\?)/i.test(videoUrl);

  return (
    <div className="mx-auto w-full max-w-[260px]">
      <div className="relative aspect-[9/16] overflow-hidden rounded-modal border border-line bg-black">
        {isMp4 ? (
          <video
            key={videoUrl}
            src={videoUrl}
            poster={poster}
            className="h-full w-full object-cover"
            controls
            playsInline
            muted
            preload="metadata"
          />
        ) : poster ? (
          <Image src={poster} alt="" fittingType="fill" className="h-full w-full" />
        ) : (
          <div className="flex h-full items-center justify-center px-4 text-center text-[12px] text-ink-subtle">
            9:16
          </div>
        )}
      </div>
      {short?.title ? (
        <p className="mt-2 clamp-2 text-[12px] text-ink-muted">{short.title}</p>
      ) : null}
    </div>
  );
}

export default ShortPreview;