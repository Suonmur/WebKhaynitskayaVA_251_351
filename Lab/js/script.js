// НАСТРОЙКИ API
const API_KEY = '14680581-d9ea-3a61-a348-e8f4881a2bad';
const API_BASE = 'https://web-basics-api-gagashaggy.msk1.amvera.tech';

const selectedDishes = {
    soup: null,
    'main-dish': null,
    salad: null,
    drink: null,
    dessert: null
};

const activeFilters = {
    soup: null,
    'main-dish': null,
    salad: null,
    drink: null,
    dessert: null
};

// localStorage (только keyword) - сохраняет текущий выбор пользователя в браузер
function saveToLocalStorage() {
    const data = {}; // временный объект, который потом превратиться в JSON
    for (const cat in selectedDishes) { //по категориям 
        data[cat] = selectedDishes[cat] ? selectedDishes[cat].keyword : null; // keyword если выбранно
    }
    // объект в строку и  под ключом 'selectedDishes'
    localStorage.setItem('selectedDishes', JSON.stringify(data));
}

//Восстанавливает ранее сохранённый выбор из localStorage.
function loadFromLocalStorage() {
    //сохр строка
    const raw = localStorage.getItem('selectedDishes');
    if (!raw) return; // Если ничего не сохранено - просто выходим

    try {
        const data = JSON.parse(raw); //в обьект
        for (const cat in data) { //по категориям
            if (!data[cat]) continue;

            const dish = dishes.find(d => d.keyword === data[cat]); 
            // берём только если категория совпадает
            if (dish && dish.category === cat) {
                selectedDishes[cat] = dish;
            }
        }
    } catch (e) {
        // Если JSON оказался битым - ошибка
        console.error(e);
    }
}

// Лаба 7. Работа с сервером
async function loadDishes() {
    try {                            // полный адрес:  URL + ключ
        const response = await fetch(  // fetch  запрос на сервер и ожидание ответа
            `${API_BASE}/labs/api/dishes/my?api_key=${API_KEY}`
        );
        if (!response.ok) throw new Error(response.status); //неуспешно от сервера

        dishes = await response.json();
        console.log('Загружено блюд:', dishes.length); //проверка кол.блюд

        // вызов всего, что должно произойти после загрузки данных(выбор,отрисовка,фильтры)
        loadFromLocalStorage();  
        renderDishes();
        initFilters();
        updateStickyPanel();
    } catch (error) { //любая иная ошибка
        console.error(error);
        alert('Не удалось загрузить меню');
    }
}

// Отрисовка 
function sortDishesAlphabetically(arr) {
    return [...arr].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

function createDishCard(dish) {
    const card = document.createElement('div');
    card.classList.add('dish');
    card.dataset.dish = dish.keyword;

    if (selectedDishes[dish.category]?.keyword === dish.keyword) {
        card.classList.add('selected');
    }

    card.innerHTML = `
        <img src="${dish.image}" alt="${dish.name}">
        <p class="price">${dish.price} ₽</p>
        <p class="name">${dish.name}</p>
        <p class="weight">${dish.count}</p>
        <button type="button">Добавить</button>
    `;

    card.addEventListener('click', () => selectDish(dish));
    return card;
}

function renderDishes() {
    const sorted = sortDishesAlphabetically(dishes);

    const containers = {
        soup: document.querySelector('#soup-container'),
        'main-dish': document.querySelector('#main-dish-container'),
        salad: document.querySelector('#salad-container'),
        drink: document.querySelector('#drink-container'),
        dessert: document.querySelector('#dessert-container')
    };

    Object.values(containers).forEach(c => c && (c.innerHTML = ''));

    sorted.forEach(dish => {
        const container = containers[dish.category];
        if (!container) return;

        const filter = activeFilters[dish.category];
        if (!filter || dish.kind === filter) {
            container.appendChild(createDishCard(dish));
        }
    });
}

function initFilters() {
    document.querySelectorAll('main > section').forEach(section => {
        const container = section.querySelector('.dishes');
        if (!container) return;

        let category = null;
        if (container.id === 'soup-container') category = 'soup';
        else if (container.id === 'main-dish-container') category = 'main-dish';
        else if (container.id === 'salad-container') category = 'salad';
        else if (container.id === 'drink-container') category = 'drink';
        else if (container.id === 'dessert-container') category = 'dessert';
        if (!category) return;

        section.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const kind = btn.dataset.kind;
                if (btn.classList.contains('active')) {
                    btn.classList.remove('active');
                    activeFilters[category] = null;
                } else {
                    section.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    activeFilters[category] = kind;
                }
                renderDishes();
            });
        });
    });
}

