// Stands in for webpack/hot/emitter.js in the preload bundle. The trailing slash
// selects the npm "events" package instead of the module Electron no longer has.
const EventEmitter = require('events/');

module.exports = new EventEmitter();
