document.addEventListener('play', function (event) {
  if (!(event.target instanceof HTMLAudioElement)) return;
  for (const player of document.querySelectorAll('audio')) {
    if (player !== event.target) player.pause();
  }
}, true);
