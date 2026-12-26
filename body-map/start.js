/* If the body map's own script never ran, because it didn't arrive or the browser is too old for it, say so and point to the other ways to get in touch.
   Every deferred script has run or failed by the time the page's load event comes. Licence: CC BY-SA 4.0, like the rest of the body map (see LICENCE.txt). */
(function () {
  window.addEventListener('load', function () {
    if (window.bodyMapStarted) return;
    var w = document.getElementById('wait');
    if (w) { w.className = 'bm__wait is-off'; w.textContent = "The 3D body didn't load. Refresh the page to try again, or text, WhatsApp, or email me with the buttons further down."; }
    document.body.className += ' is-plain';
  });
})();
