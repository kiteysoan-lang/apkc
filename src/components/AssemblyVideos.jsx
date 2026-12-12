import { ArrowUpRight, CirclePlay, Radio } from 'lucide-react'

const channelId = import.meta.env.VITE_APKC_YOUTUBE_CHANNEL_ID?.trim()
const channelUrl = import.meta.env.VITE_APKC_YOUTUBE_CHANNEL_URL?.trim()
  || (channelId ? `https://www.youtube.com/channel/${channelId}` : '')
const uploadsPlaylistId = channelId?.startsWith('UC') ? `UU${channelId.slice(2)}` : ''

function VideoFrame({ title, src }) {
  return (
    <iframe
      className="aspect-video w-full bg-slate-950"
      src={src}
      title={title}
      loading="lazy"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
    />
  )
}

function VideoPlaceholder({ icon: Icon, children }) {
  return (
    <div className="flex aspect-video flex-col items-center justify-center gap-3 bg-slate-800 px-6 text-center text-white">
      <Icon className="text-blue-200" size={34} />
      <p className="max-w-sm text-sm leading-6 text-slate-200">{children}</p>
    </div>
  )
}

export default function AssemblyVideos() {
  return (
    <section className="bg-slate-100 py-14 sm:py-16" id="videos">
      <div className="page-shell max-w-5xl">
        <div className="mb-8 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky">Séances et vie parlementaire</p>
          <h2 className="mt-2 text-3xl font-light text-navy sm:text-4xl">L’Assemblée en vidéo</h2>
          <span className="mx-auto mt-4 flex h-1 w-32 overflow-hidden">
            <span className="w-1/3 bg-sky" />
            <span className="w-1/3 bg-gold" />
            <span className="w-1/3 bg-accent" />
          </span>
        </div>

        <div className="video-panels items-stretch">
          <article className="video-panel overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="flex items-center gap-2 text-lg font-medium text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                En direct
              </h3>
            </div>
            {channelId ? (
              <VideoFrame
                title="Direct de l’Assemblée provinciale du Kongo-Central"
                src={`https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(channelId)}`}
              />
            ) : (
              <VideoPlaceholder icon={Radio}>
                Le direct des séances publiques sera diffusé ici dès que la chaîne YouTube officielle sera connectée.
              </VideoPlaceholder>
            )}
            <div className="bg-navy px-4 py-3 text-center text-sm font-semibold text-white">
              Séances publiques de l’Assemblée provinciale
            </div>
          </article>

          <article className="video-panel overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="text-lg font-bold text-navy">Les deux dernières vidéos</h3>
              <p className="mt-1 text-sm text-slate-500">Publications récentes de la chaîne officielle</p>
            </div>
            {uploadsPlaylistId ? (
              <VideoFrame
                title="Dernières vidéos de la chaîne de l’Assemblée provinciale"
                src={`https://www.youtube-nocookie.com/embed/videoseries?list=${uploadsPlaylistId}&index=0`}
              />
            ) : (
              <VideoPlaceholder icon={CirclePlay}>
                Les dernières vidéos de la chaîne officielle apparaîtront ici après sa connexion.
              </VideoPlaceholder>
            )}
            <div className="flex min-h-[3.25rem] items-center justify-center border-t border-slate-200 px-4 py-2">
              {channelUrl ? (
                <a className="inline-flex items-center gap-2 text-sm font-bold text-navy hover:text-sky" href={`${channelUrl.replace(/\/$/, '')}/videos`} target="_blank" rel="noreferrer">
                  Toutes les vidéos <ArrowUpRight size={16} className="text-accent" />
                </a>
              ) : (
                <span className="text-center text-xs text-slate-500">Chaîne YouTube à configurer</span>
              )}
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
