const package = require('../package.json')

// Use one coherent legacy Cobalt identity for YouTube and Google's related
// sign-in, image, attestation and media hosts. Mixing a Cobalt User-Agent with
// Chromium Client Hints (or a VacuumTube-only UA on accounts.google.com) gives
// Google's risk checks contradictory browser identities.
const youtubeUserAgent = `Mozilla/5.0 (PS4; Leanback Shell) Cobalt/19.lts.0-qa; compatible; VacuumTube/${package.version}`
const defaultUserAgent = `VacuumTube/${package.version}`

const googleHosts = [
    'youtube.com',
    'googlevideo.com',
    'ytimg.com',
    'ggpht.com',
    'google.com',
    'googleapis.com',
    'gstatic.com',
    'doubleclick.net',
    'googleusercontent.com',
    'youtube-nocookie.com',
    'jnn-pa.googleapis.com'
]

function isYouTubePlaybackHost(hostname) {
    return googleHosts.some(host => hostname === host || hostname.endsWith('.' + host))
}

function userAgentForHost(hostname) {
    return isYouTubePlaybackHost(hostname) ? youtubeUserAgent : defaultUserAgent
}

function applyUserAgentForHost(hostname, headers) {
    for (const key of Object.keys(headers)) {
        const lower = key.toLowerCase()
        if (lower === 'user-agent' || (isYouTubePlaybackHost(hostname) && lower.startsWith('sec-ch-ua'))) {
            delete headers[key]
        }
    }

    headers['User-Agent'] = userAgentForHost(hostname)
    return headers
}

module.exports = {
    applyUserAgentForHost,
    defaultUserAgent,
    isYouTubePlaybackHost,
    userAgentForHost,
    youtubeUserAgent
}
