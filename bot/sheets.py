from urllib.parse import quote

from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import AuthorizedSession
from requests.exceptions import RequestException

SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets"
EMAIL_RANGE = "'Задача 2'!A:A"


class SheetWriteError(Exception):
    """Sheets did not confirm the append. The message is safe to log."""


class EmailSheet:
    def __init__(self, session: AuthorizedSession, spreadsheet_id: str) -> None:
        self.session = session
        self.url = (
            "https://sheets.googleapis.com/v4/spreadsheets/"
            f"{quote(spreadsheet_id, safe='')}/values/{quote(EMAIL_RANGE, safe='')}:append"
        )

    def append_email(self, email: str) -> None:
        try:
            response = self.session.post(
                self.url,
                params={"valueInputOption": "RAW", "insertDataOption": "INSERT_ROWS"},
                json={"majorDimension": "ROWS", "values": [[email]]},
                timeout=(5, 15),
                allow_redirects=False,
            )
        except (RequestException, GoogleAuthError) as exc:
            raise SheetWriteError(type(exc).__name__) from exc

        if response.status_code != 200:
            raise SheetWriteError(f"HTTP {response.status_code}")

        try:
            counts = response.json()["updates"]
            if counts["updatedRows"] == 1 and counts["updatedCells"] == 1:
                return
        except (TypeError, KeyError, ValueError):
            pass
        raise SheetWriteError("unexpected append response")
