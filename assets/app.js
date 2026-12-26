// "Keep me on your phone": the one-tap button, on phones and computers that offer it. Everything else on the page is plain words.
(function () {
  'use strict';
  const box = document.getElementById('app-one-tap'), go = document.getElementById('app-add'), said = document.getElementById('app-said');
  if (!box || !go) return;
  let ask = null;
  const tell = function (t) { box.hidden = false; go.remove(); said.textContent = t; }, done = function () { tell('That\u2019s it. You\u2019ll find me with your other apps.'); };
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) { tell('You\u2019re already using me as an app.'); return; }
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; box.hidden = false; });
  addEventListener('appinstalled', done);
  go.addEventListener('click', async function () { if (!ask) return; ask.prompt(); const r = await ask.userChoice; ask = null; if (r && r.outcome === 'accepted') done(); else box.hidden = true; });
})();
