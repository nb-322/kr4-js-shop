'use strict';

// Сохраняет форму MR CYBORG: профиль FACEIT, скидки и скачивание заявки.
(() => {
  const form = document.querySelector('#orderForm');
  if (!form) return;
  const service = form.elements.service;
  const phone = form.elements.phone;
  const name = form.elements.name;
  const email = form.elements.email;
  const rating = form.elements.rating;
  const profile = form.elements.profile;
  const fields = document.querySelector('#esports-fields');
  const estimate = document.querySelector('#esports-estimate');
  const success = document.querySelector('#orderAlert');
  const summary = document.querySelector('#order-summary');
  const cartOption = document.querySelector('#cart-order-option');
  const params = new URLSearchParams(location.search);
  let busy = false;
  let attempted = false;
  let downloadUrl;
  const mode = element('p', 'small text-muted mb-3', 'Проверяем доступность сервиса заявок…');
  form.before(mode);
  ServiceAPI.ready.then((online) => {
    mode.textContent = online
      ? 'Заявка будет сохранена в сервисе после отправки.'
      : 'Учебный режим: можно подготовить и скачать заявку без отправки.';
    form.querySelector('[type=submit]').textContent = online
      ? 'Отправить заявку'
      : 'Подготовить заявку';
  });
  const validated = [...form.elements].filter((field) => field.matches('input, select, textarea'));
  for (const field of validated) {
    const parent = field.closest('.input-group') || field.parentElement;
    const feedback = parent.querySelector('.invalid-feedback');
    if (feedback) {
      feedback.id = `${field.id}-error`;
      field.setAttribute(
        'aria-describedby',
        [field.getAttribute('aria-describedby'), feedback.id].filter(Boolean).join(' '),
      );
    }
  }
  if (params.get('cart') === '1' && Cart.count() > 0) {
    cartOption.hidden = false;
    service.value = 'cart';
  } else if (products.some((product) => product.slug === params.get('service')))
    service.value = params.get('service');

  function update() {
    const esports = service.value === 'esports';
    fields.hidden = !esports;
    rating.disabled = !esports;
    profile.disabled = !esports;
    const discount = Number(rating.value);
    profile.required = esports && discount > 0;
    profile.setCustomValidity('');
    if (esports && profile.value.trim()) {
      try {
        const url = new URL(profile.value);
        if (
          !['https:', 'http:'].includes(url.protocol) ||
          !['faceit.com', 'www.faceit.com'].includes(url.hostname) ||
          !/^\/(?:[a-z]{2}\/)?players\/[^/]+\/?$/.test(url.pathname)
        )
          throw Error('profile');
      } catch {
        profile.setCustomValidity('Укажите ссылку на профиль игрока FACEIT.');
      }
    }
    estimate.textContent = `Работы от ${money(products.find((product) => product.slug === 'esports').price * (1 - discount / 100))} · скидка ${discount}%`;
    const digits = phone.value.replace(/\D/g, '');
    const validPhone =
      /^[+\d\s()\-]+$/.test(phone.value) &&
      (digits.length === 10 || (digits.length === 11 && /^[78]/.test(digits)));
    phone.setCustomValidity(validPhone ? '' : 'Введите 10 цифр номера телефона.');
    name.setCustomValidity(name.value.trim().length >= 2 ? '' : 'Введите минимум два символа.');
    email.setCustomValidity(
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()) ? '' : 'Введите корректный e-mail.',
    );
    service.setCustomValidity(
      service.value === 'cart'
        ? Cart.count() > 0
          ? ''
          : 'Корзина пуста.'
        : products.some((product) => product.slug === service.value && product.isAvailable)
          ? ''
          : 'Выберите услугу.',
    );
    summary.hidden = service.value !== 'cart';
    summary.textContent = `Услуг в заявке: ${Cart.count()}. Работы от ${money(Cart.totals().total)}. Промокод применяется к работам; скидка FACEIT отдельно не суммируется.`;
    if (attempted)
      validated.forEach((field) => {
        if (field.willValidate) field.setAttribute('aria-invalid', String(!field.validity.valid));
        else field.removeAttribute('aria-invalid');
      });
  }
  form.addEventListener('input', () => {
    success.classList.add('d-none');
    update();
  });
  form.addEventListener('change', () => {
    success.classList.add('d-none');
    update();
  });
  document.addEventListener('cart:change', update);
  form.addEventListener('reset', () => {
    attempted = false;
    form.classList.remove('was-validated');
    validated.forEach((field) => field.removeAttribute('aria-invalid'));
    success.classList.add('d-none');
    setTimeout(update, 0);
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    attempted = true;
    update();
    form.classList.add('was-validated');
    if (!form.checkValidity()) {
      form.querySelector(':invalid')?.focus();
      return;
    }
    const data = new FormData(form);
    const isCart = service.value === 'cart';
    const lines = [
      'MR CYBORG — предварительная заявка',
      '',
      `Имя: ${name.value.trim()}`,
      `Телефон: ${phone.value}`,
      `E-mail: ${email.value.trim()}`,
      `Устройство: ${data.get('device') || 'Не указано'}`,
      `Передача техники: ${data.get('delivery')}`,
      `Задача: ${data.get('comment') || 'Не указана'}`,
      '',
    ];
    if (isCart) {
      Cart.getItems().forEach((item) => {
        const product = findProduct(item.id);
        lines.push(
          `${product.title} × ${item.quantity}: от ${money(product.price * item.quantity)}`,
        );
      });
      const totals = Cart.totals();
      lines.push(
        `Работы от: ${money(totals.subtotal)}`,
        `Скидка: ${money(totals.discount)}`,
        `Итого от: ${money(totals.total)}`,
      );
    } else {
      const product = products.find((entry) => entry.slug === service.value);
      lines.push(`Услуга: ${product.title}`, `Работы от: ${money(product.price)}`);
      if (service.value === 'esports')
        lines.push(
          `FACEIT: ${rating.selectedOptions[0].textContent}`,
          `Профиль: ${profile.value || 'Не указан'}`,
          estimate.textContent,
          'Скидка после подтверждения уровня.',
        );
    }
    lines.push(
      '',
      'Предварительный расчёт. Запчасти оплачиваются отдельно. Стоимость согласуется после диагностики. Онлайн-отправка не выполнялась.',
    );
    const selected = products.find((entry) => entry.slug === service.value);
    const payload = {
      name: name.value.trim(),
      phone: phone.value,
      email: email.value.trim(),
      device: data.get('device') || '',
      delivery: data.get('delivery'),
      comment: data.get('comment') || '',
      agreement: form.elements.agreement.checked,
      items: isCart
        ? Cart.getItems().map((item) => ({ serviceId: item.id, quantity: item.quantity }))
        : [{ serviceId: selected.id, quantity: 1 }],
      promo: isCart ? Cart.getPromo() : '',
      faceitDiscount: service.value === 'esports' ? Number(rating.value) : 0,
      faceitProfile: service.value === 'esports' ? profile.value.trim() : '',
    };
    busy = true;
    const controls = [...form.elements];
    const previous = controls.map((control) => control.disabled);
    controls.forEach((control) => {
      control.disabled = true;
    });
    form.setAttribute('aria-busy', 'true');
    success.classList.remove('alert-danger');
    success.classList.add('alert-success');
    success.textContent = 'Обрабатываем заявку…';
    success.classList.remove('d-none');
    let receipt;
    try {
      if (await ServiceAPI.ready) {
        receipt = await ServiceAPI.createOrder(payload);
        lines[lines.length - 1] =
          'Предварительный расчёт. Запчасти оплачиваются отдельно. Стоимость согласуется после диагностики.';
        lines.push(
          `Номер заявки: ${receipt.id}`,
          `Итого по расчёту сервера: от ${money(receipt.total)}`,
        );
      } else {
        await new Promise((resolve) => setTimeout(resolve, 450));
      }
    } catch (error) {
      controls.forEach((control, index) => {
        control.disabled = previous[index];
      });
      form.removeAttribute('aria-busy');
      busy = false;
      success.classList.remove('alert-success');
      success.classList.add('alert-danger');
      success.textContent = `Не удалось подтвердить сохранение заявки. ${error.name === 'TimeoutError' || error.name === 'TypeError' ? 'Проверьте соединение и работу сервера.' : error.message} Данные формы и корзина сохранены. Если ответ потерялся, заявка могла сохраниться на сервере.`;
      success.tabIndex = -1;
      success.focus();
      return;
    }
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = URL.createObjectURL(
      new Blob(['\ufeff' + lines.join('\n')], { type: 'text/plain;charset=utf-8' }),
    );
    controls.forEach((control, index) => {
      control.disabled = previous[index];
    });
    form.removeAttribute('aria-busy');
    busy = false;
    form.reset();
    service.value = '';
    if (isCart) {
      Cart.clear();
      cartOption.hidden = true;
    }
    update();
    success.replaceChildren(
      element(
        'p',
        'mb-2',
        receipt
          ? `Заявка №${receipt.id} сохранена. Предварительная стоимость работ: от ${money(receipt.total)}. Можно скачать копию.`
          : 'Заявка подготовлена. Скачайте файл и передайте его сервису. Данные не отправлялись на сервер.',
      ),
    );
    const download = element('a', 'btn btn-outline-primary', 'Скачать заявку');
    download.href = downloadUrl;
    download.download = 'mr-cyborg-request.txt';
    success.append(download);
    success.classList.remove('d-none');
    success.tabIndex = -1;
    success.focus();
  });
  window.addEventListener('pagehide', () => {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  });
  update();
})();
