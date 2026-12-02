'use strict';

// Единый источник данных: цены — числа, id — уникальные целые числа.
const products = [
  {
    id: 1,
    title: 'Наушники ShopProject H1',
    category: 'audio',
    price: 7900,
    isAvailable: true,
    description: 'Беспроводные, с шумоподавлением, до 30 часов работы.',
    badge: 'Хит',
  },
  {
    id: 2,
    title: 'Клавиатура механическая K1',
    category: 'keyboards',
    price: 6500,
    isAvailable: true,
    description: 'Механические переключатели, подсветка, USB-C.',
    badge: '',
  },
  {
    id: 3,
    title: 'Мышь беспроводная M1',
    category: 'mice',
    price: 4200,
    isAvailable: true,
    description: 'Тихие кнопки и точный сенсор для работы и игр.',
    badge: '',
  },
  {
    id: 4,
    title: 'Коврик для мыши XL',
    category: 'accessories',
    price: 1200,
    isAvailable: true,
    description: 'Большая тканевая поверхность и нескользящая основа.',
    badge: 'Выбор',
  },
  {
    id: 5,
    title: 'Веб-камера Full HD',
    category: 'accessories',
    price: 5300,
    isAvailable: true,
    description: '1080p, встроенный микрофон, шторка приватности.',
    badge: 'Новинка',
  },
  {
    id: 6,
    title: 'USB-хаб на 4 порта',
    category: 'accessories',
    price: 1900,
    isAvailable: false,
    description: 'Компактный хаб с разъёмом USB-C.',
    badge: '',
  },
  {
    id: 7,
    title: 'Наушники проводные H2',
    category: 'audio',
    price: 3200,
    isAvailable: true,
    description: 'Лёгкая гарнитура с микрофоном для звонков.',
    badge: '',
  },
  {
    id: 8,
    title: 'Клавиатура компактная K2',
    category: 'keyboards',
    price: 4800,
    isAvailable: true,
    description: 'Формат 75%, Bluetooth и съёмный кабель.',
    badge: 'Новинка',
  },
  {
    id: 9,
    title: 'Мышь игровая M2',
    category: 'mice',
    price: 2900,
    isAvailable: true,
    description: 'Шесть кнопок, настраиваемая чувствительность.',
    badge: '',
  },
  {
    id: 10,
    title: 'Подставка для ноутбука',
    category: 'accessories',
    price: 2400,
    isAvailable: true,
    description: 'Складная алюминиевая подставка с регулировкой.',
    badge: '',
  },
];
const categoryNames = {
  audio: 'Аудио',
  keyboards: 'Клавиатуры',
  mice: 'Мыши',
  accessories: 'Аксессуары',
};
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
