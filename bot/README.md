# Задача 2. Telegram → Google Sheets

Отправьте боту вымышленный email в личном чате. Бот добавит его в столбец `Email` листа **«Задача 2»** и подтвердит запись после ответа Google Sheets API.

Демо: [@iloyou_martsenko_bot](https://t.me/iloyou_martsenko_bot). Опубликованный экземпляр работает на VPS как отдельная служба systemd с изолированным Python-окружением; Docker ниже предназначен для воспроизводимого локального запуска. Не запускайте второй экземпляр с токеном действующего демо.

## Подключить BotFather и Google Sheets

1. В [@BotFather](https://t.me/BotFather) выполните `/newbot` и выберите свободное имя пользователя вида `iloyou123bot`. Сохраните выданный токен в закрытом файле окружения из следующего раздела. [Руководство Telegram](https://core.telegram.org/bots/features#botfather)
2. В Google Cloud выберите проект и включите **Google Sheets API**. Создайте отдельный сервисный аккаунт и скачайте для него ключ JSON. Сервисному аккаунту достаточно доступа редактора к конкретной таблице. Роли Owner или Editor на уровне проекта для записи в таблицу ему не нужны. [Включение API](https://developers.google.com/workspace/guides/enable-apis) · [Сервисный аккаунт и ключ](https://developers.google.com/workspace/guides/create-credentials#service-account)
3. В файле Google Sheets с листом **«Задание №1»** добавьте после него вкладку **«Задача 2»**. Укажите `Email` в ячейке A1. Скопируйте идентификатор файла из адреса между `/d/` и `/edit`. Поделитесь этим файлом с адресом `client_email` из JSON, выдав ему роль **Редактор**. [Настройка доступа](https://support.google.com/drive/answer/7166529)
4. Для согласованного показа включите для файла **Все, у кого есть ссылка → Читатель**. Проверьте ссылку в окне браузера без входа. На тестовый лист отправляйте только вымышленные адреса, например в домене `example.com`. [Роли доступа](https://support.google.com/drive/answer/7166529)

## Запустить в Docker

Из корня проекта создайте закрытую папку для токена и ключа вне репозитория.

```sh
cd bot
umask 077
mkdir -p "$HOME/.config/lenivins-email-bot"
cp -n .env.example "$HOME/.config/lenivins-email-bot/bot.env"
```

В `bot.env` задайте `TELEGRAM_BOT_TOKEN` и `GOOGLE_SHEETS_SPREADSHEET_ID`, а для `GOOGLE_APPLICATION_CREDENTIALS` укажите путь **в контейнере** `/run/secrets/google-service-account.json`. Поместите скачанный ключ в закрытую папку под именем `service-account.json` и ограничьте доступ к обоим файлам.

```sh
chmod 600 "$HOME/.config/lenivins-email-bot/"{bot.env,service-account.json}
docker build -t lenivins-email-bot .
docker run --rm --name lenivins-email-bot \
  --user "$(id -u):$(id -g)" \
  --env-file "$HOME/.config/lenivins-email-bot/bot.env" \
  --mount "type=bind,source=$HOME/.config/lenivins-email-bot/service-account.json,target=/run/secrets/google-service-account.json,readonly" \
  lenivins-email-bot
```

Бот использует long polling, поэтому наружу не нужен HTTP-порт. На один токен запускайте один экземпляр. Для остановки нажмите Ctrl+C или выполните `docker stop lenivins-email-bot` из другого терминала.

## Проверить

1. Откройте личный чат бота и отправьте `/start`. Бот предложит прислать вымышленный адрес и предупредит, что он появится в публично доступной тестовой таблице.
2. Отправьте `test@example.com` и `qa+second@example.com` двумя сообщениями. Для каждого проверьте ответ об успехе и отдельную строку в столбце A. Повторная отправка того же адреса добавит новую строку.
3. Отправьте `bad-email`. Бот сообщит об ошибке формата, число строк останется прежним.
4. Только на собственном локальном тестовом экземпляре: чтобы проверить сбой на реальном API, остановите экземпляр и запустите его с временной копией `bot.env`, указав ID другой тестовой таблицы, закрытой для сервисного аккаунта. Отправьте вымышленный адрес. Бот сообщит, что запись не подтверждена. Верните исходную конфигурацию перед следующим запуском.

Автоматические проверки используют тестовые ответы Telegram и Sheets. Из папки `bot/` их можно запустить в собранном образе без токена и ключа.

```sh
docker run --rm --network none \
  --mount "type=bind,source=$PWD/tests,target=/app/tests,readonly" \
  lenivins-email-bot python -m unittest discover -s tests -v
```

Валидация проверяет синтаксис и длину адреса. Бот сохраняет одну ячейку с адресом в режиме `RAW`. При тайм-ауте операция могла завершиться на стороне Google, поэтому бот просит проверить лист перед повторной отправкой. В логи попадают тип ошибки или HTTP-статус. [Метод Sheets API](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/append)
