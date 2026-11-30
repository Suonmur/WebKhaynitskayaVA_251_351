
// Что делает страница: сходить на сервер, забрать список заказов,
// нарисовать его таблицей, а по кнопкам открыть окна «Подробнее»,
// «Редактирование», «Удаление» и отправить изменения на сервер.

const API_KEY = '14680581-d9ea-3a61-a348-e8f4881a2bad';
const API_BASE = 'https://web-basics-api-gagashaggy.msk1.amvera.tech';

// Список блюд. Нужен потому, что заказ на сервере хранит только номера
let dishes = [];
// Список заказов пользователя 
let orders = [];
let currentOrderId = null;

//Утилиты 
// Всплывающая плашка внизу экрана (зелёная — успех, красная — ошибка)
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');   // пустой блок для плашки из orders.html
    toast.textContent = message;                      //  текст
    toast.className = 'toast ' + type;                // класс success / error задаёт цвет
    toast.style.display = 'block';                    // показываем плашку
    setTimeout(() => {                               
        toast.style.display = 'none';                 
    }, 3000);                                         // 3000 мс = 3 секунды
}

// Закрыть все модальные окна. Нужна в нескольких местах:
// крестик, «Отмена», «Ок», успешное сохранение или удаление
function closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(m => {   // находим все три окна
        m.style.display = 'none';                                // каждое прячем
    });
}

// Превращает машинную дату сервера в читаемую: 13.11.2026, 19:24
function formatDate(iso) {
    if (!iso) return '—';                       // даты нет — прочерк
    const d = new Date(iso);                    // текст «2026-11-13T16:24:49Z» в объект даты
    return d.toLocaleString('ru-RU', {          // объект в строку по-русски
        day: '2-digit',                         // день двумя цифрами
        month: '2-digit',                       // месяц двумя цифрами
        year: 'numeric',                        // год целиком
        hour: '2-digit',                        // часы
        minute: '2-digit'                       // минуты
    });
}

// Что писать в колонке «Время доставки»
function formatDeliveryTime(order) {
    if (order.delivery_type === 'by_time' && order.delivery_time) {   // заказ «ко времени
        return order.delivery_time.slice(0, 5);                      // берём первые 5 символов: «18:30:00»т- «18:30»
    }
    return 'Как можно скорее (с 7:00 до 23:00)';                     
}

// Находит блюдо по номеру: переводит «блюдо №7» в «Борщ, 250 ₽».
function getDishById(id) {
    if (id == null) return null;                    // номера нет (например, в заказе нет супа) — блюда тоже нет
    return dishes.find(d => d.id === id) || null;   // ищем блюдо с таким id; не нашли — null
}

// Колонка «Состав заказа»: названия блюд через запятую
function getOrderComposition(order) {
    const names = [];                                  
    const soup = getDishById(order.soup_id);           
    const main = getDishById(order.main_course_id);    
    const salad = getDishById(order.salad_id);         
    const drink = getDishById(order.drink_id);         
    const dessert = getDishById(order.dessert_id);     

    if (soup) names.push(soup.name);                   // если блюдо есть — добавляем название
    if (main) names.push(main.name);
    if (salad) names.push(salad.name);
    if (drink) names.push(drink.name);
    if (dessert) names.push(dessert.name);

    return names.length ? names.join(', ') : '—';      // склеиваем через запятую; пусто — прочерк
}

// Положена ли скидка
function isSpecialCombo(order) {
    return order.soup_id && order.main_course_id && order.salad_id && order.drink_id;
}

// Считает стоимость заказа (сервер готовую сумму не присылает).
// Правило то же, что на страницах «Собрать ланч» и «Оформить заказ»
function getOrderTotal(order) {
    let total = 0;                                     
    const hasDiscount = isSpecialCombo(order);        

    const ids = [                                      // номера четырёх блюд, на которые действует скидка
        order.soup_id,
        order.main_course_id,
        order.salad_id,
        order.drink_id
    ];

    ids.forEach(id => {                                // для каждого номера:
        const dish = getDishById(id);                  //   находим блюдо
        if (dish) {                                    //   если оно есть
            total += hasDiscount
                ? Math.round(dish.price * 0.8)         //   цена со скидкой 20% (×0,8) с округлением
                : dish.price;                          //   или без скидки
        }
    });

    const dessert = getDishById(order.dessert_id);     // десерт считаем отдельно
    if (dessert) total += dessert.price;               // его цена всегда полная

    return total;                                     
}

