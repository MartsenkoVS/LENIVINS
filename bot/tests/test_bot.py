import json
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, unquote, urlsplit

from google.auth.credentials import AnonymousCredentials
from google.auth.exceptions import RefreshError
from google.auth.transport.requests import AuthorizedSession
from requests import Response
from requests.exceptions import ReadTimeout
from telegram import Update
from telegram.request import HTTPXRequest

from main import INVALID_EMAIL, SAVED, SAVE_FAILED, WELCOME, build_application
from sheets import EmailSheet


class BotTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.events = []
        self.reply_from_sheets = (200, {"updates": {"updatedRows": 1, "updatedCells": 1}})
        self.session = self.enterContext(AuthorizedSession(AnonymousCredentials()))
        self.enterContext(patch.object(self.session, "send", side_effect=self.sheets_send))
        self.enterContext(patch.object(HTTPXRequest, "do_request", new=self.telegram_request))
        self.app = build_application("123:fake-for-tests", EmailSheet(self.session, "test-sheet"))
        await self.enterAsyncContext(self.app)

    def sheets_send(self, request, **kwargs):
        address = urlsplit(request.url)
        self.assertEqual(address.netloc, "sheets.googleapis.com")
        self.assertEqual(request.method, "POST")
        self.assertEqual(unquote(address.path), "/v4/spreadsheets/test-sheet/values/'Задача 2'!A:A:append")
        self.assertEqual(
            parse_qs(address.query), {"valueInputOption": ["RAW"], "insertDataOption": ["INSERT_ROWS"]}
        )
        self.events.append(("append", json.loads(request.body)))
        if isinstance(self.reply_from_sheets, Exception):
            raise self.reply_from_sheets
        status, body = self.reply_from_sheets
        response = Response()
        response.status_code = status
        response._content = json.dumps(body).encode()
        return response

    async def telegram_request(self, url, method, request_data=None, **kwargs):
        bot_user = {"id": 123, "is_bot": True, "first_name": "Test", "username": "iloyou_test_bot"}
        if url.endswith("/getMe"):
            result = bot_user
        else:
            self.assertTrue(url.endswith("/sendMessage"))
            self.events.append(("reply", request_data.parameters["text"]))
            result = {"message_id": 2, "date": 1, "chat": {"id": 7, "type": "private"}}
        return 200, json.dumps({"ok": True, "result": result}).encode()

    async def send(self, text, chat_type="private", update_type="message"):
        message = {
            "message_id": 1,
            "date": 1,
            "chat": {"id": 7, "type": chat_type},
            "text": text,
        }
        if text == "/start":
            message["entities"] = [{"type": "bot_command", "offset": 0, "length": 6}]
        update = Update.de_json({"update_id": 1, update_type: message}, self.app.bot)
        await self.app.process_update(update)

    async def test_start_explains_public_table_without_writing(self):
        await self.send("/start")
        self.assertEqual(self.events, [("reply", WELCOME)])
        self.assertIn("публично доступной", WELCOME)

    async def test_valid_addresses_append_before_success_and_repeats_are_kept(self):
        addresses = ["test@example.com", "qa+second@example.com", "test@example.com"]
        for address in addresses:
            await self.send(f"  {address}  ")
        expected = []
        for address in addresses:
            expected.append(("append", {"majorDimension": "ROWS", "values": [[address]]}))
            expected.append(("reply", SAVED))
        self.assertEqual(self.events, expected)

    async def test_invalid_emails_never_reach_sheets(self):
        for text in ("", "user", "user@domain", "a..b@example.com", "a@example.com b@example.com",
                     "a@example.com\nb@example.com", "x" * 255 + "@example.com"):
            with self.subTest(text=text):
                self.events.clear()
                await self.send(text)
                self.assertEqual(self.events, [("reply", INVALID_EMAIL)])

    async def test_group_messages_and_edits_do_not_append(self):
        await self.send("test@example.com", chat_type="group")
        await self.send("test@example.com", update_type="edited_message")
        self.assertEqual(self.events, [])

    async def test_failed_or_unconfirmed_appends_never_get_success(self):
        for outcome in (
            (400, {"error": "missing sheet"}),
            (403, {"error": "permission denied"}),
            (429, {"error": "quota"}),
            (503, {"error": "test@example.com"}),
            (200, {"updates": {"updatedRows": 0, "updatedCells": 0}}),
            (200, None),
            ReadTimeout("test@example.com"),
        ):
            with self.subTest(outcome=outcome):
                self.events.clear()
                self.reply_from_sheets = outcome
                with self.assertLogs("lenivins_bot", "WARNING") as logs:
                    await self.send("test@example.com")
                self.assertEqual([kind for kind, _ in self.events], ["append", "reply"])
                self.assertEqual(self.events[-1], ("reply", SAVE_FAILED))
                self.assertNotIn("test@example.com", "\n".join(logs.output))

    async def test_credential_failure_is_reported_without_request_or_details(self):
        with patch.object(self.session.credentials, "before_request", side_effect=RefreshError("private")):
            with self.assertLogs("lenivins_bot", "WARNING") as logs:
                await self.send("test@example.com")
        self.assertEqual(self.events, [("reply", SAVE_FAILED)])
        self.assertNotIn("private", "\n".join(logs.output))