// Выбор / снятие
function selectDish(dish) {
    // Проверяем, выбрано ли уже это блюдо
    if (selectedDishes[dish.category]?.keyword === dish.keyword) {
        selectedDishes[dish.category] = null;
    } else {
        selectedDishes[dish.category] = dish;
    }

    // сохраняем новый выбор в localStorage
    saveToLocalStorage();
    renderDishes();
    updateStickyPanel();
}

//  Комбо и скидка 
// Скидка 20% только на полное комбо: Суп + Главное + Салат + Напиток
function isSpecialCombo() {
    return selectedDishes.soup &&
           selectedDishes['main-dish'] &&
           selectedDishes.salad &&
           selectedDishes.drink;
}

// Возвращает процент скидки (20 или 0)
function getDiscountPercent() {
    return isSpecialCombo() ? 20 : 0;
}

//проверка на комбо (в принципе любое)
function isValidCombo() {
    const s = !!selectedDishes.soup;
    const m = !!selectedDishes['main-dish'];
    const a = !!selectedDishes.salad;
    const d = !!selectedDishes.drink;

    if (s && m && a && d) return true;
    if (s && m && !a && d) return true;
    if (s && !m && a && d) return true;
    if (!s && m && a && d) return true;
    if (!s && m && !a && d) return true;
    return false;
}

//стоимость с учетом скидки
function getTotal() {
    let total = 0;
    const hasDiscount = isSpecialCombo();

    if (selectedDishes.soup) {
        total += hasDiscount ? Math.round(selectedDishes.soup.price * 0.8) : selectedDishes.soup.price;
    }
    if (selectedDishes['main-dish']) {
        total += hasDiscount ? Math.round(selectedDishes['main-dish'].price * 0.8) : selectedDishes['main-dish'].price;
    }
    if (selectedDishes.salad) {
        total += hasDiscount ? Math.round(selectedDishes.salad.price * 0.8) : selectedDishes.salad.price;
    }
    if (selectedDishes.drink) {
        total += hasDiscount ? Math.round(selectedDishes.drink.price * 0.8) : selectedDishes.drink.price;
    }
    // Десерт всегда полная цена
    if (selectedDishes.dessert) {
        total += selectedDishes.dessert.price;
    }

    return total;
}

// Sticky-панель 
function updateStickyPanel() {
    const panel = document.getElementById('order-panel');
    const totalEl = document.getElementById('panel-total');
    const link = document.getElementById('go-to-order');

    // Если панели нет на странице - ничего не делаем
    if (!panel) return;

    // Проверяем, есть ли хоть одно выбранное блюдо
    // Если ничего не выбрано - полностью скрываем панель
    const hasAny = Object.values(selectedDishes).some(Boolean);
    if (!hasAny) {
        panel.style.display = 'none';
        return;
    }

    // Показываем панель
    panel.style.display = 'flex';

    // Считаем сумму без скидки (для зачёркнутой цены)
    const original = Object.values(selectedDishes)
        .filter(Boolean)
        .reduce((sum, d) => sum + d.price, 0);
    
    // Считаем итоговую сумму с учётом возможной скидки
    const final = getTotal();
    const discount = getDiscountPercent();

    if (discount > 0) {
        totalEl.innerHTML = `
            <span style="text-decoration:line-through;color:#999;margin-right:8px">${original} ₽</span>
            <span style="color:tomato">${final} ₽</span>
            <small style="color:green;margin-left:6px">(-${discount}%)</small>
        `;
    } else {
        // Скидки нет — просто пишем обычную сумму
        totalEl.textContent = `${final} ₽`;
    }

    // Ссылка активна только если набор блюд - валидное комбо
    if (isValidCombo()) {
        link.classList.remove('disabled');
        link.href = 'order.html';
    } else {
        link.classList.add('disabled');
        link.removeAttribute('href');  // убираем href, чтобы нельзя было кликнуть
    }
}

//Сообщения
function showNotification(msg) {
    const old = document.querySelector('.notification-overlay');
    if (old) old.remove();

    const overlay = document.createElement('div');
    overlay.className = 'notification-overlay';
    overlay.innerHTML = `
        <div class="notification-modal">
            <p class="notification-text">${msg}</p>
            <button class="notification-btn">Окей</button>
        </div>
    `;
    overlay.querySelector('button').onclick = () => overlay.remove();
    document.body.append(overlay);
}

document.addEventListener('DOMContentLoaded', loadDishes); //загрузилась
