/* Dyson Nestbox bridge for bundled practice apps.
 *
 * Add to an app's HTML:   <script src="/js/nestbox-bridge.js"></script>
 * Then, in the app:
 *
 *   const nb = await Nestbox.connect('type');   // the app's folder name
 *   if (nb.pupil) {                             // signed in as a pupil in Nestbox
 *     const saved = await nb.load();            // previous progress, or null
 *     ...
 *     await nb.save(state, { level: 5, wpm: 22, accuracy: 96 });  // summary is shown to teachers
 *   } else {
 *     // not in Nestbox (or not a pupil): keep using localStorage / progress codes as before
 *   }
 *   nb.finish();                                // back to the pupil's Nestbox home
 *
 * Progress is saved to the pupil's account on the school's own server, included in the
 * end-of-year Hatch pack, and deleted with the pupil's other data. Nothing is sent elsewhere.
 * SPDX-License-Identifier: EUPL-1.2
 */
(function () {
  'use strict';
  function req(method, url, body) {
    return fetch(url, {
      method: method,
      credentials: 'same-origin',
      headers: body === undefined ? { 'X-Nestbox': '1' } : { 'X-Nestbox': '1', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      keepalive: method !== 'GET', // lets a last save finish when the pupil leaves the app
    }).then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('nestbox_' + r.status)); });
  }
  var timers = {};
  window.Nestbox = {
    /** Returns { pupil, name, lang, load(), save(state, summary), saveSoon(state, summary), finish() }. */
    connect: function (appId) {
      var base = '/api/practice/' + encodeURIComponent(appId) + '/progress';
      var offline = { pupil: false, name: null, lang: null, load: function () { return Promise.resolve(null); }, save: function () { return Promise.resolve(false); }, saveSoon: function () {}, finish: finish };
      function finish() {
        if (window.parent !== window) window.parent.postMessage({ nestbox: 'finish', app: appId }, location.origin);
        else location.href = '/#/';
      }
      return req('GET', base).then(function (d) {
        if (!d.pupil) return offline;
        var cached = d.state;
        function save(state, summary) {
          cached = state;
          return req('PUT', base, { state: state, summary: summary || {} }).then(function () { return true; }, function () { return false; });
        }
        return {
          pupil: true, name: d.name, lang: d.lang,
          load: function () { return Promise.resolve(cached); },
          save: save,
          /** Saves at most every few seconds, for apps that update progress often. */
          saveSoon: function (state, summary) {
            clearTimeout(timers[appId]);
            timers[appId] = setTimeout(function () { save(state, summary); }, 3000);
          },
          finish: finish,
        };
      }, function () { return offline; });
    },
  };
})();
