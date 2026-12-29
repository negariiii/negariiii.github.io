const apiForm = document.querySelector('#api-form');
const apiResult = document.querySelector('#api-result');

apiForm.addEventListener('change', () => {
  apiResult.textContent = '';
});

apiForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const selected = new FormData(apiForm).getAll('assertion');

  if (selected.length === 0) {
    apiResult.textContent = 'Select at least one assertion to check.';
    return;
  }

  apiResult.textContent = selected.length === 1 && selected[0] === 'amount'
    ? 'Correct. The amount is 12000 cents, but the order costs 12500 cents.'
    : 'Try again. Compare every selected assertion with the example response.';
});
