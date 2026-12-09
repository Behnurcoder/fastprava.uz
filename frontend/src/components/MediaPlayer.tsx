import React from 'react';
import { getEmbedUrl } from '../utils/video';

type MediaPlayerProps = {
  videoFile?: string | null;
  videoUrl?: string | null;
  title?: string;
  unavailableText?: string;
};

/**
 * Renders uploaded videos, YouTube/Vimeo embeds and direct video links in the
 * same 16:9 frame. Previously both player pages ignored the stored URL and
 * showed a hardcoded YouTube placeholder.
 */
export const MediaPlayer: React.FC<MediaPlayerProps> = ({
  videoFile,
  videoUrl,
  title,
  unavailableText = 'Video mavjud emas.',
}) => {
  if (videoFile) {
    return (
      <video
        className="w-full h-full"
        src={videoFile}
        controls
        preload="metadata"
        playsInline
      >
        {title}
      </video>
    );
  }

  const embedUrl = getEmbedUrl(videoUrl);
  if (embedUrl) {
    return (
      <iframe
        className="w-full h-full"
        src={embedUrl}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
      />
    );
  }

  if (videoUrl) {
    return (
      <video
        className="w-full h-full"
        src={videoUrl}
        controls
        preload="metadata"
        playsInline
      >
        {title}
      </video>
    );
  }

  return <p className="text-slate-400 text-xs">{unavailableText}</p>;
};
