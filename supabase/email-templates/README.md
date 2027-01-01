# E-mails of the sign-in (Supabase Auth)

The e-mails of the account are written here in the 9 languages of the app and pasted by hand in the dashboard of the
Supabase project (Authentication, Emails, Templates). Nothing here is deployed by the CI.

The files are generated: change the texts in `tools/email_templates.py`, then run `python tools/email_templates.py`
(`--check` tells whether the files are up to date; `tests/shared/test_email_templates.py` runs it). Supabase sends one
template per kind of e-mail, so each file holds one branch per language, chosen with `.Data.lang`, the language kept
in the metadata of the account by the app (`js/sync-account.js`, SYS-I18N-22): the text in that language, then the
English one under it (the French one under the English). An account without a language (created before 2027-01-01)
gets the French text then the English one, as before.

To paste: open the file, copy all of it, paste it in the « Message body » of the template (the « Source » view), save.
Supabase checks the template when it is saved: an error there means a copy that is not whole.

| File | Template of the dashboard | Subject to give |
|---|---|---|
| `magic-link.html` | Magic Link: staff invitation, club request, sign-in by link | VollEYes : votre accès / your access |
| `confirm-signup.html` | Confirm signup | VollEYes : confirmez votre adresse / confirm your address |
| `recovery.html` | Reset Password | VollEYes : nouveau mot de passe / new password |

The button uses `{{ .ConfirmationURL }}`; the text is the same for every use of the link (Supabase sends one template
per kind, not per call), so it speaks of « un lien de connexion » and tells that the next page shows the club and the
role when a club invited the person.

The subject is set in the same dashboard page (field « Subject heading »). The sender name (« Supabase Auth ») cannot
be changed with the mailer of Supabase: it comes with the SMTP settings of the project (Authentication, SMTP,
« Enable custom SMTP »): sender name « VollEYes », sender address of the mailbox. With a Gmail mailbox:
host `smtp.gmail.com`, port `465`, user the Gmail address, password an app password (Google account, Security,
2-step verification, App passwords).
