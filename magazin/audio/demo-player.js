document.addEventListener('play', function (event) {
  if (!(event.target instanceof HTMLAudioElement)) return;
  for (const player of document.querySelectorAll('audio')) {
    if (player !== event.target) player.pause();
  }
}, true);

document.addEventListener('toggle', function (event) {
  const card = event.target;
  if (!card.matches('details.key-product')) return;
  const player = card.querySelector('audio');
  if (card.open) {
    player.preload = 'metadata';
  } else {
    player.pause();
  }
}, true);
