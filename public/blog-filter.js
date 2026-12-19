(function () {
  var buttons = document.querySelectorAll('.filters button');
  var items = document.querySelectorAll('#posts > li');
  var empty = document.getElementById('empty');
  if (!buttons.length || !empty) return;
  function apply(tag) {
    var shown = 0;
    items.forEach(function (li) {
      var tags = JSON.parse(li.getAttribute('data-tags') || '[]');
      var ok = !tag || tags.indexOf(tag) !== -1;
      li.classList.toggle('hidden', !ok);
      if (ok) shown++;
    });
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-tag') === tag)); });
    empty.classList.toggle('hidden', shown !== 0);
    history.replaceState(null, '', tag ? '#' + encodeURIComponent(tag) : location.pathname);
  }
  buttons.forEach(function (b) { b.addEventListener('click', function () { apply(b.getAttribute('data-tag')); }); });
  if (location.hash) apply(decodeURIComponent(location.hash.slice(1)));
})();
