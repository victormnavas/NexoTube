# NexoTube mouse-only roadmap

NexoTube is intended to support a complete desktop session using a mouse only. The original keyboard, touch and game-controller paths must continue to work.

## Implemented in the first development increment

- Pointer hover highlighting for native and Leanback focusable controls.
- Pointer-down focus synchronization before activation.
- Floating mouse shortcut to open the NexoTube settings overlay.
- Mouse-draggable settings scrollbar, alongside wheel scrolling.
- Clickable volume control with mute toggle and pointer-adjustable volume.
- Clickable playback-speed decrement, increment and reset controls.
- On-screen QWERTY and numeric keyboard for focused text inputs.
- NexoTube package identity, application ID, update endpoint and release artifact names.
- CI for unit tests, locale JSON validation, JavaScript syntax and a Linux unpacked build.

## Remaining implementation phases

### 1. Navigation and focus audit

- Verify every home/feed card, guide tab, dialog, menu, search result and overlay with pointer hover and click.
- Add explicit pointer activation for Leanback custom elements that do not respond to native click.
- Make back, home and settings reachable without a keyboard.
- Ensure hover never steals focus while dragging, selecting text or using a range control.

### 2. Playback controls

- Verify play/pause, previous/next, seek, timeline scrubbing, fullscreen, captions, quality and player menus.
- Add a mouse-accessible seek bar with accurate time feedback if Leanback's native timeline is unreliable.
- Keep controls available while the pointer is over them and hide them only after a deliberate idle delay.

### 3. Search and text entry

- Verify the Leanback on-screen search keyboard with mouse clicks.
- Verify the NexoTube virtual keyboard with search, account forms and supported settings inputs.
- Support selection replacement, backspace, shift, symbols, space, enter and focus restoration.
- Avoid duplicate or overlapping keyboards when YouTube displays its own on-screen keyboard.

### 4. Lists, queue and library

- Verify opening videos and playlists from every visible card.
- Add mouse workflows for queue insertion, play-next, removal and reordering where YouTube exposes those operations.
- Verify favorites, watch later, history and account library actions.

### 5. Settings and accessibility

- Verify every settings category, toggle, selector, slider, button, subpage, back action and close action by mouse.
- Ensure scrollbars and sliders have usable hit areas.
- Add clear focus, hover, disabled and pressed states; preserve keyboard and controller accessibility.

## Release acceptance checklist

A release is not considered mouse-only until a tester can disconnect the physical keyboard and complete all of the following:

1. Launch NexoTube and navigate the home screen.
2. Open and close settings; change and save settings.
3. Search using only the on-screen keyboard and open a result.
4. Play, pause, seek, adjust volume and playback speed.
5. Change captions and quality; enter and exit fullscreen.
6. Open a playlist, navigate videos and use the available queue actions.
7. Access history, favorites and the account library.
8. Complete supported text-entry dialogs without a physical keyboard.
9. Return to the home screen and close the application.

Each supported operating system and common display scale must be tested before publishing installers. CI success alone does not replace these real interaction tests.
