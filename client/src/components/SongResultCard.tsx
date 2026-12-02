
import { useEffect, useState } from 'react';
import { Heart, Play, Check, ExternalLink, Music2 } from 'lucide-react';
import type { Song } from '../types';

type SongWithLabel = Song & {
  sourceLabel?: string;
};

export default function SongResultCard({
  song,
  favourite,
  onFavourite,
  onConfirm
}: {
  song: Song;
  favourite: boolean;
  onFavourite: () => void;
  onConfirm: () => void;
}) {
  const [cover, setCover] = useState(song.artwork || '');

  useEffect(() => {
    let cancelled = false;

    if (song.artwork) {
      setCover(song.artwork);
      return;
    }

    setCover('');

    async function findArtwork() {
      try {
        const response = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(
            `${song.title} ${song.artist}`
          )}&entity=song&country=in&limit=10`
        );

        if (!response.ok) return;

        const data = await response.json();
        const normalize = (value: string) =>
          String(value || '')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');

        const wantedTitle = normalize(song.title);
        const wantedArtist = normalize(song.artist);

        const matches = (data.results || [])
          .map((item: any) => {
            const title = normalize(item.trackName);
            const artist = normalize(item.artistName);

            let score = 0;

            if (title === wantedTitle) score += 10;
            else if (
              title.includes(wantedTitle) ||
              wantedTitle.includes(title)
            ) score += 4;

            if (artist === wantedArtist) score += 8;
            else if (
              artist.includes(wantedArtist) ||
              wantedArtist.includes(artist)
            ) score += 3;

            return { item, score };
          })
          .sort((a: any, b: any) => b.score - a.score);

        const best = matches.find(
          (match: any) => match.score >= 10
        );

        if (best && !cancelled) {
          const image = best.item.artworkUrl100?.replace(
            /100x100bb/g,
            '600x600bb'
          );

          if (image) setCover(image);
        }
      } catch (error) {
        console.error('Album artwork lookup failed:', error);
      }
    }

    findArtwork();

    return () => {
      cancelled = true;
    };
  }, [song.id, song.title, song.artist, song.artwork]);

  const sourceLabel = (song as SongWithLabel).sourceLabel;

  return (
    <article className="song-card">
      <div className="cover-wrap">
        {cover ? (
          <img
            className="cover"
            src={cover}
            alt={`${song.album || song.title} album artwork`}
            onError={() => setCover('')}
          />
        ) : (
          <div className="cover cover-placeholder">
            <Music2 size={42} />
          </div>
        )}

        {(song.source === 'mock' || sourceLabel) && (
          <span className="demo-badge">
            {song.source === 'mock'
              ? 'Demo data'
              : sourceLabel}
          </span>
        )}
      </div>

      <div className="song-info">
        <div className="song-title">{song.title}</div>
        <div className="muted">{song.artist}</div>

        <div className="muted tiny">
          {song.album || 'Single'}
          {song.year ? ` · ${song.year}` : ''}
        </div>

        <div className="song-actions">
          <button
            className={`icon-btn ${favourite ? 'liked' : ''}`}
            onClick={onFavourite}
            aria-label="Toggle favourite"
          >
            <Heart
              size={17}
              fill={favourite ? 'currentColor' : 'none'}
            />
          </button>

          {song.previewUrl && (
            <a
              className="icon-btn"
              href={song.previewUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Open preview"
            >
              <Play size={17} />
            </a>
          )}

          <a
            className="icon-btn"
            href={
              song.spotifyUrl ||
              `https://open.spotify.com/search/${encodeURIComponent(song.title)}`
            }
            target="_blank"
            rel="noreferrer"
            aria-label="Open Spotify"
          >
            <ExternalLink size={16} />
          </a>
        </div>

        <button className="confirm-btn" onClick={onConfirm}>
          <Check size={15} /> That's the Song!
        </button>
      </div>
    </article>
  );
}
