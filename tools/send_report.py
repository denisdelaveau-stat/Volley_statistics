"""Sends the nightly report by mail (SYS-QA-22): the HTML page as the body and as an attached file, subject
« Nightly Non Regression ». Everything private comes from the environment, set from the secrets of the repository:
SMTP_HOST, SMTP_PORT (465: SSL; 587: STARTTLS), SMTP_USER, SMTP_PASSWORD (an application password, never the account
password), MAIL_TO. Nothing of it is written in the repository or printed in the log.

    python tools/send_report.py report.html
"""
from __future__ import annotations

import os
import smtplib
import ssl
import sys
from email.message import EmailMessage
from pathlib import Path

SUBJECT = "Nightly Non Regression"


def message(page: str, sender: str, to: str) -> EmailMessage:
    msg = EmailMessage()
    msg["Subject"] = SUBJECT
    msg["From"] = "VollEYes CI <%s>" % sender
    msg["To"] = to
    msg.set_content("Rapport de non-régression de la nuit : ouvrez la pièce jointe report.html.")
    msg.add_alternative(page, subtype="html")
    msg.add_attachment(page.encode("utf-8"), maintype="text", subtype="html", filename="report.html")
    return msg


def main(argv=None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 1:
        print("usage: send_report.py report.html", file=sys.stderr)
        return 2
    env = {k: os.environ.get(k, "") for k in ("SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "MAIL_TO")}
    missing = [k for k, v in env.items() if not v]
    if missing:
        print("send_report: not sent, secrets missing: %s" % ", ".join(missing), file=sys.stderr)
        return 1
    page = Path(argv[0]).read_text(encoding="utf-8")
    msg = message(page, env["SMTP_USER"], env["MAIL_TO"])
    port = int(env["SMTP_PORT"])
    context = ssl.create_default_context()
    if port == 465:
        server = smtplib.SMTP_SSL(env["SMTP_HOST"], port, context=context, timeout=60)
    else:
        server = smtplib.SMTP(env["SMTP_HOST"], port, timeout=60)
        server.starttls(context=context)
    with server:
        server.login(env["SMTP_USER"], env["SMTP_PASSWORD"])
        server.send_message(msg)
    print("send_report: sent")
    return 0


if __name__ == "__main__":
    sys.exit(main())
