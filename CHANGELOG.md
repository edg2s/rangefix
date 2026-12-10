0.3.2
=====

* Fix getClientRects fallback error for ranges with more than 1024 rects (regression in 0.3.0)
* Allow calls to RangeFix functions without RangeFix as `this`
* Return a DOMRect from the getBoundingClientRect fallback
* Remove isBroken test nodes and retry detection after an error
* Set the RangeFix global when loaded as a module script

0.3.1
=====

* Fix mainfile

0.3.0
=====

* Use array loops and argument spread
* Update to ES6 and autofix
* [BREAKING CHANGE] Drop support for IE

0.2.10
======

* Detect bounding rect bug with wrapped text, present in Chrome+FF (#25)

0.2.9
=====

* Use faster indexOf search for endContainer
* Only export `rangefix.js` in package files

0.2.8
=====

* Preserve content order of fixed RectList (#11)

0.2.7
=====

* Use minimally valid src for test `<img>`

0.2.6
=====

* Chrome 55 bug: Treat IE/Edge's single rectangle response as valid

0.2.4
=====

* Use UMD (#7, #9)

0.2.3
=====

* Update feature detection to catch more bugs

0.2.2
=====

* Use safer batchPush to avoid issues with large arrays

0.2.1
=====

* Migrate jscs/jshint to eslint

0.2.0
=====

* Add detection for IE<=10 zoom bug (#4)

0.1.1
=====

* Fix for broken range.getBoundingClientRect behaviour in Safari

0.1.0
=====

Initial release
