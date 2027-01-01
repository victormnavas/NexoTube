const package = require('../package.json')

// Keep the renderer, Innertube, BotGuard and googlevideo requests on the
// same older Leanback identity. Newer Cobalt identities have been associated
// with encrypted-stream and stricter playback-attestation experiments.
const youtubeUserAgent = `Mozilla/5.0 (PS4; Leanback Shell) Cobalt/19.lts.0-qa; compatible; VacuumTube/${package.version}`
const defaultUserAgent = `VacuumTube/${package.version}`

function isYouTubePlaybackHost(hostname) {
    return hostname === 'youtube.com'
        || hostname.endsWith('.youtube.com')
        || hostname === 'jnn-pa.googleapis.com'
        || hostname === 'googlevideo.com'
        || hostname.endsWith('.googlevideo.com');
}

function userAgentForHost(hostname) {
    return isYouTubePlaybackHost(hostname) ? youtubeUserAgent : defaultUserAgent;
}

function applyUserAgentForHost(hostname, headers) {
    for (const key of Object.keys(headers)) {
        if (key.toLowerCase() === 'user-agent') delete headers[key];
    }

    headers['User-Agent'] = userAgentForHost(hostname);
    return headers;
}

module.exports = {
    applyUserAgentForHost,
    defaultUserAgent,
    isYouTubePlaybackHost,
    userAgentForHost,
    youtubeUserAgent
};
