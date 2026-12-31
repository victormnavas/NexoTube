const assert = require('node:assert/strict')
const test = require('node:test')

const package = require('../package.json')
const {
    applyUserAgentForHost,
    defaultUserAgent,
    isYouTubePlaybackHost,
    userAgentForHost,
    youtubeUserAgent
} = require('../src/youtube-identity')

test('uses one Cobalt 19 identity for YouTube playback and attestation hosts', () => {
    const hosts = [
        'www.youtube.com',
        'youtube.com',
        'jnn-pa.googleapis.com',
        'googlevideo.com',
        'rr1---sn-example.googlevideo.com'
    ]

    assert.match(youtubeUserAgent, /Cobalt\/19\.lts\.0-qa/)
    assert.doesNotMatch(youtubeUserAgent, /Cobalt\/27|Chrome/)
    for (const host of hosts) {
        assert.equal(isYouTubePlaybackHost(host), true)
        assert.equal(userAgentForHost(host), youtubeUserAgent)
    }
})

test('uses the VacuumTube fallback identity outside playback services', () => {
    assert.equal(defaultUserAgent, `VacuumTube/${package.version}`)
    assert.equal(isYouTubePlaybackHost('example.com'), false)
    assert.equal(userAgentForHost('example.com'), defaultUserAgent)
})

test('replaces any existing user-agent header without leaving duplicates', () => {
    const headers = {
        'user-agent': 'old agent',
        Accept: '*/*'
    }

    applyUserAgentForHost('www.youtube.com', headers)
    assert.equal(headers['User-Agent'], youtubeUserAgent)
    assert.equal(Object.keys(headers).filter(key => key.toLowerCase() === 'user-agent').length, 1)
})
