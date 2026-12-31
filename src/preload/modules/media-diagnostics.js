// Collect safe, local diagnostics for YouTube playback failures.
// This does not request a DRM license or transmit diagnostic data anywhere.

async function checkWidevine() {
    if (typeof navigator.requestMediaKeySystemAccess !== 'function') {
        return { available: false, reason: 'Encrypted Media Extensions API unavailable' };
    }

    const configuration = [{
        initDataTypes: ['cenc'],
        videoCapabilities: [
            { contentType: 'video/mp4; codecs="avc1.640028"' },
            { contentType: 'video/webm; codecs="vp9"' }
        ],
        audioCapabilities: [
            { contentType: 'audio/mp4; codecs="mp4a.40.2"' },
            { contentType: 'audio/webm; codecs="opus"' }
        ]
    }];

    try {
        const access = await navigator.requestMediaKeySystemAccess('com.widevine.alpha', configuration)
        return {
            available: true,
            keySystem: access.keySystem,
            sessionTypes: access.getConfiguration().sessionTypes || ['temporary']
        };
    } catch (error) {
        return {
            available: false,
            reason: error?.name || 'NotSupportedError'
        };
    }
}

function codecSupport(video, mimeType) {
    try {
        return video.canPlayType(mimeType) || 'no';
    } catch {
        return 'error';
    }
}

module.exports = () => {
    const video = document.createElement('video')
    const diagnostics = {
        userAgent: navigator.userAgent,
        mediaSource: typeof MediaSource !== 'undefined',
        codecs: {
            h264: codecSupport(video, 'video/mp4; codecs="avc1.640028"'),
            vp9: codecSupport(video, 'video/webm; codecs="vp9"'),
            av1: codecSupport(video, 'video/mp4; codecs="av01.0.05M.08"'),
            opus: codecSupport(video, 'audio/webm; codecs="opus"'),
            aac: codecSupport(video, 'audio/mp4; codecs="mp4a.40.2"')
        },
        widevine: { available: false, reason: 'checking' }
    }

    if (typeof MediaSource !== 'undefined') {
        diagnostics.mediaSourceCodecs = {
            h264: MediaSource.isTypeSupported('video/mp4; codecs="avc1.640028"'),
            vp9: MediaSource.isTypeSupported('video/webm; codecs="vp9"'),
            av1: MediaSource.isTypeSupported('video/mp4; codecs="av01.0.05M.08"')
        }
    }

    window.__nexoMediaDiagnostics = diagnostics
    console.info('[NexoTube media diagnostics]', diagnostics)

    checkWidevine().then((result) => {
        diagnostics.widevine = result
        console.info('[NexoTube Widevine availability]', result)
    })

    document.addEventListener('encrypted', (event) => {
        console.warn('[NexoTube media] Encrypted media event received', {
            initDataType: event.initDataType || 'unknown'
        })
    }, true)

    document.addEventListener('error', (event) => {
        const target = event.target
        if (!(target instanceof HTMLVideoElement)) return;

        console.error('[NexoTube media] Video element error', {
            code: target.error?.code ?? null,
            message: target.error?.message || '',
            networkState: target.networkState,
            readyState: target.readyState,
            sourceHost: (() => {
                try { return new URL(target.currentSrc).hostname } catch { return '' }
            })()
        })
    }, true)
};
