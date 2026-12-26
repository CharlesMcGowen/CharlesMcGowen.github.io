(() => {
  const get = id => document.getElementById(id);
  const inputA = get('req-a');
  const inputB = get('req-b');
  const fmt = n => n.toLocaleString('en-US');
  const limit = 1000;
  function update() {
    const a = Number(inputA.value), b = Number(inputB.value);
    const allowed = b <= limit - a;
    const total = a + b, reserved = a + (allowed ? b : 0);
    const remaining = n => fmt(Math.abs(limit - n)) + (n > limit ? ' over' : ' left');
    get('out-a').textContent = fmt(a);
    get('out-b').textContent = fmt(b);
    get('naive-total').textContent = fmt(total) + ' approved · ' + remaining(total);
    get('naive-total').classList.toggle('over', total > limit);
    get('held-total').textContent = fmt(reserved) + ' reserved · ' + remaining(reserved);
    get('naive-text').textContent = 'A and B both read 1,000 before either records a reservation. ' +
      (allowed ? 'This time their combined requests happen to fit.' : 'Each request fits on its own, but together they exceed the budget.');
    get('held-text').textContent = 'A reserves ' + fmt(a) + ' first. B sees ' + fmt(limit - a) + ' remaining and ' +
      (allowed ? 'can reserve the full ' + fmt(b) + '.' : 'cannot reserve ' + fmt(b) + '. B has to wait' + (a < limit ? ' or request less.' : '.'));
    for (const [id, n] of Object.entries({ 'naive-a': a, 'naive-b': b, 'held-a': a, 'held-b': allowed ? b : 0 })) {
      get(id).hidden = n === 0;
      get(id).style.width = (n / 20) + '%';
    }
  }
  inputA.addEventListener('input', update);
  inputB.addEventListener('input', update);
  document.querySelectorAll('.budget-demo button[data-pair]').forEach(button => {
    button.addEventListener('click', () => {
      [inputA.value, inputB.value] = button.dataset.pair.split(',');
      update();
    });
  });
  update();
})();
