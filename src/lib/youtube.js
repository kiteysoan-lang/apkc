export function extractYouTubeVideoId(value) {
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol)) return null

    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    let videoId = ''

    if (host === 'youtu.be') {
      videoId = url.pathname.split('/').filter(Boolean)[0] ?? ''
    } else if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      const segments = url.pathname.split('/').filter(Boolean)
      if (url.pathname === '/watch') videoId = url.searchParams.get('v') ?? ''
      else if (['embed', 'shorts', 'live'].includes(segments[0])) videoId = segments[1] ?? ''
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(videoId) ? videoId : null
  } catch {
    return null
  }
}
