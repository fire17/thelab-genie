# Genie — complete project

This archive contains the complete Genie website: all twelve effects, the scroll
animation editor, local artwork and fonts, editable source, tests, and the
built deployment version. The layer squares and their titles are now 6px below
their original position (2px up from the previous 8px adjustment).

## Run locally

With Node.js installed, open a terminal in this extracted genie folder and run:

    npm run dev

Then open http://127.0.0.1:4173/ in your browser.

No dependency installation is required. The equivalent direct command is:

    node scripts/dev-worker.mjs

Use the local server rather than opening index.html directly, because the
website uses JavaScript modules.

## Edit

- dist/: editable HTML, CSS, JavaScript, and all artwork and fonts.
- dist/page-field.css: the layer squares and titles have a 6px downward offset.
- worker/index.js: server and session handler source.
- tests/: the project's existing validation suite.
- README.md: detailed behavior, controls, and implementation documentation.

## Build and check

    npm run build
    npm run test:session

The build creates dist/server/index.js, a Worker containing the site's assets.

## Account behavior

The local preview runs anonymously. Hosted ChatGPT sign-in and verified account
identity are supplied by the Sites platform. Other hosting environments need
their own authentication integration.

The included hosting manifests identify the existing Genie Site. They contain
no sign-in credentials.

## Settings

The archive includes the site's starting settings. Personal edits saved in a
browser remain in that browser; use the site's Export settings control if you
want to save those settings separately.

## Published version

https://lumen-hero-studies-w7f3.acousticpiece32.chatgpt.site/

Source commit: dd55f2d06b8a027c2b255697758cb0afb2fdcb88
