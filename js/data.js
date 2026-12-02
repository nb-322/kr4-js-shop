'use strict';
// Услуги исходного MR CYBORG; все цены предварительные, только за работы.
const serviceProducts = [
  {
    id: 1,
    slug: 'screen',
    title: 'Замена экрана смартфона',
    category: 'phone',
    price: 3500,
    isAvailable: true,
    description:
      'Меняем дисплейный модуль целиком: стекло, матрицу и тачскрин. Работаем с iPhone, Samsung, Xiaomi и Honor.',
    badge: 'Хит',
    image: 'screen',
  },
  {
    id: 2,
    slug: 'cooling',
    title: 'Чистка и замена термопасты',
    category: 'computer',
    price: 2200,
    isAvailable: true,
    description: 'Устраняем пыль и перегрев ноутбука или ПК, обслуживаем систему охлаждения.',
    badge: '',
    image: 'cooling',
  },
  {
    id: 3,
    slug: 'battery',
    title: 'Замена аккумулятора',
    category: 'phone',
    price: 2800,
    isAvailable: true,
    description: 'Подбираем совместимый аккумулятор и возвращаем устройству автономность.',
    badge: '',
    image: 'battery',
  },
  {
    id: 4,
    slug: 'data',
    title: 'Восстановление данных',
    category: 'computer',
    price: 4000,
    isAvailable: true,
    description:
      'Восстанавливаем файлы с повреждённых дисков, флешек и карт памяти. Возможность восстановления оценим после диагностики.',
    badge: '',
    image: 'data',
  },
  {
    id: 5,
    slug: 'motherboard',
    title: 'Ремонт материнской платы',
    category: 'computer',
    price: 5500,
    isAvailable: true,
    description:
      'Находим неисправности платы компьютера или ноутбука и восстанавливаем работу компонентов.',
    badge: '',
    image: 'laptop',
  },
  {
    id: 6,
    slug: 'software',
    title: 'Установка системы и программ',
    category: 'computer',
    price: 1500,
    isAvailable: true,
    description:
      'Устанавливаем Windows или Linux, драйверы и нужные программы. Перенос файлов согласуем до начала работ.',
    badge: '',
    image: 'software',
  },
  {
    id: 7,
    slug: 'esports',
    title: 'Анализ и апгрейд ПК для киберспорта',
    category: 'computer',
    price: 4000,
    isAvailable: true,
    description:
      'Готовим ПК под вашу игру, монитор и бюджет: анализируем производительность, подбираем апгрейд и настраиваем систему.',
    badge: 'Для игроков',
    image: 'laptop',
  },
  {
    id: 8,
    slug: 'charging',
    title: 'Ремонт разъёма зарядки',
    category: 'phone',
    price: 2400,
    isAvailable: true,
    description:
      'Телефон не заряжается или кабель отходит? Проверим разъём и цепь питания, устраним неисправность.',
    badge: '',
    image: 'charging',
  },
  {
    id: 9,
    slug: 'camera',
    title: 'Замена камеры смартфона',
    category: 'phone',
    price: 3200,
    isAvailable: true,
    description:
      'Не работает фокус, появились пятна или камера не включается? Подберём модуль под вашу модель.',
    badge: '',
    image: 'camera',
  },
  {
    id: 10,
    slug: 'ssd',
    title: 'Замена SSD и перенос системы',
    category: 'computer',
    price: 1800,
    isAvailable: true,
    description:
      'Установим совместимый SSD и перенесём систему с файлами, чтобы компьютер быстрее запускался и открывал программы.',
    badge: '',
    image: 'ssd',
  },
  {
    id: 11,
    slug: 'ram',
    title: 'Установка оперативной памяти',
    category: 'computer',
    price: 1200,
    isAvailable: true,
    description:
      'Подберём совместимую память для ПК или ноутбука, установим модули и проверим стабильность работы.',
    badge: '',
    image: 'ram',
  },
];
const products = serviceProducts;
const categoryNames = { computer: 'Компьютеры и ноутбуки', phone: 'Смартфоны' };
const money = (value) =>
  new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(value);
const findProduct = (id) => products.find((product) => product.id === Number(id));

// Общий безопасный конструктор: входной текст никогда не разбирается как HTML.
function element(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.classList.add(...className.split(' '));
  node.textContent = text;
  return node;
}
