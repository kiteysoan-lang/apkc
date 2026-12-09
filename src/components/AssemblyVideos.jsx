import { ArrowUpRight, Radio, Video } from 'lucide-react'

const channelId = import.meta.env.VITE_APKC_YOUTUBE_CHANNEL_ID?.trim()
const channelUrl = import.meta.env.VITE_APKC_YOUTUBE_CHANNEL_URL?.trim()
  || (channelId ? `https://www.youtube.com/channel/${channelId}` : '')
const uploadsPlaylistId = channelId?.startsWith('UC') ? `UU${channelId.slice(2)}` : ''

function VideoFrame({ title, src }) {
  return (
    <iframe
      className="aspect-video w-full rounded-xl bg-slate-950"
      src={src}
      title={title}
      loading="lazy"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
    />
  )
}

export default function AssemblyVideos() {
  return (
    <section className="bg-navy py-14 text-white sm:py-16" id="videos">
      <div className="page-shell">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-yellow-300">Suivre les travaux</p>
            <h2 className="mt-2 text-3xl font-black">L’Assemblée en vidéo</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">Le direct des séances plénières et les dernières vidéos de l’Assemblée provinciale.</p>
          </div>
          {channelUrl && (
            <a className="inline-flex items-center gap-2 rounded-lg border border-white/30 px-4 py-2.5 text-sm font-bold hover:bg-white/10" href={channelUrl} target="_blank" rel="noreferrer">
              Toutes les vidéos <ArrowUpRight size={16} />
            </a>
          )}
        </div>

        {channelId ? (
          <div className="grid gap-5 md:grid-cols-2">
            <article>
              <h3 className="mb-3 flex items-center gap-2 font-bold"><Radio size={18} className="text-red-400" /> Le direct</h3>
              <VideoFrame title="Direct de l’Assemblée provinciale du Kongo-Central" src={`https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(channelId)}`} />
            </article>
            <article>
              <h3 className="mb-3 flex items-center gap-2 font-bold"><Video size={18} className="text-yellow-300" /> Dernières vidéos</h3>
              {uploadsPlaylistId ? (
                <VideoFrame title="Dernières vidéos de la chaîne de l’Assemblée provinciale" src={`https://www.youtube-nocookie.com/embed/videoseries?list=${uploadsPlaylistId}`} />
              ) : (
                <a className="flex aspect-video items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 text-center font-semibold hover:bg-white/10" href={`${channelUrl}/videos`} target="_blank" rel="noreferrer">
                  Parcourir les vidéos de la chaîne <ArrowUpRight size={17} />
                </a>
              )}
            </article>
          </div>
        ) : (
          <div className="grid gap-4 rounded-2xl border border-white/15 bg-white/5 p-6 sm:grid-cols-[auto_1fr_auto] sm:items-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-white/10 text-yellow-300"><Radio size={22} /></span>
            <div>
              <h3 className="font-bold">La chaîne YouTube de l’Assemblée sera diffusée ici</h3>
              <p className="mt-1 text-sm leading-6 text-blue-100">Le direct et la liste des dernières vidéos s’afficheront dès que l’identifiant de la chaîne officielle sera configuré.</p>
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-200">Connexion à venir</span>
          </div>
        )}
      </div>
    </section>
  )
}
