import asyncio
import logging
import os

from email_validator import EmailNotValidError, validate_email
from google.auth.transport.requests import AuthorizedSession
from google.oauth2.service_account import Credentials
from telegram import Update
from telegram.ext import Application, CommandHandler, ContextTypes, MessageHandler, filters

from sheets import SHEETS_SCOPE, EmailSheet, SheetWriteError

logger = logging.getLogger("lenivins_bot")

WELCOME = (
    "Отправьте один вымышленный email, например test@example.com. "
    "Он появится в публично доступной тестовой таблице. "
    "Не присылайте личную или чужую почту."
)
INVALID_EMAIL = "Введите один корректный email, например test@example.com."
SAVE_FAILED = (
    "Не удалось подтвердить запись в таблицу. "
    "Проверьте таблицу перед повторной отправкой."
)
SAVED = "Email записан на лист «Задача 2»."


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_text(WELCOME)


class EmailHandler:
    def __init__(self, sheet: EmailSheet) -> None:
        self.sheet = sheet

    async def receive(self, update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
        message = update.message
        email = (message.text or "").strip()
        try:
            validate_email(email, check_deliverability=False)
        except EmailNotValidError:
            await message.reply_text(INVALID_EMAIL)
            return

        try:
            await asyncio.to_thread(self.sheet.append_email, email)
        except SheetWriteError as exc:
            logger.warning("Запись в Google Sheets не подтверждена (%s).", exc)
            await message.reply_text(SAVE_FAILED)
            return

        await message.reply_text(SAVED)


async def telegram_error(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    logger.error("Ошибка обработки Telegram (%s).", type(context.error).__name__)


def build_application(token: str, sheet: EmailSheet) -> Application:
    app = Application.builder().token(token).build()
    private_message = filters.ChatType.PRIVATE & filters.UpdateType.MESSAGE
    app.add_handler(CommandHandler("start", start, filters=private_message))
    app.add_handler(MessageHandler(private_message, EmailHandler(sheet).receive))
    app.add_error_handler(telegram_error)
    return app


def main() -> int:
    # Only the application's sanitized diagnostics go to the container log.
    logging.basicConfig(level=logging.CRITICAL + 1, format="%(levelname)s %(message)s")
    logger.setLevel(logging.INFO)
    names = ("TELEGRAM_BOT_TOKEN", "GOOGLE_SHEETS_SPREADSHEET_ID", "GOOGLE_APPLICATION_CREDENTIALS")
    settings = {name: os.environ.get(name, "").strip() for name in names}
    missing = [name for name, value in settings.items() if not value]
    if missing:
        logger.error("Задайте переменные окружения %s.", ", ".join(missing))
        return 1

    try:
        credentials = Credentials.from_service_account_file(
            settings["GOOGLE_APPLICATION_CREDENTIALS"], scopes=[SHEETS_SCOPE]
        )
    except Exception as exc:
        logger.error("Ошибка загрузки ключа сервисного аккаунта (%s).", type(exc).__name__)
        return 1

    try:
        with AuthorizedSession(credentials, refresh_timeout=10, max_refresh_attempts=0) as session:
            sheet = EmailSheet(session, settings["GOOGLE_SHEETS_SPREADSHEET_ID"])
            app = build_application(settings["TELEGRAM_BOT_TOKEN"], sheet)
            app.run_polling(allowed_updates=[Update.MESSAGE])
    except Exception as exc:
        logger.error("Бот остановлен из-за ошибки (%s).", type(exc).__name__)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
