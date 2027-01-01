const assert = require('node:assert/strict')
const test = require('node:test')

const {
    applyUserAgentForHost,
    defaultUserAgent,
    isYouTubePlaybackHost,
    userAgentForHost,
    youtubeUserAgent
} = require('../src/youtube-identity')

test('uses one Leanback identity for YouTube and related Google services', () => {
    const hosts = [
        'www.youtube.com',
        'youtube.com',
        'jnn-pa.googleapis.com',
        'googlevideo.com',
        'rr1---sn-example.googlevideo.com',
        'accounts.google.com',
        'www.google.com',
        'i.ytimg.com',
        'www.gstatic.com'
    ]

    assert.match(youtubeUserAgent, /Cobalt\/19\.lts\.0-qa/)
    for (const host of hosts) {
        assert.equal(isYouTubePlaybackHost(host), true)
        assert.equal(userAgentForHost(host), youtubeUserAgent)
    }
})

test('uses the VacuumTube fallback identity outside Google services', () => {
    assert.equal(defaultUserAgent, `VacuumTube/${require('../package.json').version}`)
    assert.equal(isYouTubePlaybackHost('example.com'), false)
    assert.equal(userAgentForHost('example.com'), defaultUserAgent)
})

test('replaces conflicting User-Agent and Chromium Client Hints on Google requests', () => {
    const headers = {
        'user-agent': 'old agent',
        'sec-ch-ua': '"Chromium";v="145"',
        'sec-ch-ua-platform': '"Windows"',
        Accept: '*/*'
    }

    applyUserAgentForHost('accounts.google.com', headers)
    assert.equal(headers['User-Agent'], youtubeUserAgent)
    assert.equal(Object.keys(headers).filter(key => key.toLowerCase() === 'user-agent').length, 1)
    assert.equal(Object.keys(headers).some(key => key.toLowerCase().startsWith('sec-ch-ua')), false)
    assert.equal(headers.Accept, '*/*')
})
