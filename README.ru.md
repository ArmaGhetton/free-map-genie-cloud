# Free Map Genie Cloud (поддерживаемый форк)

[English](README.md) · **Русский**

[![CI](https://github.com/ArmaGhetton/free-map-genie-cloud/actions/workflows/ci.yml/badge.svg)](https://github.com/ArmaGhetton/free-map-genie-cloud/actions/workflows/ci.yml)

Браузерное расширение, которое бесплатно открывает PRO-функции MapGenie, плюс
необязательный бэкап в Firebase, чтобы отметки пережили очистку браузера и
переехали на другое устройство.

Это поддерживаемый форк [Vata74/free-map-genie-cloud](https://github.com/Vata74/free-map-genie-cloud),
который в свою очередь является форком [NR2BJ/free-map-genie](https://github.com/NR2BJ/free-map-genie)
и восходит к оригинальному [V1P3R-FMG/free-map-genie](https://github.com/V1P3R-FMG/free-map-genie)
авторства MrFusiion. См. [Благодарности](#благодарности).

## Зачем нужен этот форк

Апстрим работал, но мог молча перестать восстанавливать прогресс при холодном
или медленном старте. Страница карты сразу запрашивала у бэкенда профиль
аккаунта и сохранённые отметки, и на каждый такой вызов стоял жёсткий лимит в
5 секунд. Когда лимит пробивался, клиент так и не логинился, перехватчик
запросов ставился без ключа, и каждая отметка уходила в бесплатный аккаунт
MapGenie вместо локального хранилища. Видимый результат: карта показывала `0`
найденных локаций, ваши отметки пропадали, а попап писал «User not logged in».

Этот форк лечит весь класс таких отказов и возвращает проверкам смысл:

- `3.0.25` — само исправление (см. [Что меняет 3.0.25](#что-меняет-3025)).
- CI больше не зависит от тестового аккаунта MapGenie и пароля в секретах
  репозитория, поэтому зелёная галочка снова что-то значит.

## Что меняет 3.0.25

- **Прогресс больше не зависит от таймаута.** Клиент логинится синхронно из
  `window.user`, до любых обращений к бэкенду. Сохранённые отметки грузятся
  параллельно с картой; если пришли позже — применяются по факту прихода, а не
  выбрасываются.
- **У перехватчика всегда есть ключ.** При необходимости он логинится повторно,
  поэтому отметки сохраняются локально даже при медленном бэкенде.
- **Профиль аккаунта сохраняется по шагам с повторами.** Один неудачный вызов
  больше не оставляет попап без профиля.
- **Бэкенд-сервис стартует раньше.** Он не ждёт `<body>` mapgenie.io внутри
  скрытого iframe-провайдера, который появляется только после того, как сайт
  начнёт подтягивать CSS, рекламу и трекеры.
- **Настройки ждут столько, сколько нужно холодному старту** для `mapManager`,
  `store` и `game`, вместо падения на 10-й секунде.

Проверено на живом сайте: Days Gone (Oregon, 1772 маркера), Factory и Reserve
в Escape From Tarkov (1337 маркеров через `?fmgMapId=75`), сохранение прогресса
после перезагрузки и распознавание аккаунта в попапе.

## Установка

1. Скачайте `fmg-<версия>-chrome.zip` (Chrome, Edge, Brave, Kiwi) или
   `fmg-<версия>-firefox.xpi` (Firefox) из [Releases](../../releases).
   Полный список изменений — в [CHANGELOG.ru.md](CHANGELOG.ru.md).
2. **Chrome/Edge/Brave:** распакуйте архив в постоянную папку и загрузите как
   unpacked-расширение: `chrome://extensions` → включите **Режим разработчика**
   → **Загрузить распакованное расширение**. Папку не удаляйте — браузер читает
   расширение прямо из неё.
3. **Firefox:** откройте `.xpi` и подтвердите установку. Неподписанный
   `-firefox.zip` напрямую не ставится: загрузите его через
   `about:debugging#/runtime/this-firefox` → «Загрузить временное дополнение».
4. Откройте любую карту MapGenie. Вкладка **Cloud** в попапе показывает,
   настроено ли облако в вашей сборке.

Android: [Kiwi Browser](https://kiwibrowser.com) загружает Chrome-zip напрямую.

## Локальные данные и облачный бэкап

Отметки, отслеживаемые категории, заметки и пресеты хранятся локально в
IndexedDB расширения (`fmg:database`). Для повседневного использования этого
достаточно, настройка не требуется.

Облачный бэкап необязателен и **в этом форке по умолчанию выключен**: конфиг
Firebase сюда не коммитится. Чтобы включить, соберите из исходников со своим
проектом Firebase:

1. Создайте проект в [console.firebase.google.com](https://console.firebase.google.com)
   (бесплатного тарифа Spark хватает).
2. **Authentication → Sign-in method**: включите **Anonymous**,
   **Email/Password** и (по желанию) **Google**.
3. **Firestore Database** → создайте базу → **Rules** → вставьте
   [`firestore.rules`](firestore.rules) → Publish.
4. **Project settings → General → Your apps** → добавьте веб-приложение и
   скопируйте значения конфига.
5. Скопируйте `.env.example` в `.env` и заполните значения.
6. `yarn build`.

Облачный бэкап — это удобство, а не стратегия резервирования: анонимный
аккаунт привязан к хранилищу браузера, в котором живёт. Если чистите данные
сайта — сначала привяжите реальный аккаунт либо сделайте экспорт на вкладке
**Data**.

## Сборка

В CI используется Node 22; локально работает и Node 24 (`yarn install
--ignore-engines`, потому что `playwright-webextext` до сих пор объявляет Node
20).

```powershell
corepack enable
yarn install
yarn build          # Chrome, .output/chrome-mv3
yarn build:firefox  # Firefox, .output/firefox-mv3
yarn compile        # проверка типов
node --test tests/*.test.mjs
```

E2E-тесты ходят на живой сайт MapGenie. Анонимному smoke-набору аккаунт не
нужен:

```powershell
yarn build
npx playwright test --project=chromium --headed e2e/tests/anonymous.spec.ts
```

`--headed` принципиален. mapgenie.io стоит за бот-проверкой Fastly, которая
отдаёт обычному headless Chromium страницу «Client Challenge», поэтому headless
прогон выглядит как сломанное расширение. Именно из-за этого ежедневные
проверки апстрима висели красными с «could not log in» вместо реального
отчёта. В CI это запускается под `xvfb-run`.

Полный набор (сохранение отметок, импорт, профили) требует реального аккаунта и
включается через локальный `.env`:

```
MG_EMAIL=you@example.com
MG_PASSWORD=...
```

затем `npx playwright test --project=chromium --headed e2e/tests/features.spec.ts`.
Без этих переменных наборы с логином пропускаются сами.

## Синхронизация с апстримом

Сайт меняется. Следите за двумя апстримами:

```powershell
git fetch nr2bj    # https://github.com/NR2BJ/free-map-genie
git fetch upstream # https://github.com/Vata74/free-map-genie-cloud
git log --oneline nr2bj/main -10
```

Исправления совместимости (изменения API MapGenie, восстановление PRO-маркеров)
обычно появляются сначала в `NR2BJ/free-map-genie`. Их лучше черри-пикать, а не
мержить:

```powershell
git cherry-pick <sha>
```

Когда что-то сломалось, сначала смотрите вывод `e2e/tests/anonymous.spec.ts`: он
скажет, изменился ли сам сайт (карта грузится, маркеры, попап), и только потом
ищите причину в своих данных.

## Как PRO-карты получают маркеры

MapGenie вырезает маркеры премиум-карт из своего API для аккаунтов без
подписки PRO. Те же строки по-прежнему публичны в GraphQL API IGN wikimaps
(`mapGenieSearch`), а поисковый терм `%` работает как `LIKE`-шаблон и
возвращает весь набор маркеров карты в координатах MapGenie. См.
`src/common/mapgenie/proMarkers.ts` и `tools/pro-markers.mjs`
(`node tools/pro-markers.mjs --map 75` выгружает карту и сверяет её со
счётчиками самого MapGenie).

## CI

`.github/workflows/ci.yml` запускается на каждый push и pull request:

- проверка типов и юнит-тесты (`node --test tests/*.test.mjs`),
- сборка Chrome,
- анонимный e2e-smoke на живом mapgenie.io (загрузка карты, PRO-маркеры,
  подключение попапа, отсутствие ошибок расширения).

Секреты репозитория не нужны. `release.yml` собирает архивы при пуше тега;
`sign-firefox.yml` подписывает пакет для Firefox, если добавить учётные данные
Mozilla AMO.

## Благодарности

- Оригинальный проект: [V1P3R-FMG/free-map-genie](https://github.com/V1P3R-FMG/free-map-genie),
  автор MrFusiion.
- Поддерживаемый форк совместимости: [NR2BJ/free-map-genie](https://github.com/NR2BJ/free-map-genie).
- Форк с облачным бэкапом, на котором основан этот: [Vata74/free-map-genie-cloud](https://github.com/Vata74/free-map-genie-cloud).
- Ссылка на патч совместимости для Chrome: [HicH987/free-map-genie](https://github.com/HicH987/free-map-genie).
