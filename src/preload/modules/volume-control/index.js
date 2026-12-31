const fs = require('fs')
const path = require('path')
const rcMod = require('../../util/resolveCommandModifiers')
const css = require('../../util/css')
const functions = require('../../util/functions')
const configManager = require('../../config')
const shortcuts = require('../../util/shortcuts')

const config = configManager.get()

module.exports = async () => {
    const el = functions.el;

    await functions.waitForCondition(() => !!document.body)

    const cssPath = path.join(__dirname, 'style.css')
    const text = fs.readFileSync(cssPath, 'utf-8')

    css.inject('volume-control', text)

    let volume = config.volume ?? 100;
    let muted = false;
    let volumeTimeout;

    function createVolumeIndicator() {
        return el('div', { id: 'vt-volume-indicator' }, [
            el('div', { id: 'vt-volume-icon', className: 'vt-volume-icon' }),
            el('div', { className: 'vt-volume-bar-container' }, [
                el('div', { id: 'vt-volume-bar', className: 'vt-volume-bar' })
            ]),
            el('span', { id: 'vt-volume-text', className: 'vt-volume-text' })
        ]);
    }

    const volumeIndicatorElement = createVolumeIndicator()
    document.body.appendChild(volumeIndicatorElement)

    const volumeIconButton = document.getElementById('vt-volume-icon')
    const volumeBarContainer = volumeIndicatorElement.querySelector('.vt-volume-bar-container')
    let draggingVolume = false;

    function setVolumeFromPointer(e) {
        const rect = volumeBarContainer.getBoundingClientRect()
        if (!rect.width) return;
        volume = Math.round(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * 100)
        muted = false;
        setVolume()
        showVolumeIndicator()
    }

    volumeIconButton.setAttribute('role', 'button')
    volumeIconButton.setAttribute('tabindex', '0')
    volumeIconButton.setAttribute('aria-label', 'Toggle mute')
    volumeIconButton.addEventListener('click', () => {
        muted = !muted;
        setVolume()
        showVolumeIndicator()
    })

    volumeBarContainer.setAttribute('role', 'slider')
    volumeBarContainer.setAttribute('tabindex', '0')
    volumeBarContainer.setAttribute('aria-label', 'Volume')
    volumeBarContainer.setAttribute('aria-valuemin', '0')
    volumeBarContainer.setAttribute('aria-valuemax', '100')
    volumeBarContainer.setAttribute('aria-valuenow', String(volume))
    volumeBarContainer.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        draggingVolume = true;
        volumeBarContainer.setPointerCapture(e.pointerId)
        setVolumeFromPointer(e)
        e.preventDefault()
    })
    volumeBarContainer.addEventListener('pointermove', (e) => {
        if (draggingVolume) setVolumeFromPointer(e)
    })
    const endVolumeDrag = () => { draggingVolume = false }
    volumeBarContainer.addEventListener('pointerup', endVolumeDrag)
    volumeBarContainer.addEventListener('pointercancel', endVolumeDrag)

    volumeIndicatorElement.addEventListener('pointerenter', () => clearTimeout(volumeTimeout))
    volumeIndicatorElement.addEventListener('pointerleave', () => {
        clearTimeout(volumeTimeout)
        volumeTimeout = setTimeout(() => volumeIndicatorElement.classList.remove('visible'), 900)
    })

    function showVolumeIndicator() {
        const indicator = document.getElementById('vt-volume-indicator')
        const bar = document.getElementById('vt-volume-bar')
        const text = document.getElementById('vt-volume-text')
        const icon = document.getElementById('vt-volume-icon')
        if (!indicator || !bar || !text || !icon) return;

        let userFacingVolume = muted ? 0 : volume;

        bar.style.width = `${userFacingVolume}%`
        text.textContent = `${userFacingVolume}%`
        volumeBarContainer.setAttribute('aria-valuenow', String(userFacingVolume))
        volumeBarContainer.setAttribute('aria-valuetext', `${userFacingVolume}%`)

        //update icon based on volume level
        if (volume === 0 || muted) {
            icon.className = 'vt-volume-icon vt-volume-muted'
        } else if (volume <= 50) {
            icon.className = 'vt-volume-icon vt-volume-low'
        } else {
            icon.className = 'vt-volume-icon vt-volume-high'
        }

        indicator.classList.add('visible')

        clearTimeout(volumeTimeout)
        volumeTimeout = setTimeout(() => {
            indicator.classList.remove('visible')
        }, 1500)
    }

    function setVolume() {
        // Persist immediately when a mouse, keyboard or Cast action changes volume.
        if (config.volume !== volume) {
            configManager.set({ volume })
        }

        const players = document.querySelectorAll('.html5-video-player')
        for (const player of players) {
            if (typeof player?.setVolume !== 'function') continue;
            player.setVolume(muted ? 0 : volume)
        }
    }

    function isWatching() {
        let isShort = !!document.querySelector('ytlr-shorts-page')?.classList?.contains('zylon-focus')
        if (isShort) { //very dumb, don't like it, but there doesn't seem to be a better way
            return true;
        } else {
            let baseUri = window.yt?.player?.utils?.videoElement_?.baseURI;
            if (!baseUri || !baseUri.includes('/watch?v=')) return false;

            let id = baseUri.split('/watch?v=')[1]?.slice(0, 11)
            if (!id) return false;

            return true;
        }
    }

    //volume controls
    document.addEventListener('keydown', (e) => {
        const key = e.key || e.keyCode; 
        if (!key || !isWatching() || !shortcuts.isShortcutKey(e)) return;

        const volumeStep = 5;

        //the 16xxx ones are custom VacuumTube keycodes used by controller-support.js
        if (key === '+' || key === '=' || key === 187 || key === 16002) {
            volume = Math.min(100, volume + volumeStep)
        } else if (key === '-' || key === 189 || key === 16001) {
            volume = Math.max(0, volume - volumeStep)
        } else if (key === 'm' || key === 'M' || key === 77 || key === 16000) {
            muted = !muted;
        } else {
            return;
        }

        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        showVolumeIndicator()
        setVolume()
    }, true)

    //cast allows you to control the volume, but it uses a different (VERY OLD LOOKING) ui, so we hook it up to our new one instead
    rcMod.addInputModifier((c) => {
        if (!c.volumeControlAction) return c;

        let action = c.volumeControlAction;
        let type = action.volumeControlType;

        if (type === 'VOLUME_CONTROL_ACTION_TYPE_MUTE') {
            muted = true;
        } else if (type === 'VOLUME_CONTROL_ACTION_TYPE_UNMUTE') {
            muted = false;
        } else if (type === 'VOLUME_CONTROL_ACTION_TYPE_SET_ABSOLUTE') {
            volume = action.volumeControlValue;
        }

        showVolumeIndicator()
        setVolume()

        return false;
    })

    // Attach once when a player is inserted instead of polling the DOM every 100 ms.
    const attachedPlayers = new WeakSet()
    function attachPlayer(player) {
        if (attachedPlayers.has(player)) return false;
        attachedPlayers.add(player)
        player.addEventListener('mouseenter', showVolumeIndicator)
        return true;
    }

    function scanForPlayers(node) {
        if (!node || node.nodeType !== 1) return false;
        let found = false;
        if (node.matches?.('.html5-video-player')) found = attachPlayer(node) || found;
        for (const player of node.querySelectorAll?.('.html5-video-player') || []) {
            found = attachPlayer(player) || found;
        }
        return found;
    }

    scanForPlayers(document.body)
    setVolume()

    const playerObserver = new MutationObserver((mutations) => {
        let found = false;
        for (const mutation of mutations) {
            for (const node of mutation.addedNodes) {
                found = scanForPlayers(node) || found;
            }
        }
        if (found) setVolume()
    })
    playerObserver.observe(document.body, { childList: true, subtree: true })
}