//  Загрузка данных 

// Забрать с сервера список блюд.
async function loadDishes() {
    // fetch — «отправить запрос по адресу», await — «подожди ответа».
    const res = await fetch(`${API_BASE}/labs/api/dishes/my?api_key=${API_KEY}`);
    if (!res.ok) throw new Error('Не удалось загрузить блюда');   // сервер ответил ошибкой — бросаем ошибку, её поймает init()
    dishes = await res.json();                                   
}

// Забрать с сервера список заказов
async function loadOrders() {
    const res = await fetch(`${API_BASE}/labs/api/orders?api_key=${API_KEY}`);
    if (!res.ok) throw new Error('Не удалось загрузить заказы');
    orders = await res.json();
    // Сортировка: новые заказы сверху (требование задания).
    // Если b новее a, результат положительный и b встаёт раньше
    orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

// Запускает всё по порядку
async function init() {
    try {
        await loadDishes();      // 1) сначала блюда: без них не собрать названия
        await loadOrders();      // 2) потом заказы
        renderOrders();          // 3) рисуем таблицу
    } catch (e) {                // если что-то сломалось:
        console.error(e);        //   пишем ошибку в консоль разработчика
        showToast(e.message || 'Ошибка загрузки данных', 'error');   // и показываем красную плашку
    }
}

// Отрисовка списка 

// Превращает данные в видимую таблицу. Вызывается при загрузке и после
// каждого изменения (редактирование, удаление): стирает и рисует заново,
// поэтому список «обновляется» без перезагрузки страницы
function renderOrders() {
    const tbody = document.getElementById('orders-tbody');   // тело таблицы (в HTML оно пустое)
    const empty = document.getElementById('orders-empty');   // надпись «У вас пока нет заказов»
    const table = document.getElementById('orders-table');   // сама таблица

    tbody.innerHTML = '';                                    

    if (orders.length === 0) {                               // заказов нет
        empty.style.display = 'block';                       // показываем надпись
        table.style.display = 'none';                        // прячем таблицу
        return;                                              
    }

    empty.style.display = 'none';                            // заказы есть — надпись не нужна
    table.style.display = 'table';                           // показываем таблицу

    orders.forEach((order, index) => {                       // для каждого заказа (index: 0, 1, 2...)
        const tr = document.createElement('tr');             // создаём строку таблицы
        // Ячейки по порядку: № в списке (index + 1, а не id — так просит задание),
        // дата, состав, стоимость, время доставки и три кнопки-иконки.
        // data-id хранит номер заказа на кнопке, чтобы при клике было понятно, какой это заказ
        tr.innerHTML = `
            <td>${index + 1}</td>
            <td>${formatDate(order.created_at)}</td>
            <td class="order-composition">${getOrderComposition(order)}</td>
            <td>${getOrderTotal(order)} ₽</td>
            <td>${formatDeliveryTime(order)}</td>
            <td class="actions">
                <button type="button" class="action-btn details" title="Подробнее" data-id="${order.id}">
                    <i class="bi bi-eye"></i>
                </button>
                <button type="button" class="action-btn edit" title="Редактирование" data-id="${order.id}">
                    <i class="bi bi-pencil"></i>
                </button>
                <button type="button" class="action-btn delete" title="Удаление" data-id="${order.id}">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);                               // вставляем строку в таблицу
    });

    
    tbody.querySelectorAll('.action-btn.details').forEach(btn => {        
        btn.addEventListener('click', () => openDetails(+btn.dataset.id)); // клик — окно «Подробнее»
    });
    tbody.querySelectorAll('.action-btn.edit').forEach(btn => {           // все «карандаши»
        btn.addEventListener('click', () => openEdit(+btn.dataset.id));    // клик — окно «Редактирование»
    });
    tbody.querySelectorAll('.action-btn.delete').forEach(btn => {         // все «корзины»
        btn.addEventListener('click', () => openDelete(+btn.dataset.id));  // клик — окно «Удаление»
    });
}

//  Модалка «Подробнее» 

// Показывает полную информацию о заказе. В таблице только краткая сводка,
// а здесь всё: контакты, адрес, комментарий, цена каждого блюда
function openDetails(orderId) {
    const order = orders.find(o => o.id === orderId);   // находим заказ по номеру
    if (!order) return;                                 // не нашли — выходим

    const body = document.getElementById('details-body');   // место в окне, куда пишем
    const rows = [];                                        // список строк окна

    // Помощник: добавляет строку «Подпись — значение»
    const addRow = (label, value) => {
        rows.push(`
            <div class="detail-row">
                <span class="detail-label">${label}</span>
                <span class="detail-value">${value || '—'}</span>
            </div>
        `);                                             // value пустое — вместо него прочерк
    };

    addRow('Номер заказа', order.id);                   // добавляем строки одну за другой
    addRow('Дата оформления', formatDate(order.created_at));
    addRow('Имя', order.full_name);
    addRow('E-mail', order.email);
    addRow('Телефон', order.phone);
    addRow('Адрес', order.delivery_address);
    addRow('Время доставки', formatDeliveryTime(order));
    addRow('Комментарий', order.comment || '—');

    const soup = getDishById(order.soup_id);            // находим блюда, чтобы вывести название и цену
    const main = getDishById(order.main_course_id);
    const salad = getDishById(order.salad_id);
    const drink = getDishById(order.drink_id);
    const dessert = getDishById(order.dessert_id);

    addRow('Суп', soup ? `${soup.name} (${soup.price} ₽)` : '—');   // есть блюдо — «Борщ (250 ₽)», нет — «—»
    addRow('Главное блюдо', main ? `${main.name} (${main.price} ₽)` : '—');
    addRow('Салат', salad ? `${salad.name} (${salad.price} ₽)` : '—');
    addRow('Напиток', drink ? `${drink.name} (${drink.price} ₽)` : '—');
    addRow('Десерт', dessert ? `${dessert.name} (${dessert.price} ₽)` : '—');

    const total = getOrderTotal(order);                 // считаем сумму
    const hasDiscount = isSpecialCombo(order);          // была ли скидка
    addRow('Стоимость', hasDiscount ? `${total} ₽ (скидка 20%)` : `${total} ₽`);

    body.innerHTML = rows.join('');                     // склеиваем строки и вставляем в окно
    // flex, а не block: подложка центрирует окно именно через flex
    document.getElementById('modal-details').style.display = 'flex';
}

//  Модалка «Редактирование» 

// Открывает форму, уже заполненную текущими данными заказа
function openEdit(orderId) {
    const order = orders.find(o => o.id === orderId);   // находим заказ
    if (!order) return;

    currentOrderId = orderId;                           // запоминаем, какой заказ правим

    document.getElementById('edit-fullname').value = order.full_name || '';       // вписываем имя в поле
    document.getElementById('edit-email').value = order.email || '';              // email
    document.getElementById('edit-phone').value = order.phone || '';              // телефон
    document.getElementById('edit-address').value = order.delivery_address || ''; // адрес
    document.getElementById('edit-comment').value = order.comment || '';          // комментарий

    const typeNow = document.querySelector('#edit-form input[value="now"]');        // радио «Как можно скорее»
    const typeByTime = document.querySelector('#edit-form input[value="by_time"]'); // радио «К определённому времени»
    const timeInput = document.getElementById('edit-time');                         // поле времени

    if (order.delivery_type === 'by_time') {            // заказ «ко времени»
        typeByTime.checked = true;                      // отмечаем это радио
        timeInput.value = order.delivery_time ? order.delivery_time.slice(0, 5) : '';  // вписываем время «18:30»
        timeInput.disabled = false;                     // поле времени доступно
    } else {                                            // заказ «как можно скорее»
        typeNow.checked = true;                         // отмечаем первое радио
        timeInput.value = '';                           // время пустое
        timeInput.disabled = true;                      // поле заблокировано
    }

    document.getElementById('modal-edit').style.display = 'flex';   // показываем окно
}

// Кнопка «Сохранить»: отправляет правки на сервер и обновляет страницу
async function saveEdit(e) {
    e.preventDefault();                                 // не даём форме перезагрузить страницу (так делают все формы)

    const form = document.getElementById('edit-form');  // находим форму
    const fd = new FormData(form);                      

    const deliveryType = fd.get('delivery_type');       // выбранное радио: 'now' или 'by_time'
    let deliveryTime = fd.get('delivery_time') || null; // время; пусто — null.

    if (deliveryType === 'by_time' && !deliveryTime) {  // выбрано «ко времени», а время не введено
        showToast('Укажите время доставки', 'error');   // красная плашка
        return;                                         // на сервер не отправляем
    }
    if (deliveryType === 'now') {                       // «как можно скорее»
        deliveryTime = null;                            // времени быть не должно
    }

    const payload = {                                   // что отправим серверу (только редактируемые поля из задания)
        full_name: fd.get('full_name'),
        email: fd.get('email'),
        phone: fd.get('phone'),
        delivery_address: fd.get('delivery_address'),
        delivery_type: deliveryType,
        delivery_time: deliveryTime,
        comment: fd.get('comment') || ''
    };

    try {
        const res = await fetch(
            `${API_BASE}/labs/api/orders/${currentOrderId}?api_key=${API_KEY}`,   // адрес конкретного заказа
            {
                method: 'PUT',                                       // PUT = «замени данные заказа»
                headers: { 'Content-Type': 'application/json' },     // сообщаем: тело запроса в формате JSON
                body: JSON.stringify(payload)                        // объект превращаем в текст JSON
            }
        );

        if (!res.ok) {                                               // сервер ответил ошибкой
            const err = await res.json().catch(() => ({}));          // пробуем прочитать текст ошибки; не вышло — {}
            throw new Error(err.error || `Ошибка ${res.status}`);    // бросаем ошибку с этим текстом
        }

        const updated = await res.json();                            // сервер вернул обновлённый заказ

        const idx = orders.findIndex(o => o.id === currentOrderId);  // где он лежит в нашем списке
        if (idx !== -1) {
            orders[idx] = { ...orders[idx], ...updated };            // слияние: старые поля + новые значения поверх
        }

        orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));   // пересортировываем

        closeAllModals();                                            // закрываем окно
        renderOrders();                                              // перерисовываем таблицу
        showToast('Заказ успешно изменён');                          // зелёная плашка
    } catch (err) {                                                  // любая ошибка (сервер, сеть)
        console.error(err);
        showToast(err.message || 'Ошибка при сохранении', 'error');  // красная плашка с текстом ошибки
    }
}

// Модалка «Удаление»

// запоминаем, какой заказ хотят удалить, и спрашиваем «Вы уверены?»

function openDelete(orderId) {
    currentOrderId = orderId;
    document.getElementById('modal-delete').style.display = 'flex';
}

//  кнопка «Да» — удаляем на сервере и убираем из списка
async function confirmDelete() {
    try {
        const res = await fetch(
            `${API_BASE}/labs/api/orders/${currentOrderId}?api_key=${API_KEY}`,
            { method: 'DELETE' }                                     // DELETE = «удали заказ»
        );

        if (!res.ok) {                                               // ошибка сервера — так же, как в saveEdit
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || `Ошибка ${res.status}`);
        }

        orders = orders.filter(o => o.id !== currentOrderId);        // оставляем все заказы, КРОМЕ удалённого

        closeAllModals();                                            // закрываем окно
        renderOrders();                                              // перерисовываем таблицу
        showToast('Заказ успешно удалён');                           // зелёная плашка
    } catch (err) {
        console.error(err);
        showToast(err.message || 'Ошибка при удалении', 'error');
    }
}

//  Инициализация 

document.addEventListener('DOMContentLoaded', () => {
    init();                                              // запускаем загрузку данных

    document.querySelectorAll('[data-close]').forEach(el => {   // все элементы с меткой data-close
        el.addEventListener('click', closeAllModals);           // (крестики, «Ок», «Отмена») закрывают окно
    });

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            // Закрываем, только если кликнули по тёмному фону, а не по самому окну:
            // клик внутри окна «всплывает» до подложки и без этой проверки закрывал бы окно
            if (e.target === overlay) closeAllModals();
        });
    });

    document.getElementById('edit-form').addEventListener('submit', saveEdit);            // отправка формы - saveEdit
    document.getElementById('confirm-delete').addEventListener('click', confirmDelete);   // кнопка «Да» - confirmDelete

    // Переключение «Как можно скорее» ↔ «К определённому времени» в форме редактирования
    document.querySelectorAll('#edit-form input[name="delivery_type"]').forEach(radio => {
        radio.addEventListener('change', () => {
            const timeInput = document.getElementById('edit-time');
            if (radio.value === 'by_time' && radio.checked) {
                timeInput.disabled = false;              // «ко времени» — поле времени включаем
            } else if (radio.value === 'now' && radio.checked) {
                timeInput.disabled = true;               // «скорее» — выключаем
                timeInput.value = '';                    // и очищаем
            }
        });
    });
});
