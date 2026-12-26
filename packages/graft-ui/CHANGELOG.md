# Changelog

## [1.2.0](https://github.com/hackclub/orchard/compare/graft-ui/v1.1.1...graft-ui/v1.2.0) (2026-12-26)


### Features

* **graft-ui:** re-export `MenuHeader`, `MenuSeparator` and the status helpers from @orchardlabs/ui; every component looks and works the same, with the same import paths, names and props
* **graft-ui:** the kit brings its own menu, popover and dialog styles and the colors that differ from Orchard's page, limited to graft screens and kit components

## [1.1.1](https://github.com/hackclub/orchard/compare/graft-ui/v1.1.0...graft-ui/v1.1.1) (2026-11-01)


### Bug Fixes

* **graft-ui:** declare ansi_up, which the shared format helpers now import ([4c3d4e6](https://github.com/hackclub/orchard/commit/4c3d4e6de76b5f355356ab52171d854b906e8959))
* **graft-ui:** sync builds tokens.css from the design scales, tokens and springs ([54775c7](https://github.com/hackclub/orchard/commit/54775c7e6c2e202c0b1affa48f3ebf57903af6f9))

## [1.1.0](https://github.com/hackclub/orchard/compare/graft-ui/v1.0.0...graft-ui/v1.1.0) (2026-10-14)


### Features

* community grafts and taps next to official ones, sdk and ui kit publish to npm as [@orchardlabs](https://github.com/orchardlabs) ([fae981d](https://github.com/hackclub/orchard/commit/fae981de67a90b03974129c3408fbaf01e8ff68a))
* graft sdk, doors, frontend host, author cli and announcements example graft ([88ef3e1](https://github.com/hackclub/orchard/commit/88ef3e16f0f141cc83ecd549aea135ad4cfaa229))
* greenhouse runs as a graft ([7a808df](https://github.com/hackclub/orchard/commit/7a808df9cc102446361b5369d7ea0b01172e3e87))
* orchardctl graft commands with offline artifacts, snapshots and rollback ([aa32969](https://github.com/hackclub/orchard/commit/aa32969c864a05fbbda9a235ec757ee853d4b095))
