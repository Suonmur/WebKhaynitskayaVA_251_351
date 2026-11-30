const API_KEY = '14680581-d9ea-3a61-a348-e8f4881a2bad';
const API_BASE = 'https://web-basics-api-gagashaggy.msk1.amvera.tech';

// Что делает страница: сходить на сервер, забрать список заказов,
// нарисовать его таблицей, а по кнопкам открыть окна «Подробнее»,
// «Редактирование», «Удаление» и отправить изменения на сервер. 

let dishes = [];
const selectedDishes = {
    soup: null,
    'main-dish': null,
    salad: null,
    drink: null,
    dessert: null
};

function saveToLocalStorage() {
    const data = {};
    for (const cat in selectedDishes) {
        data[cat] = selectedDishes[cat] ? selectedDishes[cat].keyword : null;
    }
    localStorage.setItem('selectedDishes', JSON.stringify(data));
}

function loadFromLocalStorage() {
    const raw = localStorage.getItem('selectedDishes');
    if (!raw) return;

    try {
        const data = JSON.parse(raw);
        for (const cat in data) {
            if (!data[cat]) continue;

            const dish = dishes.find(d => d.keyword === data[cat]);
            if (dish && dish.category === cat) {
                selectedDishes[cat] = dish;
            }
        }
    } catch (e) {
        console.error(e);
    }
}

//полное очищение
function clearLocalStorage() {
    localStorage.removeItem('selectedDishes');
}

// Загружает блюда с сервера, восстанавливает выбор
async function loadDishes() {
    try {
        // Запрашиваем блюда пользователя 
        const res = await fetch(`${API_BASE}/labs/api/dishes/my?api_key=${API_KEY}`);
        // Если сервер ответил ошибкой — выбрасываем исключение
        if (!res.ok) throw new Error(res.status);

        // Превращаем ответ в массив
        dishes = await res.json();
        loadFromLocalStorage();

        console.log('Восстановленный заказ:', selectedDishes);
//карточки и цены
        renderOrder();
        updateFormSummary();
    } catch (e) {
        console.error(e);
        alert('Не удалось загрузить данные');
    }
}

function createOrderCard(dish) {
    const card = document.createElement('div');
    card.classList.add('dish');
    card.innerHTML = `
        <img src="${dish.image}" alt="${dish.name}">
        <p class="price">${dish.price} ₽</p>
        <p class="name">${dish.name}</p>
        <p class="weight">${dish.count}</p>
        <button type="button" class="btn-remove">Удалить</button>
    `;
    // Обработчик кнопки «Удалить»
    card.querySelector('.btn-remove').onclick = () => {
        selectedDishes[dish.category] = null;
        saveToLocalStorage();
        renderOrder();
        updateFormSummary();
    };
    return card;
}

// Рисует все выбранные блюда в блоке «Состав заказа».
// Если ничего не выбрано — показывает сообщение со ссылкой на меню.
function renderOrder() {
    const container = document.getElementById('order-dishes');
    const empty = document.getElementById('empty-order');
    // Очищаем контейнер
    container.innerHTML = '';

    // Собираем массив только выбранных блюд
    const list = Object.values(selectedDishes).filter(Boolean);

    // Если список пустой
    if (list.length === 0) {
        empty.style.display = 'block'; // показываем текст «Ничего не выбрано...»
        container.style.display = 'none';
        return;
    }
// Есть выбранные блюда
    empty.style.display = 'none';
    container.style.display = 'grid';

   
    list.forEach(dish => container.appendChild(createOrderCard(dish)));
}

function isSpecialCombo() {
    return selectedDishes.soup &&
           selectedDishes['main-dish'] &&
           selectedDishes.salad &&
           selectedDishes.drink;
}

function getDiscountPercent() {
    return isSpecialCombo() ? 20 : 0;
}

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
    if (selectedDishes.dessert) {
        total += selectedDishes.dessert.price;
    }

    return total;
}

// Обновляет названия блюд, цены и итоговую стоимость
function updateFormSummary() {
    // Карта: категория 
    const map = {
        soup:        ['order-soup-name', 'order-soup-price', 'Блюдо не выбрано'],
        'main-dish': ['order-main-name', 'order-main-price', 'Блюдо не выбрано'],
        salad:       ['order-salad-name', 'order-salad-price', 'Блюдо не выбрано'],
        drink:       ['order-drink-name', 'order-drink-price', 'Напиток не выбран'],
        dessert:     ['order-dessert-name', 'order-dessert-price', 'Десерт не выбран']
    };

    let original = 0; // сумма без скидки

    // Проходим по всем категориям
    for (const cat in map) {
        const [nameId, priceId, def] = map[cat];
        const nameEl = document.getElementById(nameId);
        const priceEl = document.getElementById(priceId);
        const dish = selectedDishes[cat];

        if (dish) {
            // Блюдо выбрано — пишем название и цену
            nameEl.textContent = dish.name;
            priceEl.textContent = `${dish.price} ₽`;
            original += dish.price;
        } else {
            // Блюдо не выбрано — пишем текст по умолчанию
            nameEl.textContent = def;
            priceEl.textContent = '';
        }
    }

    // Считаем итоговую сумму (с учётом скидки)
    const final = getTotal();
    const discount = getDiscountPercent();
    const totalEl = document.getElementById('total-price');

    if (discount > 0) {
        totalEl.innerHTML = `
            <span style="text-decoration:line-through;color:#999;margin-right:8px">${original} ₽</span>
            ${final} ₽ <small style="color:green">(-${discount}%)</small>
        `;
    } else {
        totalEl.textContent = `${final} ₽`;
    }
}

// Возвращает текст сообщения, которое нужно показать,
function getNotificationMessage() {
    const s = !!selectedDishes.soup;
    const m = !!selectedDishes['main-dish'];
    const a = !!selectedDishes.salad;
    const d = !!selectedDishes.drink;
    const des = !!selectedDishes.dessert;

    if (!s && !m && !a && !d && !des) return 'Ничего не выбрано';
    if (!s && !m && !a && (d || des)) return 'Выберите главное блюдо';
    if (s && !m && !a) return 'Выберите главное блюдо/салат';
    if (a && !s && !m) return 'Выберите суп или главное блюдо';
    if ((s || m || a) && !d) return 'Выберите напиток';
    return 'Выберите главное блюдо';
}

// Главная функция отправки заказа.
// Проверяет комбо, собирает данные формы + выбранные блюда
// и отправляет POST-запрос на сервер.
async function submitOrder(e) {
    e.preventDefault();

    // Проверяем, соответствует ли заказ одному из разрешённых комбо
    if (!isValidCombo()) {
        alert(getNotificationMessage());
        return;
    }

    const form = e.target;
    const fd = new FormData(form);

   // Собираем объект строго по требованиям API
    const payload = {
        full_name: fd.get('username'),
        email: fd.get('email'),
        subscribe: fd.get('subscribe') ? 1 : 0,
        phone: fd.get('phone'),
        delivery_address: fd.get('address'),
        delivery_type: fd.get('delivery_type') === 'asap' ? 'now' : 'by_time',
        delivery_time: fd.get('delivery_time') || null,
        comment: fd.get('comment') || '',
        soup_id: selectedDishes.soup?.id ?? null,
        main_course_id: selectedDishes['main-dish']?.id ?? null,
        salad_id: selectedDishes.salad?.id ?? null,
        drink_id: selectedDishes.drink?.id ?? null,
        dessert_id: selectedDishes.dessert?.id ?? null
    };

    try {
        // Отправляем POST-запрос
        const res = await fetch(`${API_BASE}/labs/api/orders?api_key=${API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
// Если сервер вернул ошибку
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || res.status);
        }

        // Всё прошло успешно
        clearLocalStorage();
        alert('Заказ успешно оформлен!'); 
        location.href = 'menu.html';
    } catch (err) {
        alert('Ошибка: ' + err.message);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadDishes();
    document.querySelector('.order-form')?.addEventListener('submit', submitOrder);
});
